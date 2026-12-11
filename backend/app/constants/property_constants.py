VALID_LISTING_TYPES = {"SATILIK", "KIRALIK"}
VALID_PROPERTY_TYPES = {"DAIRE", "MUSTAKIL", "VILLA", "ISYERI", "ARSA"}
VALID_ROOM_COUNTS = {"1+0", "1+1", "2+1", "3+1", "4+1", "5+1"}
VALID_HEATING_TYPES = {
    "DOGALGAZ_KOMBI",
    "MERKEZI",
    "YERDEN_ISITMA",
    "KLIMA",
    "SOBA",
}
VALID_STATUSES = {"TASLAK", "AKTIF", "SATILDI", "KIRALANDI", "PASIF"}

STATUS_LABELS = {
    "TASLAK": "Taslak",
    "AKTIF": "Aktif",
    "SATILDI": "Satıldı",
    "KIRALANDI": "Kiralandı",
    "PASIF": "Pasif",
}

LISTING_LABELS = {
    "SATILIK": "Satılık",
    "KIRALIK": "Kiralık",
}

PROPERTY_TYPE_LABELS = {
    "DAIRE": "Daire",
    "MUSTAKIL": "Müstakil Ev",
    "VILLA": "Villa",
    "ISYERI": "İşyeri",
    "ARSA": "Arsa",
}

HEATING_LABELS = {
    "DOGALGAZ_KOMBI": "Doğalgaz Kombi",
    "MERKEZI": "Merkezi Sistem",
    "YERDEN_ISITMA": "Yerden Isıtma",
    "KLIMA": "Klima",
    "SOBA": "Soba",
}

CUSTOMER_TYPE_LABELS = {
    "ALICI": "Alıcı",
    "SATICI": "Satıcı",
    "KIRALAYAN": "Kiralık Mülk Sahibi",
    "KIRACI": "Kiracı",
}

GALLERY_PHOTO_POOL = [
    "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=900",
    "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=900",
    "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=900",
    "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=900",
    "https://images.unsplash.com/photo-1497366216548-37526070297c?w=900",
    "https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=900",
    "https://images.unsplash.com/photo-1484154218962-a197022b5858?w=900",
    "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=900",
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900",
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=900",
    "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?w=900",
    "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=900",
]

# Türkiye'de tüm mahalleler için doğrulanmış kara içi koordinatları (Göl/deniz taşmasını önler)
NEIGHBORHOOD_COORDS: dict[str, tuple[float, float]] = {
    "Ayrancı Mah.": (39.9006, 32.8518),
    "Bahçelievler Mah.": (39.9212, 32.8208),
    "Alacaatlı Mah.": (39.8742, 32.6815),
    "İncek Mah.": (39.8185, 32.7082),
    "Söğütözü Mah.": (39.9114, 32.8112),
    "Çukurambar Mah.": (39.9032, 32.8124),
    "Beytepe Mah.": (39.8655, 32.7315),
    "Yıldız Mah.": (39.8832, 32.8685),
    "Turgut Özal Mah.": (39.9835, 32.7280),
    "Göksu Mah.": (39.9852, 32.6345),
    "Etlik Mah.": (39.9690, 32.8380),
    "Akdere Mah.": (39.9145, 32.8930),
    "Suadiye Mah.": (40.9612, 29.0825),
    "Fenerbahçe Mah.": (40.9742, 29.0435),
    "Acıbadem Mah.": (41.0068, 29.0455),
    "Etiler Mah.": (41.0815, 29.0335),
    "Barbaros Mah.": (40.9918, 29.1005),
    "Zekeriyaköy Mah.": (41.1965, 29.0185),
    "Merkez Mah.": (41.0785, 28.9725),
    "Yenişehir Mah.": (40.9225, 29.3095),
    "Bostanlı Mah.": (38.4585, 27.0975),
    "Özkanlar Mah.": (38.4648, 27.2045),
    "Alaçatı Mah.": (38.2845, 26.3775),
    "Şirinyer Mah.": (38.3935, 27.1525),
    "Alsancak Mah.": (38.4352, 27.1438),
    "Hurma Mah.": (36.8548, 30.6025),
    "Fener Mah.": (36.8588, 30.7680),
}

DISTRICT_COORDS: dict[str, tuple[float, float]] = {
    "Çankaya": (39.9035, 32.8597),
    "Gölbaşı": (39.8185, 32.7082),
    "Yenimahalle": (39.9667, 32.8014),
    "Etimesgut": (39.9481, 32.6675),
    "Keçiören": (39.9720, 32.8480),
    "Mamak": (39.9272, 32.9161),
    "Kadıköy": (40.9780, 29.0610),
    "Beşiktaş": (41.0640, 29.0180),
    "Ataşehir": (40.9923, 29.1044),
    "Üsküdar": (41.0228, 29.0356),
    "Sarıyer": (41.1867, 29.0300),
    "Kağıthane": (41.0785, 28.9725),
    "Pendik": (40.9225, 29.3095),
    "Bakırköy": (40.9800, 28.8720),
    "Karşıyaka": (38.4622, 27.1080),
    "Bornova": (38.4622, 27.2164),
    "Buca": (38.3935, 27.1525),
    "Konak": (38.4260, 27.1430),
    "Çeşme": (38.2845, 26.3775),
    "Muratpaşa": (36.8680, 30.7450),
    "Konyaaltı": (36.8680, 30.6180),
}

CITY_COORDS: dict[str, tuple[float, float]] = {
    "Ankara": (39.9208, 32.8541),
    "İstanbul": (41.0082, 28.9784),
    "İzmir": (38.4237, 27.1428),
    "Antalya": (36.8969, 30.7133),
}

DEFAULT_PROPERTY_FEATURES = [
    "Çelik Kapı",
    "Ankastre Mutfak",
    "Balkon",
    "Ebeveyn Banyosu",
    "Parke & Seramik Zemin",
    "Fiber İnternet",
    "Açık & Kapalı Otopark",
    "Asansör",
    "7/24 Güvenlik & Kamera",
    "Isı Yalıtımı (Mantolama)",
]
