import sys
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine, utc_now
from app.core.validators import hash_password
from app.models import (
    Agency,
    Customer,
    Property,
    User,
)


def _apply_schema_migrations() -> None:
    """Mevcut PostgreSQL tablolarında eksik sütunlar varsa güvenle ekler ve kullanılmayan tabloları temizler."""
    with engine.begin() as conn:
        conn.execute(text("DROP TABLE IF EXISTS customer_search_requests CASCADE"))
        conn.execute(text("ALTER TABLE agencies ADD COLUMN IF NOT EXISTS city VARCHAR(60)"))
        conn.execute(text("ALTER TABLE agencies ADD COLUMN IF NOT EXISTS district VARCHAR(80)"))
        conn.execute(text("ALTER TABLE agencies ADD COLUMN IF NOT EXISTS neighborhood VARCHAR(120)"))
        conn.execute(text("ALTER TABLE agencies ADD COLUMN IF NOT EXISTS work_start_hour INTEGER DEFAULT 9"))
        conn.execute(text("ALTER TABLE agencies ADD COLUMN IF NOT EXISTS work_end_hour INTEGER DEFAULT 18"))
        conn.execute(text("ALTER TABLE agencies ADD COLUMN IF NOT EXISTS break_start_hour INTEGER"))
        conn.execute(text("ALTER TABLE agencies ADD COLUMN IF NOT EXISTS break_end_hour INTEGER"))
        conn.execute(text("ALTER TABLE agencies ADD COLUMN IF NOT EXISTS working_days VARCHAR(80) DEFAULT 'Pzt,Sal,Çar,Per,Cum,Cmt'"))
        conn.execute(text("ALTER TABLE agencies ADD COLUMN IF NOT EXISTS ttbs_status VARCHAR(24) DEFAULT 'APPROVED'"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500)"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER DEFAULT 0"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN DEFAULT TRUE"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verification_code VARCHAR(12)"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verification_expires_at TIMESTAMPTZ"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_code VARCHAR(12)"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_expires_at TIMESTAMPTZ"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS kvkk_accepted BOOLEAN DEFAULT TRUE"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS kvkk_accepted_at TIMESTAMPTZ"))
        conn.execute(text("ALTER TABLE properties ADD COLUMN IF NOT EXISTS building_age INTEGER DEFAULT 3"))
        conn.execute(text("ALTER TABLE properties ADD COLUMN IF NOT EXISTS bathroom_count INTEGER DEFAULT 1"))
        conn.execute(text("ALTER TABLE properties ADD COLUMN IF NOT EXISTS is_credit_eligible BOOLEAN DEFAULT TRUE"))
        conn.execute(text("ALTER TABLE properties ADD COLUMN IF NOT EXISTS is_furnished BOOLEAN DEFAULT FALSE"))
        conn.execute(text("ALTER TABLE properties ADD COLUMN IF NOT EXISTS deed_status VARCHAR(80) DEFAULT 'Kat Mülkiyetli'"))
        conn.execute(text("ALTER TABLE properties ADD COLUMN IF NOT EXISTS usage_status VARCHAR(80) DEFAULT 'Boş / Hemen Teslim'"))
        conn.execute(text("ALTER TABLE customers ADD COLUMN IF NOT EXISTS customer_types VARCHAR(120)"))
        conn.execute(text("ALTER TABLE customers ADD COLUMN IF NOT EXISTS demand_json TEXT"))
        conn.execute(text("ALTER TABLE customers ADD COLUMN IF NOT EXISTS sell_request_status VARCHAR(24)"))
        conn.execute(text("ALTER TABLE customers ADD COLUMN IF NOT EXISTS sell_request_rejection_reason TEXT"))
        conn.execute(text("ALTER TABLE customers ADD COLUMN IF NOT EXISTS sell_request_property_id INTEGER"))
        conn.execute(text("ALTER TABLE properties ADD COLUMN IF NOT EXISTS features_json TEXT"))
        conn.execute(text("ALTER TABLE properties ADD COLUMN IF NOT EXISTS images_json TEXT"))
        conn.execute(text("ALTER TABLE properties ADD COLUMN IF NOT EXISTS advisor_name VARCHAR(120)"))
        conn.execute(text("ALTER TABLE properties ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION"))
        conn.execute(text("ALTER TABLE properties ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION"))
        conn.execute(text("ALTER TABLE properties ADD COLUMN IF NOT EXISTS status_changed_at TIMESTAMPTZ"))
        conn.execute(text("ALTER TABLE appointments ADD COLUMN IF NOT EXISTS advisor_name VARCHAR(120) DEFAULT 'Selim Karahan'"))
        conn.execute(text("ALTER TABLE appointments ADD COLUMN IF NOT EXISTS rating_dismissed BOOLEAN DEFAULT FALSE"))
        conn.execute(text("ALTER TABLE appointments ADD COLUMN IF NOT EXISTS rating_submitted BOOLEAN DEFAULT FALSE"))
        conn.execute(text("ALTER TABLE appointments ADD COLUMN IF NOT EXISTS cancelled_by VARCHAR(20)"))
        conn.execute(text("ALTER TABLE appointments ADD COLUMN IF NOT EXISTS cancel_reason TEXT"))
        conn.execute(text("ALTER TABLE appointments ADD COLUMN IF NOT EXISTS cancel_ack_dismissed BOOLEAN DEFAULT FALSE"))
        conn.execute(text("ALTER TABLE appointments ALTER COLUMN customer_id DROP NOT NULL"))
        conn.execute(text("ALTER TABLE blocked_slots ADD COLUMN IF NOT EXISTS advisor_name VARCHAR(120) DEFAULT 'Selim Karahan'"))


def init_db_and_seed(force_reset: bool = False) -> dict:
    """PostgreSQL tablolarını oluşturur; boşsa veya force_reset=True ise temiz başlangıç verisini yükler."""
    with engine.begin() as lock_conn:
        lock_conn.execute(text("SELECT pg_advisory_xact_lock(420420)"))
        if force_reset:
            lock_conn.execute(text("DROP TABLE IF EXISTS customer_search_requests CASCADE"))
            Base.metadata.drop_all(bind=lock_conn)
        Base.metadata.create_all(bind=lock_conn)

    _apply_schema_migrations()

    with SessionLocal() as db:
        db.execute(text("SELECT pg_advisory_xact_lock(420421)"))
        if not force_reset:
            existing_agency = db.scalar(select(Agency).limit(1))
            if existing_agency is not None:
                return {"seeded": False, "message": "Veritabanında başlangıç verileri zaten mevcut."}

        return _populate_seed_data(db)


def _populate_seed_data(db: Session) -> dict:
    """
    Demo hesaplar/randevular/favoriler olmadan yalnızca:
    - 3 kurumsal emlak ofisi
    - Mülk sahibi zorunlu FK kayıtları
    - Her kesimden (uygun/orta/lüks) gerçek kara koordinatlı 18 ilan yükler.
    """
    # 1. Üç Kurumsal Emlak Ofisi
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

    # 2. Yalnızca Kurumsal Ofis Yöneticilerinin Sistem Kayıtları (Demo müşteri kullanıcıları yok)
    default_pw_hash = hash_password("123456")
    now_ts = utc_now()
    u_ag1 = User(
        full_name="Selim Karahan",
        email="selim@baskentvizyon.com.tr",
        password_hash=default_pw_hash,
        phone="0532 411 22 33",
        role="AGENT",
        agency_id=ag_ank.id,
        is_email_verified=True,
        kvkk_accepted=True,
        kvkk_accepted_at=now_ts,
    )
    u_ag2 = User(
        full_name="Ayşe Demirci",
        email="ayse@bogaziciprestij.com.tr",
        password_hash=default_pw_hash,
        phone="0544 355 40 50",
        role="AGENT",
        agency_id=ag_ist.id,
        is_email_verified=True,
        kvkk_accepted=True,
        kvkk_accepted_at=now_ts,
    )
    u_ag3 = User(
        full_name="Kerem Aksoy",
        email="kerem@egekiyi.com.tr",
        password_hash=default_pw_hash,
        phone="0532 640 35 10",
        role="AGENT",
        agency_id=ag_izm.id,
        is_email_verified=True,
        kvkk_accepted=True,
        kvkk_accepted_at=now_ts,
    )
    # 2b. Ofislerin Standart Danışman Hesapları (Şifre: 123456 — bcrypt hashli)
    advisor_users = [
        User(
            full_name="Aysun Malbora",
            email="aysun@baskentvizyon.com.tr",
            password_hash=default_pw_hash,
            phone="0533 618 44 19",
            role="AGENT",
            agency_id=ag_ank.id,
            is_email_verified=True,
            kvkk_accepted=True,
            kvkk_accepted_at=now_ts,
        ),
        User(
            full_name="Bektaş Aras",
            email="bektas@baskentvizyon.com.tr",
            password_hash=default_pw_hash,
            phone="0542 309 71 82",
            role="AGENT",
            agency_id=ag_ank.id,
            is_email_verified=True,
            kvkk_accepted=True,
            kvkk_accepted_at=now_ts,
        ),
        User(
            full_name="Elif Sarıoğlu",
            email="elif@baskentvizyon.com.tr",
            password_hash=default_pw_hash,
            phone="0530 842 15 60",
            role="AGENT",
            agency_id=ag_ank.id,
            is_email_verified=True,
            kvkk_accepted=True,
            kvkk_accepted_at=now_ts,
        ),
        User(
            full_name="Murat Soylu",
            email="murat@bogaziciprestij.com.tr",
            password_hash=default_pw_hash,
            phone="0532 780 90 12",
            role="AGENT",
            agency_id=ag_ist.id,
            is_email_verified=True,
            kvkk_accepted=True,
            kvkk_accepted_at=now_ts,
        ),
        User(
            full_name="Bülent Karaaslan",
            email="bulent@bogaziciprestij.com.tr",
            password_hash=default_pw_hash,
            phone="0544 215 63 40",
            role="AGENT",
            agency_id=ag_ist.id,
            is_email_verified=True,
            kvkk_accepted=True,
            kvkk_accepted_at=now_ts,
        ),
        User(
            full_name="Deniz Yılmazer",
            email="deniz@egekiyi.com.tr",
            password_hash=default_pw_hash,
            phone="0535 412 35 88",
            role="AGENT",
            agency_id=ag_izm.id,
            is_email_verified=True,
            kvkk_accepted=True,
            kvkk_accepted_at=now_ts,
        ),
    ]
    db.add_all([u_ag1, u_ag2, u_ag3, *advisor_users])

    # 3. İlanların Zorunlu Mülk Sahibi (BR-03 FK) Kayıtları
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

    # 4. 18 Adet Dengeli ve Gerçek Kara Koordinatlı Gayrimenkul İlanı (Ekonomik / Orta / Lüks)
    listings = [
        # --- ANKARA (Ekonomik -> Orta -> Lüks) ---
        Property(
            agency_id=ag_ank.id,
            owner_customer_id=owner_ank.id,
            advisor_name="Elif Sarıoğlu",
            title="Mamak Akdere'de Toplu Taşıma Önü Masrafsız 2+1 Kiralık Daire",
            listing_type="KIRALIK",
            property_type="DAIRE",
            gross_sqm=88,
            net_sqm=76,
            room_count="2+1",
            floor_number=2,
            building_floors=4,
            heating_type="DOGALGAZ_KOMBI",
            price=14500,
            city="Ankara",
            district="Mamak",
            neighborhood="Akdere Mah.",
            address_detail="Mehmet Ali Altun Cad. No:32/6 Mamak/Ankara",
            agent_description="Ekonomik bütçeli aile ve çalışanlar için bakımlı, kombili ve güney cephe aydınlık 2+1 daire.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=11,
            image_url="https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=900",
        ),
        Property(
            agency_id=ag_ank.id,
            owner_customer_id=owner_ank.id,
            advisor_name="Aysun Malbora",
            title="Keçiören Etlik Şehir Hastanesi Yakını 3+1 Ekonomik Satılık Daire",
            listing_type="SATILIK",
            property_type="DAIRE",
            gross_sqm=115,
            net_sqm=102,
            room_count="3+1",
            floor_number=3,
            building_floors=5,
            heating_type="DOGALGAZ_KOMBI",
            price=2450000,
            city="Ankara",
            district="Keçiören",
            neighborhood="Etlik Mah.",
            address_detail="Halil Sezai Erkut Cad. No:18/8 Keçiören/Ankara",
            agent_description="Hastane ve ana caddeye yürüme mesafesinde, krediye uygun, bakımlı aile dairesi.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=9,
            image_url="https://images.unsplash.com/photo-1484154218962-a197022b5858?w=900",
        ),
        Property(
            agency_id=ag_ank.id,
            owner_customer_id=owner_ank.id,
            advisor_name="Bektaş Aras",
            title="Etimesgut Eryaman Göksu'da Site İçi 2+1 Yatırımlık Satılık Daire",
            listing_type="SATILIK",
            property_type="DAIRE",
            gross_sqm=96,
            net_sqm=84,
            room_count="2+1",
            floor_number=4,
            building_floors=10,
            heating_type="DOGALGAZ_KOMBI",
            price=3290000,
            city="Ankara",
            district="Etimesgut",
            neighborhood="Göksu Mah.",
            address_detail="Göksu Parkı Yanı 142. Sok. No:9/14 Etimesgut/Ankara",
            agent_description="Metro ve AVM yakınında, kapalı otoparklı ve düzenli kira getirili ara kat daire.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=6,
            image_url="https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=900",
        ),
        Property(
            agency_id=ag_ank.id,
            owner_customer_id=owner_ank.id,
            advisor_name="Selim Karahan",
            title="Çankaya Ayrancı'da Metroya Yakın Güneş Gören 3+1 Kiralık Daire",
            listing_type="KIRALIK",
            property_type="DAIRE",
            gross_sqm=135,
            net_sqm=120,
            room_count="3+1",
            floor_number=3,
            building_floors=5,
            heating_type="DOGALGAZ_KOMBI",
            price=26500,
            city="Ankara",
            district="Çankaya",
            neighborhood="Ayrancı Mah.",
            address_detail="Hoşdere Cad. Güvenlik Sok. No:14/7 Çankaya/Ankara",
            agent_description="Güney-doğu cepheli, geniş cam balkonlu, parklara ve toplu taşımaya yakın bakımlı aile dairesi.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=7,
            image_url="https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=900",
        ),
        Property(
            agency_id=ag_ank.id,
            owner_customer_id=owner_ank.id,
            advisor_name="Aysun Malbora",
            title="Çankaya Alacaatlı'da Güvenlikli Site İçi 4+1 Satılık Daire",
            listing_type="SATILIK",
            property_type="DAIRE",
            gross_sqm=192,
            net_sqm=170,
            room_count="4+1",
            floor_number=6,
            building_floors=12,
            heating_type="YERDEN_ISITMA",
            price=8250000,
            city="Ankara",
            district="Çankaya",
            neighborhood="Alacaatlı Mah.",
            address_detail="Alacaatlı Cad. Park Konutları B Blok No:24 Çankaya/Ankara",
            agent_description="Yerden ısıtmalı, kapalı havuzlu, 7/24 güvenlikli ve çift otoparklı geniş 4+1 aile konutu.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=3,
            image_url="https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?w=900",
        ),
        Property(
            agency_id=ag_ank.id,
            owner_customer_id=owner_ank.id,
            advisor_name="Selim Karahan",
            title="Gölbaşı İncek Bulvarı Yakını Bahçeli 5+1 Müstakil Satılık Villa",
            listing_type="SATILIK",
            property_type="VILLA",
            gross_sqm=340,
            net_sqm=295,
            room_count="5+1",
            floor_number=1,
            building_floors=3,
            heating_type="YERDEN_ISITMA",
            price=18500000,
            city="Ankara",
            district="Gölbaşı",
            neighborhood="İncek Mah.",
            address_detail="İncek Bulvarı Doğa Villaları No:12 Gölbaşı/Ankara",
            agent_description="500 m² müstakil bahçeli, şömineli ve kış bahçeli sıfır ayarında modern villa.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=2,
            image_url="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=900",
        ),
        Property(
            agency_id=ag_ank.id,
            owner_customer_id=owner_ank.id,
            advisor_name="Bektaş Aras",
            title="Söğütözü Plazalar Bölgesinde Kurumsal Kiralık 2+1 Ofis Katı",
            listing_type="KIRALIK",
            property_type="ISYERI",
            gross_sqm=145,
            net_sqm=128,
            room_count="2+1",
            floor_number=8,
            building_floors=18,
            heating_type="MERKEZI",
            price=49000,
            city="Ankara",
            district="Çankaya",
            neighborhood="Söğütözü Mah.",
            address_detail="Eskişehir Yolu Armada Yanı İş Merkezi Kat:8 Çankaya/Ankara",
            agent_description="Metro çıkışında, jeneratörlü ve toplantı odası hazır A+ kurumsal ofis.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=5,
            image_url="https://images.unsplash.com/photo-1497366216548-37526070297c?w=900",
        ),

        # --- İSTANBUL (Ekonomik -> Orta -> Lüks) ---
        Property(
            agency_id=ag_ist.id,
            owner_customer_id=owner_ist.id,
            advisor_name="Murat Soylu",
            title="Pendik Yenişehir'de Sabiha Gökçen Yakını 2+1 Kiralık Daire",
            listing_type="KIRALIK",
            property_type="DAIRE",
            gross_sqm=92,
            net_sqm=80,
            room_count="2+1",
            floor_number=3,
            building_floors=7,
            heating_type="DOGALGAZ_KOMBI",
            price=19500,
            city="İstanbul",
            district="Pendik",
            neighborhood="Yenişehir Mah.",
            address_detail="Osmanlı Bulvarı No:28/9 Pendik/İstanbul",
            agent_description="Teknopark ve havalimanına 5 dakika mesafede, balkonlu ve asansörlü 2+1 daire.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=5,
            image_url="https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=900",
        ),
        Property(
            agency_id=ag_ist.id,
            owner_customer_id=owner_ist.id,
            advisor_name="Murat Soylu",
            title="Kağıthane Merkez'de Metroya Yürüme Mesafesinde 2+1 Satılık Daire",
            listing_type="SATILIK",
            property_type="DAIRE",
            gross_sqm=98,
            net_sqm=85,
            room_count="2+1",
            floor_number=4,
            building_floors=8,
            heating_type="DOGALGAZ_KOMBI",
            price=4350000,
            city="İstanbul",
            district="Kağıthane",
            neighborhood="Merkez Mah.",
            address_detail="Cendere Cad. Yanı 14. Sok. No:5/11 Kağıthane/İstanbul",
            agent_description="M7 metro istasyonuna 4 dakika yürüyüş mesafesinde, krediye uygun yeni bina ara kat daire.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=3,
            image_url="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=900",
        ),
        Property(
            agency_id=ag_ist.id,
            owner_customer_id=owner_ist.id,
            advisor_name="Bülent Karaaslan",
            title="Üsküdar Acıbadem'de Metro ve Metrobüse Yakın 2+1 Kiralık Daire",
            listing_type="KIRALIK",
            property_type="DAIRE",
            gross_sqm=102,
            net_sqm=89,
            room_count="2+1",
            floor_number=2,
            building_floors=5,
            heating_type="DOGALGAZ_KOMBI",
            price=34000,
            city="İstanbul",
            district="Üsküdar",
            neighborhood="Acıbadem Mah.",
            address_detail="Acıbadem Cad. Çeçen Sok. No:19/4 Üsküdar/İstanbul",
            agent_description="Alışveriş merkezine ve metroya yakın, ankastre mutfaklı aydınlık ara kat.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=6,
            image_url="https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=900",
        ),
        Property(
            agency_id=ag_ist.id,
            owner_customer_id=owner_ist.id,
            advisor_name="Ayşe Demirci",
            title="Kadıköy Suadiye'de Bağdat Caddesi Yakını 3+1 Satılık Daire",
            listing_type="SATILIK",
            property_type="DAIRE",
            gross_sqm=150,
            net_sqm=132,
            room_count="3+1",
            floor_number=5,
            building_floors=9,
            heating_type="DOGALGAZ_KOMBI",
            price=14900000,
            city="İstanbul",
            district="Kadıköy",
            neighborhood="Suadiye Mah.",
            address_detail="Plaj Yolu Sok. No:19/10 Kadıköy/İstanbul",
            agent_description="Deprem yönetmeliğine uygun yeni binada kapalı otoparklı prestijli 3+1.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=2,
            image_url="https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=900",
        ),
        Property(
            agency_id=ag_ist.id,
            owner_customer_id=owner_ist.id,
            advisor_name="Ayşe Demirci",
            title="Beşiktaş Etiler'de Site İçi Teraslı 3+1 Kiralık Daire",
            listing_type="KIRALIK",
            property_type="DAIRE",
            gross_sqm=148,
            net_sqm=130,
            room_count="3+1",
            floor_number=3,
            building_floors=5,
            heating_type="MERKEZI",
            price=58000,
            city="İstanbul",
            district="Beşiktaş",
            neighborhood="Etiler Mah.",
            address_detail="Nisbetiye Cad. Tepecik Yolu No:22 Beşiktaş/İstanbul",
            agent_description="Yeşil alan içinde sakin konumlu, metroya yürüme mesafesinde ferah daire.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=8,
            image_url="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900",
        ),
        Property(
            agency_id=ag_ist.id,
            owner_customer_id=owner_ist.id,
            advisor_name="Bülent Karaaslan",
            title="Ataşehir Finans Merkezi Yanı Kurumsal Kiralık Plaza Ofisi",
            listing_type="KIRALIK",
            property_type="ISYERI",
            gross_sqm=185,
            net_sqm=162,
            room_count="3+1",
            floor_number=14,
            building_floors=28,
            heating_type="YERDEN_ISITMA",
            price=74000,
            city="İstanbul",
            district="Ataşehir",
            neighborhood="Barbaros Mah.",
            address_detail="Mor Sümbül Sok. Plaza No:11 Kat:14 Ataşehir/İstanbul",
            agent_description="Yüksek hızlı fiber altyapılı, kapalı otoparklı hazır kurumsal plaza katı.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=4,
            image_url="https://images.unsplash.com/photo-1497366216548-37526070297c?w=900",
        ),
        Property(
            agency_id=ag_ist.id,
            owner_customer_id=owner_ist.id,
            advisor_name="Ayşe Demirci",
            title="Sarıyer Zekeriyaköy'de Havuzlu Müstakil 5+1 Satılık Villa",
            listing_type="SATILIK",
            property_type="VILLA",
            gross_sqm=365,
            net_sqm=315,
            room_count="5+1",
            floor_number=1,
            building_floors=3,
            heating_type="YERDEN_ISITMA",
            price=24500000,
            city="İstanbul",
            district="Sarıyer",
            neighborhood="Zekeriyaköy Mah.",
            address_detail="Kilyos Cad. Orman Konakları No:7 Sarıyer/İstanbul",
            agent_description="Özel yüzme havuzlu, geniş bahçeli ve orman manzaralı müstakil villa.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=3,
            image_url="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=900",
        ),

        # --- İZMİR & ANTALYA (Ekonomik -> Orta -> Lüks) ---
        Property(
            agency_id=ag_izm.id,
            owner_customer_id=owner_izm.id,
            advisor_name="Deniz Yılmazer",
            title="Buca Şirinyer'de İzban Durağı Yakını 2+1 Öğrenciye Kiralık Daire",
            listing_type="KIRALIK",
            property_type="DAIRE",
            gross_sqm=85,
            net_sqm=75,
            room_count="2+1",
            floor_number=2,
            building_floors=4,
            heating_type="DOGALGAZ_KOMBI",
            price=16000,
            city="İzmir",
            district="Buca",
            neighborhood="Şirinyer Mah.",
            address_detail="Menderes Cad. 214. Sok. No:12/4 Buca/İzmir",
            agent_description="Üniversite ve İzban hattına 5 dakika mesafede ekonomik ve temiz 2+1 daire.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=10,
            image_url="https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=900",
        ),
        Property(
            agency_id=ag_izm.id,
            owner_customer_id=owner_izm.id,
            advisor_name="Kerem Aksoy",
            title="Bornova Özkanlar'da Metroya Yakın 2+1 Kiralık Daire",
            listing_type="KIRALIK",
            property_type="DAIRE",
            gross_sqm=105,
            net_sqm=92,
            room_count="2+1",
            floor_number=3,
            building_floors=6,
            heating_type="KLIMA",
            price=23500,
            city="İzmir",
            district="Bornova",
            neighborhood="Özkanlar Mah.",
            address_detail="Mustafa Kemal Cad. No:44/8 Bornova/İzmir",
            agent_description="Park ve metroya yürüme mesafesinde, klimalı ve ankastre mutfaklı modern 2+1.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=5,
            image_url="https://images.unsplash.com/photo-1484154218962-a197022b5858?w=900",
        ),
        Property(
            agency_id=ag_izm.id,
            owner_customer_id=owner_izm.id,
            advisor_name="Kerem Aksoy",
            title="Karşıyaka Bostanlı'da Tramvaya Yakın 3+1 Satılık Daire",
            listing_type="SATILIK",
            property_type="DAIRE",
            gross_sqm=155,
            net_sqm=138,
            room_count="3+1",
            floor_number=4,
            building_floors=7,
            heating_type="DOGALGAZ_KOMBI",
            price=8950000,
            city="İzmir",
            district="Karşıyaka",
            neighborhood="Bostanlı Mah.",
            address_detail="Cemal Gürsel Cad. Arka Paralel 1785 Sok. No:11 Karşıyaka/İzmir",
            agent_description="Bostanlı çarşısına 2 sokak mesafede, çift cepheli ve krediye uygun 3+1.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=4,
            image_url="https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=900",
        ),
        Property(
            agency_id=ag_izm.id,
            owner_customer_id=owner_izm.id,
            advisor_name="Deniz Yılmazer",
            title="Çeşme Alaçatı Köy İçinde Taş Mimari 4+1 Havuzlu Satılık Villa",
            listing_type="SATILIK",
            property_type="VILLA",
            gross_sqm=235,
            net_sqm=205,
            room_count="4+1",
            floor_number=1,
            building_floors=2,
            heating_type="YERDEN_ISITMA",
            price=19500000,
            city="İzmir",
            district="Çeşme",
            neighborhood="Alaçatı Mah.",
            address_detail="Kemalpaşa Cad. Yanı 12055 Sok. No:4 Çeşme/İzmir",
            agent_description="Yaz-kış yaşamaya uygun yerden ısıtmalı, taş cepheli ve özel havuzlu müstakil villa.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=2,
            image_url="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900",
        ),
        Property(
            agency_id=ag_izm.id,
            owner_customer_id=owner_izm.id,
            advisor_name="Deniz Yılmazer",
            title="Antalya Konyaaltı Hurma'da Havuzlu Sitede 2+1 Satılık Daire",
            listing_type="SATILIK",
            property_type="DAIRE",
            gross_sqm=110,
            net_sqm=96,
            room_count="2+1",
            floor_number=2,
            building_floors=5,
            heating_type="KLIMA",
            price=5150000,
            city="Antalya",
            district="Konyaaltı",
            neighborhood="Hurma Mah.",
            address_detail="Boğaçayı Cad. Akdeniz Park Sitesi No:14 Konyaaltı/Antalya",
            agent_description="Konyaaltı sahiline bisiklet mesafesinde, güvenlikli ve havuzlu sitede 2+1 daire.",
            status="AKTIF",
            is_owner_id_verified=True,
            building_age=3,
            image_url="https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=900",
        ),
    ]
    db.add_all(listings)
    db.commit()

    return {
        "seeded": True,
        "message": "Temiz veritabanı kuruldu: 3 emlak ofisi ve her segmentten 19 gerçekçi ilan yüklendi.",
    }


if __name__ == "__main__":
    force = "--reset" in sys.argv
    result = init_db_and_seed(force_reset=force)
    print(result["message"])
