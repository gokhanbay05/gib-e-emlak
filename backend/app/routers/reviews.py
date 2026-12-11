from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models import Agency, AgencyReview, Appointment, Customer, Property, User
from app.schemas.engagement import ReviewCreateRequest, ReviewDismissRequest

router = APIRouter(tags=["Değerlendirmeler"])


def _serialize_review(rev: AgencyReview) -> dict:
    return {
        "id": rev.id,
        "agency_id": rev.agency_id,
        "appointment_id": rev.appointment_id,
        "reviewer_name": rev.reviewer_name,
        "advisor_name": rev.advisor_name or "",
        "rating": rev.rating,
        "comment": rev.comment,
        "created_at": rev.created_at.isoformat() if rev.created_at else "",
    }


@router.get("/api/agencies/{agency_id}/reviews")
def list_agency_reviews(agency_id: int, db: Session = Depends(get_db)) -> dict:
    reviews = list(
        db.scalars(
            select(AgencyReview)
            .where(AgencyReview.agency_id == agency_id)
            .order_by(AgencyReview.created_at.desc(), AgencyReview.id.desc())
        ).all()
    )
    count = len(reviews)
    avg = round(sum(r.rating for r in reviews) / count, 1) if count > 0 else 0.0
    return {
        "reviews": [_serialize_review(r) for r in reviews],
        "average": avg,
        "count": count,
    }


@router.get("/api/reviews/pending")
def get_pending_review_for_customer(
    customer_id: int = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """
    Tamamlandı ('TAMAMLANDI') durumunda olan ancak henüz değerlendirilmemiş
    ve 'Bir daha gösterme' (rating_dismissed=True) seçilmemiş ilk randevuyu döner.
    """
    if current_user.role != "CUSTOMER" or current_user.customer_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Değerlendirme bildirimlerine yalnızca müşteri hesabınızla erişebilirsiniz.",
        )
    if int(current_user.customer_id) != int(customer_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Başka bir müşterinin değerlendirme bildirimlerine erişemezsiniz.",
        )
    appt = db.scalar(
        select(Appointment)
        .where(
            Appointment.customer_id == customer_id,
            Appointment.status == "TAMAMLANDI",
            Appointment.rating_submitted.is_(False),
            Appointment.rating_dismissed.is_(False),
        )
        .order_by(Appointment.start_time.desc())
        .limit(1)
    )
    if appt is None:
        return {"pending": None}

    agency = db.get(Agency, appt.agency_id)
    prop = db.get(Property, appt.property_id) if appt.property_id else None
    return {
        "pending": {
            "appointment_id": appt.id,
            "agency_id": appt.agency_id,
            "agency_name": agency.name if agency else "Emlak Ofisi",
            "advisor_name": appt.advisor_name
            or (agency.authorized_person if agency else "Danışman"),
            "property_title": prop.title if prop else "Gayrimenkul Görüşmesi",
            "start_time": appt.start_time.isoformat(),
        }
    }


@router.post("/api/reviews", status_code=status.HTTP_201_CREATED)
def submit_agency_review(
    payload: ReviewCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if current_user.role != "CUSTOMER" or current_user.customer_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Yalnızca kendi müşteri hesabınızla değerlendirme gönderebilirsiniz.",
        )

    appointment_id = payload.appointment_id
    rating = int(payload.rating or 5)
    comment = str(payload.comment or "").strip()
    user_id = current_user.id

    if rating < 1 or rating > 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Puan 1 ile 5 arasında olmalıdır.",
        )

    appt = db.get(Appointment, int(appointment_id)) if appointment_id else None
    if appt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Değerlendirilecek randevu kaydı bulunamadı.",
        )
    if int(current_user.customer_id) != int(appt.customer_id or 0):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Yalnızca kendi randevunuzu değerlendirebilirsiniz.",
        )
    if appt.status != "TAMAMLANDI":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Yalnızca tamamlanmış görüşmeler değerlendirilebilir.",
        )
    if appt.rating_submitted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bu görüşme için zaten değerlendirme gönderdiniz.",
        )

    cust = db.get(Customer, appt.customer_id) if appt.customer_id is not None else None
    reviewer_name = (
        f"{cust.first_name} {cust.last_name}".strip()
        if cust
        else "Doğrulanmış Müşteri"
    )
    agency = db.get(Agency, appt.agency_id)

    review = AgencyReview(
        agency_id=appt.agency_id,
        appointment_id=appt.id,
        customer_id=appt.customer_id,
        user_id=int(user_id) if user_id else None,
        reviewer_name=reviewer_name,
        advisor_name=appt.advisor_name
        or (agency.authorized_person if agency else "Danışman"),
        rating=rating,
        comment=comment or "Görüşme ve bilgilendirme sürecinden memnun kaldım.",
    )
    appt.rating_submitted = True
    db.add(review)
    db.commit()
    db.refresh(review)

    return {
        "message": "Değerlendirmeniz ve yorumunuz emlak ofisinin vitrin sayfasında yayınlandı. Teşekkür ederiz!",
        "review": _serialize_review(review),
    }


@router.post("/api/reviews/dismiss")
def dismiss_pending_review(
    payload: ReviewDismissRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if current_user.role != "CUSTOMER" or current_user.customer_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bu işlemi yapma yetkiniz yok.",
        )
    appointment_id = int(payload.appointment_id or 0)
    appt = db.get(Appointment, appointment_id)
    if appt is not None:
        if int(current_user.customer_id) != int(appt.customer_id or 0):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Bu işlemi yapma yetkiniz yok.",
            )
        appt.rating_dismissed = True
        db.commit()
    return {"message": "Bu görüşme için değerlendirme hatırlatıcısı kapatıldı."}
