# GİB e-Emlak Proje Özeti ve Kapsam Kararları

Bu doküman, [Ana İş Analizi ve Gereksinim Dokümanı](../GIB_e-Emlak_Is_Analizi_Dokumani.pdf) içindeki 9 modülün kısa özetini, kapsam önceliklendirme kararlarını, temel başarı metriklerini ve veritabanı ilişkilerini bir araya getirir.

## 1. Proje Amacı ve Çözülen Problem

Emlak ofisleri günlük işlerini çoğu zaman dağınık tablolar, telefon notları ve harici ilan siteleri üzerinden yürütür. Bu durum mükerrer veya mülk sahibi doğrulanmamış ilanlara, çakışan gösterim randevularına ve müşteri taleplerinin takip edilememesine yol açar.

GİB e-Emlak bu süreci tek bir web uygulamasında toplar:
- Emlak ofisleri yetki belgesi doğrulamasıyla sisteme katılır, danışmanlarını ve portföylerini tek yerden yönetir.
- Müşteri kayıtları KVKK kurallarına uygun şekilde tutulur ve mülk sahibi kaydı olmadan ilan açılamaz.
- Ziyaretçiler ve bireysel müşteriler filtre, harita ve doğal dil aramasıyla aktif ilanları inceler, müsait saatlere randevu alır ve ofisle uygulama içinden iletişim kurar.

## 2. Roller ve Temel Yetkiler

| Rol | Sistemdeki Görevi |
| :--- | :--- |
| **Ziyaretçi** | Giriş yapmadan aktif ilanları arar, haritada inceler, ilan detayını ve A4 bilgi fişini görüntüler. |
| **Bireysel Müşteri** | İlanları favoriler, gösterim randevusu talep eder, danışmanla mesajlaşır, tamamlanan randevuları puanlar ve mülkünü satmak veya kiralamak için ofislere başvuru gönderir. |
| **Emlak Danışmanı** | Müşteri kaydı oluşturur, kendi portföyündeki ilanları yönetir, gelen başvuruları ve randevuları onaylar veya reddeder, kendi çalışma saatlerini düzenler. |
| **Ofis Kurucusu / Yöneticisi** | Danışman yetkilerinin tamamına ek olarak ofis profilini düzenler, yeni danışman ekler, yetki devreder veya danışman çıkarır ve ofis geneli raporları alır. |

## 3. Kapsam Önceliklendirme (MoSCoW)

Proje 9 ana modül olarak planlandı. İlk sürümde çekirdek iş akışını uçtan uca çalıştıran gereksinimler tamamlandı; dış kurum entegrasyonları ve ileri özellikler sonraki fazlara bırakıldı.

| Öncelik | Kapsam | Neden Bu Öncelik? |
| :--- | :--- | :--- |
| **Must Have (Olmazsa Olmaz)** | Üyelik ve yetki belgesi doğrulaması, ofis ve danışman yönetimi, KVKK uyumlu müşteri kaydı, mülk sahibine bağlı ilan yönetimi, vitrin ve harita araması, çakışma korumalı randevu takvimi | Sistemin yasal çerçeveye uygun çalışması ve temel emlak sürecini uçtan uca yürütmesi için zorunlu çekirdek akış. |
| **Should Have (Olmalı)** | Satış ve kiralama başvuru sihirbazı, uygulama içi sohbet, tamamlanan randevular için yıldızlı değerlendirme, A4 bilgi fişi çıktısı, CSV ve PDF işletme raporları | Emlak ofisi ile müşteri arasındaki iletişimi sistem içinde tutmak ve operasyonel takibi kolaylaştırmak için yüksek değerli modüller. |
| **Could Have (Olabilir)** | Doğal dil ile akıllı ilan arama, müşteri talebine göre uygun mülk önerme, ilçe bazlı fiyat endeksi grafiği | Arama ve eşleştirme deneyimini hızlandıran destekleyici özellikler. |
| **Won't Have (Sonraki Fazlar)** | Gerçek TTBS ve NVİ canlı API bağlantısı, gerçek yapay zeka API entegrasyonu, SMS bildirimleri, online kapora ve ödeme altyapısı, mobil uygulama | İlk sürümde dış kurum sözleşmesi ve ek maliyet gerektirdiği için simülasyon kurgusuyla bırakıldı; sonraki sürümler için öneri olarak raporlandı. |

## 4. Temel Başarı Metrikleri

Uygulama canlıya alındığında iş analizinin hedeflerine ulaşıp ulaşmadığı şu göstergelerle izlenebilir:

- **İlan Kalitesi:** Mülk sahibi bağlı ve zorunlu alanları eksiksiz aktif ilan oranı (hedef: %100).
- **Randevu Çakışma Oranı:** Aynı danışmanın aynı saat diliminde çift onaylanan randevu sayısı (hedef: 0).
- **Başvuru Dönüşüm Süresi:** Mülk sahibinin gönderdiği satış veya kiralama başvurusunun ofis tarafından incelenme süresi.
- **Randevu Tamamlanma Oranı:** Onaylanan gösterim randevularının iptal edilmeden gerçekleşme yüzdesi.
- **Müşteri Memnuniyeti:** Tamamlanan randevular sonrası verilen 1 ile 5 arası ortalama danışman ve ofis puanı.

## 5. Veri Modeli Özeti

Uygulama PostgreSQL üzerinde 10 ilişkisel tablo ile çalışır (satış ve kiralama başvuruları ofis kaydı altında saklanır):

```mermaid
erDiagram
    agencies ||--o{ users : "danismanlar"
    agencies ||--o{ customers : "musteriler"
    agencies ||--o{ properties : "portfoy"
    agencies ||--o{ blocked_slots : "kapali_saatler"
    agencies ||--o{ appointments : "randevular"
    agencies ||--o{ chat_threads : "sohbetler"
    agencies ||--o{ agency_reviews : "degerlendirmeler"
    customers ||--o{ users : "bireysel_hesap"
    customers ||--o{ properties : "mulk_sahibi"
    customers ||--o{ appointments : "musteri_randevusu"
    customers ||--o{ chat_threads : "musteri_sohbeti"
    customers ||--o{ agency_reviews : "musteri_yorumu"
    properties ||--o{ appointments : "gosterimler"
    properties ||--o{ favorites : "favoriler"
    properties ||--o{ chat_threads : "ilan_sohbeti"
    users ||--o{ favorites : "favoriler"
    users ||--o{ agency_reviews : "yorum_yapan"
    appointments ||--o{ chat_threads : "randevu_sohbeti"
    appointments ||--o| agency_reviews : "randevu_puani"
    chat_threads ||--o{ chat_messages : "mesajlar"
```
