import html

from app.constants.property_constants import (
    CUSTOMER_TYPE_LABELS,
    HEATING_LABELS,
    LISTING_LABELS,
    PROPERTY_TYPE_LABELS,
    STATUS_LABELS,
)
from app.models import Agency, Customer, Property
from app.services.property_print_styles import (
    BULK_PRINT_CSS,
    SINGLE_PRINT_CSS,
    build_escaped_agency_context,
)
from app.services.property_serializer import (
    build_property_gallery,
    format_try_currency,
)


def render_bulk_page_html(
    prop: Property,
    agency: Agency | None,
    idx: int,
    total: int,
    generated_at: str,
) -> str:
    """Toplu portföy broşürü için tek bir A4 ilan sayfası HTML bloğu üretir."""
    e = html.escape
    ctx = build_escaped_agency_context(agency)
    gallery = build_property_gallery(prop)[:4]
    doc_no = f"GIB-BROSUR-{(agency.id if agency else 1):02d}-{prop.id:04d}"
    thumbs_html = "".join(
        f'<img src="{e(u)}" alt="Foto" class="thumb" />' for u in gallery
    )
    listing_label = e(LISTING_LABELS.get(prop.listing_type, prop.listing_type))
    prop_type_label = e(PROPERTY_TYPE_LABELS.get(prop.property_type, prop.property_type))
    heating_label = e(HEATING_LABELS.get(prop.heating_type, prop.heating_type))
    price_str = e(format_try_currency(float(prop.price)))
    break_cls = "page-break" if idx < total - 1 else ""

    return f"""
            <div class="sheet {break_cls}">
              <div class="header">
                <div class="agency-box">
                  {ctx["logo_html"]}
                  <div>
                    <h1 class="agency-title">{ctx["name"]}</h1>
                    <div class="meta-line"><strong>Yetkili:</strong> {ctx["auth"]} · <strong>TTBS:</strong> {ctx["ttbs"]}</div>
                    <div class="meta-line"><strong>Tel:</strong> {ctx["phone"]} · <strong>Cep:</strong> {ctx["mobile"]}</div>
                    <div class="meta-line"><strong>Adres:</strong> {ctx["address"]}</div>
                  </div>
                </div>
                <div class="doc-box">
                  <div class="doc-badge">PORTFÖY BROŞÜRÜ ({idx + 1}/{total})</div>
                  <div><strong>Belge:</strong> {e(doc_no)}</div>
                  <div><strong>Tarih:</strong> {e(generated_at)}</div>
                </div>
              </div>
              <div class="title-bar">
                <div>
                  <h2 class="prop-title">{e(prop.title)}</h2>
                  <p class="prop-sub">{listing_label} · {prop_type_label} · {e(prop.neighborhood)}, {e(prop.district)} / {e(prop.city)}</p>
                </div>
                <div class="price-box">{price_str}</div>
              </div>
              <div class="gallery-grid">{thumbs_html}</div>
              <table class="specs">
                <tbody>
                  <tr><th>İlan No</th><td>#{prop.id}</td><th>Oda Sayısı</th><td>{e(prop.room_count)}</td></tr>
                  <tr><th>Brüt / Net m²</th><td>{prop.gross_sqm} / {prop.net_sqm} m²</td><th>Kat</th><td>{prop.floor_number} / {prop.building_floors}</td></tr>
                  <tr><th>Isınma</th><td>{heating_label}</td><th>Konum</th><td>{e(prop.district)} / {e(prop.city)}</td></tr>
                </tbody>
              </table>
              <div class="section">
                <h3>Emlakçı Açıklaması</h3>
                <p>{e(prop.agent_description)}</p>
              </div>
            </div>
            """


def render_bulk_document_html(
    pages_html: list[str], count: int, auto_print: int
) -> str:
    """Toplu portföy broşürü tam HTML belgesini birleştirir."""
    auto_print_script = (
        "<script>window.addEventListener('load', () => { setTimeout(() => window.print(), 300); });</script>"
        if auto_print == 1
        else ""
    )
    return f"""<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"/>
    <title>Toplu Portföy Broşürü ({count} İlan)</title>
    <style>{BULK_PRINT_CSS}</style>{auto_print_script}</head><body>
    <div class="toolbar"><span><strong>GİB e-Emlak</strong> · Toplu Portföy Broşürü ({count} İlan)</span><button onclick="window.print()">Yazdır / PDF Kaydet</button></div>
    {''.join(pages_html)}
    </body></html>"""


def render_single_header_html(
    ctx: dict[str, str], doc_no: str, generated_at: str, status_label: str
) -> str:
    """Tekil bilgi fişi üst kurumsal başlık HTML bölümünü üretir."""
    e = html.escape
    return f"""    <div class="header">
      <div class="agency-box">
        {ctx["logo_html"]}
        <div>
          <h1 class="agency-title">{ctx["name"]}</h1>
          <div class="meta-line"><strong>Yetkili:</strong> {ctx["auth"]} · <strong>TTBS Yetki Belge No:</strong> {ctx["ttbs"]} (DOĞRULANDI)</div>
          <div class="meta-line"><strong>Tel:</strong> {ctx["phone"]} · <strong>Cep:</strong> {ctx["mobile"]} · <strong>Fax:</strong> {ctx["fax"]}</div>
          <div class="meta-line"><strong>Vergi Dairesi / No:</strong> {ctx["tax"]}</div>
          <div class="meta-line"><strong>İşyeri Adresi:</strong> {ctx["address"]}</div>
        </div>
      </div>
      <div class="doc-box">
        <div class="doc-badge">GAYRİMENKUL BİLGİ FİŞİ</div>
        <div><strong>Belge No:</strong> {e(doc_no)}</div>
        <div><strong>Tarih:</strong> {e(generated_at)}</div>
        <div><strong>İlan Durumu:</strong> {status_label}</div>
      </div>
    </div>"""


def render_single_main_grid_html(
    prop: Property,
    listing_label: str,
    prop_type_label: str,
    heating_label: str,
    gallery_urls: list[str],
) -> str:
    """Tekil bilgi fişi teknik özellik tablosu ve fotoğraf galerisi bölümünü üretir."""
    e = html.escape
    prop_image_html = (
        '<div class="prop-gallery">'
        + "".join(
            f'<img src="{e(u)}" alt="{e(prop.title)}" class="prop-img" />'
            for u in gallery_urls
        )
        + "</div>"
        if gallery_urls
        else ""
    )
    return f"""    <div class="main-grid">
      <table class="specs">
        <tbody>
          <tr><th>İlan Kayıt No</th><td>#{prop.id}</td></tr>
          <tr><th>İşlem / Emlak Türü</th><td>{listing_label} / {prop_type_label}</td></tr>
          <tr><th>Oda Sayısı</th><td>{e(prop.room_count)}</td></tr>
          <tr><th>Brüt / Net Metrekare</th><td>{prop.gross_sqm} m² Brüt / {prop.net_sqm} m² Net</td></tr>
          <tr><th>Bulunduğu Kat / Bina Katı</th><td>{prop.floor_number}. Kat / {prop.building_floors} Katlı Bina</td></tr>
          <tr><th>Isınma Sistemi</th><td>{heating_label}</td></tr>
          <tr><th>İl / İlçe / Mahalle</th><td>{e(prop.city)} / {e(prop.district)} / {e(prop.neighborhood)}</td></tr>
          <tr><th>Açık Adres</th><td>{e(prop.address_detail)}</td></tr>
        </tbody>
      </table>
      <div>{prop_image_html}</div>
    </div>"""


def render_single_parties_and_signatures_html(
    ctx: dict[str, str],
    prop: Property,
    agency: Agency | None,
    seeker: Customer | None,
) -> str:
    """Tekil bilgi fişi müşteri/danışman taraflarını ve imza alanlarını üretir."""
    e = html.escape
    advisor_display = e(
        (prop.advisor_name or "").strip() or (agency.authorized_person if agency else "-")
    )
    if seeker is not None:
        seeker_name = e(f"{seeker.first_name} {seeker.last_name}".strip())
        seeker_type = e(
            CUSTOMER_TYPE_LABELS.get(seeker.customer_type, seeker.customer_type)
        )
        seeker_mobile = e(seeker.mobile_phone)
        seeker_home = e(seeker.home_phone or "Belirtilmedi")
        seeker_email = e(seeker.email or "Belirtilmedi")
    else:
        seeker_name = "Genel Müşteri Bilgilendirme Fişi"
        seeker_type = "Alıcı / Kiracı Adayı"
        seeker_mobile = seeker_home = seeker_email = "-"

    return f"""    <div class="parties">
      <div class="section" style="margin-bottom:0;">
        <h3>Talep Eden (Arayan) Müşteri Bilgileri</h3>
        <p><strong>Adı Soyadı:</strong> {seeker_name}</p>
        <p><strong>Müşteri Kategorisi:</strong> {seeker_type}</p>
        <p><strong>Cep Telefonu:</strong> {seeker_mobile} · <strong>Ev Tel:</strong> {seeker_home}</p>
        <p><strong>E-Posta:</strong> {seeker_email}</p>
      </div>
      <div class="section" style="margin-bottom:0;">
        <h3>Sorumlu Emlak Ofisi ve Danışman</h3>
        <p><strong>İşletme:</strong> {ctx["name"]}</p>
        <p><strong>Sorumlu Danışman:</strong> {advisor_display}</p>
        <p><strong>İletişim:</strong> {ctx["phone"]} · {ctx["mobile"]}</p>
        <p><strong>Adres:</strong> {ctx["address"]}</p>
      </div>
    </div>
    <div class="signatures">
      <div class="sig-box">
        <strong>Gayrimenkul Danışmanı / İşletme Yetkilisi</strong><br />
        {ctx["name"]} — {ctx["auth"]}<br />
        İmza / Kaşe:
      </div>
      <div class="sig-box">
        <strong>Bilgi Fişini Teslim Alan Müşteri</strong><br />
        {seeker_name}<br />
        İmza:
      </div>
    </div>"""


def render_single_document_html(
    prop: Property,
    agency: Agency | None,
    seeker: Customer | None,
    doc_no: str,
    generated_at: str,
    auto_print: int,
) -> str:
    """Tekil Gayrimenkul Bilgi Fişi tam A4 HTML belgesini oluşturur."""
    e = html.escape
    ctx = build_escaped_agency_context(agency)
    gallery_urls = build_property_gallery(prop)[:4]
    listing_label = e(LISTING_LABELS.get(prop.listing_type, prop.listing_type))
    prop_type_label = e(PROPERTY_TYPE_LABELS.get(prop.property_type, prop.property_type))
    heating_label = e(HEATING_LABELS.get(prop.heating_type, prop.heating_type))
    status_label = e(STATUS_LABELS.get(prop.status, prop.status))
    price_str = e(format_try_currency(float(prop.price)))
    auto_print_script = (
        "<script>window.addEventListener('load', () => { setTimeout(() => window.print(), 250); });</script>"
        if auto_print == 1
        else ""
    )

    header_html = render_single_header_html(ctx, doc_no, generated_at, status_label)
    main_grid_html = render_single_main_grid_html(
        prop, listing_label, prop_type_label, heating_label, gallery_urls
    )
    parties_signatures_html = render_single_parties_and_signatures_html(
        ctx, prop, agency, seeker
    )
    return f"""<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>{e(doc_no)} — Gayrimenkul Bilgi Fişi</title>
  <style>{SINGLE_PRINT_CSS}  </style>
  {auto_print_script}
</head>
<body>
  <div class="toolbar">
    <span><strong>GİB e-Emlak</strong> · Kurumsal Gayrimenkul Bilgi Fişi ({e(doc_no)})</span>
    <button onclick="window.print()">Yazdır / PDF Olarak Kaydet</button>
  </div>
  <div class="sheet">
{header_html}
    <div class="title-bar">
      <div>
        <h2 class="prop-title">{e(prop.title)}</h2>
        <p class="prop-sub">{listing_label} · {prop_type_label} · {e(prop.neighborhood)}, {e(prop.district)} / {e(prop.city)}</p>
      </div>
      <div class="price-box">{price_str}</div>
    </div>
{main_grid_html}
    <div class="section">
      <h3>Emlakçı Özel Tasviri ve Gayrimenkul Notları</h3>
      <p>{e(prop.agent_description)}</p>
    </div>
{parties_signatures_html}
  </div>
</body>
</html>"""
