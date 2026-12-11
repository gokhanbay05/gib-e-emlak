import { useCallback, useEffect, useState } from 'react';
import {
  approveAppointment,
  createAppointment,
  createBlockedSlot,
  deleteBlockedSlot,
  fetchCalendarOverview,
  updateAppointmentDetails,
} from '../../api/appointments';
import { updateAgencyWorkingHours } from '../../api/agencies';
import { fetchCustomers } from '../../api/customers';
import { fetchProperties } from '../../api/properties';
import type { AgencyAdvisor } from '../../lib/advisors';
import type {
  AppointmentPurpose,
  AppointmentType,
  BlockedSlotRecord,
  CalendarAppointmentRecord,
  CustomerRecord,
  PropertyRecord,
  UserSession,
} from '../../types';
import {
  formatHourSlot,
  validateWorkingHoursInput,
} from './calendarUtils';

export interface UseCalendarDataOptions {
  agencyId: number;
  selectedAdvisor: string;
  session: UserSession;
  advisors: AgencyAdvisor[];
  todayKey: string;
  onNotify: (msg: string) => void;
}

export interface CreateManualAppointmentParams {
  customerId: string;
  propertyId: string;
  date: string;
  hour: string;
  type: AppointmentType;
  purpose: AppointmentPurpose;
}

export interface CreateBlockedRangeParams {
  date: string;
  startHour: string;
  endHour: string;
  reason: string;
  repeatMode: 'NONE' | 'DAILY' | 'WEEKLY';
  repeatCount: string;
}

export function useCalendarData({
  agencyId,
  selectedAdvisor,
  session,
  advisors,
  todayKey,
  onNotify,
}: UseCalendarDataOptions) {
  const [appointments, setAppointments] = useState<CalendarAppointmentRecord[]>(
    [],
  );
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlotRecord[]>([]);
  const [crmCustomers, setCrmCustomers] = useState<CustomerRecord[]>([]);
  const [agencyProperties, setAgencyProperties] = useState<PropertyRecord[]>(
    [],
  );

  const [workStart, setWorkStart] = useState('09:00');
  const [workEnd, setWorkEnd] = useState('18:00');
  const [workingDays, setWorkingDays] = useState<string[]>([
    'Pzt',
    'Sal',
    'Çar',
    'Per',
    'Cum',
    'Cmt',
  ]);
  const [breakEnabled, setBreakEnabled] = useState(false);
  const [breakStart, setBreakStart] = useState('12:00');
  const [breakEnd, setBreakEnd] = useState('13:00');
  const [submitting, setSubmitting] = useState(false);

  const loadCalendarData = useCallback(async () => {
    try {
      const res = await fetchCalendarOverview({
        agency_id: agencyId,
        advisor_name: selectedAdvisor !== 'ALL' ? selectedAdvisor : undefined,
      });
      setAppointments(res.appointments);
      setBlockedSlots(res.blocked_slots);
      const wh = res.working_hours;
      if (wh) {
        setWorkStart(formatHourSlot(wh.start_hour));
        setWorkEnd(formatHourSlot(wh.end_hour));
        if (Array.isArray(wh.working_days)) setWorkingDays(wh.working_days);
        if (wh.break_start_hour != null && wh.break_end_hour != null) {
          setBreakEnabled(true);
          setBreakStart(formatHourSlot(wh.break_start_hour));
          setBreakEnd(formatHourSlot(wh.break_end_hour));
        } else {
          setBreakEnabled(false);
        }
      }
    } catch {
      // ignore
    }
  }, [agencyId, selectedAdvisor]);

  useEffect(() => {
    void loadCalendarData();
    const handleFocus = () => {
      if (document.visibilityState === 'visible') void loadCalendarData();
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [loadCalendarData]);

  useEffect(() => {
    void fetchCustomers({ agency_id: agencyId })
      .then((res) => setCrmCustomers(res.customers))
      .catch(() => {});
    void fetchProperties({ agency_id: agencyId, status: 'AKTIF' })
      .then((res) => setAgencyProperties(res.properties))
      .catch(() => {});
  }, [agencyId]);

  const handleApproveAppointment = async (
    apptId: number,
    onSuccess?: () => void,
  ) => {
    setSubmitting(true);
    try {
      const res = await approveAppointment(apptId);
      onNotify(res.message);
      onSuccess?.();
      await loadCalendarData();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Randevu talebi onaylanamadı.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAppointmentEdit = async (
    selectedAppt: CalendarAppointmentRecord,
    editStatus: string,
    editNotes: string,
    onSuccess?: () => void,
  ) => {
    const isPastOrCompleted =
      selectedAppt.hours_until_start <= 0 ||
      selectedAppt.status === 'TAMAMLANDI' ||
      editStatus === 'TAMAMLANDI';
    setSubmitting(true);
    try {
      const res = await updateAppointmentDetails(selectedAppt.id, {
        status: editStatus,
        ...(isPastOrCompleted ? { meeting_notes: editNotes } : {}),
      });
      setAppointments((prev) =>
        prev.map((a) => (a.id === selectedAppt.id ? res.appointment : a)),
      );
      onSuccess?.();
      onNotify('Randevu bilgileri güncellendi.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Randevu güncellenemedi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateManualAppointment = async (
    params: CreateManualAppointmentParams,
    onSuccess?: () => void,
  ) => {
    if (!params.customerId) {
      onNotify('Lütfen kayıtlı bir müşteri seçiniz.');
      return;
    }
    const endH = formatHourSlot(Number(params.hour.split(':')[0]) + 1);
    setSubmitting(true);
    try {
      const res = await createAppointment({
        agency_id: agencyId,
        customer_id: Number(params.customerId),
        property_id: params.propertyId ? Number(params.propertyId) : null,
        advisor_name:
          selectedAdvisor !== 'ALL' ? selectedAdvisor : session.full_name,
        appointment_type: params.type,
        purpose: params.purpose,
        start_time: `${params.date}T${params.hour}:00+03:00`,
        end_time: `${params.date}T${endH}:00+03:00`,
      });
      onNotify(res.message);
      onSuccess?.();
      await loadCalendarData();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Manuel randevu oluşturulamadı.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateBlockedRange = async (
    params: CreateBlockedRangeParams,
    onSuccess?: () => void,
  ) => {
    if (params.date < todayKey) {
      onNotify('Geçmiş bir tarih için saat aralığı kapatılamaz.');
      return;
    }
    const startH = Number(params.startHour.split(':')[0]);
    const endH = Number(params.endHour.split(':')[0]);
    if (endH <= startH) {
      onNotify('Bitiş saati başlangıç saatinden büyük olmalıdır.');
      return;
    }
    const repCount =
      params.repeatMode === 'NONE'
        ? 1
        : Math.max(1, Math.min(14, Number(params.repeatCount) || 1));
    const resolvedAdvisorName =
      selectedAdvisor !== 'ALL'
        ? selectedAdvisor
        : session.agency?.authorized_person ||
          session.full_name ||
          advisors[0]?.full_name ||
          undefined;

    setSubmitting(true);
    try {
      for (let h = startH; h < endH; h++) {
        await createBlockedSlot({
          agency_id: agencyId,
          advisor_name: resolvedAdvisorName,
          start_time: `${params.date}T${formatHourSlot(h)}:00+03:00`,
          end_time: `${params.date}T${formatHourSlot(h + 1)}:00+03:00`,
          reason: params.reason.trim() || 'Manuel Kapatılan Mesai Aralığı',
          repeat_mode: params.repeatMode,
          repeat_count: repCount,
        });
      }
      await loadCalendarData();
      onSuccess?.();
      onNotify(
        `${params.date} günü ${params.startHour} - ${params.endHour} aralığı randevuya kapatıldı.`,
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Seçilen saat aralığında aktif randevu bulunduğu için kapatılamadı.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBlocked = async (
    slotId: number,
    onSuccess?: () => void,
  ) => {
    setSubmitting(true);
    try {
      await deleteBlockedSlot(slotId);
      setBlockedSlots((prev) => prev.filter((b) => b.id !== slotId));
      onSuccess?.();
      onNotify('Kapalı saat aralığı tekrar randevuya açıldı.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveWorkingHours = async (onSuccess?: () => void) => {
    const errMsg = validateWorkingHoursInput(
      workStart,
      workEnd,
      breakEnabled,
      breakStart,
      breakEnd,
      workingDays,
    );
    if (errMsg) {
      onNotify(errMsg);
      return;
    }
    setSubmitting(true);
    try {
      const res = await updateAgencyWorkingHours(agencyId, {
        start_hour: Number(workStart.split(':')[0]),
        end_hour: Number(workEnd.split(':')[0]),
        break_start_hour: breakEnabled
          ? Number(breakStart.split(':')[0])
          : null,
        break_end_hour: breakEnabled ? Number(breakEnd.split(':')[0]) : null,
        working_days: workingDays,
      });
      setWorkingDays(res.working_hours.working_days);
      onSuccess?.();
      onNotify(res.message);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Mesai saatleri güncellenemedi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return {
    appointments,
    blockedSlots,
    crmCustomers,
    agencyProperties,
    workStart,
    setWorkStart,
    workEnd,
    setWorkEnd,
    workingDays,
    setWorkingDays,
    breakEnabled,
    setBreakEnabled,
    breakStart,
    setBreakStart,
    breakEnd,
    setBreakEnd,
    submitting,
    handleApproveAppointment,
    handleSaveAppointmentEdit,
    handleCreateManualAppointment,
    handleCreateBlockedRange,
    handleDeleteBlocked,
    handleSaveWorkingHours,
  };
}
