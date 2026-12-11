from sqlalchemy.orm import Session

from app.core.database import utc_now
from app.core.validators import hash_password
from app.models import Agency, User


def seed_agencies_and_users(db: Session) -> tuple[Agency, Agency, Agency]:
    """3 kurumsal emlak ofisi ve yöneticileri ile danışman hesaplarını oluşturur."""
    ag_ank = Agency(
        name="Başkent Vizyon Gayrimenkul A.Ş.",
        authorized_person="Selim Karahan",
        city="Ankara",
        district="Çankaya",
        neighborhood="Kızılırmak Mah.",
        address="Kızılırmak Mah. Dumlupınar Blv. Next Level A Blok No:3/42 Çankaya / Ankara",
        phone="0312 468 10 20",
        mobile_phone="0532 411 22 33",
        fax="0312 468 10 21",
        tax_office="Çankaya Vergi Dairesi",
        tax_number="1480923411",
        ttbs_document_no="0600482",
        is_ttbs_verified=True,
        logo_url="https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=300",
        description="Ankara genelinde konut, arsa ve kurumsal işyeri portföyü sunan yetki belgeli danışmanlık ofisi.",
    )
    ag_ist = Agency(
        name="Boğaziçi Prestij Emlak Danışmanlık",
        authorized_person="Ayşe Demirci",
        city="İstanbul",
        district="Kadıköy",
        neighborhood="Suadiye Mah.",
        address="Suadiye Mah. Bağdat Cad. No:312/4 Kadıköy / İstanbul",
        phone="0216 355 40 50",
        mobile_phone="0544 355 40 50",
        fax="0216 355 40 51",
        tax_office="Kadıköy Vergi Dairesi",
        tax_number="1920458712",
        ttbs_document_no="3401925",
        is_ttbs_verified=True,
        logo_url="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=300",
        description="İstanbul Anadolu ve Avrupa Yakası konut, rezidans ve ticari gayrimenkul ofisi.",
    )
    ag_izm = Agency(
        name="EgeKıyı Gayrimenkul Yatırım",
        authorized_person="Kerem Aksoy",
        city="İzmir",
        district="Karşıyaka",
        neighborhood="Bostanlı Mah.",
        address="Bostanlı Mah. Cemal Gürsel Cad. No:184/2 Karşıyaka / İzmir",
        phone="0232 330 35 10",
        mobile_phone="0532 640 35 10",
        fax="0232 330 35 11",
        tax_office="Karşıyaka Vergi Dairesi",
        tax_number="3520819401",
        ttbs_document_no="3504819",
        is_ttbs_verified=True,
        logo_url="https://images.unsplash.com/photo-1497366216548-37526070297c?w=300",
        description="İzmir ve Antalya sahil hattında konut, villa ve yatırım danışmanlığı.",
    )
    db.add_all([ag_ank, ag_ist, ag_izm])
    db.flush()

    default_pw_hash = hash_password("123456")
    now_ts = utc_now()

    user_specs = [
        ("Selim Karahan", "selim@baskentvizyon.com.tr", "0532 411 22 33", ag_ank.id),
        ("Ayşe Demirci", "ayse@bogaziciprestij.com.tr", "0544 355 40 50", ag_ist.id),
        ("Kerem Aksoy", "kerem@egekiyi.com.tr", "0532 640 35 10", ag_izm.id),
        ("Aysun Malbora", "aysun@baskentvizyon.com.tr", "0533 618 44 19", ag_ank.id),
        ("Bektaş Aras", "bektas@baskentvizyon.com.tr", "0542 309 71 82", ag_ank.id),
        ("Elif Sarıoğlu", "elif@baskentvizyon.com.tr", "0530 842 15 60", ag_ank.id),
        ("Murat Soylu", "murat@bogaziciprestij.com.tr", "0532 780 90 12", ag_ist.id),
        ("Bülent Karaaslan", "bulent@bogaziciprestij.com.tr", "0544 215 63 40", ag_ist.id),
        ("Deniz Yılmazer", "deniz@egekiyi.com.tr", "0535 412 35 88", ag_izm.id),
    ]
    users = [
        User(
            full_name=full_name,
            email=email,
            password_hash=default_pw_hash,
            phone=phone,
            role="AGENT",
            agency_id=agency_id,
            is_email_verified=True,
            kvkk_accepted=True,
            kvkk_accepted_at=now_ts,
        )
        for full_name, email, phone, agency_id in user_specs
    ]
    db.add_all(users)
    return ag_ank, ag_ist, ag_izm
