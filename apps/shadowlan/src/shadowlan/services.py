"""Services running on the simulated hosts: DNS, a bank website and a browser."""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from urllib.parse import urlsplit

from .net import Host, Network
from .packets import Dns, Http, Ip, Tls


def zone_of(name: str) -> str:
    return ".".join(name.split(".")[-2:])


# --- internet side ------------------------------------------------------------
class AuthoritativeDns:
    """Answers for its zone. Unknown subdomains get NXDOMAIN (answer None)."""

    def __init__(self, ip: str, records: dict[str, str]) -> None:
        self.ip = ip
        self.records = records

    def __call__(self, pkt: Ip) -> Ip | None:
        q = pkt.data
        if not isinstance(q, Dns) or q.response:
            return None
        ans = Dns(q.txid, q.qname, response=True, answer=self.records.get(q.qname))
        return Ip(self.ip, pkt.src, "udp", 53, pkt.sport, ans)


class BankSite:
    """bank.example: plain HTTP redirects to HTTPS; HTTPS serves a login form and sets HSTS."""

    LOGIN = '<form action="https://bank.example/login" method="post">user, password</form>'

    def __init__(self, ip: str, name: str = "bank.example") -> None:
        self.ip, self.name = ip, name
        self.logins: list[str] = []

    def _page(self, req: Http) -> Http:
        path = urlsplit(req.url).path or "/"
        hsts = (("Strict-Transport-Security", "max-age=31536000; includeSubDomains"),)
        if path == "/login":
            self.logins.append(req.body)
            return Http(False, req.url, 200, hsts, "Welcome back. Balance: 42,000")
        return Http(False, req.url, 200, hsts, self.LOGIN)

    def __call__(self, pkt: Ip) -> Ip | None:
        d = pkt.data
        if pkt.dport == 80 and isinstance(d, Http) and d.request:
            loc = "https://" + self.name + (urlsplit(d.url).path or "/")
            resp = Http(False, d.url, 301, (("Location", loc),))
            return Ip(self.ip, pkt.src, "tcp", 80, pkt.sport, resp)
        if pkt.dport == 443 and isinstance(d, Tls):
            inner = self._page(d.inner)
            return Ip(
                self.ip,
                pkt.src,
                "tcp",
                443,
                pkt.sport,
                Tls(d.server_name, self.name, d.session, inner),
            )
        return None


# --- LAN side -------------------------------------------------------------------
@dataclass
class Resolver:
    """A caching recursive resolver, like the one on a home router or office server."""

    host: Host
    upstream: str
    rng: random.Random
    port_randomisation: bool = False
    cache_additional: bool = True
    alert_threshold: int = 50
    cache: dict[str, str | None] = field(default_factory=dict)
    unexpected: int = 0
    _alerted: bool = False
    _out: dict[tuple[int, int, str], tuple[str, int, int]] = field(default_factory=dict)

    def __post_init__(self) -> None:
        self.host.handlers.append(self.handle)

    @property
    def net(self) -> Network:
        assert self.host.net is not None
        return self.host.net

    def handle(self, pkt: Ip) -> bool:
        d = pkt.data
        if not isinstance(d, Dns):
            return False
        if not d.response and pkt.dport == 53:
            self._query(pkt, d)
        elif d.response:
            self._response(pkt, d)
        return True

    def _query(self, pkt: Ip, q: Dns) -> None:
        if q.qname in self.cache:
            ans = Dns(q.txid, q.qname, True, self.cache[q.qname])
            self.host.send_ip(Ip(self.host.ip, pkt.src, "udp", 53, pkt.sport, ans))
            return
        txid = self.rng.randrange(65536)
        sport = self.rng.randrange(1024, 65536) if self.port_randomisation else 53
        self._out[(txid, sport, q.qname)] = (pkt.src, pkt.sport, q.txid)
        self.host.send_ip(Ip(self.host.ip, self.upstream, "udp", sport, 53, Dns(txid, q.qname)))

    def _response(self, pkt: Ip, r: Dns) -> None:
        key = (r.txid, pkt.dport, r.qname)
        if pkt.src != self.upstream or key not in self._out:
            self.unexpected += 1
            if self.unexpected >= self.alert_threshold and not self._alerted:
                self._alerted = True
                self.net.log(
                    "resolver",
                    "alert",
                    f"{self.unexpected} DNS responses matched no open query: likely a cache-poisoning race",
                )
            return
        client, cport, ctxid = self._out.pop(key)
        self.cache[r.qname] = r.answer
        if self.cache_additional:
            zone = zone_of(r.qname)
            for name, addr in r.additional:
                if name == zone or name.endswith("." + zone):  # in bailiwick
                    self.cache[name] = addr
        self.host.send_ip(
            Ip(
                self.host.ip,
                client,
                "udp",
                53,
                cport,
                Dns(ctxid, r.qname, True, r.answer),
            )
        )


@dataclass
class Browser:
    """The victim's browser. Types a bare hostname, follows redirects, logs in."""

    host: Host
    resolver_ip: str
    rng: random.Random
    hsts: set[str] = field(default_factory=set)
    password: str = "hunter2-correct-horse"  # noqa: S105 (simulated victim, not a real secret)
    outcome: str = "pending"
    _txid: int = 0
    _name: str = ""
    _server: str = ""
    _session: int = 0

    def __post_init__(self) -> None:
        self.host.handlers.append(self.handle)

    @property
    def net(self) -> Network:
        assert self.host.net is not None
        return self.host.net

    def visit(self, name: str) -> None:
        self._name = name
        self._txid = self.rng.randrange(65536)
        self.net.log("victim", "info", f"types {name} into the address bar")
        self.host.send_ip(Ip(self.host.ip, self.resolver_ip, "udp", 40000, 53, Dns(self._txid, name)))

    def _send_http(self, url: str, body: str = "") -> None:
        method = "POST" if body else "GET"
        self.net.log("victim", "warn" if url.startswith("http:") else "info", f"{method} {url}")
        req = Http(True, url, body=body)
        if url.startswith("https:"):
            self._session = self.rng.randrange(1 << 30)
            tls = Tls(self._name, "", self._session, req)
            self.host.send_ip(Ip(self.host.ip, self._server, "tcp", 50000, 443, tls))
        else:
            self.host.send_ip(Ip(self.host.ip, self._server, "tcp", 50000, 80, req))

    def handle(self, pkt: Ip) -> bool:
        d = pkt.data
        if isinstance(d, Dns) and d.response and d.txid == self._txid:
            if not d.answer:
                self.outcome = "dns-failed"
                return True
            self._server = d.answer
            self.net.log("victim", "info", f"{d.qname} resolved to {d.answer}")
            scheme = "https" if self._name in self.hsts else "http"
            if scheme == "https":
                self.net.log(
                    "victim",
                    "ok",
                    f"{self._name} is HSTS-preloaded: going straight to HTTPS",
                )
            self._send_http(f"{scheme}://{self._name}/")
            return True
        if isinstance(d, Tls):
            if d.cert_name != self._name:
                self.outcome = "blocked-cert"
                self.net.log(
                    "victim",
                    "ok",
                    f"certificate is for {d.cert_name or 'nobody'}, not {self._name}: page blocked",
                )
                return True
            self._page(d.inner, secure=True)
            return True
        if isinstance(d, Http) and not d.request:
            self._page(d, secure=False)
            return True
        return False

    def _page(self, resp: Http, secure: bool) -> None:
        if secure and resp.header("Strict-Transport-Security"):
            self.hsts.add(self._name)
        if resp.status in (301, 302):
            loc = resp.header("Location") or ""
            self.net.log("victim", "info", f"redirected to {loc}")
            self._send_http(loc)
        elif "<form" in resp.body:
            action = resp.body.split('action="', 1)[1].split('"', 1)[0]
            if action.startswith("http:") and self._name in self.hsts:
                action = "https:" + action[5:]
            self._send_http(action, body=f"user=madhav&password={self.password}")
        elif "Welcome" in resp.body:
            self.outcome = "logged-in-securely" if secure else "logged-in-over-http"
            self.net.log(
                "victim",
                "ok" if secure else "warn",
                "logged in" + (" over HTTPS" if secure else " over plain HTTP"),
            )
