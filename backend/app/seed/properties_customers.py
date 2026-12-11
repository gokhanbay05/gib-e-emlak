from sqlalchemy.orm import Session

from app.models import Agency, Customer, Property
from app.seed.customers import seed_owner_customers
from app.seed.properties import seed_properties


def seed_customers_and_properties(
    db: Session, ag_ank: Agency, ag_ist: Agency, ag_izm: Agency
) -> tuple[tuple[Customer, Customer, Customer], list[Property]]:
    """Mülk sahibi kayıtlarını ve 19 taşınmaz ilanını veritabanına yükler."""
    owners = seed_owner_customers(db, ag_ank, ag_ist, ag_izm)
    listings = seed_properties(db, ag_ank, ag_ist, ag_izm, *owners)
    return owners, listings
