from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine
from app.models import Agency
from app.seed.activity import seed_initial_activity
from app.seed.agencies_users import seed_agencies_and_users
from app.seed.migrations import apply_schema_migrations
from app.seed.properties_customers import seed_customers_and_properties

_apply_schema_migrations = apply_schema_migrations


def _populate_seed_data(db: Session) -> dict:
    """
    Demo hesaplar/randevular/favoriler olmadan yalnızca:
    - 3 kurumsal emlak ofisi
    - Mülk sahibi zorunlu FK kayıtları
    - Her kesimden (uygun/orta/lüks) gerçek kara koordinatlı 18 ilan yükler.
    """
    ag_ank, ag_ist, ag_izm = seed_agencies_and_users(db)
    seed_customers_and_properties(db, ag_ank, ag_ist, ag_izm)
    seed_initial_activity(db)
    db.commit()

    return {
        "seeded": True,
        "message": "Temiz veritabanı kuruldu: 3 emlak ofisi ve her segmentten 19 gerçekçi ilan yüklendi.",
    }


def init_db_and_seed(force_reset: bool = False) -> dict:
    """PostgreSQL tablolarını oluşturur; boşsa veya force_reset=True ise temiz başlangıç verisini yükler."""
    with engine.begin() as lock_conn:
        lock_conn.execute(text("SELECT pg_advisory_xact_lock(420420)"))
        if force_reset:
            lock_conn.execute(text("DROP TABLE IF EXISTS customer_search_requests CASCADE"))
            Base.metadata.drop_all(bind=lock_conn)
        Base.metadata.create_all(bind=lock_conn)

    apply_schema_migrations()

    with SessionLocal() as db:
        db.execute(text("SELECT pg_advisory_xact_lock(420421)"))
        if not force_reset:
            existing_agency = db.scalar(select(Agency).limit(1))
            if existing_agency is not None:
                return {
                    "seeded": False,
                    "message": "Veritabanında başlangıç verileri zaten mevcut.",
                }

        return _populate_seed_data(db)


__all__ = [
    "init_db_and_seed",
    "apply_schema_migrations",
    "_apply_schema_migrations",
    "_populate_seed_data",
]
