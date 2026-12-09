from __future__ import annotations

import asyncio
import hmac
import ipaddress
import socket
from urllib.parse import urlparse

from fastapi import Header, Request

from app.core.config import settings
from app.core.exceptions import SecurityError

MOCK_DOMAINS = {"demo.pricetracker.uz"}


def normalize_host(url: str) -> str:
    parsed = urlparse(url.strip())
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise SecurityError(
            "INVALID_URL",
            "URL http:// yoki https:// bilan boshlanishi va hostga ega bo'lishi kerak.",
        )
    return parsed.hostname.rstrip(".").lower()


def is_domain_allowed(host: str) -> bool:
    return any(host == domain or host.endswith(f".{domain}") for domain in settings.allowed_domains)


def _resolve_host_ips(host: str) -> list[str]:
    """Blocking DNS resolution — always call through asyncio.to_thread."""
    try:
        infos = socket.getaddrinfo(host, None, proto=socket.IPPROTO_TCP)
    except socket.gaierror as exc:
        raise SecurityError(
            "DNS_RESOLUTION_FAILED",
            f"'{host}' domenini IP manzilga yechib bo'lmadi.",
        ) from exc
    return sorted({info[4][0] for info in infos})


def _is_forbidden_ip(raw_ip: str) -> bool:
    ip = ipaddress.ip_address(raw_ip)
    return (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_reserved
        or ip.is_multicast
        or ip.is_unspecified
    )


async def validate_public_url(url: str) -> str:
    """Allowlist + DNS/IP based SSRF protection (private, loopback, reserved, link-local)."""
    host = normalize_host(url)
    if not is_domain_allowed(host):
        raise SecurityError(
            "DOMAIN_NOT_ALLOWED",
            "Ushbu domen ruxsat etilgan ro'yxatda yo'q.",
        )

    # The built-in demo store never touches the network.
    if host in MOCK_DOMAINS:
        return host

    try:
        addresses = await asyncio.to_thread(_resolve_host_ips, host)
    except SecurityError:
        raise
    if not addresses:
        raise SecurityError("DNS_RESOLUTION_FAILED", f"'{host}' uchun IP topilmadi.")

    for address in addresses:
        if _is_forbidden_ip(address):
            raise SecurityError(
                "PRIVATE_IP_BLOCKED",
                "Ushbu URL ichki (private/loopback/reserved) IP manzilga olib boradi — bloklandi.",
            )
    return host


async def require_cron_secret(
    request: Request,
    x_cron_secret: str | None = Header(default=None, alias="X-Cron-Secret"),
) -> None:
    expected = settings.cron_secret
    provided = x_cron_secret or ""
    if not expected or not hmac.compare_digest(provided.encode(), expected.encode()):
        raise SecurityError(
            "INVALID_CRON_SECRET",
            "X-Cron-Secret sarlavhasi noto'g'ri yoki berilmagan.",
            status_code=401,
        )
