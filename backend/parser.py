"""
Normalize web logs (plain text, JSON, or CSV) and produce a security report.
"""

from __future__ import annotations

import csv
import io
import json
import re
from collections import defaultdict
from urllib.parse import unquote
from dataclasses import dataclass
from typing import Any

from geo import get_geo_data

# Apache/Nginx-style: IP ident auth [time] "METHOD path PROTO" status size
_APACHE_LINE_RE = re.compile(
    r"^(?P<ip>\S+)\s+\S+\s+\S+\s+\[(?P<time>[^\]]+)\]\s+"
    r'"(?P<method>\S+)\s+(?P<path>[^\s"]*)\s+(?P<proto>[^"]+)"\s+'
    r"(?P<status>\d{3})\s+(?P<size>\S+)"
)

_SQLI_RE = re.compile(r"union\s+select|or\s+1\s*=\s*1|--|;\s*drop\s+", re.I)
_XSS_RE = re.compile(r"<script|javascript:\s*|on\w+\s*=", re.I)
_RECON_RE = re.compile(
    r"\.env\b|config\.php|/wp-admin|wp-admin\.php|\.git/|phpmyadmin",
    re.I,
)

_IP_V4_RE = re.compile(r"^\d{1,3}(?:\.\d{1,3}){3}$")
_ALERT_LIMIT = 500
_BRUTE_FORCE_MIN_401 = 5  # more than 5 => at least 6 responses


@dataclass
class LogEvent:
    ip: str
    timestamp: str
    path: str
    status: str
    raw_line: str


def _ufw_command(ip: str) -> str:
    if not ip or ip == "Unknown":
        return ""
    if _IP_V4_RE.match(ip):
        return f"sudo ufw deny from {ip}"
    if ":" in ip and re.match(r"^[0-9a-fA-F:.]+$", ip):
        return f"sudo ufw deny from {ip}"
    return ""


def _path_from_request(request: str) -> str:
    m = re.match(r"\S+\s+(\S+)", request.strip())
    return m.group(1) if m else request.strip()


def parse_apache_line(line: str) -> LogEvent | None:
    m = _APACHE_LINE_RE.match(line.strip())
    if not m:
        return None
    g = m.groupdict()
    return LogEvent(
        ip=g["ip"],
        timestamp=g["time"],
        path=g["path"] or "",
        status=g["status"],
        raw_line=line.strip()[:2000],
    )


def _loose_text_event(line: str) -> LogEvent | None:
    """Best-effort parse when Apache regex fails (still run path heuristics on full line)."""
    s = line.strip()
    if not s:
        return None
    ip_m = re.match(r"^(\d{1,3}(?:\.\d{1,3}){3})", s)
    ip = ip_m.group(1) if ip_m else "Unknown"
    ts_m = re.search(r"\[([^\]]+)\]", s)
    ts = ts_m.group(1) if ts_m else "-"
    st_m = re.search(r"\s(\d{3})\s+(?:\d+|-)(?:\s|$)", s)
    status = st_m.group(1) if st_m else ""
    req_m = re.search(r'"([A-Z]+)\s+([^"]+)"', s)
    path = req_m.group(2).split()[0] if req_m else ""
    if not path:
        path = s
    return LogEvent(ip=ip, timestamp=ts, path=path, status=status, raw_line=s[:2000])


def _event_from_dict(d: dict[str, Any], raw_line: str) -> LogEvent | None:
    if not isinstance(d, dict):
        return None
    ip = str(
        d.get("ip")
        or d.get("client_ip")
        or d.get("remote_addr")
        or d.get("remote_ip")
        or d.get("client")
        or ""
    ).strip()
    if not ip:
        ip = "Unknown"
    ts = str(
        d.get("timestamp")
        or d.get("time")
        or d.get("@timestamp")
        or d.get("ts")
        or "-"
    )
    status = str(
        d.get("status")
        or d.get("status_code")
        or d.get("response_code")
        or d.get("sc")
        or ""
    )
    path = ""
    if d.get("path") is not None:
        path = str(d["path"])
    elif d.get("url") is not None:
        path = str(d["url"]).split("?")[0]
    elif d.get("request_uri") is not None:
        path = str(d["request_uri"])
    elif d.get("request") is not None:
        path = _path_from_request(str(d["request"]))
    elif d.get("message") is not None:
        path = str(d["message"])[:500]

    raw = raw_line if len(raw_line) < 2000 else raw_line[:2000]
    if not raw:
        raw = json.dumps(d, default=str)[:2000]

    return LogEvent(ip=ip, timestamp=ts, path=path, status=status, raw_line=raw)


def _normalize_json_payload(data: Any) -> list[dict[str, Any]]:
    if isinstance(data, list):
        return [x for x in data if isinstance(x, dict)]
    if isinstance(data, dict):
        for key in ("logs", "events", "records", "data", "items"):
            inner = data.get(key)
            if isinstance(inner, list):
                return [x for x in inner if isinstance(x, dict)]
        return [data]
    return []


def _events_from_json_text(text: str) -> tuple[list[LogEvent], int] | None:
    text = text.lstrip("\ufeff").strip()
    if not text or text[0] not in "[{":
        return None
    try:
        payload = json.loads(text)
    except json.JSONDecodeError:
        return None
    rows = _normalize_json_payload(payload)
    if not rows:
        return None
    events: list[LogEvent] = []
    for row in rows:
        ev = _event_from_dict(row, json.dumps(row, default=str))
        if ev:
            events.append(ev)
    return events, len(rows)


def _events_from_ndjson(text: str) -> tuple[list[LogEvent], int] | None:
    lines = [ln for ln in text.splitlines() if ln.strip()]
    if len(lines) < 1:
        return None
    if not all(ln.lstrip().startswith("{") for ln in lines[: min(5, len(lines))]):
        return None
    events: list[LogEvent] = []
    ok = 0
    for line in lines:
        try:
            obj = json.loads(line)
        except json.JSONDecodeError:
            continue
        if not isinstance(obj, dict):
            continue
        ev = _event_from_dict(obj, line)
        if ev:
            events.append(ev)
            ok += 1
    if not events:
        return None
    return events, len(lines)


def _lower_key_row(row: dict[str, str]) -> dict[str, str]:
    return {(k or "").lower().strip(): (v or "") for k, v in row.items()}


def _event_from_csv_row(row: dict[str, str]) -> LogEvent | None:
    r = _lower_key_row(row)
    ip = (
        r.get("ip")
        or r.get("client_ip")
        or r.get("remote_addr")
        or r.get("remote")
        or ""
    ).strip()
    path = (
        r.get("path")
        or r.get("url")
        or r.get("request_uri")
        or r.get("uri")
        or ""
    ).strip()
    if r.get("request") and not path:
        path = _path_from_request(r["request"])
    status = (
        r.get("status")
        or r.get("status_code")
        or r.get("code")
        or ""
    ).strip()
    ts = (
        r.get("timestamp")
        or r.get("time")
        or r.get("date")
        or "-"
    ).strip()
    raw = "|".join(row.values())[:2000]
    if not ip and len(row) == 1:
        only = next(iter(row.values()))
        ev = parse_apache_line(only) or _loose_text_event(only)
        return ev
    if not ip:
        ip = "Unknown"
    return LogEvent(ip=ip, timestamp=ts or "-", path=path, status=status, raw_line=raw)


def _events_from_csv(text: str) -> tuple[list[LogEvent], int] | None:
    lines = text.splitlines()
    if not lines or "," not in lines[0]:
        return None
    f = io.StringIO(text)
    try:
        reader = csv.DictReader(f)
        rows = list(reader)
    except Exception:
        return None
    if not reader.fieldnames or not rows:
        return None
    events: list[LogEvent] = []
    for row in rows:
        ev = _event_from_csv_row(row)
        if ev:
            events.append(ev)
    if not events:
        return None
    return events, len(rows)


def _events_from_plain_lines(text: str) -> tuple[list[LogEvent], int]:
    lines = text.splitlines()
    non_empty = [ln for ln in lines if ln.strip()]
    events: list[LogEvent] = []
    for line in non_empty:
        ev = parse_apache_line(line) or _loose_text_event(line)
        if ev:
            events.append(ev)
    return events, len(non_empty)


def normalize_file_to_events(file_content: str) -> tuple[list[LogEvent], int]:
    """
    Parse file content into structured events and return (events, total_lines).
    total_lines = number of non-empty lines / JSON rows considered.
    """
    if not file_content or not file_content.strip():
        return [], 0

    text = file_content.lstrip("\ufeff")

    parsed = _events_from_json_text(text)
    if parsed:
        return parsed

    parsed = _events_from_ndjson(text)
    if parsed:
        return parsed

    parsed = _events_from_csv(text)
    if parsed:
        return parsed

    return _events_from_plain_lines(text)


def detect_path_threats(path: str) -> list[str]:
    """SQLi / XSS / Bot Recon on request path (URL-decoded + raw)."""
    if not path:
        return []
    try:
        decoded = unquote(path)
    except Exception:
        decoded = path
    plus_as_space = decoded.replace("+", " ")
    blob = f"{path}\n{decoded}\n{plus_as_space}"
    found: list[str] = []
    if _SQLI_RE.search(blob):
        found.append("SQL Injection")
    if _XSS_RE.search(blob):
        found.append("XSS")
    if _RECON_RE.search(blob):
        found.append("Bot Recon")
    return list(dict.fromkeys(found))


def analyze_logs(file_content: str) -> dict[str, Any]:
    """
    Process web logs (plain text, JSON array/NDJSON, or CSV) and return a security report.

    Detection:
      - SQLi/XSS: regex on request paths.
      - Brute Force: IPs with more than 5 HTTP 401 responses.
      - Bot Recon: sensitive paths (.env, config.php, /wp-admin, etc.).
    """
    events, total_lines = normalize_file_to_events(file_content)
    alerts: list[dict[str, Any]] = []

    ip_401_samples: dict[str, list[tuple[str, str]]] = defaultdict(list)

    for ev in events:
        if ev.status == "401":
            ip_401_samples[ev.ip].append((ev.timestamp, ev.raw_line))

        for threat_type in detect_path_threats(ev.path):
            alerts.append(
                {
                    "ip": ev.ip,
                    "timestamp": ev.timestamp,
                    "threat_type": threat_type,
                    "raw_log_line": ev.raw_line[:2000],
                    "ufw_command": _ufw_command(ev.ip),
                }
            )

    for ip, samples in ip_401_samples.items():
        if len(samples) > _BRUTE_FORCE_MIN_401:
            last_ts, last_raw = samples[-1]
            alerts.append(
                {
                    "ip": ip,
                    "timestamp": last_ts,
                    "threat_type": "Brute Force",
                    "raw_log_line": f"[{len(samples)}× HTTP 401] {last_raw}"[:2000],
                    "ufw_command": _ufw_command(ip),
                }
            )

    for alert in alerts:
        alert["geo"] = get_geo_data(str(alert.get("ip", "")))

    threat_distribution: dict[str, int] = {}
    for a in alerts:
        tt = a["threat_type"]
        threat_distribution[tt] = threat_distribution.get(tt, 0) + 1

    threat_distribution = dict(
        sorted(threat_distribution.items(), key=lambda x: (-x[1], x[0]))
    )

    return {
        "summary": {
            "total_lines": total_lines,
            "total_threats": len(alerts),
            "threat_distribution": threat_distribution,
        },
        "alerts": alerts[:_ALERT_LIMIT],
    }
