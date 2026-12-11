from datetime import datetime, timedelta, timezone
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.mailer import send_appointment_notification_email
from app.models import Agency, Appointment, Customer, Property, User
from app.services.appointment_serializer import ensure_utc


def send_appointment_emails(
    db: Session, appt: Appointment, event: str, extra_note: str = ""
) -> None:
    """Randevu talep, onay, iptal ve otomatik düşme durumlarında ilgili taraflara e-posta gönderir."""
    try:
        customer = appt.customer or (
            db.get(Customer, appt.customer_id) if appt.customer_id is not None else None
        )
        agency = appt.agency or db.get(Agency, appt.agency_id)
        prop = appt.property_item or (
            db.get(Property, appt.property_id) if appt.property_id else None
        )
        cust_name = (
            f"{customer.first_name} {customer.last_name}".strip()
            if customer
            else "Müşteri"
        )
        cust_email = (customer.email or "").strip() if customer else ""
        if not cust_email and customer:
            linked_u = db.scalar(
                select(User).where(User.customer_id == customer.id).limit(1)
            )
            if linked_u and linked_u.email:
                cust_email = linked_u.email.strip()

        agent_user = db.scalar(
            select(User)
            .where(User.agency_id == appt.agency_id, User.role == "AGENT")
            .order_by(User.id.asc())
            .limit(1)
        )
        agent_email = (agent_user.email or "").strip() if agent_user else ""
        agent_name = appt.advisor_name or (
            agency.authorized_person if agency else "Danışman"
        )

        tr_tz = timezone(timedelta(hours=3))
        start_tr = ensure_utc(appt.start_time).astimezone(tr_tz).strftime("%d.%m.%Y %H:%M")
        details = [
            ("Tarih / Saat (TSİ)", start_tr),
            ("Emlak Ofisi", agency.name if agency else "-"),
            ("Danışman", agent_name),
            ("Müşteri", cust_name),
            ("İlan", prop.title if prop else "Genel Görüşme"),
            ("Görüşme Tipi", "Fiziki" if appt.appointment_type == "FIZIKI" else "Telefon / Online"),
        ]
        if extra_note:
            details.append(("Açıklama", extra_note))

        if event == "REQUESTED":
            if cust_email:
                send_appointment_notification_email(
                    to_email=cust_email,
                    recipient_name=cust_name,
                    subject="GİB e-Emlak — Randevu Talebiniz Alındı (Onay Bekliyor)",
                    heading="Randevu Talebiniz İletildi",
                    intro="randevu talebiniz 'Onay Bekliyor' durumunda emlak ofisine iletildi.",
                    details=details,
                )
            if agent_email:
                send_appointment_notification_email(
                    to_email=agent_email,
                    recipient_name=agent_name,
                    subject="GİB e-Emlak — Yeni Randevu Talebi (Onay Bekliyor)",
                    heading="Yeni Randevu Talebi",
                    intro="takviminize yeni bir müşteri randevu talebi geldi. Panelden onaylayabilirsiniz.",
                    details=details,
                )
        elif event == "APPROVED" and cust_email:
            send_appointment_notification_email(
                to_email=cust_email,
                recipient_name=cust_name,
                subject="GİB e-Emlak — Randevunuz Onaylandı",
                heading="Randevunuz Onaylandı",
                intro="randevu talebiniz emlak danışmanı tarafından onaylandı.",
                details=details,
            )
        elif event == "CANCELLED":
            if cust_email:
                send_appointment_notification_email(
                    to_email=cust_email,
                    recipient_name=cust_name,
                    subject="GİB e-Emlak — Randevu İptal Bildirimi",
                    heading="Randevunuz İptal Edildi",
                    intro="aşağıdaki randevu kaydı iptal edilmiştir.",
                    details=details,
                )
            if agent_email:
                send_appointment_notification_email(
                    to_email=agent_email,
                    recipient_name=agent_name,
                    subject="GİB e-Emlak — Randevu İptal Bildirimi",
                    heading="Randevu İptal Edildi",
                    intro="aşağıdaki müşteri randevusu iptal edilmiştir.",
                    details=details,
                )
        elif event == "DROPPED" and cust_email:
            send_appointment_notification_email(
                to_email=cust_email,
                recipient_name=cust_name,
                subject="GİB e-Emlak — Randevu Talebiniz Zaman Aşımına Uğradı / Düştü",
                heading="Randevu Talebiniz Düştü",
                intro="bekleyen randevu talebiniz otomatik olarak düşürüldü. Uygun başka bir saat diliminden yeni talep oluşturabilirsiniz.",
                details=details,
            )
    except Exception:
        pass


def expire_stale_pending_appointments(db: Session, commit: bool = True) -> int:
    """Randevu saatine 6 saatten az kalıp hâlâ onaylanmayan talepleri otomatik DUSTU yapar."""
    now_utc = datetime.now(timezone.utc)
    cutoff = now_utc + timedelta(hours=6)
    pending_list = list(
        db.scalars(select(Appointment).where(Appointment.status == "ONAY_BEKLIYOR")).all()
    )
    dropped_appts: list[Appointment] = []
    for appt in pending_list:
        if ensure_utc(appt.start_time) <= cutoff:
            appt.status = "DUSTU"
            dropped_appts.append(appt)
    if dropped_appts:
        if commit:
            db.commit()
        else:
            db.flush()
        for appt in dropped_appts:
            send_appointment_emails(
                db, appt, "DROPPED", "Randevu saatine 6 saat kala onaylanmadığı için düştü."
            )
    return len(dropped_appts)
