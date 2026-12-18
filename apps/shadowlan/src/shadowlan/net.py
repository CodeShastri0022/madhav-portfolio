"""Discrete-event network: a switch, hosts that speak ARP and IPv4, and a router.

Time is an integer tick. A frame takes one tick to cross the switch; the
router adds ``internet_rtt`` ticks for a round trip to the internet. Events
run in (time, sequence) order, so every run with the same seed is identical.
"""

from __future__ import annotations

import heapq
import ipaddress
from collections.abc import Callable
from dataclasses import dataclass, field

from .packets import BROADCAST, Arp, Frame, Ip

# An inspector sees each frame as it enters the switch and may drop it by
# returning a reason. A monitor sees every frame that is delivered.
Inspector = Callable[[Frame, str], str | None]
Monitor = Callable[[Frame, int], None]


@dataclass
class Event:
    t: int
    who: str
    kind: str  # info, ok, warn, alert, attack, drop
    text: str


class Network:
    def __init__(self, subnet: str = "10.0.0.0/24") -> None:
        self.subnet = ipaddress.ip_network(subnet)
        self.now = 0
        self._queue: list[tuple[int, int, Callable[[], None]]] = []
        self._seq = 0
        self.ports: dict[str, Host] = {}  # MAC -> host on that switch port
        self.inspectors: list[Inspector] = []
        self.monitors: list[Monitor] = []
        self.events: list[Event] = []
        self.frames_delivered = 0
        self.frames_dropped = 0

    # --- scheduling -------------------------------------------------------
    def at(self, delay: int, fn: Callable[[], None]) -> None:
        self._seq += 1
        heapq.heappush(self._queue, (self.now + delay, self._seq, fn))

    def run(self, until: int | None = None, max_events: int = 2_000_000) -> None:
        n = 0
        while self._queue and n < max_events:
            t, _, fn = self._queue[0]
            if until is not None and t > until:
                break
            heapq.heappop(self._queue)
            self.now = t
            fn()
            n += 1
        if until is not None:
            self.now = max(self.now, until)

    def log(self, who: str, kind: str, text: str) -> None:
        self.events.append(Event(self.now, who, kind, text))

    # --- switching ----------------------------------------------------------
    def attach(self, host: Host) -> None:
        self.ports[host.mac] = host
        host.net = self

    def send(self, frame: Frame, port_mac: str) -> None:
        """A host on the port with MAC ``port_mac`` transmits ``frame``."""
        for inspect in self.inspectors:
            reason = inspect(frame, port_mac)
            if reason:
                self.frames_dropped += 1
                self.log("switch", "drop", reason)
                return
        self.at(1, lambda: self._deliver(frame, port_mac))

    def _deliver(self, frame: Frame, port_mac: str) -> None:
        for monitor in self.monitors:
            monitor(frame, self.now)
        if frame.dst_mac == BROADCAST:
            targets = [h for mac, h in self.ports.items() if mac != port_mac]
        else:
            host = self.ports.get(frame.dst_mac)
            targets = [host] if host else []
        for host in targets:
            self.frames_delivered += 1
            host.receive(frame)


@dataclass
class Host:
    name: str
    ip: str
    mac: str
    gateway: str | None = None
    forwarding: bool = False
    arp_cache: dict[str, str] = field(default_factory=dict)
    static_arp: dict[str, str] = field(default_factory=dict)
    net: Network | None = field(default=None, repr=False)
    _pending: dict[str, list[Ip]] = field(default_factory=dict, repr=False)
    handlers: list[Callable[[Ip], bool]] = field(default_factory=list, repr=False)

    # --- ARP ----------------------------------------------------------------
    def lookup(self, ip: str) -> str | None:
        return self.static_arp.get(ip) or self.arp_cache.get(ip)

    def learn(self, ip: str, mac: str) -> None:
        if ip in self.static_arp or ip == self.ip:
            return  # static entries can't be overwritten by the wire
        self.arp_cache[ip] = mac

    def _transmit(self, frame: Frame) -> None:
        assert self.net is not None
        self.net.send(frame, self.mac)

    def receive(self, frame: Frame) -> None:
        p = frame.payload
        if isinstance(p, Arp):
            # Like most real stacks, accept replies nobody asked for. This
            # is the weakness ARP spoofing exploits.
            if p.op == "reply" or p.target_ip == self.ip:
                self.learn(p.sender_ip, p.sender_mac)
            if p.op == "request" and p.target_ip == self.ip:
                self._transmit(
                    Frame(
                        self.mac,
                        p.sender_mac,
                        Arp("reply", self.mac, self.ip, p.sender_mac, p.sender_ip),
                    )
                )
            if p.op == "reply" and p.sender_ip in self._pending and self.lookup(p.sender_ip):
                for pkt in self._pending.pop(p.sender_ip):
                    self.send_ip(pkt)
            return
        if frame.dst_mac != self.mac:
            return
        if p.dst == self.ip:
            for handler in self.handlers:
                if handler(p):
                    return
        elif self.forwarding:
            self.forward(p)

    # --- IP -----------------------------------------------------------------
    def next_hop(self, dst: str) -> str:
        assert self.net is not None
        if ipaddress.ip_address(dst) in self.net.subnet or self.gateway is None:
            return dst
        return self.gateway

    def send_ip(self, pkt: Ip) -> None:
        hop = self.next_hop(pkt.dst)
        mac = self.lookup(hop)
        if mac is None:
            first = hop not in self._pending
            self._pending.setdefault(hop, []).append(pkt)
            if first:
                self._transmit(
                    Frame(
                        self.mac,
                        BROADCAST,
                        Arp("request", self.mac, self.ip, "00:00:00:00:00:00", hop),
                    )
                )
            return
        self._transmit(Frame(self.mac, mac, pkt))

    def forward(self, pkt: Ip) -> None:
        self.send_ip(pkt)


class Router(Host):
    """The LAN's gateway. Packets for addresses outside the subnet go to ``internet``."""

    def __init__(self, name: str, ip: str, mac: str, internet_rtt: int = 20) -> None:
        super().__init__(name, ip, mac, forwarding=True)
        self.internet: dict[str, Callable[[Ip], Ip | None]] = {}
        self.internet_rtt = internet_rtt

    def forward(self, pkt: Ip) -> None:
        assert self.net is not None
        if ipaddress.ip_address(pkt.dst) in self.net.subnet:
            self.send_ip(pkt)
            return
        server = self.internet.get(pkt.dst)
        if server is None:
            return
        reply = server(pkt)
        if reply is not None:
            self.net.at(self.internet_rtt, lambda: self.send_ip(reply))
