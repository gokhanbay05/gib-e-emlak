from sqlalchemy.orm import Session

from app.models import Agency, Customer


def seed_owner_customers(
    db: Session, ag_ank: Agency, ag_ist: Agency, ag_izm: Agency
) -> tuple[Customer, Customer, Customer]:
    """İlanların zorunlu mülk sahibi (BR-03 FK) kayıtlarını oluşturur."""
    owner_ank = Customer(
        agency_id=ag_ank.id,
        first_name="Mehmet",
        last_name="Özkan",
        mobile_phone="0 (533) 210 44 55",
        tc_identity_no="14582930412",
        is_tc_verified=True,
        customer_type="SATICI",
        source="MANUEL",
        notes="Ankara portföy mülk sahibi.",
    )
    owner_ist = Customer(
        agency_id=ag_ist.id,
        first_name="Hakan",
        last_name="Şahin",
        mobile_phone="0 (530) 770 80 90",
        tc_identity_no="51928374650",
        is_tc_verified=True,
        customer_type="SATICI",
        source="MANUEL",
        notes="İstanbul portföy mülk sahibi.",
    )
    owner_izm = Customer(
        agency_id=ag_izm.id,
        first_name="Cemre",
        last_name="Korkmaz",
        mobile_phone="0 (542) 390 22 18",
        tc_identity_no="38192049582",
        is_tc_verified=True,
        customer_type="SATICI",
        source="MANUEL",
        notes="İzmir ve Antalya portföy mülk sahibi.",
    )
    db.add_all([owner_ank, owner_ist, owner_izm])
    db.flush()
    return owner_ank, owner_ist, owner_izm
