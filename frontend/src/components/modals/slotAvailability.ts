import { toIstanbulDateKey, toIstanbulTimeHHMM } from '../../lib/utils';
import type { BlockedSlotRecord, CalendarAppointmentRecord } from '../../types';

export const DEFAULT_SLOTS = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
];

export interface WorkingHoursConfig {
  start_hour: number;
  end_hour: number;
  break_start_hour?: number | null;
  break_end_hour?: number | null;
  working_days: string[];
}

export function generateTimeSlots(startHour: number, endHour: number): string[] {
  const startH = Math.max(7, Math.min(20, startHour || 9));
  const endH = Math.max(startH + 1, Math.min(22, endHour || 18));
  const list: string[] = [];
  for (let h = startH; h < endH; h += 1) {
    list.push(`${String(h).padStart(2, '0')}:00`);
  }
  return list.length > 0 ? list : DEFAULT_SLOTS;
}

export function computeOccupiedHours(
  date: string,
  existingAppts: CalendarAppointmentRecord[],
  blockedSlots: BlockedSlotRecord[],
  workingHours: WorkingHoursConfig,
): Set<string> {
  const taken = new Set<string>();
  const markRange = (startIso: string, endIso: string) => {
    const startDateKey = toIstanbulDateKey(startIso);
    const endDateKey = endIso ? toIstanbulDateKey(endIso) : startDateKey;
    if (startDateKey > date || endDateKey < date) return;

    const startTime = toIstanbulTimeHHMM(startIso);
    const startH = startDateKey < date ? 0 : Number(startTime.slice(0, 2));
    if (Number.isNaN(startH)) return;

    let effectiveEndH = startH + 1;
    if (endDateKey > date) {
      effectiveEndH = 24;
    } else if (endIso) {
      const endTime = toIstanbulTimeHHMM(endIso);
      const endHRaw = Number(endTime.slice(0, 2));
      const endMin = Number(endTime.slice(3, 5));
      if (!Number.isNaN(endHRaw)) {
        effectiveEndH = Math.max(
          startH + 1,
          endMin > 0 ? endHRaw + 1 : endHRaw,
        );
      }
    }

    for (let h = startH; h < effectiveEndH; h += 1) {
      taken.add(`${String(h).padStart(2, '0')}:00`);
    }
  };

  for (const appt of existingAppts) {
    if (appt.status === 'AKTIF') {
      markRange(appt.start_time, appt.end_time);
    }
  }
  for (const blk of blockedSlots) {
    markRange(blk.start_time, blk.end_time);
  }
  if (
    workingHours.break_start_hour != null &&
    workingHours.break_end_hour != null
  ) {
    for (
      let h = workingHours.break_start_hour;
      h < workingHours.break_end_hour;
      h += 1
    ) {
      taken.add(`${String(h).padStart(2, '0')}:00`);
    }
  }
  return taken;
}

export function computePastHours(
  date: string,
  todayIso: string,
  timeSlots: string[],
): Set<string> {
  const past = new Set<string>();
  if (date !== todayIso) return past;
  const currentHour = Number(
    toIstanbulTimeHHMM(new Date().toISOString()).slice(0, 2),
  );
  for (const s of timeSlots) {
    const slotHour = Number(s.slice(0, 2));
    if (slotHour <= currentHour) {
      past.add(s);
    }
  }
  return past;
}
