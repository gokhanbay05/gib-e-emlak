from sqlalchemy.orm import Session

from app.models import Agency, Customer, Property


def _ankara_specs(agency_id: int, owner_id: int) -> list[dict]:
    return [
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Elif Sarıoğlu",
            "title": "Mamak Akdere'de Toplu Taşıma Önü Masrafsız 2+1 Kiralık Daire",
            "listing_type": "KIRALIK", "property_type": "DAIRE", "gross_sqm": 88, "net_sqm": 76,
            "room_count": "2+1", "floor_number": 2, "building_floors": 4, "heating_type": "DOGALGAZ_KOMBI",
            "price": 14500, "city": "Ankara", "district": "Mamak", "neighborhood": "Akdere Mah.",
            "address_detail": "Mehmet Ali Altun Cad. No:32/6 Mamak/Ankara",
            "agent_description": "Ekonomik bütçeli aile ve çalışanlar için bakımlı, kombili ve güney cephe aydınlık 2+1 daire.",
            "building_age": 11, "image_url": "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Aysun Malbora",
            "title": "Keçiören Etlik Şehir Hastanesi Yakını 3+1 Ekonomik Satılık Daire",
            "listing_type": "SATILIK", "property_type": "DAIRE", "gross_sqm": 115, "net_sqm": 102,
            "room_count": "3+1", "floor_number": 3, "building_floors": 5, "heating_type": "DOGALGAZ_KOMBI",
            "price": 2450000, "city": "Ankara", "district": "Keçiören", "neighborhood": "Etlik Mah.",
            "address_detail": "Halil Sezai Erkut Cad. No:18/8 Keçiören/Ankara",
            "agent_description": "Hastane ve ana caddeye yürüme mesafesinde, krediye uygun, bakımlı aile dairesi.",
            "building_age": 9, "image_url": "https://images.unsplash.com/photo-1484154218962-a197022b5858?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Bektaş Aras",
            "title": "Etimesgut Eryaman Göksu'da Site İçi 2+1 Yatırımlık Satılık Daire",
            "listing_type": "SATILIK", "property_type": "DAIRE", "gross_sqm": 96, "net_sqm": 84,
            "room_count": "2+1", "floor_number": 4, "building_floors": 10, "heating_type": "DOGALGAZ_KOMBI",
            "price": 3290000, "city": "Ankara", "district": "Etimesgut", "neighborhood": "Göksu Mah.",
            "address_detail": "Göksu Parkı Yanı 142. Sok. No:9/14 Etimesgut/Ankara",
            "agent_description": "Metro ve AVM yakınında, kapalı otoparklı ve düzenli kira getirili ara kat daire.",
            "building_age": 6, "image_url": "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Selim Karahan",
            "title": "Çankaya Ayrancı'da Metroya Yakın Güneş Gören 3+1 Kiralık Daire",
            "listing_type": "KIRALIK", "property_type": "DAIRE", "gross_sqm": 135, "net_sqm": 120,
            "room_count": "3+1", "floor_number": 3, "building_floors": 5, "heating_type": "DOGALGAZ_KOMBI",
            "price": 26500, "city": "Ankara", "district": "Çankaya", "neighborhood": "Ayrancı Mah.",
            "address_detail": "Hoşdere Cad. Güvenlik Sok. No:14/7 Çankaya/Ankara",
            "agent_description": "Güney-doğu cepheli, geniş cam balkonlu, parklara ve toplu taşımaya yakın bakımlı aile dairesi.",
            "building_age": 7, "image_url": "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Aysun Malbora",
            "title": "Çankaya Alacaatlı'da Güvenlikli Site İçi 4+1 Satılık Daire",
            "listing_type": "SATILIK", "property_type": "DAIRE", "gross_sqm": 192, "net_sqm": 170,
            "room_count": "4+1", "floor_number": 6, "building_floors": 12, "heating_type": "YERDEN_ISITMA",
            "price": 8250000, "city": "Ankara", "district": "Çankaya", "neighborhood": "Alacaatlı Mah.",
            "address_detail": "Alacaatlı Cad. Park Konutları B Blok No:24 Çankaya/Ankara",
            "agent_description": "Yerden ısıtmalı, kapalı havuzlu, 7/24 güvenlikli ve çift otoparklı geniş 4+1 aile konutu.",
            "building_age": 3, "image_url": "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Selim Karahan",
            "title": "Gölbaşı İncek Bulvarı Yakını Bahçeli 5+1 Müstakil Satılık Villa",
            "listing_type": "SATILIK", "property_type": "VILLA", "gross_sqm": 340, "net_sqm": 295,
            "room_count": "5+1", "floor_number": 1, "building_floors": 3, "heating_type": "YERDEN_ISITMA",
            "price": 18500000, "city": "Ankara", "district": "Gölbaşı", "neighborhood": "İncek Mah.",
            "address_detail": "İncek Bulvarı Doğa Villaları No:12 Gölbaşı/Ankara",
            "agent_description": "500 m² müstakil bahçeli, şömineli ve kış bahçeli sıfır ayarında modern villa.",
            "building_age": 2, "image_url": "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Bektaş Aras",
            "title": "Söğütözü Plazalar Bölgesinde Kurumsal Kiralık 2+1 Ofis Katı",
            "listing_type": "KIRALIK", "property_type": "ISYERI", "gross_sqm": 145, "net_sqm": 128,
            "room_count": "2+1", "floor_number": 8, "building_floors": 18, "heating_type": "MERKEZI",
            "price": 49000, "city": "Ankara", "district": "Çankaya", "neighborhood": "Söğütözü Mah.",
            "address_detail": "Eskişehir Yolu Armada Yanı İş Merkezi Kat:8 Çankaya/Ankara",
            "agent_description": "Metro çıkışında, jeneratörlü ve toplantı odası hazır A+ kurumsal ofis.",
            "building_age": 5, "image_url": "https://images.unsplash.com/photo-1497366216548-37526070297c?w=900",
        },
    ]


def _istanbul_specs(agency_id: int, owner_id: int) -> list[dict]:
    return [
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Murat Soylu",
            "title": "Pendik Yenişehir'de Sabiha Gökçen Yakını 2+1 Kiralık Daire",
            "listing_type": "KIRALIK", "property_type": "DAIRE", "gross_sqm": 92, "net_sqm": 80,
            "room_count": "2+1", "floor_number": 3, "building_floors": 7, "heating_type": "DOGALGAZ_KOMBI",
            "price": 19500, "city": "İstanbul", "district": "Pendik", "neighborhood": "Yenişehir Mah.",
            "address_detail": "Osmanlı Bulvarı No:28/9 Pendik/İstanbul",
            "agent_description": "Teknopark ve havalimanına 5 dakika mesafede, balkonlu ve asansörlü 2+1 daire.",
            "building_age": 5, "image_url": "https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Murat Soylu",
            "title": "Kağıthane Merkez'de Metroya Yürüme Mesafesinde 2+1 Satılık Daire",
            "listing_type": "SATILIK", "property_type": "DAIRE", "gross_sqm": 98, "net_sqm": 85,
            "room_count": "2+1", "floor_number": 4, "building_floors": 8, "heating_type": "DOGALGAZ_KOMBI",
            "price": 4350000, "city": "İstanbul", "district": "Kağıthane", "neighborhood": "Merkez Mah.",
            "address_detail": "Cendere Cad. Yanı 14. Sok. No:5/11 Kağıthane/İstanbul",
            "agent_description": "M7 metro istasyonuna 4 dakika yürüyüş mesafesinde, krediye uygun yeni bina ara kat daire.",
            "building_age": 3, "image_url": "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Bülent Karaaslan",
            "title": "Üsküdar Acıbadem'de Metro ve Metrobüse Yakın 2+1 Kiralık Daire",
            "listing_type": "KIRALIK", "property_type": "DAIRE", "gross_sqm": 102, "net_sqm": 89,
            "room_count": "2+1", "floor_number": 2, "building_floors": 5, "heating_type": "DOGALGAZ_KOMBI",
            "price": 34000, "city": "İstanbul", "district": "Üsküdar", "neighborhood": "Acıbadem Mah.",
            "address_detail": "Acıbadem Cad. Çeçen Sok. No:19/4 Üsküdar/İstanbul",
            "agent_description": "Alışveriş merkezine ve metroya yakın, ankastre mutfaklı aydınlık ara kat.",
            "building_age": 6, "image_url": "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Ayşe Demirci",
            "title": "Kadıköy Suadiye'de Bağdat Caddesi Yakını 3+1 Satılık Daire",
            "listing_type": "SATILIK", "property_type": "DAIRE", "gross_sqm": 150, "net_sqm": 132,
            "room_count": "3+1", "floor_number": 5, "building_floors": 9, "heating_type": "DOGALGAZ_KOMBI",
            "price": 14900000, "city": "İstanbul", "district": "Kadıköy", "neighborhood": "Suadiye Mah.",
            "address_detail": "Plaj Yolu Sok. No:19/10 Kadıköy/İstanbul",
            "agent_description": "Deprem yönetmeliğine uygun yeni binada kapalı otoparklı prestijli 3+1.",
            "building_age": 2, "image_url": "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Ayşe Demirci",
            "title": "Beşiktaş Etiler'de Site İçi Teraslı 3+1 Kiralık Daire",
            "listing_type": "KIRALIK", "property_type": "DAIRE", "gross_sqm": 148, "net_sqm": 130,
            "room_count": "3+1", "floor_number": 3, "building_floors": 5, "heating_type": "MERKEZI",
            "price": 58000, "city": "İstanbul", "district": "Beşiktaş", "neighborhood": "Etiler Mah.",
            "address_detail": "Nisbetiye Cad. Tepecik Yolu No:22 Beşiktaş/İstanbul",
            "agent_description": "Yeşil alan içinde sakin konumlu, metroya yürüme mesafesinde ferah daire.",
            "building_age": 8, "image_url": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Bülent Karaaslan",
            "title": "Ataşehir Finans Merkezi Yanı Kurumsal Kiralık Plaza Ofisi",
            "listing_type": "KIRALIK", "property_type": "ISYERI", "gross_sqm": 185, "net_sqm": 162,
            "room_count": "3+1", "floor_number": 14, "building_floors": 28, "heating_type": "YERDEN_ISITMA",
            "price": 74000, "city": "İstanbul", "district": "Ataşehir", "neighborhood": "Barbaros Mah.",
            "address_detail": "Mor Sümbül Sok. Plaza No:11 Kat:14 Ataşehir/İstanbul",
            "agent_description": "Yüksek hızlı fiber altyapılı, kapalı otoparklı hazır kurumsal plaza katı.",
            "building_age": 4, "image_url": "https://images.unsplash.com/photo-1497366216548-37526070297c?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Ayşe Demirci",
            "title": "Sarıyer Zekeriyaköy'de Havuzlu Müstakil 5+1 Satılık Villa",
            "listing_type": "SATILIK", "property_type": "VILLA", "gross_sqm": 365, "net_sqm": 315,
            "room_count": "5+1", "floor_number": 1, "building_floors": 3, "heating_type": "YERDEN_ISITMA",
            "price": 24500000, "city": "İstanbul", "district": "Sarıyer", "neighborhood": "Zekeriyaköy Mah.",
            "address_detail": "Kilyos Cad. Orman Konakları No:7 Sarıyer/İstanbul",
            "agent_description": "Özel yüzme havuzlu, geniş bahçeli ve orman manzaralı müstakil villa.",
            "building_age": 3, "image_url": "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=900",
        },
    ]


def _izmir_antalya_specs(agency_id: int, owner_id: int) -> list[dict]:
    return [
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Deniz Yılmazer",
            "title": "Buca Şirinyer'de İzban Durağı Yakını 2+1 Öğrenciye Kiralık Daire",
            "listing_type": "KIRALIK", "property_type": "DAIRE", "gross_sqm": 85, "net_sqm": 75,
            "room_count": "2+1", "floor_number": 2, "building_floors": 4, "heating_type": "DOGALGAZ_KOMBI",
            "price": 16000, "city": "İzmir", "district": "Buca", "neighborhood": "Şirinyer Mah.",
            "address_detail": "Menderes Cad. 214. Sok. No:12/4 Buca/İzmir",
            "agent_description": "Üniversite ve İzban hattına 5 dakika mesafede ekonomik ve temiz 2+1 daire.",
            "building_age": 10, "image_url": "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Kerem Aksoy",
            "title": "Bornova Özkanlar'da Metroya Yakın 2+1 Kiralık Daire",
            "listing_type": "KIRALIK", "property_type": "DAIRE", "gross_sqm": 105, "net_sqm": 92,
            "room_count": "2+1", "floor_number": 3, "building_floors": 6, "heating_type": "KLIMA",
            "price": 23500, "city": "İzmir", "district": "Bornova", "neighborhood": "Özkanlar Mah.",
            "address_detail": "Mustafa Kemal Cad. No:44/8 Bornova/İzmir",
            "agent_description": "Park ve metroya yürüme mesafesinde, klimalı ve ankastre mutfaklı modern 2+1.",
            "building_age": 5, "image_url": "https://images.unsplash.com/photo-1484154218962-a197022b5858?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Kerem Aksoy",
            "title": "Karşıyaka Bostanlı'da Tramvaya Yakın 3+1 Satılık Daire",
            "listing_type": "SATILIK", "property_type": "DAIRE", "gross_sqm": 155, "net_sqm": 138,
            "room_count": "3+1", "floor_number": 4, "building_floors": 7, "heating_type": "DOGALGAZ_KOMBI",
            "price": 8950000, "city": "İzmir", "district": "Karşıyaka", "neighborhood": "Bostanlı Mah.",
            "address_detail": "Cemal Gürsel Cad. Arka Paralel 1785 Sok. No:11 Karşıyaka/İzmir",
            "agent_description": "Bostanlı çarşısına 2 sokak mesafede, çift cepheli ve krediye uygun 3+1.",
            "building_age": 4, "image_url": "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Deniz Yılmazer",
            "title": "Çeşme Alaçatı Köy İçinde Taş Mimari 4+1 Havuzlu Satılık Villa",
            "listing_type": "SATILIK", "property_type": "VILLA", "gross_sqm": 235, "net_sqm": 205,
            "room_count": "4+1", "floor_number": 1, "building_floors": 2, "heating_type": "YERDEN_ISITMA",
            "price": 19500000, "city": "İzmir", "district": "Çeşme", "neighborhood": "Alaçatı Mah.",
            "address_detail": "Kemalpaşa Cad. Yanı 12055 Sok. No:4 Çeşme/İzmir",
            "agent_description": "Yaz-kış yaşamaya uygun yerden ısıtmalı, taş cepheli ve özel havuzlu müstakil villa.",
            "building_age": 2, "image_url": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900",
        },
        {
            "agency_id": agency_id, "owner_customer_id": owner_id, "advisor_name": "Deniz Yılmazer",
            "title": "Antalya Konyaaltı Hurma'da Havuzlu Sitede 2+1 Satılık Daire",
            "listing_type": "SATILIK", "property_type": "DAIRE", "gross_sqm": 110, "net_sqm": 96,
            "room_count": "2+1", "floor_number": 2, "building_floors": 5, "heating_type": "KLIMA",
            "price": 5150000, "city": "Antalya", "district": "Konyaaltı", "neighborhood": "Hurma Mah.",
            "address_detail": "Boğaçayı Cad. Akdeniz Park Sitesi No:14 Konyaaltı/Antalya",
            "agent_description": "Konyaaltı sahiline bisiklet mesafesinde, güvenlikli ve havuzlu sitede 2+1 daire.",
            "building_age": 3, "image_url": "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=900",
        },
    ]


def seed_properties(
    db: Session,
    ag_ank: Agency,
    ag_ist: Agency,
    ag_izm: Agency,
    owner_ank: Customer,
    owner_ist: Customer,
    owner_izm: Customer,
) -> list[Property]:
    """Ankara, İstanbul, İzmir ve Antalya portföyündeki 19 ilanı veritabanına ekler."""
    all_specs = (
        _ankara_specs(ag_ank.id, owner_ank.id)
        + _istanbul_specs(ag_ist.id, owner_ist.id)
        + _izmir_antalya_specs(ag_izm.id, owner_izm.id)
    )
    listings = [
        Property(**spec, status="AKTIF", is_owner_id_verified=True)
        for spec in all_specs
    ]
    db.add_all(listings)
    return listings
