import html

from app.models import Agency

BULK_PRINT_CSS = """
      @page { size: A4; margin: 12mm; }
      * { box-sizing: border-box; }
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color:#111827; background:#f3f4f6; margin:0; padding:16px; }
      .toolbar { max-width:210mm; margin:0 auto 12px; display:flex; justify-content:space-between; align-items:center; background:#111827; color:#fff; padding:10px 16px; border-radius:8px; }
      .toolbar button { background:#fff; color:#111827; border:none; padding:8px 14px; border-radius:6px; font-weight:700; cursor:pointer; }
      .sheet { max-width:210mm; margin:0 auto 18px; background:#fff; border:1px solid #d1d5db; border-radius:8px; padding:20px 24px; }
      .page-break { page-break-after: always; }
      .header { display:flex; justify-content:space-between; align-items:flex-start; gap:14px; border-bottom:2px solid #111827; padding-bottom:12px; margin-bottom:14px; }
      .agency-box { display:flex; gap:12px; align-items:center; }
      .logo { width:60px; height:60px; object-fit:cover; border-radius:8px; border:1px solid #d1d5db; }
      .logo-placeholder { width:60px; height:60px; border-radius:8px; background:#111827; color:#fff; display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:700; text-align:center; }
      .agency-title { margin:0 0 3px; font-size:17px; }
      .meta-line { font-size:11.5px; color:#374151; }
      .doc-box { text-align:right; font-size:11.5px; }
      .doc-badge { display:inline-block; background:#e11d48; color:#fff; padding:3px 9px; border-radius:4px; font-weight:700; font-size:10.5px; margin-bottom:5px; }
      .title-bar { display:flex; justify-content:space-between; align-items:center; background:#f9fafb; border:1px solid #e5e7eb; border-radius:6px; padding:10px 14px; margin-bottom:12px; }
      .prop-title { margin:0; font-size:15.5px; }
      .prop-sub { margin:3px 0 0; font-size:12px; color:#4b5563; }
      .price-box { font-size:19px; font-weight:800; color:#e11d48; white-space:nowrap; }
      .gallery-grid { display:grid; grid-template-columns: repeat(2, 1fr); gap:8px; margin-bottom:12px; }
      .thumb { width:100%; height:135px; object-fit:cover; border-radius:6px; border:1px solid #e5e7eb; }
      table.specs { width:100%; border-collapse:collapse; font-size:12px; margin-bottom:12px; }
      table.specs th, table.specs td { border:1px solid #e5e7eb; padding:6px 9px; text-align:left; }
      table.specs th { background:#f9fafb; color:#374151; }
      .section { border:1px solid #e5e7eb; border-radius:6px; padding:10px 12px; }
      .section h3 { margin:0 0 5px; font-size:12.5px; text-transform:uppercase; color:#374151; }
      .section p { margin:0; font-size:12.5px; line-height:1.5; }
      @media print { body { background:#fff; padding:0; } .toolbar { display:none; } .sheet { border:none; margin:0; padding:0; max-width:100%; } }
"""

SINGLE_PRINT_CSS = """
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #111827; background: #f3f4f6; margin: 0; padding: 16px; line-height: 1.45;
    }
    .toolbar {
      max-width: 210mm; margin: 0 auto 12px auto; display: flex;
      justify-content: space-between; align-items: center;
      background: #111827; color: #ffffff; padding: 10px 16px; border-radius: 8px;
    }
    .toolbar button {
      background: #ffffff; color: #111827; border: none;
      padding: 8px 16px; border-radius: 6px; font-weight: 600; cursor: pointer;
    }
    .sheet {
      max-width: 210mm; margin: 0 auto; background: #ffffff;
      border: 1px solid #d1d5db; border-radius: 8px; padding: 20px 24px;
    }
    .header {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 16px;
      border-bottom: 2px solid #111827; padding-bottom: 14px; margin-bottom: 16px;
    }
    .agency-box { display: flex; gap: 14px; align-items: center; }
    .logo { width: 68px; height: 68px; object-fit: cover; border-radius: 8px; border: 1px solid #d1d5db; }
    .logo-placeholder {
      width: 68px; height: 68px; border-radius: 8px; background: #111827; color: #ffffff;
      display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 12px; text-align: center;
    }
    .agency-title { margin: 0 0 4px 0; font-size: 18px; font-weight: 700; }
    .meta-line { margin: 2px 0; font-size: 12px; color: #374151; }
    .doc-box { text-align: right; font-size: 12px; }
    .doc-badge {
      display: inline-block; background: #111827; color: #ffffff; padding: 4px 10px;
      border-radius: 4px; font-weight: 700; font-size: 11px; margin-bottom: 6px;
    }
    .title-bar {
      display: flex; justify-content: space-between; align-items: center;
      background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px;
      padding: 12px 14px; margin-bottom: 16px;
    }
    .prop-title { margin: 0; font-size: 16px; font-weight: 700; }
    .prop-sub { margin: 3px 0 0 0; font-size: 12px; color: #4b5563; }
    .price-box { font-size: 20px; font-weight: 800; color: #111827; white-space: nowrap; }
    .main-grid { display: grid; grid-template-columns: 1.3fr 1fr; gap: 16px; margin-bottom: 16px; }
    table.specs { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    table.specs th, table.specs td { border: 1px solid #e5e7eb; padding: 7px 10px; text-align: left; }
    table.specs th { background: #f9fafb; width: 44%; color: #374151; font-weight: 600; }
    .prop-gallery { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    .prop-img { width: 100%; height: 118px; object-fit: cover; border-radius: 6px; border: 1px solid #e5e7eb; }
    .section { border: 1px solid #e5e7eb; border-radius: 6px; padding: 12px 14px; margin-bottom: 14px; }
    .section h3 { margin: 0 0 6px 0; font-size: 13px; text-transform: uppercase; letter-spacing: 0.03em; color: #374151; }
    .section p { margin: 0; font-size: 13px; color: #111827; }
    .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px; }
    .signatures {
      display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 18px;
      padding-top: 12px; border-top: 1px dashed #9ca3af; font-size: 12px; color: #4b5563;
    }
    .sig-box { height: 54px; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none; }
      .sheet { border: none; padding: 0; max-width: 100%; }
    }
"""


def build_escaped_agency_context(agency: Agency | None) -> dict[str, str]:
    """Yazdırma şablonları için HTML kaçışlı işletme alanlarını hazırlar."""
    e = html.escape
    return {
        "name": e(agency.name if agency else "Yetki Belgeli Emlak İşletmesi"),
        "auth": e(agency.authorized_person if agency else "-"),
        "ttbs": e(agency.ttbs_document_no if agency else "-"),
        "phone": e(agency.phone if agency else "-"),
        "mobile": e(agency.mobile_phone or "-") if agency else "-",
        "fax": e(agency.fax or "-") if agency else "-",
        "tax": e(f"{agency.tax_office or '-'} / {agency.tax_number or '-'}") if agency else "-",
        "address": (
            e(
                f"{agency.neighborhood or ''} {agency.address} "
                f"{agency.district or ''} / {agency.city or ''}".strip()
            )
            if agency
            else "-"
        ),
        "logo_html": (
            f'<img src="{e(agency.logo_url)}" alt="Logo" class="logo" />'
            if agency and agency.logo_url
            else '<div class="logo-placeholder">GİB e-Emlak</div>'
        ),
    }
