"""Packet types. Immutable, so a captured packet can be replayed but not edited in place."""

from __future__ import annotations

from dataclasses import dataclass, field

BROADCAST = "ff:ff:ff:ff:ff:ff"


@dataclass(frozen=True)
class Arp:
    op: str  # "request" or "reply"
    sender_mac: str
    sender_ip: str
    target_mac: str
    target_ip: str


@dataclass(frozen=True)
class Dns:
    txid: int
    qname: str
    response: bool = False
    answer: str | None = None
    # Extra A records in the response, e.g. glue. Old resolvers cached these,
    # which is what made Kaminsky's 2008 attack work.
    additional: tuple[tuple[str, str], ...] = ()


@dataclass(frozen=True)
class Http:
    request: bool
    url: str
    status: int = 0
    headers: tuple[tuple[str, str], ...] = ()
    body: str = ""

    def header(self, name: str) -> str | None:
        for k, v in self.headers:
            if k.lower() == name.lower():
                return v
        return None


@dataclass(frozen=True)
class Tls:
    """An encrypted record. Only the endpoints holding the session can read ``inner``."""

    server_name: str
    cert_name: str
    session: int
    inner: Http = field(repr=False)


@dataclass(frozen=True)
class Ip:
    src: str
    dst: str
    proto: str  # "udp" or "tcp"
    sport: int
    dport: int
    data: Dns | Http | Tls


@dataclass(frozen=True)
class Frame:
    src_mac: str
    dst_mac: str
    payload: Arp | Ip
