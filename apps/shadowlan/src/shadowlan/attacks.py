"""The attacker: an ordinary host on the LAN with IP forwarding switched on.

Everything here is a simulation against simulated hosts. It sends no real
packets and has no code path that touches a real network interface.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from urllib.parse import urlsplit

from .net import Host
from .packets import Arp, Dns, Frame, Http, Ip, Tls


@dataclass
class Attacker(Host):
    rng: random.Random = field(default_factory=random.Random)
    strip: bool = False
    seen: dict[str, int] = field(default_factory=lambda: {"frames": 0, "plaintext": 0, "encrypted": 0})
    loot: list[str] = field(default_factory=list)
    dns_names: list[str] = field(default_factory=list)
    _strip_sessions: dict[int, tuple[str, int, str]] = field(default_factory=dict)

    def __post_init__(self) -> None:
        self.forwarding = True
        self.handlers.append(self._on_own_traffic)

    # --- ARP spoofing --------------------------------------------------------
    def arp_poison(self, victim_ip: str, gateway_ip: str, rounds: int = 5, every: int = 10) -> None:
        """Tell the victim we are the gateway and the gateway we are the victim, repeatedly.

        Real tools resend every few seconds because genuine ARP traffic keeps
        repairing the caches.
        """
        assert self.net is not None
        v_mac, g_mac = self.lookup(victim_ip), self.lookup(gateway_ip)
        if not v_mac or not g_mac:
            raise RuntimeError("attacker must know both MACs first (an ARP scan)")
        for i in range(rounds):

            def send(i: int = i) -> None:
                if i == 0:
                    self.net.log(
                        "attacker",
                        "attack",
                        f"ARP reply to victim: {gateway_ip} is at {self.mac}; to gateway: {victim_ip} is at {self.mac}",
                    )
                self.net.send(
                    Frame(
                        self.mac,
                        v_mac,
                        Arp("reply", self.mac, gateway_ip, v_mac, victim_ip),
                    ),
                    self.mac,
                )
                self.net.send(
                    Frame(
                        self.mac,
                        g_mac,
                        Arp("reply", self.mac, victim_ip, g_mac, gateway_ip),
                    ),
                    self.mac,
                )

            self.net.at(i * every, send)

    # --- sitting in the middle ---------------------------------------------
    def forward(self, pkt: Ip) -> None:
        assert self.net is not None
        self.seen["frames"] += 1
        d = pkt.data
        if isinstance(d, Dns) and not d.response:
            self.dns_names.append(d.qname)
            self.net.log("attacker", "attack", f"sees DNS lookup for {d.qname}")
        elif isinstance(d, Http):
            self.seen["plaintext"] += 1
            if "password=" in d.body:
                self.loot.append(d.body)
                self.net.log(
                    "attacker",
                    "attack",
                    f"captured credentials in plain HTTP: {d.body}",
                )
        elif isinstance(d, Tls):
            self.seen["encrypted"] += 1
            if self.seen["encrypted"] == 1:
                self.net.log(
                    "attacker",
                    "info",
                    f"sees TLS to {d.server_name}: ciphertext only, can't read it",
                )
        if self.strip and isinstance(d, Http) and d.request and pkt.dport == 80:
            self._strip(pkt, d)
            return
        super().forward(pkt)

    def _strip(self, pkt: Ip, req: Http) -> None:
        """SSL stripping (Marlinspike, 2009): talk HTTPS to the server, HTTP to the victim."""
        assert self.net is not None
        name = urlsplit(req.url).hostname or ""
        session = self.rng.randrange(1 << 30)
        self._strip_sessions[session] = (pkt.src, pkt.sport, pkt.dst)
        if not self.loot:
            self.net.log(
                "attacker",
                "attack",
                f"intercepts {req.url} and fetches it over HTTPS itself",
            )
        https = Http(True, "https" + req.url[4:], body=req.body)
        self.send_ip(Ip(self.ip, pkt.dst, "tcp", 51000, 443, Tls(name, "", session, https)))

    def _on_own_traffic(self, pkt: Ip) -> bool:
        d = pkt.data
        if isinstance(d, Tls) and d.session in self._strip_sessions:
            victim, vport, server = self._strip_sessions.pop(d.session)
            inner = d.inner
            stripped = Http(
                False,
                inner.url.replace("https://", "http://"),
                inner.status,
                tuple(h for h in inner.headers if h[0].lower() != "strict-transport-security"),
                inner.body.replace("https://", "http://"),
            )
            self.send_ip(Ip(server, victim, "tcp", 80, vport, stripped))
            return True
        return False

    # --- DNS cache poisoning ---------------------------------------------------
    def kaminsky(
        self,
        resolver_ip: str,
        auth_ip: str,
        target: str,
        *,
        attempts: int,
        guesses: int,
        assume_port: int | None = 53,
        gap: int = 40,
        stop: callable | None = None,
    ) -> dict[str, int]:
        """Race the real answer with forged ones (Kaminsky, 2008).

        Each attempt asks the resolver for a fresh name under the target zone,
        so the answer is never cached and the race can be rerun at once. The
        forged answers carry an in-bailiwick extra record for ``target``. With
        a fixed source port the attacker must guess only the 16-bit query id;
        with port randomisation it must also guess the port (``assume_port``
        None), multiplying the search space by about 64,000.
        """
        assert self.net is not None
        stats = {"attempts": 0, "forged": 0}
        zone = ".".join(target.split(".")[-2:])

        for n in range(attempts):

            def attempt(n: int = n) -> None:
                if stop and stop():
                    return
                stats["attempts"] += 1
                qname = f"x{self.rng.randrange(10**9)}.{zone}"
                self.send_ip(
                    Ip(
                        self.ip,
                        resolver_ip,
                        "udp",
                        33333,
                        53,
                        Dns(self.rng.randrange(65536), qname),
                    )
                )

                def flood() -> None:
                    for txid in self.rng.sample(range(65536), guesses):
                        port = assume_port if assume_port is not None else self.rng.randrange(1024, 65536)
                        forged = Dns(txid, qname, True, self.ip, ((target, self.ip),))
                        self.send_ip(Ip(auth_ip, resolver_ip, "udp", 53, port, forged))
                    stats["forged"] += guesses

                self.net.at(2, flood)

            self.net.at(n * gap, attempt)
        self.net.log(
            "attacker",
            "attack",
            f"starts DNS cache poisoning of {target}: up to {attempts} races, {guesses} forged answers each",
        )
        return stats
