"""The lab: one LAN, three attacks, four defences, and a report of what happened."""

from __future__ import annotations

import random
from dataclasses import asdict, dataclass

from .attacks import Attacker
from .defenses import ArpWatch, DynamicArpInspection, IpSourceGuard, SpoofedSourceWatch
from .net import Host, Network, Router
from .packets import BROADCAST, Arp, Frame, Http, Ip, Tls
from .services import AuthoritativeDns, BankSite, Browser, Resolver

SCENARIOS = ("arp-mitm", "ssl-strip", "dns-poison")
BANK = "bank.example"
BANK_IP = "203.0.113.10"
AUTH_IP = "198.51.100.53"

HOSTS = {
    "gateway": ("10.0.0.1", "02:00:00:00:00:01"),
    "victim": ("10.0.0.10", "02:00:00:00:00:0a"),
    "resolver": ("10.0.0.53", "02:00:00:00:00:35"),
    "attacker": ("10.0.0.66", "02:00:00:00:00:66"),
}


@dataclass(frozen=True)
class Defences:
    dai: bool = False  # dynamic ARP inspection + port security on the switch
    source_guard: bool = False  # IP source guard on the switch
    static_arp: bool = False  # victim pins the gateway's MAC
    hsts: bool = False  # bank.example is on the browser's HSTS preload list
    port_randomisation: bool = False  # resolver randomises its query source port


@dataclass
class Report:
    scenario: str
    defences: dict
    outcome: str
    level: str  # "stolen": password taken; "exposed": attacker got in but no password; "safe"
    compromised: bool
    events: list[dict]
    victim_arp: dict[str, str]
    gateway_arp: dict[str, str]
    resolver_says: str | None
    alerts: int
    stats: dict

    def to_dict(self) -> dict:
        return asdict(self)


def dns_odds(guesses: int, port_randomisation: bool) -> float:
    """Chance one race succeeds: correct txid (1 in 65,536) and, with randomisation, port (1 in 64,512)."""
    space = 65536 * (64512 if port_randomisation else 1)
    return min(1.0, guesses / space)


def _fake_bank(attacker: Attacker):
    """What an attacker serves once DNS points the victim at it."""

    def handle(pkt: Ip) -> bool:
        net = attacker.net
        assert net is not None
        d = pkt.data
        if isinstance(d, Http) and d.request:
            if "password=" in d.body:
                attacker.loot.append(d.body)
                net.log("attacker", "attack", f"fake bank captured credentials: {d.body}")
                body = "Welcome back. (fake page)"
            else:
                body = '<form action="http://bank.example/login" method="post">user, password</form>'
            attacker.send_ip(
                Ip(
                    attacker.ip,
                    pkt.src,
                    "tcp",
                    80,
                    pkt.sport,
                    Http(False, d.url, 200, (), body),
                )
            )
            return True
        if isinstance(d, Tls):
            # The attacker has no certificate for bank.example, only its own.
            resp = Tls(
                d.server_name,
                "attacker.example",
                d.session,
                Http(False, d.inner.url, 200),
            )
            attacker.send_ip(Ip(attacker.ip, pkt.src, "tcp", 443, pkt.sport, resp))
            return True
        return False

    return handle


def run(
    scenario: str,
    defences: Defences | None = None,
    seed: int = 7,
    dns_attempts: int = 60,
    dns_guesses: int = 2000,
) -> Report:
    if scenario not in SCENARIOS:
        raise ValueError(f"unknown scenario {scenario!r}; choose from {', '.join(SCENARIOS)}")
    d = defences or Defences()
    net = Network()

    gw_ip, gw_mac = HOSTS["gateway"]
    router = Router("gateway", gw_ip, gw_mac)
    victim = Host("victim", *HOSTS["victim"], gateway=gw_ip)
    res_host = Host("resolver", *HOSTS["resolver"], gateway=gw_ip)
    attacker = Attacker("attacker", *HOSTS["attacker"], gateway=gw_ip, rng=random.Random(seed + 1))
    for h in (router, victim, res_host, attacker):
        net.attach(h)

    auth = AuthoritativeDns(AUTH_IP, {BANK: BANK_IP})
    bank = BankSite(BANK_IP)
    router.internet = {AUTH_IP: auth, BANK_IP: bank}
    resolver = Resolver(
        res_host,
        AUTH_IP,
        random.Random(seed + 2),
        port_randomisation=d.port_randomisation,
    )
    browser = Browser(victim, res_host.ip, random.Random(seed + 3), hsts={BANK} if d.hsts else set())

    if d.dai:
        net.inspectors.append(DynamicArpInspection({ip: mac for ip, mac in HOSTS.values()}))
    if d.source_guard:
        net.inspectors.append(IpSourceGuard({mac: ip for ip, mac in HOSTS.values()}, frozenset({gw_mac})))
    if d.static_arp:
        victim.static_arp[gw_ip] = gw_mac
    watch = ArpWatch(net)
    spoof = SpoofedSourceWatch(net, gw_mac)
    net.monitors += [watch, spoof]

    # Every host announces itself once (as after DHCP), so caches and arpwatch
    # start from the true bindings.
    for h in (router, victim, res_host, attacker):
        net.send(Frame(h.mac, BROADCAST, Arp("reply", h.mac, h.ip, BROADCAST, h.ip)), h.mac)
    net.run(until=5)
    net.events.clear()

    stats: dict = {}
    if scenario in ("arp-mitm", "ssl-strip"):
        attacker.strip = scenario == "ssl-strip"
        attacker.arp_poison(victim.ip, gw_ip, rounds=6, every=15)
        net.at(5, lambda: browser.visit(BANK))
        net.run(until=net.now + 200)
    else:
        attacker.handlers.insert(0, _fake_bank(attacker))
        stats = attacker.kaminsky(
            res_host.ip,
            AUTH_IP,
            BANK,
            attempts=dns_attempts,
            guesses=dns_guesses,
            assume_port=None if d.port_randomisation else 53,
            stop=lambda: resolver.cache.get(BANK) == attacker.ip,
        )
        end = net.now + dns_attempts * 40 + 100
        while net.now < end and resolver.cache.get(BANK) != attacker.ip:
            net.run(until=net.now + 40)
        poisoned = resolver.cache.get(BANK) == attacker.ip
        stats.update(
            poisoned=poisoned,
            odds_per_race=dns_odds(dns_guesses, d.port_randomisation),
            unexpected_responses=resolver.unexpected,
        )
        net.log(
            "lab",
            "info" if not poisoned else "attack",
            f"after {stats['attempts']} races the resolver's answer for {BANK} is "
            f"{resolver.cache.get(BANK) or 'not cached'}",
        )
        net.at(1, lambda: browser.visit(BANK))
        net.run(until=net.now + 200)

    captured = bool(attacker.loot)
    saw = attacker.seen
    if captured:
        outcome = "Attacker captured the password."
    elif browser.outcome == "blocked-cert":
        outcome = "Victim was sent to the attacker, but the certificate check blocked the page."
    elif saw["frames"]:
        n = saw["frames"]
        ending = {
            "logged-in-securely": "the victim still logged in over HTTPS",
            "pending": "the victim's page never loaded, because the switch dropped what the attacker relayed",
        }.get(browser.outcome, f"the victim's visit ended as {browser.outcome}")
        outcome = (
            f"Attacker got in the path and relayed {n} packet{'s' if n != 1 else ''}"
            f" ({saw['plaintext']} readable, {saw['encrypted']} encrypted) but no password; {ending}."
        )
    elif browser.outcome == "logged-in-securely":
        outcome = "Victim logged in over HTTPS and the attacker saw none of it."
    else:
        outcome = f"Victim's visit ended as: {browser.outcome}."
    exposed = not captured and (saw["frames"] > 0 or resolver.cache.get(BANK) == attacker.ip)
    stats.update(
        attacker_frames=attacker.seen["frames"],
        dropped_by_switch=net.frames_dropped,
        spoofed_frames=spoof.count,
        bank_logins=len(bank.logins),
    )
    return Report(
        scenario=scenario,
        defences=asdict(d),
        outcome=outcome,
        level="stolen" if captured else ("exposed" if exposed else "safe"),
        compromised=captured or exposed,
        events=[asdict(e) for e in net.events],
        victim_arp=dict(sorted({**victim.arp_cache, **victim.static_arp}.items())),
        gateway_arp=dict(sorted(router.arp_cache.items())),
        resolver_says=resolver.cache.get(BANK),
        alerts=sum(1 for e in net.events if e.kind == "alert"),
        stats=stats,
    )
