"""Destination checks that stop the relay being used for SSRF.

A relay that POSTs to user-supplied URLs can be pointed at internal services
(cloud metadata at 169.254.169.254, an admin panel on localhost, a database
on 10.x). Every destination is resolved and each resulting address must be a
public unicast address. Resolution happens again at send time, because DNS can
change between registration and delivery (DNS rebinding).
"""

from __future__ import annotations

import ipaddress
import socket
from collections.abc import Callable
from urllib.parse import urlsplit

Resolver = Callable[[str, int], list[str]]


class UnsafeDestinationError(Exception):
    """The destination URL is not allowed."""


def system_resolver(host: str, port: int) -> list[str]:
    infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    return sorted({info[4][0] for info in infos})


def _is_public(addr: str) -> bool:
    ip = ipaddress.ip_address(addr.split("%", 1)[0])
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    return ip.is_global and not ip.is_multicast


def check_destination(
    url: str,
    *,
    resolver: Resolver = system_resolver,
    allow_http: bool = False,
    allow_private: bool = False,
) -> list[str]:
    """Validate ``url`` and return the addresses it resolves to.

    ``allow_private`` exists for local testing only and is off by default.
    """
    parts = urlsplit(url)
    schemes = {"https", "http"} if allow_http else {"https"}
    if parts.scheme not in schemes:
        raise UnsafeDestinationError(f"scheme {parts.scheme!r} not allowed")
    if not parts.hostname:
        raise UnsafeDestinationError("URL has no host")
    if parts.username or parts.password:
        raise UnsafeDestinationError("credentials in URL are not allowed")
    port = parts.port or (443 if parts.scheme == "https" else 80)
    try:
        addrs = resolver(parts.hostname, port)
    except OSError as exc:
        raise UnsafeDestinationError(f"cannot resolve {parts.hostname}: {exc}") from None
    if not addrs:
        raise UnsafeDestinationError(f"{parts.hostname} has no addresses")
    if not allow_private:
        bad = [a for a in addrs if not _is_public(a)]
        if bad:
            raise UnsafeDestinationError(f"{parts.hostname} resolves to non-public {bad[0]}")
    return addrs
