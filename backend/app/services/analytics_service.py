import asyncio
import html
import logging
import re
import time
from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

import httpx
from fastapi import Request

from app.core.config import settings

logger = logging.getLogger(__name__)

BOT_REGEX = re.compile(
    r"bot|crawl|spider|slurp|facebookexternalhit|linkedinbot|whatsapp|telegrambot|"
    r"twitterbot|discordbot|slackbot|headless|lighthouse|pagespeed|pingdom|uptime|"
    r"curl|wget|python-requests|go-http-client|axios|postman",
    re.IGNORECASE,
)

PRIVATE_IP_REGEX = re.compile(
    r"^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|::1$|fc00:|fd00:|fe80:|localhost)",
    re.IGNORECASE,
)

GEO_CACHE_TTL_SEC = 24 * 60 * 60
SESSION_DEBOUNCE_SEC = 25.0
SENT_TTL_SEC = 60 * 60

_geo_cache: dict[str, tuple[float, dict[str, Any]]] = {}
_pending_sessions: dict[str, tuple[dict[str, Any], asyncio.Task[None]]] = {}
_sent_session_ids: dict[str, float] = {}


def _cleanup_expired() -> None:
    now = time.time()
    for ip, (ts, _) in list(_geo_cache.items()):
        if now - ts > GEO_CACHE_TTL_SEC:
            _geo_cache.pop(ip, None)
    for sid, ts in list(_sent_session_ids.items()):
        if now - ts > SENT_TTL_SEC:
            _sent_session_ids.pop(sid, None)


def is_bot_user_agent(ua: str) -> bool:
    return not ua or bool(BOT_REGEX.search(ua))


def extract_client_ip(request: Request) -> str:
    cf_ip = request.headers.get("cf-connecting-ip")
    if cf_ip:
        return cf_ip.strip()

    xff = request.headers.get("x-forwarded-for")
    if xff:
        first = xff.split(",")[0].strip()
        if first:
            return first.removeprefix("::ffff:")

    real_ip = request.headers.get("x-real-ip")
    if real_ip:
        return real_ip.strip().removeprefix("::ffff:")

    if request.client and request.client.host:
        return request.client.host.removeprefix("::ffff:")

    return ""


def parse_user_agent(ua: str) -> dict[str, str]:
    os_name = "Bilinmiyor"
    if re.search(r"iPhone|iPad|iPod", ua, re.IGNORECASE):
        os_name = "iOS"
    elif re.search(r"Android", ua, re.IGNORECASE):
        os_name = "Android"
    elif re.search(r"Mac OS X|Macintosh", ua, re.IGNORECASE):
        os_name = "macOS"
    elif re.search(r"Windows", ua, re.IGNORECASE):
        os_name = "Windows"
    elif re.search(r"Linux", ua, re.IGNORECASE):
        os_name = "Linux"

    device = "Masaüstü"
    if re.search(r"iPad|Tablet", ua, re.IGNORECASE):
        device = "Tablet"
    elif re.search(r"Mobile|iPhone|Android", ua, re.IGNORECASE):
        device = "Mobil"

    browser = "Bilinmiyor"
    if re.search(r"Edg/", ua, re.IGNORECASE):
        browser = "Edge"
    elif re.search(r"OPR/|Opera", ua, re.IGNORECASE):
        browser = "Opera"
    elif re.search(r"Chrome/", ua, re.IGNORECASE) and not re.search(
        r"Edg/", ua, re.IGNORECASE
    ):
        browser = "Chrome"
    elif re.search(r"Safari/", ua, re.IGNORECASE) and not re.search(
        r"Chrome/", ua, re.IGNORECASE
    ):
        browser = "Safari"
    elif re.search(r"Firefox/", ua, re.IGNORECASE):
        browser = "Firefox"

    return {"os": os_name, "device": device, "browser": browser}


async def lookup_geo_ip(ip: str) -> dict[str, Any]:
    if not ip or PRIVATE_IP_REGEX.match(ip):
        return {
            "city": "Yerel Ağ",
            "region": "",
            "country": "Local",
            "isp": "Localhost / LAN",
            "org": "",
            "asn": "",
            "flags": [],
        }

    cached = _geo_cache.get(ip)
    if cached and (time.time() - cached[0]) < GEO_CACHE_TTL_SEC:
        return cached[1]

    try:
        async with httpx.AsyncClient(timeout=3.5) as client:
            resp = await client.get(
                f"http://ip-api.com/json/{ip}",
                params={
                    "fields": "status,country,countryCode,regionName,city,isp,org,as,mobile,proxy,hosting"
                },
            )
            resp.raise_for_status()
            payload = resp.json()
            if payload.get("status") != "success":
                raise ValueError("GeoIP failed")

            flags: list[str] = []
            if payload.get("mobile"):
                flags.append("Mobil Ağ")
            if payload.get("proxy"):
                flags.append("VPN/Proxy")
            if payload.get("hosting"):
                flags.append("Veri Merkezi/Sunucu")

            data = {
                "city": payload.get("city") or "Bilinmiyor",
                "region": payload.get("regionName") or "",
                "country": payload.get("country") or "Bilinmiyor",
                "isp": payload.get("isp") or "Bilinmiyor",
                "org": payload.get("org") or "",
                "asn": payload.get("as") or "",
                "flags": flags,
            }
            _geo_cache[ip] = (time.time(), data)
            return data
    except Exception:
        return {
            "city": "Bilinmiyor",
            "region": "",
            "country": "Bilinmiyor",
            "isp": "Sorgulanamadı",
            "org": "",
            "asn": "",
            "flags": [],
        }


def _format_duration(seconds: int) -> str:
    s = max(0, int(seconds))
    if s < 60:
        return f"{s} sn"
    m, rem = divmod(s, 60)
    return f"{m} dk {rem} sn" if rem > 0 else f"{m} dk"


def _format_offset(ms: int) -> str:
    total_sec = max(0, int(ms) // 1000)
    m, s = divmod(total_sec, 60)
    return f"+{m:02d}:{s:02d}"


def _format_prev_visit(iso_str: str | None) -> str:
    if not iso_str:
        return ""
    try:
        dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
        local_dt = dt.astimezone(ZoneInfo("Europe/Istanbul"))
        return local_dt.strftime("%d.%m.%Y %H:%M")
    except Exception:
        return iso_str[:16]


def _build_email_content(
    session: dict[str, Any],
    geo: dict[str, Any],
    ua_info: dict[str, str],
    ip: str,
) -> tuple[str, str]:
    esc = html.escape
    location_parts = [p for p in [geo["city"], geo["region"], geo["country"]] if p]
    location_text = ", ".join(location_parts) or "Bilinmiyor"
    org_text = (
        f"{geo['isp']} / {geo['org']}"
        if geo["org"] and geo["org"] != geo["isp"]
        else geo["isp"] or "Bilinmiyor"
    )
    duration_text = _format_duration(session.get("durationSec", 0))

    src = session.get("source") or ""
    ref = session.get("referrer") or ""
    source_label = src.upper() if src else (ref or "Doğrudan (Direct)")

    visit_count = int(session.get("visitCount") or 1)
    prev_text = _format_prev_visit(session.get("previousVisitAt"))
    if visit_count > 1:
        visit_badge = f"Tekrar ziyaret ({visit_count}. gelişi"
        if prev_text:
            visit_badge += f" · Önceki: {prev_text}"
        visit_badge += ")"
    else:
        visit_badge = "İlk ziyaret"

    subject_src = f" · {src.upper()}" if src else ""
    subject = (
        f"[GİB e-Emlak] {geo['city'] or 'Yeni Ziyaret'} · "
        f"{org_text[:28]} ({duration_text}{subject_src})"
    )

    events = (session.get("events") or [])[:60]
    if events:
        rows = []
        for ev in events:
            offset_str = _format_offset(int(ev.get("offsetMs") or 0))
            ev_type = esc(str(ev.get("type") or ""))
            ev_detail = esc(str(ev.get("detail") or "-"))
            rows.append(
                f"""<tr>
                <td style="padding:6px 10px;border-bottom:1px solid #eee;color:#666;font-family:monospace;white-space:nowrap;">{esc(offset_str)}</td>
                <td style="padding:6px 10px;border-bottom:1px solid #eee;font-weight:600;color:#222;white-space:nowrap;">{ev_type}</td>
                <td style="padding:6px 10px;border-bottom:1px solid #eee;color:#333;">{ev_detail}</td>
                </tr>"""
            )
        timeline_rows = "".join(rows)
    else:
        timeline_rows = '<tr><td colspan="3" style="padding:10px;color:#888;">Ek aksiyon kaydedilmedi.</td></tr>'

    flags = geo.get("flags") or []
    flags_html = (
        f'<span style="background:#fef3c7;color:#92400e;padding:2px 6px;border-radius:4px;font-size:12px;margin-left:6px;">{esc(" · ".join(flags))}</span>'
        if flags
        else ""
    )

    asn_row = (
        f'<tr><td style="padding:5px 0;color:#6b7280;">ASN</td><td style="padding:5px 0;color:#4b5563;">{esc(geo["asn"])}</td></tr>'
        if geo.get("asn")
        else ""
    )

    body_html = f"""
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:680px;margin:0 auto;color:#111;line-height:1.5;">
      <div style="background:#0f172a;color:#fff;padding:18px 22px;border-radius:10px 10px 0 0;">
        <div style="font-size:12px;opacity:0.75;text-transform:uppercase;letter-spacing:0.6px;">GİB e-Emlak Ziyaret Özeti</div>
        <div style="font-size:20px;font-weight:700;margin-top:4px;">{esc(location_text)} — {esc(duration_text)}</div>
      </div>

      <div style="border:1px solid #e5e7eb;border-top:none;padding:20px 22px;border-radius:0 0 10px 10px;background:#fff;">
        <h3 style="margin:0 0 10px;font-size:14px;color:#4b5563;text-transform:uppercase;">Ziyaretçi Profili</h3>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px;">
          <tr><td style="padding:5px 0;color:#6b7280;width:155px;">Kaynak / Referrer</td><td style="padding:5px 0;font-weight:600;">{esc(source_label)}</td></tr>
          <tr><td style="padding:5px 0;color:#6b7280;">Ziyaret Durumu</td><td style="padding:5px 0;">{esc(visit_badge)}</td></tr>
          <tr><td style="padding:5px 0;color:#6b7280;">Konum</td><td style="padding:5px 0;">{esc(location_text)}</td></tr>
          <tr><td style="padding:5px 0;color:#6b7280;">ISP / Kurum</td><td style="padding:5px 0;font-weight:600;">{esc(org_text)}{flags_html}</td></tr>
          {asn_row}
          <tr><td style="padding:5px 0;color:#6b7280;">IP Adresi</td><td style="padding:5px 0;font-family:monospace;">{esc(ip or "Bilinmiyor")}</td></tr>
          <tr><td style="padding:5px 0;color:#6b7280;">Cihaz / OS / Tarayıcı</td><td style="padding:5px 0;">{esc(f"{ua_info['device']} · {ua_info['os']} · {ua_info['browser']}")}</td></tr>
          <tr><td style="padding:5px 0;color:#6b7280;">Ekran / Dil / Saat</td><td style="padding:5px 0;">{esc(f"{session.get('screen') or '-'} · {session.get('language') or '-'} · {session.get('timezone') or '-'}")}</td></tr>
          <tr><td style="padding:5px 0;color:#6b7280;">Giriş Sayfası</td><td style="padding:5px 0;font-family:monospace;">{esc(session.get("landingPath") or "/")}</td></tr>
          <tr><td style="padding:5px 0;color:#6b7280;">Sitede Kalma Süresi</td><td style="padding:5px 0;font-weight:600;">{esc(duration_text)}</td></tr>
        </table>

        <h3 style="margin:0 0 10px;font-size:14px;color:#4b5563;text-transform:uppercase;">Yapılan İşlemler ({len(events)})</h3>
        <table style="width:100%;border-collapse:collapse;font-size:13px;border:1px solid #eee;">
          <thead>
            <tr style="background:#f9fafb;text-align:left;">
              <th style="padding:7px 10px;border-bottom:1px solid #e5e7eb;width:70px;">Süre</th>
              <th style="padding:7px 10px;border-bottom:1px solid #e5e7eb;width:120px;">Tür</th>
              <th style="padding:7px 10px;border-bottom:1px solid #e5e7eb;">Detay</th>
            </tr>
          </thead>
          <tbody>{timeline_rows}</tbody>
        </table>

        <div style="margin-top:16px;font-size:11px;color:#9ca3af;">
          Oturum ID: {esc(str(session.get("sessionId") or "-"))} · Ziyaretçi ID: {esc(str(session.get("visitorId") or "-"))}
        </div>
      </div>
    </div>
    """
    return subject, body_html


async def _send_resend_email(subject: str, body_html: str) -> bool:
    if not settings.resend_api_key or not settings.analytics_notify_email:
        return False

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {settings.resend_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": settings.analytics_from_email,
                    "to": [settings.analytics_notify_email],
                    "subject": subject,
                    "html": body_html,
                },
            )
            if resp.status_code >= 400:
                logger.warning(
                    "Resend analytics email error %s: %s", resp.status_code, resp.text
                )
                return False
            return True
    except Exception as exc:
        logger.warning("Resend analytics network error: %s", exc)
        return False


async def _relay_session_to_mailer(
    session: dict[str, Any], ip: str, ua: str
) -> bool:
    if not settings.analytics_relay_url:
        return False
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                settings.analytics_relay_url,
                json={
                    **session,
                    "project": "GİB e-Emlak",
                    "forwardedIp": ip,
                    "forwardedUa": ua,
                    "immediate": True,
                },
            )
            return resp.status_code < 400
    except Exception as exc:
        logger.warning("Analytics relay error: %s", exc)
        return False


async def _delayed_send(
    session_id: str, session: dict[str, Any], ip: str, ua: str
) -> None:
    try:
        await asyncio.sleep(SESSION_DEBOUNCE_SEC)
    except asyncio.CancelledError:
        return

    _pending_sessions.pop(session_id, None)
    if session_id in _sent_session_ids:
        return
    _sent_session_ids[session_id] = time.time()

    if settings.resend_api_key and settings.analytics_notify_email:
        geo = await lookup_geo_ip(ip)
        ua_info = parse_user_agent(ua)
        subject, body_html = _build_email_content(session, geo, ua_info, ip)
        await _send_resend_email(subject, body_html)
    else:
        await _relay_session_to_mailer(session, ip, ua)


def queue_session_summary(payload: dict[str, Any], request: Request) -> None:
    _cleanup_expired()

    ua = request.headers.get("user-agent", "")
    if is_bot_user_agent(ua):
        return

    session_id = str(payload.get("sessionId") or "").strip()[:80]
    if not session_id or session_id in _sent_session_ids:
        return

    ip = extract_client_ip(request)
    existing = _pending_sessions.get(session_id)
    prev_session = None
    if existing:
        prev_session, prev_task = existing
        prev_task.cancel()

    raw_events = payload.get("events")
    events = (
        raw_events[:60]
        if isinstance(raw_events, list)
        else (prev_session.get("events", []) if prev_session else [])
    )

    session = {
        "sessionId": session_id,
        "visitorId": str(payload.get("visitorId") or "")[:64],
        "visitCount": int(payload.get("visitCount") or 1),
        "previousVisitAt": payload.get("previousVisitAt"),
        "source": str(payload.get("source") or "")[:64],
        "referrer": str(payload.get("referrer") or "")[:200],
        "landingPath": str(payload.get("landingPath") or "/")[:200],
        "screen": str(payload.get("screen") or "")[:32],
        "language": str(payload.get("language") or "")[:32],
        "timezone": str(payload.get("timezone") or "")[:64],
        "durationSec": max(
            int(payload.get("durationSec") or 0),
            int(prev_session.get("durationSec") or 0) if prev_session else 0,
        ),
        "events": events,
    }

    task = asyncio.create_task(_delayed_send(session_id, session, ip, ua))
    _pending_sessions[session_id] = (session, task)
