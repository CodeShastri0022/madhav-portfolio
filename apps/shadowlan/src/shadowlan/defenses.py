"""Defences (drop bad frames) and detectors (raise alerts, drop nothing)."""

from __future__ import annotations

import ipaddress
from dataclasses import dataclass, field

from .net import Network
from .packets import Arp, Frame, Ip


@dataclass
class DynamicArpInspection:
    """Switch feature (Cisco DAI and equivalents).

    ``bindings`` is the IP-to-MAC table the switch learns by snooping DHCP.
    ARP whose sender IP and MAC disagree with it is dropped, and so is any
    frame whose source MAC isn't the MAC of the port it came in on.
    """

    bindings: dict[str, str]

    def __call__(self, frame: Frame, port_mac: str) -> str | None:
        if frame.src_mac != port_mac:
            return f"port security: frame from port {port_mac} claims source MAC {frame.src_mac}"
        p = frame.payload
        if isinstance(p, Arp):
            bound = self.bindings.get(p.sender_ip)
            if bound is not None and bound != p.sender_mac:
                return f"DAI: ARP {p.op} says {p.sender_ip} is at {p.sender_mac}, DHCP binding says {bound}"
        return None


@dataclass
class IpSourceGuard:
    """Switch feature: a port may only send IP packets from the address DHCP gave it.

    ``bindings`` maps port MAC to its IP. ``trusted`` ports (the uplink to the
    router) are exempt, because internet traffic legitimately enters there.
    """

    bindings: dict[str, str]
    trusted: frozenset[str] = frozenset()

    def __call__(self, frame: Frame, port_mac: str) -> str | None:
        p = frame.payload
        if not isinstance(p, Ip) or port_mac in self.trusted:
            return None
        if self.bindings.get(port_mac) != p.src:
            return f"IP source guard: port {port_mac} may send from {self.bindings.get(port_mac)}, not {p.src}"
        return None


@dataclass
class ArpWatch:
    """Passive monitor in the spirit of arpwatch: alerts on changed or shared bindings."""

    net: Network
    first_seen: dict[str, str] = field(default_factory=dict)
    ips_by_mac: dict[str, set[str]] = field(default_factory=dict)
    _reported: set[tuple[str, str]] = field(default_factory=set)
    alerts: int = 0

    def __call__(self, frame: Frame, now: int) -> None:
        p = frame.payload
        if not isinstance(p, Arp) or p.sender_ip == "0.0.0.0":  # noqa: S104 (ARP probe sender)
            return
        old = self.first_seen.setdefault(p.sender_ip, p.sender_mac)
        if old != p.sender_mac and (p.sender_ip, p.sender_mac) not in self._reported:
            self._reported.add((p.sender_ip, p.sender_mac))
            self.alerts += 1
            self.net.log("arpwatch", "alert", f"{p.sender_ip} moved from {old} to {p.sender_mac}")
        ips = self.ips_by_mac.setdefault(p.sender_mac, set())
        ips.add(p.sender_ip)
        if len(ips) == 2 and (p.sender_mac, "multi") not in self._reported:
            self._reported.add((p.sender_mac, "multi"))
            self.alerts += 1
            self.net.log(
                "arpwatch",
                "alert",
                f"{p.sender_mac} claims several IPs: {', '.join(sorted(ips))}",
            )


@dataclass
class SpoofedSourceWatch:
    """Flags LAN frames that carry an internet source address but didn't come from the gateway.

    Forged DNS answers have to claim the authoritative server's address, and on
    a LAN only the gateway may legitimately send packets from outside it.
    """

    net: Network
    gateway_mac: str
    count: int = 0

    def __call__(self, frame: Frame, now: int) -> None:
        p = frame.payload
        if not isinstance(p, Ip) or frame.src_mac == self.gateway_mac:
            return
        if ipaddress.ip_address(p.src) not in self.net.subnet:
            self.count += 1
            if self.count == 1:
                self.net.log(
                    "ids",
                    "alert",
                    f"{frame.src_mac} sent a packet claiming internet source {p.src}: spoofed traffic on the LAN",
                )
