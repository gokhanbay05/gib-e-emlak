from sqlalchemy.orm import Session


def seed_initial_activity(_db: Session) -> None:
    """
    Başlangıç verisi politikası gereği demo müşteri hesapları, randevular,
    favoriler ve değerlendirmeler otomatik yüklenmez.
    """
    return None
