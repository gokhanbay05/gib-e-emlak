import { toIstanbulDateKey } from '../../lib/utils';
import type {
  BlockedSlotRecord,
  CalendarAppointmentRecord,
} from '../../types';

export const WEEKDAYS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export const MONTHS_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

export const HOUR_OPTIONS = Array.from({ length: 14 }, (_, i) => {
  const h = String(8 + i).padStart(2, '0');
  return { value: `${h}:00`, label: `${h}:00` };
});

export type CalendarViewMode = 'month' | 'week' | 'day' | 'past';

export interface CalendarGridDay {
  date: Date;
  inMonth: boolean;
}

export interface DayEventsBucket {
  appointments: CalendarAppointmentRecord[];
  blocked: BlockedSlotRecord[];
}

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildCalendarDays(
  cursorDate: Date,
  viewMode: CalendarViewMode,
): CalendarGridDay[] {
  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();

  if (viewMode === 'week') {
    const dayOfWeek = (cursorDate.getDay() + 6) % 7;
    const monday = new Date(cursorDate);
    monday.setDate(cursorDate.getDate() - dayOfWeek);
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      return { date: d, inMonth: true };
    });
  }

  const firstDayOfMonth = new Date(year, month, 1);
  const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);

  return Array.from({ length: 42 }, (_, idx) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + idx);
    return {
      date: d,
      inMonth: d.getMonth() === month,
    };
  });
}

export function groupEventsByDate(
  appointments: CalendarAppointmentRecord[],
  blockedSlots: BlockedSlotRecord[],
): Record<string, DayEventsBucket> {
  const map: Record<string, DayEventsBucket> = {};

  for (const appt of appointments) {
    const key = toIstanbulDateKey(appt.start_time);
    if (!map[key]) map[key] = { appointments: [], blocked: [] };
    map[key].appointments.push(appt);
  }

  for (const blk of blockedSlots) {
    const key = toIstanbulDateKey(blk.start_time);
    if (!map[key]) map[key] = { appointments: [], blocked: [] };
    map[key].blocked.push(blk);
  }

  return map;
}

export function filterPastAppointments(
  appointments: CalendarAppointmentRecord[],
  pastStartDate: string,
  pastEndDate: string,
): CalendarAppointmentRecord[] {
  const nowMs = Date.now();
  return appointments
    .filter((a) => {
      const startMs = new Date(a.start_time).getTime();
      if (startMs > nowMs && a.status !== 'TAMAMLANDI') return false;
      const dKey = toIstanbulDateKey(a.start_time);
      if (pastStartDate && dKey < pastStartDate) return false;
      if (pastEndDate && dKey > pastEndDate) return false;
      return true;
    })
    .sort(
      (a, b) =>
        new Date(b.start_time).getTime() - new Date(a.start_time).getTime(),
    );
}

export function getAppointmentPillClass(status: string): string {
  if (status === 'TAMAMLANDI') return 'type-completed';
  if (status === 'IPTAL_EDILDI' || status === 'DUSTU') return 'type-cancelled';
  if (status === 'ONAY_BEKLIYOR') return 'type-blocked';
  return 'type-active';
}

export function formatHourSlot(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

export function validateWorkingHoursInput(
  workStart: string,
  workEnd: string,
  breakEnabled: boolean,
  breakStart: string,
  breakEnd: string,
  workingDays: string[],
): string | null {
  const startH = Number(workStart.split(':')[0]);
  const endH = Number(workEnd.split(':')[0]);
  if (endH <= startH) return 'Mesai bitiş saati başlangıçtan büyük olmalıdır.';
  const bStartH = Number(breakStart.split(':')[0]);
  const bEndH = Number(breakEnd.split(':')[0]);
  if (breakEnabled && (bStartH < startH || bEndH > endH || bEndH <= bStartH)) {
    return 'Mola saatleri mesai saatleri içinde olmalı ve bitiş başlangıçtan büyük olmalıdır.';
  }
  if (workingDays.length === 0) return 'En az bir çalışma günü seçmelisiniz.';
  return null;
}
