"""IP geolocation via ip-api.com (free tier, non-SSL)."""

from __future__ import annotations

import re
from typing import Any

import requests

_IP_V4_RE = re.compile(r"^\d{1,3}(?:\.\d{1,3}){3}$")
_GEO_CACHE: dict[str, dict[str, Any]] = {}
_DEFAULT_GEO = {"lat": 0, "lng": 0, "city": "Unknown", "country": "Unknown"}
_REQUEST_TIMEOUT_SEC = 4.0


def _is_non_public_ipv4(ip: str) -> bool:
    if not _IP_V4_RE.match(ip):
        return False
    a, b, *_ = (int(x) for x in ip.split("."))
    if a == 10 or a == 127 or a == 0:
        return True
    if a == 172 and 16 <= b <= 31:
        return True
    if a == 192 and b == 168:
        return True
    return False


def get_geo_data(ip: str) -> dict[str, Any]:
    """
    Look up IPv4/IPv6 via ip-api.com. Returns lat, lng, city, country (Unknown on failure).
    Results are cached per IP to respect free-tier rate limits.
    """
    out = {**_DEFAULT_GEO}
    if not ip or ip == "Unknown":
        return out

    if ip in _GEO_CACHE:
        return {**_GEO_CACHE[ip]}

    if _is_non_public_ipv4(ip):
        _GEO_CACHE[ip] = {**out}
        return out

    try:
        response = requests.get(
            f"http://ip-api.com/json/{ip}",
            timeout=_REQUEST_TIMEOUT_SEC,
        )
        response.raise_for_status()
        data = response.json()
        if data.get("status") == "success":
            out = {
                "lat": float(data.get("lat") or 0),
                "lng": float(data.get("lon") or 0),
                "city": str(data.get("city") or "Unknown"),
                "country": str(data.get("country") or "Unknown"),
            }
    except Exception:
        pass

    _GEO_CACHE[ip] = {**out}
    return {**out}
