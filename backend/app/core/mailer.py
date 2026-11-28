from email.message import EmailMessage
import html
import logging
import smtplib

from app.core.config import settings

logger = logging.getLogger(__name__)


def is_smtp_configured() -> bool:
    return bool(
        settings.smtp_host.strip()
        and settings.smtp_user.strip()
        and settings.smtp_password.strip()
    )


def send_email_message(
    *,
    to_email: str,
    subject: str,
    html_body: str,
    text_body: str,
) -> tuple[bool, str]:
    """
    SMTP ayarları tanımlıysa gerçek e-posta gönderir.
    SMTP yapılandırılmamış ortamlarda hata fırlatmaz; (False, reason) döner.
    """
    if not is_smtp_configured():
        logger.info("SMTP yapılandırılmadığı için e-posta gönderimi atlandı: %s", to_email)
        return False, "SMTP_NOT_CONFIGURED"

    from_addr = settings.smtp_from_email.strip() or settings.smtp_user.strip()
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"{settings.smtp_from_name} <{from_addr}>"
    msg["To"] = to_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    try:
        with smtplib.SMTP(settings.smtp_host.strip(), settings.smtp_port, timeout=12) as server:
            if settings.smtp_use_tls:
                server.starttls()
            clean_password = settings.smtp_password.replace(" ", "").strip()
            server.login(settings.smtp_user.strip(), clean_password)
            server.send_message(msg)
        return True, "SENT"
    except Exception as exc:  # noqa: BLE001
        logger.warning("SMTP gönderim hatası (%s): %s", to_email, exc)
        return False, str(exc)


def send_verification_code_email(
    *, to_email: str, full_name: str, code: str
) -> tuple[bool, str]:
    safe_name = html.escape(full_name or "Değerli Kullanıcımız")
    safe_code = html.escape(code)
    subject = "GİB e-Emlak — E-Posta Doğrulama Kodunuz"
    text_body = (
        f"Merhaba {full_name},\n\n"
        f"GİB e-Emlak platformuna hoş geldiniz.\n"
        f"Hesabınızı aktifleştirmek için doğrulama kodunuz: {code}\n"
        f"Bu kod 15 dakika boyunca geçerlidir.\n"
    )
    html_body = f"""
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:14px;background:#ffffff;color:#0f172a;">
      <div style="font-size:18px;font-weight:800;color:#e11d48;margin-bottom:12px;">GİB e-Emlak</div>
      <p style="font-size:14px;line-height:1.6;">Merhaba <strong>{safe_name}</strong>,</p>
      <p style="font-size:14px;line-height:1.6;">Üyelik kaydınızı tamamlamak için 6 haneli e-posta doğrulama kodunuz aşağıdadır:</p>
      <div style="margin:18px 0;padding:16px;text-align:center;border-radius:12px;background:#fff1f2;border:1px solid #fecdd3;">
        <span style="font-size:28px;font-weight:800;letter-spacing:6px;color:#be123c;">{safe_code}</span>
      </div>
      <p style="font-size:12.5px;color:#64748b;">Bu kod 15 dakika boyunca geçerlidir. İşlemi siz yapmadıysanız bu e-postayı dikkate almayınız.</p>
    </div>
    """
    return send_email_message(
        to_email=to_email, subject=subject, html_body=html_body, text_body=text_body
    )


def send_password_reset_code_email(
    *, to_email: str, full_name: str, code: str
) -> tuple[bool, str]:
    safe_name = html.escape(full_name or "Değerli Kullanıcımız")
    safe_code = html.escape(code)
    subject = "GİB e-Emlak — Şifre Sıfırlama Kodunuz"
    text_body = (
        f"Merhaba {full_name},\n\n"
        f"Şifrenizi yenilemek için tek kullanımlık doğrulama kodunuz: {code}\n"
        f"Bu kod 30 dakika boyunca geçerlidir.\n"
    )
    html_body = f"""
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:14px;background:#ffffff;color:#0f172a;">
      <div style="font-size:18px;font-weight:800;color:#e11d48;margin-bottom:12px;">GİB e-Emlak</div>
      <p style="font-size:14px;line-height:1.6;">Merhaba <strong>{safe_name}</strong>,</p>
      <p style="font-size:14px;line-height:1.6;">Şifrenizi sıfırlamak için tek kullanımlık doğrulama kodunuz:</p>
      <div style="margin:18px 0;padding:16px;text-align:center;border-radius:12px;background:#f8fafc;border:1px solid #cbd5e1;">
        <span style="font-size:28px;font-weight:800;letter-spacing:6px;color:#0f172a;">{safe_code}</span>
      </div>
      <p style="font-size:12.5px;color:#64748b;">Bu kod 30 dakika geçerlidir ve tek kullanımlıktır.</p>
    </div>
    """
    return send_email_message(
        to_email=to_email, subject=subject, html_body=html_body, text_body=text_body
    )


def send_appointment_notification_email(
    *,
    to_email: str,
    recipient_name: str,
    subject: str,
    heading: str,
    intro: str,
    details: list[tuple[str, str]],
) -> tuple[bool, str]:
    """FR-5.10: Randevu talep, onay, iptal ve otomatik düşme bildirim e-postası gönderir."""
    safe_name = html.escape(recipient_name or "Değerli Kullanıcımız")
    safe_heading = html.escape(heading)
    safe_intro = html.escape(intro)
    rows_html = "".join(
        f"<tr><td style='padding:6px 10px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;width:38%;'>{html.escape(k)}</td>"
        f"<td style='padding:6px 10px;border:1px solid #e2e8f0;'>{html.escape(v)}</td></tr>"
        for k, v in details
    )
    details_txt = "\n".join(f"- {k}: {v}" for k, v in details)
    text_body = (
        f"Merhaba {recipient_name},\n\n"
        f"{heading}\n{intro}\n\n"
        f"{details_txt}\n\n"
        f"GİB e-Emlak Platformu\n"
    )
    html_body = f"""
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:14px;background:#ffffff;color:#0f172a;">
      <div style="font-size:18px;font-weight:800;color:#e11d48;margin-bottom:10px;">GİB e-Emlak</div>
      <h2 style="margin:0 0 8px;font-size:17px;">{safe_heading}</h2>
      <p style="font-size:14px;line-height:1.6;margin:0 0 14px;">Merhaba <strong>{safe_name}</strong>, {safe_intro}</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:14px;">{rows_html}</table>
      <p style="font-size:12px;color:#64748b;margin:0;">Bu e-posta GİB e-Emlak Platformu randevu bildirim sistemi (FR-5.10) tarafından otomatik gönderilmiştir.</p>
    </div>
    """
    return send_email_message(
        to_email=to_email, subject=subject, html_body=html_body, text_body=text_body
    )
