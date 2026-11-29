import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  Calendar,
  Clock,
  Download,
  FileText,
  MapPin,
  Printer,
  TrendingUp,
  Users,
} from 'lucide-react';
import { fetchAgencySellRequests } from '../api/agencies';
import { fetchCalendarOverview } from '../api/appointments';
import { fetchCustomers } from '../api/customers';
import { fetchProperties } from '../api/properties';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  Modal,
} from '../components/core';
import { PageContainer } from '../components/layout';
import {
  getAdvisorsForAgency,
  getPropertyAdvisor,
} from '../lib/advisors';
import { formatPriceTL, toIstanbulTimeHHMM } from '../lib/utils';
import type {
  AgencySellRequestSummary,
  CalendarAppointmentRecord,
  CalendarCounts,
  CustomerCategoryCounts,
  CustomerRecord,
  PropertyCounts,
  PropertyRecord,
  UserSession,
} from '../types';
import {
  formatAppointmentPurposeLabel,
  formatAppointmentStatusLabel,
  formatAppointmentTypeLabel,
  formatCustomerTypeLabel,
  formatDateTR,
  formatDateTimeTR,
  formatListingTypeLabel,
  formatPropertyStatusLabel,
  formatPropertyTypeLabel,
} from '../utils/formatters';

export interface ReportsPageProps {
  session: UserSession;
}

const istanbulDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function toIstanbulIsoDate(isoStr: string): string {
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) {
    return isoStr.slice(0, 10);
  }
  return istanbulDateFormatter.format(parsed);
}

function toIsoDate(d: Date): string {
  return istanbulDateFormatter.format(d);
}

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

/**
 * Modül 6: Raporlama & Analitik.
 * - Maks 12 aylık tarih aralığı filtresi (UC-6.1)
 * - Randevu saat dağılımı + Tip/Amaç/Durum kırılımı (FR-6.1..6.3, BR-5.8)
 * - Tıklanabilir detay tabloları (FR-6.4..6.6, UI-6.2)
 * - Ofis logolu yazdırılabilir PDF ve Excel (CSV) dışa aktarma (FR-6.8, UC-6.2)
 */
export function ReportsPage({ session }: ReportsPageProps) {
  const agencyId = session.agency?.id ?? 1;

  // Varsayılan: Son 6 ay -> Bugün (Maks 12 ay — UC-6.1)
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 6);
    return toIsoDate(d);
  });
  const [endDate, setEndDate] = useState(() => toIsoDate(new Date()));
  const [rangeError, setRangeError] = useState<string | null>(null);

  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [counts, setCounts] = useState<PropertyCounts>({
    ALL: 0,
    TASLAK: 0,
    AKTIF: 0,
    SATILDI: 0,
    KIRALANDI: 0,
    PASIF: 0,
  });
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [customerCounts, setCustomerCounts] = useState<CustomerCategoryCounts>({
    ALL: 0,
    ALICI: 0,
    SATICI: 0,
    KIRALAYAN: 0,
    KIRACI: 0,
  });
  const [appointments, setAppointments] = useState<CalendarAppointmentRecord[]>(
    [],
  );
  const [calendarCounts, setCalendarCounts] = useState<CalendarCounts>({
    total_appointments: 0,
    pending_appointments: 0,
    active_appointments: 0,
    completed_appointments: 0,
    cancelled_appointments: 0,
    dropped_appointments: 0,
    blocked_slots_count: 0,
  });
  const [sellRequests, setSellRequests] = useState<AgencySellRequestSummary[]>(
    [],
  );

  // UI-6.2: Tıklanabilir detay modalı
  const [detailModal, setDetailModal] = useState<
    'closed_deals' | 'customers' | 'appointments' | null
  >(null);

  // Tarih aralığı kontrolü (UC-6.1: En fazla 12 ay)
  useEffect(() => {
    if (!startDate || !endDate) {
      setRangeError(null);
      return;
    }
    const s = new Date(`${startDate}T00:00:00`);
    const e = new Date(`${endDate}T23:59:59`);
    if (e < s) {
      setRangeError('Bitiş tarihi başlangıç tarihinden önce olamaz.');
      return;
    }
    const diffDays = (e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays > 366) {
      setRangeError('En fazla 12 aylık tarih aralığı seçebilirsiniz.');
      return;
    }
    setRangeError(null);
  }, [startDate, endDate]);

  useEffect(() => {
    if (rangeError) return;
    void fetchProperties({ agency_id: agencyId })
      .then((res) => {
        setProperties(res.properties);
        setCounts(res.counts);
      })
      .catch(() => {});
    void fetchCustomers({ agency_id: agencyId })
      .then((res) => {
        setCustomers(res.customers);
        setCustomerCounts(res.counts);
      })
      .catch(() => {});
    void fetchCalendarOverview({
      agency_id: agencyId,
      start_date: startDate,
      end_date: endDate,
    })
      .then((res) => {
        setAppointments(res.appointments);
        setCalendarCounts(res.counts);
      })
      .catch(() => {});
    void fetchAgencySellRequests(agencyId)
      .then((res) => setSellRequests(res.sell_requests))
      .catch(() => {});
  }, [agencyId, startDate, endDate, rangeError]);

  const advisors = useMemo(
    () => getAdvisorsForAgency(agencyId, session.agency),
    [agencyId, session.agency],
  );

  const inSelectedRange = (isoStr?: string) => {
    if (!isoStr || !startDate || !endDate) return true;
    const d = toIstanbulIsoDate(isoStr);
    return d >= startDate && d <= endDate;
  };

  const soldProperties = useMemo(
    () =>
      properties.filter(
        (p) =>
          p.status === 'SATILDI' &&
          inSelectedRange(p.status_changed_at || p.created_at),
      ),
    [properties, startDate, endDate],
  );

  const rentedProperties = useMemo(
    () =>
      properties.filter(
        (p) =>
          p.status === 'KIRALANDI' &&
          inSelectedRange(p.status_changed_at || p.created_at),
      ),
    [properties, startDate, endDate],
  );

  const closedDeals = useMemo(
    () => [...soldProperties, ...rentedProperties],
    [soldProperties, rentedProperties],
  );

  const propertiesInRange = useMemo(
    () => properties.filter((p) => inSelectedRange(p.created_at)),
    [properties, startDate, endDate],
  );

  const newCustomersInRange = useMemo(
    () => customers.filter((c) => inSelectedRange(c.created_at)),
    [customers, startDate, endDate],
  );

  const customerTypeBreakdown = useMemo(() => {
    const types = ['ALICI', 'SATICI', 'KIRALAYAN', 'KIRACI'] as const;
    const total = Math.max(1, customerCounts.ALL || customers.length);
    return types.map((t) => {
      const totalCount =
        customerCounts[t] ??
        customers.filter((c) => {
          const list =
            c.customer_types && c.customer_types.length > 0
              ? c.customer_types
              : [c.customer_type];
          return list.includes(t);
        }).length;
      const newInPeriod = newCustomersInRange.filter((c) => {
        const list =
          c.customer_types && c.customer_types.length > 0
            ? c.customer_types
            : [c.customer_type];
        return list.includes(t);
      }).length;
      return {
        type: t,
        label: formatCustomerTypeLabel(t),
        totalCount,
        newInPeriod,
        pct: Math.round((totalCount / total) * 100),
      };
    });
  }, [customers, customerCounts, newCustomersInRange]);

  const hasAnyRecordInRange =
    closedDeals.length > 0 ||
    propertiesInRange.length > 0 ||
    appointments.length > 0 ||
    newCustomersInRange.length > 0;

  const totalSaleVolume = useMemo(
    () =>
      properties
        .filter((p) => p.listing_type === 'SATILIK')
        .reduce((acc, p) => acc + Number(p.price || 0), 0),
    [properties],
  );

  const totalMonthlyRentVolume = useMemo(
    () =>
      properties
        .filter((p) => p.listing_type === 'KIRALIK')
        .reduce((acc, p) => acc + Number(p.price || 0), 0),
    [properties],
  );

  // FR-6.2 & NFR-6.4: Randevu Saat Dağılımı (08:00 – 21:00)
  const hourlyDistribution = useMemo(() => {
    const hours = Array.from({ length: 14 }, (_, i) => 8 + i);
    const countsByHour = new Map<number, number>();
    for (const h of hours) countsByHour.set(h, 0);
    for (const a of appointments) {
      const hh = Number(toIstanbulTimeHHMM(a.start_time).slice(0, 2));
      if (countsByHour.has(hh)) {
        countsByHour.set(hh, (countsByHour.get(hh) || 0) + 1);
      }
    }
    const maxVal = Math.max(1, ...Array.from(countsByHour.values()));
    return hours.map((h) => {
      const cnt = countsByHour.get(h) || 0;
      return {
        label: `${String(h).padStart(2, '0')}:00`,
        count: cnt,
        pct: Math.round((cnt / maxVal) * 100),
      };
    });
  }, [appointments]);

  // FR-6.3 & BR-5.8: Randevu Tip & Amaç Kırılımı
  const appointmentBreakdown = useMemo(() => {
    const fiziki = appointments.filter(
      (a) => a.appointment_type === 'FIZIKI',
    ).length;
    const telefon = appointments.filter(
      (a) => a.appointment_type === 'TELEFON',
    ).length;
    const gosterim = appointments.filter(
      (a) => a.purpose === 'ILAN_GOSTERIMI',
    ).length;
    const listeleme = appointments.filter(
      (a) => a.purpose === 'MULK_SATIS_YETKISI',
    ).length;
    const danismanlik = appointments.filter(
      (a) => a.purpose === 'GENEL_DANISMANLIK',
    ).length;
    return { fiziki, telefon, gosterim, listeleme, danismanlik };
  }, [appointments]);

  // Danışman bazlı performans metrikleri
  const advisorMetrics = useMemo(() => {
    return advisors.map((adv) => {
      const assigned = properties.filter(
        (p) => getPropertyAdvisor(p).id === adv.id,
      );
      const activeCount = assigned.filter((p) => p.status === 'AKTIF').length;
      const closedCount = assigned.filter(
        (p) =>
          (p.status === 'SATILDI' || p.status === 'KIRALANDI') &&
          inSelectedRange(p.status_changed_at || p.created_at),
      ).length;
      const saleVolume = assigned
        .filter((p) => p.listing_type === 'SATILIK')
        .reduce((sum, p) => sum + Number(p.price || 0), 0);
      return {
        advisor: adv,
        totalListings: assigned.length,
        activeCount,
        closedCount,
        saleVolume,
      };
    });
  }, [advisors, properties, startDate, endDate]);

  // İlçe bazlı m² ortalamaları
  const districtBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        city: string;
        district: string;
        count: number;
        saleSqmTotal: number;
        saleCount: number;
        rentSqmTotal: number;
        rentCount: number;
      }
    >();

    for (const p of properties) {
      const key = `${p.city}-${p.district}`;
      const curr = map.get(key) ?? {
        city: p.city,
        district: p.district,
        count: 0,
        saleSqmTotal: 0,
        saleCount: 0,
        rentSqmTotal: 0,
        rentCount: 0,
      };
      curr.count += 1;
      const unitSqm = p.price / Math.max(40, p.gross_sqm || 100);
      if (p.listing_type === 'SATILIK') {
        curr.saleSqmTotal += unitSqm;
        curr.saleCount += 1;
      } else {
        curr.rentSqmTotal += unitSqm;
        curr.rentCount += 1;
      }
      map.set(key, curr);
    }

    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [properties]);

  // Emlak türü dağılımı
  const typeDistribution = useMemo(() => {
    const total = Math.max(1, properties.length);
    return (['DAIRE', 'MUSTAKIL', 'VILLA', 'ISYERI', 'ARSA'] as const).map(
      (t) => {
        const cnt = properties.filter((p) => p.property_type === t).length;
        return {
          type: t,
          label: formatPropertyTypeLabel(t),
          count: cnt,
          pct: Math.round((cnt / total) * 100),
        };
      },
    );
  }, [properties]);

  // FR-6.8: Excel (.csv UTF-8 BOM) Dışa Aktarma
  const handleExportCsv = () => {
    const rows: string[][] = [
      ['GİB e-Emlak Kurumsal Performans Raporu'],
      ['Ofis', session.agency?.name || 'Emlak Ofisi'],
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
      ['Fiziki / Telefon Randevu', `${appointmentBreakdown.fiziki} / ${appointmentBreakdown.telefon}`],
      ['Mülk Görme / Listeleme Randevu', `${appointmentBreakdown.gosterim} / ${appointmentBreakdown.listeleme}`],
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
      '\uFEFF' +
      rows.map((r) => r.map(escapeCsvCell).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gib-emlak-rapor-${startDate}_${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // FR-6.8: Ofis Logolu PDF / Yazdırılabilir A4 Rapor
  const handlePrintPdf = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    const ag = session.agency;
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
  };

  return (
    <PageContainer
      size="wide"
      title="Performans & Analitik"
      actions={
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button
            variant="outline"
            size="sm"
            pill
            leftIcon={<Download size={14} />}
            disabled={Boolean(rangeError)}
            onClick={handleExportCsv}
          >
            Excel (CSV) İndir
          </Button>
          <Button
            variant="primary"
            size="sm"
            pill
            leftIcon={<Printer size={14} />}
            disabled={Boolean(rangeError)}
            onClick={handlePrintPdf}
          >
            PDF / Yazdır
          </Button>
        </div>
      }
    >
      {/* UC-6.1: Tarih Aralığı Seçici (Maks 12 Ay) */}
      <Card style={{ marginBottom: '16px' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
            gap: '12px',
            alignItems: 'end',
          }}
        >
          <Input
            label="Rapor Başlangıç Tarihi"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label="Rapor Bitiş Tarihi (Maks 12 Ay)"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { label: 'Son 30 Gün', months: 1 },
              { label: 'Son 6 Ay', months: 6 },
              { label: 'Son 12 Ay', months: 12 },
            ].map((preset) => (
              <Button
                key={preset.label}
                variant="outline"
                size="sm"
                pill
                onClick={() => {
                  const now = new Date();
                  const past = new Date();
                  past.setMonth(now.getMonth() - preset.months);
                  setStartDate(toIsoDate(past));
                  setEndDate(toIsoDate(now));
                }}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </div>
        {rangeError && (
          <div
            style={{
              marginTop: '10px',
              padding: '9px 12px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-danger-bg)',
              color: 'var(--color-danger-text)',
              fontSize: '12.5px',
              fontWeight: 600,
            }}
          >
            {rangeError}
          </div>
        )}
      </Card>

      {/* UC-6.1: Seçili tarih aralığında kayıt yoksa belirgin bilgi banner'ı */}
      {!rangeError && !hasAnyRecordInRange && (
        <Card
          padding="sm"
          style={{
            marginBottom: '16px',
            backgroundColor: 'var(--color-warning-bg)',
            borderColor: 'var(--color-warning-border)',
            color: 'var(--color-warning-text)',
            fontSize: '13.5px',
            fontWeight: 600,
          }}
        >
          Bu tarih aralığında kayıt bulunamadı ({startDate} — {endDate}). Farklı
          bir dönem seçerek rapor verilerini inceleyebilirsiniz.
        </Card>
      )}

      {/* 1. Üst Tıklanabilir KPI Kartları (UI-6.2) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
          gap: '16px',
          marginBottom: '20px',
        }}
      >
        <Card
          style={{ cursor: 'pointer' }}
          onClick={() => setDetailModal('closed_deals')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Building2 size={24} color="var(--color-primary)" />
            <div>
              <div
                style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}
              >
                Portföy ({counts.AKTIF} Aktif · {soldProperties.length} Satıldı
                · {rentedProperties.length} Kiralandı)
              </div>
              <div style={{ fontSize: '22px', fontWeight: 800 }}>
                {counts.ALL} İlan
              </div>
              <div
                style={{
                  fontSize: '11px',
                  color: 'var(--color-primary)',
                  fontWeight: 600,
                }}
              >
                Satılan/Kiralanan detayı için tıklayın →
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <TrendingUp size={24} color="var(--color-whatsapp)" />
            <div>
              <div
                style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}
              >
                Satılık Portföy Hacmi
              </div>
              <div style={{ fontSize: '20px', fontWeight: 800 }}>
                {formatPriceTL(totalSaleVolume)}
              </div>
              <div
                style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}
              >
                Kira Hacmi: {formatPriceTL(totalMonthlyRentVolume)} / ay
              </div>
            </div>
          </div>
        </Card>

        <Card
          style={{ cursor: 'pointer' }}
          onClick={() => setDetailModal('customers')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Users size={24} color="var(--color-verified)" />
            <div>
              <div
                style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}
              >
                Müşteriler ({customerCounts.ALICI} Alıcı ·{' '}
                {customerCounts.SATICI} Satıcı · {customerCounts.KIRALAYAN}{' '}
                Kiraya Veren · {customerCounts.KIRACI} Kiracı · +
                {newCustomersInRange.length} Yeni)
              </div>
              <div style={{ fontSize: '22px', fontWeight: 800 }}>
                {customerCounts.ALL} Kişi
              </div>
              <div
                style={{
                  fontSize: '11px',
                  color: 'var(--color-primary)',
                  fontWeight: 600,
                }}
              >
                Müşteri kırılım tablosu →
              </div>
            </div>
          </div>
        </Card>

        <Card
          style={{ cursor: 'pointer' }}
          onClick={() => setDetailModal('appointments')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Calendar size={24} color="var(--color-ai-accent)" />
            <div>
              <div
                style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}
              >
                Dönem Randevuları ({calendarCounts.active_appointments} Onaylı ·{' '}
                {calendarCounts.completed_appointments} Tamam ·{' '}
                {calendarCounts.cancelled_appointments} İptal)
              </div>
              <div style={{ fontSize: '22px', fontWeight: 800 }}>
                {calendarCounts.total_appointments} Randevu
              </div>
              <div
                style={{
                  fontSize: '11px',
                  color: 'var(--color-primary)',
                  fontWeight: 600,
                }}
              >
                Randevu kayıtlarını incele →
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* FR-6.6: Müşteri Tipi Dağılımı ve Dönemde Eklenen Yeni Müşteri Kırılımı */}
      <Card padding="lg" style={{ marginBottom: '20px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
            marginBottom: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={18} color="var(--color-primary)" />
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
              Müşteri Tipi Dağılımı &amp; Dönem Yeni Kayıtları
            </h3>
          </div>
          <Badge variant="primary">
            Dönemde +{newCustomersInRange.length} Yeni Müşteri
          </Badge>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 170px), 1fr))',
            gap: '12px',
          }}
        >
          {customerTypeBreakdown.map((item) => (
            <div
              key={item.type}
              style={{
                padding: '12px',
                borderRadius: '10px',
                backgroundColor: 'var(--color-bg-surface-alt)',
                border: '1px solid var(--color-border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                }}
              >
                <span style={{ fontSize: '13px', fontWeight: 700 }}>
                  {item.label}
                </span>
                <Badge variant="verified">+{item.newInPeriod} yeni</Badge>
              </div>
              <div style={{ fontSize: '20px', fontWeight: 800 }}>
                {item.totalCount}{' '}
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    color: 'var(--color-text-muted)',
                  }}
                >
                  (%{item.pct})
                </span>
              </div>
              <div
                style={{
                  height: '6px',
                  borderRadius: '999px',
                  backgroundColor: 'var(--color-bg-muted)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.max(item.totalCount > 0 ? 6 : 0, item.pct)}%`,
                    height: '100%',
                    backgroundColor: 'var(--color-primary)',
                    borderRadius: '999px',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* FR-6.2 & FR-6.3: Randevu Saat Dağılımı Grafiği + Tip / Amaç Kırılımı */}
      <div className="reports-two-col-equal" style={{ marginBottom: '20px' }}>
        <Card padding="lg">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '14px',
            }}
          >
            <Clock size={18} color="var(--color-primary)" />
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
              Randevu Saat Yoğunluğu
            </h3>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${hourlyDistribution.length}, minmax(0, 1fr))`,
              gap: '4px',
              alignItems: 'end',
              height: '130px',
              paddingTop: '12px',
            }}
          >
            {hourlyDistribution.map((bar) => (
              <div
                key={bar.label}
                title={`${bar.label}: ${bar.count} randevu`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px',
                  height: '100%',
                  justifyContent: 'flex-end',
                }}
              >
                <span
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    color: 'var(--color-text-body)',
                  }}
                >
                  {bar.count}
                </span>
                <div
                  style={{
                    width: '100%',
                    height: `${Math.max(8, bar.pct * 0.8)}px`,
                    borderRadius: '6px 6px 2px 2px',
                    backgroundColor:
                      bar.count > 0
                        ? 'var(--color-primary)'
                        : 'var(--color-bg-muted)',
                  }}
                />
                <span
                  style={{
                    fontSize: '9.5px',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  {bar.label.slice(0, 2)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card padding="lg">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '14px',
            }}
          >
            <BarChart3 size={18} color="var(--color-primary)" />
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
              Randevu Tip, Amaç & Durum Kırılımı
            </h3>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit, minmax(min(100%, 140px), 1fr))',
              gap: '10px',
            }}
          >
            {[
              { label: 'Fiziki Gösterim', value: appointmentBreakdown.fiziki },
              {
                label: 'Telefon / Online',
                value: appointmentBreakdown.telefon,
              },
              { label: 'Mülk Görme', value: appointmentBreakdown.gosterim },
              {
                label: 'Mülk Listeleme',
                value: appointmentBreakdown.listeleme,
              },
              {
                label: 'Onay Bekleyen',
                value: calendarCounts.pending_appointments ?? 0,
              },
              {
                label: 'Otomatik Düşen',
                value: calendarCounts.dropped_appointments ?? 0,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--color-bg-surface-alt)',
                  border: '1px solid var(--color-border-subtle)',
                }}
              >
                <div
                  style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}
                >
                  {stat.label}
                </div>
                <div style={{ fontSize: '18px', fontWeight: 800, marginTop: '2px' }}>
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 2. Orta 2 Sütun: Danışman Performans Tablosu & Kategori Dağılımı */}
      <div className="reports-two-col-wide">
        <Card padding="lg">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '14px',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 700 }}>
              Danışman Bazlı Portföy Performansı
            </h3>
            <Badge variant="primary">{advisors.length} Danışman</Badge>
          </div>

          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
          >
            {advisorMetrics.map((m) => (
              <div key={m.advisor.id} className="reports-advisor-row">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    minWidth: 0,
                  }}
                >
                  <Avatar
                    src={m.advisor.avatar_url}
                    name={m.advisor.full_name}
                    size="md"
                    shape="rounded"
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '14px' }}>
                      {m.advisor.full_name}
                    </div>
                    <div
                      style={{
                        fontSize: '12px',
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      {m.advisor.specialty}
                    </div>
                  </div>
                </div>

                <div className="reports-advisor-metrics">
                  <div>
                    <div
                      style={{
                        fontSize: '11.5px',
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      Aktif / Kapanan
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                      {m.activeCount} Aktif • {m.closedCount} Satış/Kira
                    </div>
                  </div>
                  <Badge variant="verified">
                    {formatPriceTL(m.saleVolume)}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card padding="lg">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '14px',
            }}
          >
            <BarChart3 size={18} color="var(--color-primary)" />
            <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 700 }}>
              Gayrimenkul Türü Dağılımı
            </h3>
          </div>

          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
          >
            {typeDistribution.map((item) => (
              <div key={item.type}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '13px',
                    fontWeight: 600,
                    marginBottom: '4px',
                  }}
                >
                  <span>{item.label}</span>
                  <span>
                    {item.count} İlan (%{item.pct})
                  </span>
                </div>
                <div
                  style={{
                    height: '8px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--color-bg-muted)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(item.count > 0 ? 6 : 0, item.pct)}%`,
                      height: '100%',
                      backgroundColor: 'var(--color-primary)',
                      borderRadius: '999px',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 3. Alt 2 Sütun: İlçe Bazlı m² Endeksi & Son Satış Başvuruları */}
      <div className="reports-two-col-equal">
        <Card padding="lg">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '14px',
            }}
          >
            <MapPin size={18} color="var(--color-primary)" />
            <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 700 }}>
              Bölge Bazlı Ortalama m² Birim Fiyatları
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {districtBreakdown.map((d) => {
              const avgSaleSqm =
                d.saleCount > 0 ? Math.round(d.saleSqmTotal / d.saleCount) : 0;
              const avgRentSqm =
                d.rentCount > 0 ? Math.round(d.rentSqmTotal / d.rentCount) : 0;
              return (
                <div
                  key={`${d.city}-${d.district}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--color-bg-surface-alt)',
                    fontSize: '13px',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {d.district} / {d.city}
                    </div>
                    <div
                      style={{
                        fontSize: '11.5px',
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      {d.count} Kayıtlı İlan
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    {avgSaleSqm > 0 && (
                      <div style={{ fontWeight: 700 }}>
                        Satılık: {avgSaleSqm.toLocaleString('tr-TR')} TL/m²
                      </div>
                    )}
                    {avgRentSqm > 0 && (
                      <div
                        style={{
                          fontSize: '12px',
                          color: 'var(--color-text-muted)',
                        }}
                      >
                        Kiralık: {avgRentSqm.toLocaleString('tr-TR')} TL/m²
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card padding="lg">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={18} color="var(--color-primary)" />
              <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 700 }}>
                Son Ev Satış & Kiralama Başvuruları
              </h3>
            </div>
            <Badge variant="neutral">{sellRequests.length} Başvuru</Badge>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {sellRequests.length === 0 ? (
              <div
                style={{
                  fontSize: '13px',
                  color: 'var(--color-text-muted)',
                  padding: '12px 0',
                }}
              >
                Henüz satış/kiralama başvurusu bulunmamaktadır.
              </div>
            ) : (
              sellRequests.slice(0, 5).map((req) => (
                <div
                  key={req.reference_no}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--color-bg-surface-alt)',
                    fontSize: '13px',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {req.owner_full_name} ({req.mobile_phone})
                    </div>
                    <div
                      style={{
                        fontSize: '12px',
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      {formatListingTypeLabel(req.listing_type)}{' '}
                      {formatPropertyTypeLabel(req.property_type)} •{' '}
                      {req.room_count} ({req.gross_sqm} m²) — {req.district}/
                      {req.city}
                    </div>
                  </div>
                  <div
                    style={{
                      fontWeight: 800,
                      color: 'var(--color-primary)',
                    }}
                  >
                    {formatPriceTL(req.expected_price)}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* UI-6.2: Tıklanabilir Rapor Detay Tablosu Modalı */}
      <Modal
        isOpen={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={
          detailModal === 'closed_deals'
            ? `Satılan & Kiralanan Mülkler (${closedDeals.length})`
            : detailModal === 'customers'
              ? `Müşteri Kırılım Tablosu (${customers.length})`
              : `Dönem Randevu Kayıtları (${appointments.length})`
        }
        size="lg"
        footer={
          <Button variant="outline" pill onClick={() => setDetailModal(null)}>
            Kapat
          </Button>
        }
      >
        <div style={{ overflowX: 'auto' }}>
          {detailModal === 'closed_deals' &&
            (closedDeals.length === 0 ? (
              <div style={{ padding: '16px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                Seçili tarih aralığında satılan veya kiralanan mülk bulunamadı.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border-default)', textAlign: 'left' }}>
                    <th style={{ padding: '8px' }}>İlan</th>
                    <th style={{ padding: '8px' }}>Mülk Sahibi</th>
                    <th style={{ padding: '8px' }}>Konum</th>
                    <th style={{ padding: '8px' }}>Fiyat</th>
                    <th style={{ padding: '8px' }}>İşlem Tarihi</th>
                    <th style={{ padding: '8px' }}>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {closedDeals.map((p) => (
                    <tr key={p.id} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                      <td style={{ padding: '8px', fontWeight: 600 }}>{p.title}</td>
                      <td style={{ padding: '8px' }}>{p.owner?.full_name || '-'}</td>
                      <td style={{ padding: '8px' }}>{p.district} / {p.city}</td>
                      <td style={{ padding: '8px', fontWeight: 700 }}>{formatPriceTL(p.price)}</td>
                      <td style={{ padding: '8px' }}>
                        {formatDateTR(p.status_changed_at || p.created_at)}
                      </td>
                      <td style={{ padding: '8px' }}>
                        <Badge variant="primary">{formatPropertyStatusLabel(p.status)}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}

          {detailModal === 'customers' &&
            (customers.length === 0 ? (
              <div style={{ padding: '16px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                Kayıtlı müşteri bulunamadı.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border-default)', textAlign: 'left' }}>
                    <th style={{ padding: '8px' }}>Ad Soyad</th>
                    <th style={{ padding: '8px' }}>Tipler</th>
                    <th style={{ padding: '8px' }}>Telefon</th>
                    <th style={{ padding: '8px' }}>Kayıt Tarihi</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                      <td style={{ padding: '8px', fontWeight: 600 }}>{c.full_name}</td>
                      <td style={{ padding: '8px' }}>
                        {(c.customer_types || [c.customer_type])
                          .map(formatCustomerTypeLabel)
                          .join(', ')}
                      </td>
                      <td style={{ padding: '8px' }}>{c.mobile_phone}</td>
                      <td style={{ padding: '8px' }}>{formatDateTR(c.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}

          {detailModal === 'appointments' &&
            (appointments.length === 0 ? (
              <div style={{ padding: '16px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                Seçili tarih aralığında randevu kaydı bulunamadı.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border-default)', textAlign: 'left' }}>
                    <th style={{ padding: '8px' }}>Tarih</th>
                    <th style={{ padding: '8px' }}>Müşteri</th>
                    <th style={{ padding: '8px' }}>Tip / Amaç</th>
                    <th style={{ padding: '8px' }}>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((a) => (
                    <tr key={a.id} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                      <td style={{ padding: '8px' }}>{formatDateTimeTR(a.start_time)}</td>
                      <td style={{ padding: '8px', fontWeight: 600 }}>{a.customer_name}</td>
                      <td style={{ padding: '8px' }}>
                        {formatAppointmentTypeLabel(a.appointment_type)} ·{' '}
                        {formatAppointmentPurposeLabel(a.purpose)}
                      </td>
                      <td style={{ padding: '8px' }}>
                        <Badge variant="neutral">{formatAppointmentStatusLabel(a.status)}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
        </div>
      </Modal>
    </PageContainer>
  );
}

export default ReportsPage;
