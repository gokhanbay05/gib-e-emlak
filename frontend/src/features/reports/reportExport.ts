import { formatPriceTL } from '../../lib/utils';
import type {
  CalendarAppointmentRecord,
  CalendarCounts,
  CustomerCategoryCounts,
  CustomerRecord,
  PropertyCounts,
  PropertyRecord,
  UserSession,
} from '../../types';
import {
  formatAppointmentPurposeLabel,
  formatAppointmentStatusLabel,
  formatAppointmentTypeLabel,
  formatDateTR,
  formatDateTimeTR,
  formatListingTypeLabel,
  formatPropertyStatusLabel,
  formatPropertyTypeLabel,
} from '../../utils/formatters';
import type { AppointmentBreakdownData } from './reportAnalytics';

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",;\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ReportExportParams {
  agency?: UserSession['agency'];
  startDate: string;
  endDate: string;
  counts: PropertyCounts;
  soldProperties: PropertyRecord[];
  rentedProperties: PropertyRecord[];
  closedDeals: PropertyRecord[];
  customerCounts: CustomerCategoryCounts;
  newCustomersInRange: CustomerRecord[];
  calendarCounts: CalendarCounts;
  appointmentBreakdown: AppointmentBreakdownData;
  appointments: CalendarAppointmentRecord[];
}

export function exportReportsCsv(params: ReportExportParams): void {
  const {
    agency,
    startDate,
    endDate,
    counts,
    soldProperties,
    rentedProperties,
    closedDeals,
    customerCounts,
    newCustomersInRange,
    calendarCounts,
    appointmentBreakdown,
    appointments,
  } = params;

  const rows: string[][] = [
    ['GİB e-Emlak Kurumsal Performans Raporu'],
    ['Ofis', agency?.name || 'Emlak Ofisi'],
    ['Tarih Aralığı', `${startDate} — ${endDate}`],
    [],
    ['ÖZET METRİKLER', 'DEĞER'],
    ['Toplam Portföy', String(counts.ALL)],
    ['Aktif İlan', String(counts.AKTIF)],
    ['Satılan İlan (Dönem)', String(soldProperties.length)],
    ['Kiralanan İlan (Dönem)', String(rentedProperties.length)],
    ['Toplam Kayıtlı Müşteri', String(customerCounts.ALL)],
    ['Dönemde Yeni Eklenen Müşteri', String(newCustomersInRange.length)],
    ['Dönem Toplam Randevu', String(calendarCounts.total_appointments)],
    [
      'Fiziki / Telefon Randevu',
      `${appointmentBreakdown.fiziki} / ${appointmentBreakdown.telefon}`,
    ],
    [
      'Mülk Görme / Listeleme Randevu',
      `${appointmentBreakdown.gosterim} / ${appointmentBreakdown.listeleme}`,
    ],
    [],
    ['SATILAN & KİRALANAN İLANLAR'],
    [
      'İlan No',
      'Başlık',
      'Mülk Sahibi',
      'İşlem',
      'Tür',
      'İl/İlçe',
      'Fiyat (TL)',
      'İşlem Tarihi',
      'Durum',
    ],
    ...closedDeals.map((p) => [
      `#${p.id}`,
      p.title,
      p.owner?.full_name || '-',
      formatListingTypeLabel(p.listing_type),
      formatPropertyTypeLabel(p.property_type),
      `${p.district}/${p.city}`,
      String(p.price),
      formatDateTR(p.status_changed_at || p.created_at),
      formatPropertyStatusLabel(p.status),
    ]),
    [],
    ['DÖNEM RANDEVULARI'],
    ['Tarih', 'Müşteri', 'Tip', 'Amaç', 'Durum'],
    ...appointments.map((a) => [
      formatDateTimeTR(a.start_time),
      a.customer_name,
      formatAppointmentTypeLabel(a.appointment_type),
      formatAppointmentPurposeLabel(a.purpose),
      formatAppointmentStatusLabel(a.status),
    ]),
  ];

  const csv =
    '\uFEFF' + rows.map((r) => r.map(escapeCsvCell).join(';')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gib-emlak-rapor-${startDate}_${endDate}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function printReportsPdf(
  params: Omit<ReportExportParams, 'appointments'>,
): void {
  const w = window.open('', '_blank');
  if (!w) return;
  const {
    agency: ag,
    startDate,
    endDate,
    counts,
    soldProperties,
    rentedProperties,
    closedDeals,
    customerCounts,
    newCustomersInRange,
    calendarCounts,
    appointmentBreakdown,
  } = params;

  const logoHtml = ag?.logo_url
    ? `<img src="${escapeHtml(ag.logo_url)}" style="width:56px;height:56px;object-fit:cover;border-radius:8px;border:1px solid #cbd5e1;" />`
    : '';
  const safeStart = escapeHtml(startDate);
  const safeEnd = escapeHtml(endDate);
  const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"/><title>Performans Raporu (${safeStart} - ${safeEnd})</title>
    <style>
      @page { size: A4; margin: 14mm; }
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; }
      .head { display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #0f172a; padding-bottom:12px; margin-bottom:16px; }
      .kpi-grid { display:grid; grid-template-columns: repeat(4, 1fr); gap:10px; margin-bottom:16px; }
      .kpi { border:1px solid #cbd5e1; border-radius:8px; padding:10px; }
      .kpi .l { font-size:11px; color:#475569; }
      .kpi .v { font-size:18px; font-weight:800; margin-top:4px; }
      h3 { margin:14px 0 6px; font-size:14px; border-bottom:1px solid #e2e8f0; padding-bottom:4px; }
      table { width:100%; border-collapse:collapse; font-size:12px; margin-bottom:12px; }
      th, td { border:1px solid #cbd5e1; padding:6px 8px; text-align:left; }
      th { background:#f8fafc; }
    </style></head><body>
    <div class="head">
      <div style="display:flex;align-items:center;gap:12px;">
        ${logoHtml}
        <div>
          <div style="font-size:17px;font-weight:800;">${escapeHtml(ag?.name || 'Emlak Ofisi')}</div>
          <div style="font-size:12px;color:#475569;">TTBS: ${escapeHtml(ag?.ttbs_document_no || '-')} · Yetkili: ${escapeHtml(ag?.authorized_person || '-')}</div>
        </div>
      </div>
      <div style="text-align:right;font-size:12px;">
        <strong>PERFORMANS & ANALİTİK RAPORU</strong><br/>
        Dönem: ${safeStart} — ${safeEnd}
      </div>
    </div>
    <div class="kpi-grid">
      <div class="kpi"><div class="l">Aktif / Toplam Portföy</div><div class="v">${escapeHtml(counts.AKTIF)} / ${escapeHtml(counts.ALL)}</div></div>
      <div class="kpi"><div class="l">Satılan / Kiralanan</div><div class="v">${escapeHtml(soldProperties.length)} / ${escapeHtml(rentedProperties.length)}</div></div>
      <div class="kpi"><div class="l">Kayıtlı / Yeni Müşteri</div><div class="v">${escapeHtml(customerCounts.ALL)} / ${escapeHtml(newCustomersInRange.length)}</div></div>
      <div class="kpi"><div class="l">Dönem Randevuları</div><div class="v">${escapeHtml(calendarCounts.total_appointments)}</div></div>
    </div>
    <h3>Randevu Tipi ve Amaç Dağılımı</h3>
    <table><thead><tr><th>Fiziki</th><th>Telefon</th><th>Mülk Görme</th><th>Mülk Listeleme</th><th>Genel Danışmanlık</th></tr></thead>
    <tbody><tr><td>${escapeHtml(appointmentBreakdown.fiziki)}</td><td>${escapeHtml(appointmentBreakdown.telefon)}</td><td>${escapeHtml(appointmentBreakdown.gosterim)}</td><td>${escapeHtml(appointmentBreakdown.listeleme)}</td><td>${escapeHtml(appointmentBreakdown.danismanlik)}</td></tr></tbody></table>
    <h3>Satılan ve Kiralanan Mülkler (${escapeHtml(closedDeals.length)})</h3>
    <table><thead><tr><th>No</th><th>Başlık</th><th>Mülk Sahibi</th><th>Konum</th><th>Fiyat</th><th>İşlem Tarihi</th><th>Durum</th></tr></thead>
    <tbody>${
      closedDeals.length === 0
        ? '<tr><td colspan="7">Seçili dönemde satılan veya kiralanan kayıt bulunmamaktadır.</td></tr>'
        : closedDeals
            .map(
              (p) =>
                `<tr><td>#${escapeHtml(p.id)}</td><td>${escapeHtml(p.title)}</td><td>${escapeHtml(p.owner?.full_name || '-')}</td><td>${escapeHtml(p.district)}/${escapeHtml(p.city)}</td><td>${escapeHtml(formatPriceTL(p.price))}</td><td>${escapeHtml(formatDateTR(p.status_changed_at || p.created_at))}</td><td>${escapeHtml(formatPropertyStatusLabel(p.status))}</td></tr>`,
            )
            .join('')
    }</tbody></table>
    <script>window.addEventListener('load', () => setTimeout(() => window.print(), 250));</script>
  </body></html>`;
  w.document.open();
  w.document.write(html);
  w.document.close();
}
