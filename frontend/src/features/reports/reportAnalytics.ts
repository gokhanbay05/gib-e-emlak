import { getPropertyAdvisor, type AgencyAdvisor } from '../../lib/advisors';
import { toIstanbulTimeHHMM } from '../../lib/utils';
import type {
  CalendarAppointmentRecord,
  CustomerCategoryCounts,
  CustomerRecord,
  PropertyRecord,
  PropertyType,
} from '../../types';
import {
  formatCustomerTypeLabel,
  formatPropertyTypeLabel,
} from '../../utils/formatters';

const istanbulDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function toIstanbulIsoDate(isoStr: string): string {
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) {
    return isoStr.slice(0, 10);
  }
  return istanbulDateFormatter.format(parsed);
}

export function toIsoDate(d: Date): string {
  return istanbulDateFormatter.format(d);
}

export function inDateRange(
  isoStr: string | undefined,
  startDate: string,
  endDate: string,
): boolean {
  if (!isoStr || !startDate || !endDate) return true;
  const d = toIstanbulIsoDate(isoStr);
  return d >= startDate && d <= endDate;
}

export function validateDateRange(
  startDate: string,
  endDate: string,
): string | null {
  if (!startDate || !endDate) return null;
  const s = new Date(`${startDate}T00:00:00`);
  const e = new Date(`${endDate}T23:59:59`);
  if (e < s) {
    return 'Bitiş tarihi başlangıç tarihinden önce olamaz.';
  }
  const diffDays = (e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays > 366) {
    return 'En fazla 12 aylık tarih aralığı seçebilirsiniz.';
  }
  return null;
}

export interface CustomerBreakdownItem {
  type: 'ALICI' | 'SATICI' | 'KIRALAYAN' | 'KIRACI';
  label: string;
  totalCount: number;
  newInPeriod: number;
  pct: number;
}

export function computeCustomerTypeBreakdown(
  customers: CustomerRecord[],
  customerCounts: CustomerCategoryCounts,
  newCustomersInRange: CustomerRecord[],
): CustomerBreakdownItem[] {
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
}

export interface HourlyBarItem {
  label: string;
  count: number;
  pct: number;
}

export function computeHourlyDistribution(
  appointments: CalendarAppointmentRecord[],
): HourlyBarItem[] {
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
}

export interface AppointmentBreakdownData {
  fiziki: number;
  telefon: number;
  gosterim: number;
  listeleme: number;
  danismanlik: number;
}

export function computeAppointmentBreakdown(
  appointments: CalendarAppointmentRecord[],
): AppointmentBreakdownData {
  return {
    fiziki: appointments.filter((a) => a.appointment_type === 'FIZIKI').length,
    telefon: appointments.filter((a) => a.appointment_type === 'TELEFON')
      .length,
    gosterim: appointments.filter((a) => a.purpose === 'ILAN_GOSTERIMI').length,
    listeleme: appointments.filter(
      (a) => a.purpose === 'MULK_SATIS_YETKISI',
    ).length,
    danismanlik: appointments.filter(
      (a) => a.purpose === 'GENEL_DANISMANLIK',
    ).length,
  };
}

export interface AdvisorMetricItem {
  advisor: AgencyAdvisor;
  totalListings: number;
  activeCount: number;
  closedCount: number;
  saleVolume: number;
}

export function computeAdvisorMetrics(
  advisors: AgencyAdvisor[],
  properties: PropertyRecord[],
  startDate: string,
  endDate: string,
): AdvisorMetricItem[] {
  return advisors.map((adv) => {
    const assigned = properties.filter(
      (p) => getPropertyAdvisor(p).id === adv.id,
    );
    const activeCount = assigned.filter((p) => p.status === 'AKTIF').length;
    const closedCount = assigned.filter(
      (p) =>
        (p.status === 'SATILDI' || p.status === 'KIRALANDI') &&
        inDateRange(p.status_changed_at || p.created_at, startDate, endDate),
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
}

export interface DistrictBreakdownItem {
  city: string;
  district: string;
  count: number;
  saleSqmTotal: number;
  saleCount: number;
  rentSqmTotal: number;
  rentCount: number;
}

export function computeDistrictBreakdown(
  properties: PropertyRecord[],
): DistrictBreakdownItem[] {
  const map = new Map<string, DistrictBreakdownItem>();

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
}

export interface TypeDistributionItem {
  type: PropertyType;
  label: string;
  count: number;
  pct: number;
}

export function computeTypeDistribution(
  properties: PropertyRecord[],
): TypeDistributionItem[] {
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
}
