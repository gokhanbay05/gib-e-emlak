import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  approveAppointment,
  createAppointment,
  createBlockedSlot,
  deleteBlockedSlot,
  fetchCalendarOverview,
  updateAppointmentDetails,
} from '../api/appointments';
import { updateAgencyWorkingHours } from '../api/agencies';
import { fetchCustomers } from '../api/customers';
import { fetchProperties } from '../api/properties';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Tabs,
} from '../components/core';
import { PageContainer } from '../components/layout';
import { getAdvisorsForAgency } from '../lib/advisors';
import { cn, toIstanbulDateKey, toIstanbulTimeHHMM } from '../lib/utils';
import type {
  AppointmentPurpose,
  AppointmentType,
  BlockedSlotRecord,
  CalendarAppointmentRecord,
  CustomerRecord,
  PropertyRecord,
  UserSession,
} from '../types';
import {
  formatAppointmentPurposeLabel,
  formatAppointmentStatusLabel,
  formatAppointmentTypeLabel,
  formatDateTimeTR,
} from '../utils/formatters';
import '../css/pages/CalendarPage.css';

export interface CalendarPageProps {
  session: UserSession;
  onSelectProperty?: (propertyId: number) => void;
  onNotify: (msg: string) => void;
}

const WEEKDAYS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const MONTHS_TR = [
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

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * macOS Apple Calendar mimarisinde Aylık / Haftalık / Günlük / Geçmiş Randevular Takvimi.
 * Onay Bekleyen Talepler (FR-5.4..5.5), Manuel Randevu Oluşturma (FR-5.11),
 * Tekrarlı Saat Kapatma (NONE/DAILY/WEEKLY), 6 Saat İptal Kuralı (BR-5.3) ve Geçmiş Randevu Notları (BR-5.7).
 */
export function CalendarPage({
  session,
  onSelectProperty,
  onNotify,
}: CalendarPageProps) {
  const agencyId = session.agency?.id ?? 1;
  const advisors = useMemo(
    () => getAdvisorsForAgency(agencyId, session.agency),
    [agencyId, session.agency],
  );
  const currentAdvisor = advisors.find(
    (a) => a.full_name === session.full_name,
  );
  const isCalendarManager = Boolean(
    currentAdvisor?.is_founder || currentAdvisor?.can_manage_office,
  );
  const [selectedAdvisor, setSelectedAdvisor] = useState<string>(() =>
    isCalendarManager ? 'ALL' : session.full_name,
  );
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day' | 'past'>(
    'month',
  );
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());

  const [appointments, setAppointments] = useState<CalendarAppointmentRecord[]>(
    [],
  );
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlotRecord[]>([]);
  const [crmCustomers, setCrmCustomers] = useState<CustomerRecord[]>([]);
  const [agencyProperties, setAgencyProperties] = useState<PropertyRecord[]>(
    [],
  );

  // Geçmiş randevular tarih filtresi (FR-5.9)
  const [pastStartDate, setPastStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toDateKey(d);
  });
  const [pastEndDate, setPastEndDate] = useState(() => toDateKey(new Date()));

  // Mesai Saatleri ve Günleri Ayarı (Kalıcı DB)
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
  const [workModalOpen, setWorkModalOpen] = useState(false);

  // Seçili Randevu Düzenleme Modalı
  const [selectedAppt, setSelectedAppt] =
    useState<CalendarAppointmentRecord | null>(null);
  const [editStatus, setEditStatus] = useState('AKTIF');
  const [editNotes, setEditNotes] = useState('');

  // Saat Aralığı Kapatma Modalı (+ Tekrar seçeneği)
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [blockDate, setBlockDate] = useState(() => toDateKey(new Date()));
  const [blockStartHour, setBlockStartHour] = useState('12:00');
  const [blockEndHour, setBlockEndHour] = useState('14:00');
  const [blockReason, setBlockReason] = useState('Noter / Tapu Dairesi İşlemi');
  const [blockRepeatMode, setBlockRepeatMode] = useState<
    'NONE' | 'DAILY' | 'WEEKLY'
  >('NONE');
  const [blockRepeatCount, setBlockRepeatCount] = useState('3');
  const [selectedBlockedSlot, setSelectedBlockedSlot] =
    useState<BlockedSlotRecord | null>(null);

  // Manuel Randevu Oluşturma Modalı (FR-5.11)
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualCustomerId, setManualCustomerId] = useState('');
  const [manualPropertyId, setManualPropertyId] = useState('');
  const [manualDate, setManualDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toDateKey(d);
  });
  const [manualHour, setManualHour] = useState('10:00');
  const [manualType, setManualType] = useState<AppointmentType>('FIZIKI');
  const [manualPurpose, setManualPurpose] =
    useState<AppointmentPurpose>('ILAN_GOSTERIMI');

  const [submitting, setSubmitting] = useState(false);

  const loadCalendarData = async () => {
    try {
      const res = await fetchCalendarOverview({
        agency_id: agencyId,
        advisor_name: selectedAdvisor !== 'ALL' ? selectedAdvisor : undefined,
      });
      setAppointments(res.appointments);
      setBlockedSlots(res.blocked_slots);
      if (res.working_hours) {
        setWorkStart(
          `${String(res.working_hours.start_hour).padStart(2, '0')}:00`,
        );
        setWorkEnd(
          `${String(res.working_hours.end_hour).padStart(2, '0')}:00`,
        );
        if (Array.isArray(res.working_hours.working_days)) {
          setWorkingDays(res.working_hours.working_days);
        }
        if (
          res.working_hours.break_start_hour != null &&
          res.working_hours.break_end_hour != null
        ) {
          setBreakEnabled(true);
          setBreakStart(
            `${String(res.working_hours.break_start_hour).padStart(2, '0')}:00`,
          );
          setBreakEnd(
            `${String(res.working_hours.break_end_hour).padStart(2, '0')}:00`,
          );
        } else {
          setBreakEnabled(false);
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadCalendarData();
    const handleFocus = () => {
      if (document.visibilityState === 'visible') {
        void loadCalendarData();
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [agencyId, selectedAdvisor]);

  useEffect(() => {
    void fetchCustomers({ agency_id: agencyId })
      .then((res) => {
        setCrmCustomers(res.customers);
        if (res.customers[0] && !manualCustomerId) {
          setManualCustomerId(String(res.customers[0].id));
        }
      })
      .catch(() => {});
    void fetchProperties({ agency_id: agencyId, status: 'AKTIF' })
      .then((res) => setAgencyProperties(res.properties))
      .catch(() => {});
  }, [agencyId]);

  const pendingAppointments = useMemo(
    () => appointments.filter((a) => a.status === 'ONAY_BEKLIYOR'),
    [appointments],
  );

  const pastAppointments = useMemo(() => {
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
  }, [appointments, pastStartDate, pastEndDate]);

  // Aylık 42 günlük veya Haftalık 7 günlük ızgara hücrelerini üret
  const calendarDays = useMemo(() => {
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
  }, [cursorDate, viewMode]);

  const eventsByDate = useMemo(() => {
    const map: Record<
      string,
      {
        appointments: CalendarAppointmentRecord[];
        blocked: BlockedSlotRecord[];
      }
    > = {};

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
  }, [appointments, blockedSlots]);

  const handleNavigatePeriod = (dir: -1 | 0 | 1) => {
    if (dir === 0) {
      setCursorDate(new Date());
      return;
    }
    const next = new Date(cursorDate);
    if (viewMode === 'month') {
      next.setMonth(next.getMonth() + dir);
    } else if (viewMode === 'week') {
      next.setDate(next.getDate() + dir * 7);
    } else {
      next.setDate(next.getDate() + dir);
    }
    setCursorDate(next);
  };

  const handleApproveAppointment = async (apptId: number) => {
    setSubmitting(true);
    try {
      const res = await approveAppointment(apptId);
      onNotify(res.message);
      setSelectedAppt(null);
      await loadCalendarData();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Randevu talebi onaylanamadı.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAppointmentEdit = async () => {
    if (!selectedAppt) return;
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
      setSelectedAppt(null);
      onNotify('Randevu bilgileri güncellendi.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Randevu güncellenemedi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateManualAppointment = async () => {
    if (!manualCustomerId) {
      onNotify('Lütfen kayıtlı bir müşteri seçiniz.');
      return;
    }
    const startH = Number(manualHour.split(':')[0]);
    const endH = `${String(startH + 1).padStart(2, '0')}:00`;
    setSubmitting(true);
    try {
      const res = await createAppointment({
        agency_id: agencyId,
        customer_id: Number(manualCustomerId),
        property_id: manualPropertyId ? Number(manualPropertyId) : null,
        advisor_name:
          selectedAdvisor !== 'ALL' ? selectedAdvisor : session.full_name,
        appointment_type: manualType,
        purpose: manualPurpose,
        start_time: `${manualDate}T${manualHour}:00+03:00`,
        end_time: `${manualDate}T${endH}:00+03:00`,
      });
      onNotify(res.message);
      setManualModalOpen(false);
      await loadCalendarData();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Manuel randevu oluşturulamadı.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateBlockedRange = async () => {
    if (blockDate < todayKey) {
      onNotify('Geçmiş bir tarih için saat aralığı kapatılamaz.');
      return;
    }
    const startH = Number(blockStartHour.split(':')[0]);
    const endH = Number(blockEndHour.split(':')[0]);
    if (endH <= startH) {
      onNotify('Bitiş saati başlangıç saatinden büyük olmalıdır.');
      return;
    }
    const repCount =
      blockRepeatMode === 'NONE'
        ? 1
        : Math.max(1, Math.min(14, Number(blockRepeatCount) || 1));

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
        const sIso = `${blockDate}T${String(h).padStart(2, '0')}:00:00+03:00`;
        const eIso = `${blockDate}T${String(h + 1).padStart(2, '0')}:00:00+03:00`;
        await createBlockedSlot({
          agency_id: agencyId,
          advisor_name: resolvedAdvisorName,
          start_time: sIso,
          end_time: eIso,
          reason: blockReason.trim() || 'Manuel Kapatılan Mesai Aralığı',
          repeat_mode: blockRepeatMode,
          repeat_count: repCount,
        });
      }
      await loadCalendarData();
      setBlockModalOpen(false);
      setBlockRepeatMode('NONE');
      onNotify(
        `${blockDate} günü ${blockStartHour} - ${blockEndHour} aralığı randevuya kapatıldı.`,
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

  const handleDeleteBlocked = async (slotId: number) => {
    setSubmitting(true);
    try {
      await deleteBlockedSlot(slotId);
      setBlockedSlots((prev) => prev.filter((b) => b.id !== slotId));
      setSelectedBlockedSlot(null);
      onNotify('Kapalı saat aralığı tekrar randevuya açıldı.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveWorkingHours = async () => {
    const startH = Number(workStart.split(':')[0]);
    const endH = Number(workEnd.split(':')[0]);
    if (endH <= startH) {
      onNotify('Mesai bitiş saati başlangıçtan büyük olmalıdır.');
      return;
    }
    const bStartH = Number(breakStart.split(':')[0]);
    const bEndH = Number(breakEnd.split(':')[0]);
    if (breakEnabled && (bStartH < startH || bEndH > endH || bEndH <= bStartH)) {
      onNotify('Mola saatleri mesai saatleri içinde olmalı ve bitiş başlangıçtan büyük olmalıdır.');
      return;
    }
    if (workingDays.length === 0) {
      onNotify('En az bir çalışma günü seçmelisiniz.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await updateAgencyWorkingHours(agencyId, {
        start_hour: startH,
        end_hour: endH,
        break_start_hour: breakEnabled ? bStartH : null,
        break_end_hour: breakEnabled ? bEndH : null,
        working_days: workingDays,
      });
      setWorkingDays(res.working_hours.working_days);
      setWorkModalOpen(false);
      onNotify(res.message);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Mesai saatleri güncellenemedi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const todayKey = toDateKey(new Date());
  const cursorKey = toDateKey(cursorDate);
  const cursorDayEvents = eventsByDate[cursorKey] ?? {
    appointments: [],
    blocked: [],
  };

  const HOUR_OPTIONS = Array.from({ length: 14 }, (_, i) => {
    const h = String(8 + i).padStart(2, '0');
    return { value: `${h}:00`, label: `${h}:00` };
  });

  const canAddNotesToSelected = Boolean(
    selectedAppt &&
      (selectedAppt.hours_until_start <= 0 ||
        selectedAppt.status === 'TAMAMLANDI' ||
        editStatus === 'TAMAMLANDI'),
  );

  return (
    <PageContainer
      size="wide"
      title="Randevu Takvimi"
      actions={
        <>
          {isCalendarManager && (
            <Select
              selectSize="sm"
              pill
              inline
              value={selectedAdvisor}
              onChange={setSelectedAdvisor}
              options={[
                { value: 'ALL', label: 'Danışman: Tümü' },
                ...advisors.map((a) => ({
                  value: a.full_name,
                  label: `Danışman: ${a.full_name}`,
                })),
              ]}
            />
          )}
          <Button
            variant="outline"
            size="sm"
            pill
            leftIcon={<Clock size={14} />}
            onClick={() => setWorkModalOpen(true)}
            title={`Mesai (${workStart} - ${workEnd} • ${workingDays.length} gün)`}
          >
            Mesai Ayarları
          </Button>
          <Button
            variant="outline-primary"
            size="sm"
            pill
            leftIcon={<CalendarPlus size={14} />}
            onClick={() => setManualModalOpen(true)}
          >
            Manuel Randevu Ekle
          </Button>
          <Button
            variant="primary"
            size="sm"
            pill
            leftIcon={<Plus size={15} />}
            onClick={() => {
              const targetKey = toDateKey(cursorDate);
              setBlockDate(targetKey < todayKey ? todayKey : targetKey);
              setBlockModalOpen(true);
            }}
          >
            Saat Aralığı Kapat
          </Button>
        </>
      }
    >
      {/* FR-5.4 / FR-5.5: Onay Bekleyen Talepler (Reddetme yoktur; yalnızca Onayla) */}
      {pendingAppointments.length > 0 && (
        <Card
          padding="md"
          style={{
            marginBottom: '16px',
            borderColor: 'var(--color-warning-border)',
            backgroundColor: 'var(--color-bg-surface)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              flexWrap: 'wrap',
              marginBottom: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Badge variant="warning">
                Onay Bekleyen Talepler ({pendingAppointments.length})
              </Badge>
              <span
                style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}
              >
                Talepler yalnızca onaylanır; müsait değilseniz ilgili
                saati kapatınız (6 saat kala onaylanmayan talepler otomatik
                düşer).
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {pendingAppointments.map((appt) => (
              <div
                key={appt.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--color-bg-surface-alt)',
                  border: '1px solid var(--color-border-subtle)',
                }}
              >
                <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                  <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                    {appt.customer_name}
                    {appt.customer_phone ? ` (${appt.customer_phone})` : ''}
                  </div>
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--color-text-muted)',
                      marginTop: '2px',
                    }}
                  >
                    <strong>{formatDateTimeTR(appt.start_time)}</strong> •{' '}
                    {formatAppointmentTypeLabel(appt.appointment_type)} •{' '}
                    {appt.property_title ||
                      formatAppointmentPurposeLabel(appt.purpose)}
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  pill
                  disabled={submitting}
                  leftIcon={<CheckCircle2 size={14} />}
                  onClick={() => void handleApproveAppointment(appt.id)}
                >
                  Onayla
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="apple-cal-card">
        {/* Apple Calendar Üst Araç Çubuğu */}
        <div className="apple-cal-toolbar">
          <h2 className="apple-cal-month-title">
            {viewMode === 'day'
              ? `${cursorDate.getDate()} ${MONTHS_TR[cursorDate.getMonth()]} `
              : `${MONTHS_TR[cursorDate.getMonth()]} `}
            <span>{cursorDate.getFullYear()}</span>
          </h2>

          <Tabs
            variant="segmented"
            value={viewMode}
            onChange={(v) =>
              setViewMode(v as 'month' | 'week' | 'day' | 'past')
            }
            items={[
              { value: 'month', label: 'Ay' },
              { value: 'week', label: 'Hafta' },
              { value: 'day', label: 'Gün' },
              { value: 'past', label: 'Geçmiş' },
            ]}
          />

          {viewMode !== 'past' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => handleNavigatePeriod(-1)}
                aria-label="Önceki"
              >
                <ChevronLeft size={16} />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleNavigatePeriod(0)}
              >
                Bugün
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => handleNavigatePeriod(1)}
                aria-label="Sonraki"
              >
                <ChevronRight size={16} />
              </Button>
            </div>
          )}
        </div>

        {/* GÖRÜNÜM 1: AY & HAFTA */}
        {(viewMode === 'month' || viewMode === 'week') && (
          <div className="apple-cal-grid-scroll">
            <div className="apple-cal-weekdays">
              {WEEKDAYS_TR.map((dayName) => (
                <div key={dayName} className="apple-cal-weekday-cell">
                  {dayName}
                </div>
              ))}
            </div>

            <div className="apple-cal-grid">
              {calendarDays.map(({ date, inMonth }) => {
                const key = toDateKey(date);
                const isToday = key === todayKey;
                const dayOfWeek = (date.getDay() + 6) % 7;
                const dayLabel = WEEKDAYS_TR[dayOfWeek];
                const isClosedDay = !workingDays.includes(dayLabel);
                const dayEvents = eventsByDate[key];

                return (
                  <div
                    key={key}
                    className={cn(
                      'apple-cal-day-cell',
                      !inMonth && 'is-outside-month',
                      isClosedDay && 'is-weekend',
                    )}
                    onClick={() => {
                      setBlockDate(key < todayKey ? todayKey : key);
                      setBlockModalOpen(true);
                    }}
                  >
                    <div className="apple-cal-day-top">
                      <span
                        className={cn(
                          'apple-cal-day-num',
                          isToday && 'is-today',
                        )}
                      >
                        {date.getDate()}
                      </span>
                    </div>

                    <div className="apple-cal-events-stack">
                      {dayEvents?.appointments.map((appt) => {
                        const pillClass =
                          appt.status === 'TAMAMLANDI'
                            ? 'type-completed'
                            : appt.status === 'IPTAL_EDILDI' ||
                                appt.status === 'DUSTU'
                              ? 'type-cancelled'
                              : appt.status === 'ONAY_BEKLIYOR'
                                ? 'type-blocked'
                                : 'type-active';
                        return (
                          <button
                            key={`appt-${appt.id}`}
                            type="button"
                            className={cn('apple-cal-event-pill', pillClass)}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedAppt(appt);
                              setEditStatus(appt.status);
                              setEditNotes(appt.meeting_notes || '');
                            }}
                            title={`${appt.customer_name} (${formatAppointmentStatusLabel(appt.status)}) — ${appt.property_title}`}
                          >
                            <span className="apple-cal-event-title">
                              {appt.status === 'ONAY_BEKLIYOR' ? '⏳ ' : '● '}
                              {appt.customer_name}
                            </span>
                            <span className="apple-cal-event-time">
                              {toIstanbulTimeHHMM(appt.start_time)}
                            </span>
                          </button>
                        );
                      })}

                      {dayEvents?.blocked.map((blk) => (
                        <button
                          key={`blk-${blk.id}`}
                          type="button"
                          className="apple-cal-event-pill type-blocked"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedBlockedSlot(blk);
                          }}
                          title={`Kapalı: ${blk.reason}`}
                        >
                          <span className="apple-cal-event-title">
                            Kapalı: {blk.reason}
                          </span>
                          <span className="apple-cal-event-time">
                            {toIstanbulTimeHHMM(blk.start_time)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* GÖRÜNÜM 2: GÜNLÜK PROGRAM (FR-5.1) */}
        {viewMode === 'day' && (
          <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {HOUR_OPTIONS.map((opt) => {
              const hourPrefix = opt.value.slice(0, 2);
              const hourAppts = cursorDayEvents.appointments.filter(
                (a) => toIstanbulTimeHHMM(a.start_time).slice(0, 2) === hourPrefix,
              );
              const hourBlocks = cursorDayEvents.blocked.filter(
                (b) => toIstanbulTimeHHMM(b.start_time).slice(0, 2) === hourPrefix,
              );
              return (
                <div
                  key={opt.value}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '64px minmax(0, 1fr)',
                    gap: '12px',
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: '10px',
                    border: '1px solid var(--color-border-subtle)',
                    backgroundColor: 'var(--color-bg-surface-alt)',
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--color-text-muted)' }}>
                    {opt.value}
                  </span>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    {hourAppts.map((appt) => (
                      <Button
                        key={appt.id}
                        variant={appt.status === 'ONAY_BEKLIYOR' ? 'outline-primary' : 'outline'}
                        size="sm"
                        pill
                        onClick={() => {
                          setSelectedAppt(appt);
                          setEditStatus(appt.status);
                          setEditNotes(appt.meeting_notes || '');
                        }}
                      >
                        {appt.customer_name} ({formatAppointmentStatusLabel(appt.status)})
                      </Button>
                    ))}
                    {hourBlocks.map((blk) => (
                      <Button
                        key={blk.id}
                        variant="ghost"
                        size="sm"
                        pill
                        onClick={() => setSelectedBlockedSlot(blk)}
                      >
                        🔒 {blk.reason}
                      </Button>
                    ))}
                    {hourAppts.length === 0 && hourBlocks.length === 0 && (
                      <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                        Müsait
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* GÖRÜNÜM 3: GEÇMİŞ RANDEVULAR & GÖRÜŞME NOTLARI (FR-5.9 / UC-5.5) */}
        {viewMode === 'past' && (
          <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
                gap: '10px',
              }}
            >
              <Input
                label="Başlangıç Tarihi"
                type="date"
                value={pastStartDate}
                onChange={(e) => setPastStartDate(e.target.value)}
              />
              <Input
                label="Bitiş Tarihi"
                type="date"
                value={pastEndDate}
                onChange={(e) => setPastEndDate(e.target.value)}
              />
            </div>

            {pastAppointments.length === 0 ? (
              <div
                style={{
                  padding: '24px',
                  textAlign: 'center',
                  color: 'var(--color-text-muted)',
                  fontSize: '13.5px',
                }}
              >
                Seçili tarih aralığında geçmiş randevu kaydı bulunamadı.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {pastAppointments.map((appt) => (
                  <div
                    key={appt.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                      padding: '12px 14px',
                      borderRadius: '12px',
                      border: '1px solid var(--color-border-subtle)',
                      backgroundColor: 'var(--color-bg-surface-alt)',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '14px' }}>{appt.customer_name}</strong>
                        <Badge variant="neutral">
                          {formatAppointmentStatusLabel(appt.status)}
                        </Badge>
                      </div>
                      <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                        {formatDateTimeTR(appt.start_time)} •{' '}
                        {appt.property_title &&
                        appt.property_id &&
                        onSelectProperty ? (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectProperty(appt.property_id as number)
                            }
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              color: 'var(--color-primary)',
                              fontWeight: 600,
                              textDecoration: 'underline',
                              cursor: 'pointer',
                              fontSize: 'inherit',
                              textAlign: 'left',
                            }}
                          >
                            {appt.property_title}
                          </button>
                        ) : (
                          appt.property_title ||
                          formatAppointmentPurposeLabel(appt.purpose)
                        )}
                      </div>
                      {appt.meeting_notes && (
                        <div style={{ fontSize: '12.5px', marginTop: '4px', color: 'var(--color-text-body)' }}>
                          Not: {appt.meeting_notes}
                        </div>
                      )}
                    </div>
                    <Button
                      variant="outline-primary"
                      size="sm"
                      pill
                      leftIcon={<FileText size={13} />}
                      onClick={() => {
                        setSelectedAppt(appt);
                        setEditStatus(appt.status);
                        setEditNotes(appt.meeting_notes || '');
                      }}
                    >
                      {appt.meeting_notes ? 'Notu Düzenle' : 'Not Ekle'}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal 1: Randevu Detayı, Onaylama ve Geçmiş Görüşme Notu */}
      <Modal
        isOpen={Boolean(selectedAppt)}
        onClose={() => setSelectedAppt(null)}
        title="Randevu Detayı ve Durum Yönetimi"
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              pill
              onClick={() => setSelectedAppt(null)}
            >
              Kapat
            </Button>
            {selectedAppt?.status === 'ONAY_BEKLIYOR' ? (
              <Button
                variant="primary"
                pill
                disabled={submitting}
                leftIcon={<CheckCircle2 size={14} />}
                onClick={() => void handleApproveAppointment(selectedAppt.id)}
              >
                {submitting ? 'Onaylanıyor...' : 'Talebi Onayla'}
              </Button>
            ) : (
              <Button
                variant="primary"
                pill
                disabled={submitting}
                onClick={() => void handleSaveAppointmentEdit()}
              >
                {submitting ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
              </Button>
            )}
          </>
        }
      >
        {selectedAppt && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '12px',
                backgroundColor: 'var(--color-bg-surface-alt)',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <div style={{ fontWeight: 800, fontSize: '15px' }}>
                {selectedAppt.customer_name}
                {selectedAppt.customer_phone
                  ? ` (${selectedAppt.customer_phone})`
                  : ''}
              </div>
              <div style={{ fontSize: '13px', color: 'var(--color-text-body)' }}>
                {selectedAppt.property_title ||
                  formatAppointmentPurposeLabel(selectedAppt.purpose)}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                {formatDateTimeTR(selectedAppt.start_time)} •{' '}
                {formatAppointmentTypeLabel(selectedAppt.appointment_type)}
                {selectedAppt.advisor_name
                  ? ` • Danışman: ${selectedAppt.advisor_name}`
                  : ''}
              </div>
            </div>

            {selectedAppt.status === 'ONAY_BEKLIYOR' ? (
              <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                Bu talep şu an <strong>Onay Bekliyor</strong>. Onaylamak için
                aşağıdaki butona tıklayabilirsiniz; bu saatte müsait değilseniz
                ilgili saat aralığını takvimden kapatabilirsiniz.
              </div>
            ) : (
              <>
                <Select
                  label="Randevu Durumu"
                  value={editStatus}
                  onChange={setEditStatus}
                  options={[
                    { value: 'AKTIF', label: 'Onaylandı / Planlandı' },
                    { value: 'TAMAMLANDI', label: 'Görüşme Tamamlandı' },
                    ...(selectedAppt.can_cancel ||
                    selectedAppt.status === 'IPTAL_EDILDI'
                      ? [{ value: 'IPTAL_EDILDI', label: 'İptal Edildi' }]
                      : []),
                    ...(selectedAppt.status === 'DUSTU'
                      ? [{ value: 'DUSTU', label: 'Düştü (Onay Süresi Doldu)' }]
                      : []),
                  ]}
                />

                {selectedAppt.status === 'AKTIF' && !selectedAppt.can_cancel && (
                  <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>
                    Randevuya 6 saatten az kaldığı için iptal seçeneği
                    pasifleştirilmiştir.
                  </div>
                )}

                {canAddNotesToSelected ? (
                  <Input
                    label="Görüşme Notu (Yalnızca Emlakçı Görür)"
                    multiline
                    rows={3}
                    maxLength={1000}
                    showCharCount
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Müşteri geri bildirimi veya teklif notları..."
                  />
                ) : (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--color-bg-surface-alt)',
                      fontSize: '12px',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    Görüşme notu yalnızca tarihi geçmiş veya tamamlanmış
                    randevulara eklenebilir.
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Modal 2: Tek Seferde veya Tekrarlı Saat Aralığı Kapatma */}
      <Modal
        isOpen={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title="Takvimde Saat Aralığı Kapat"
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              pill
              onClick={() => setBlockModalOpen(false)}
            >
              Vazgeç
            </Button>
            <Button
              variant="primary"
              pill
              leftIcon={<Lock size={14} />}
              disabled={submitting}
              onClick={() => void handleCreateBlockedRange()}
            >
              {submitting ? 'Kapatılıyor...' : 'Seçili Aralığı Kapat'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <Input
            label="Tarih"
            type="date"
            min={todayKey}
            value={blockDate}
            onChange={(e) => setBlockDate(e.target.value)}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Select
              label="Başlangıç Saati"
              value={blockStartHour}
              onChange={setBlockStartHour}
              options={HOUR_OPTIONS}
            />
            <Select
              label="Bitiş Saati"
              value={blockEndHour}
              onChange={setBlockEndHour}
              options={HOUR_OPTIONS}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Select
              label="Tekrar"
              value={blockRepeatMode}
              onChange={(v) =>
                setBlockRepeatMode(v as 'NONE' | 'DAILY' | 'WEEKLY')
              }
              options={[
                { value: 'NONE', label: 'Tek Seferlik' },
                { value: 'DAILY', label: 'Her Gün' },
                { value: 'WEEKLY', label: 'Her Hafta' },
              ]}
            />
            {blockRepeatMode !== 'NONE' && (
              <Select
                label="Tekrar Sayısı"
                value={blockRepeatCount}
                onChange={setBlockRepeatCount}
                options={['2', '3', '4', '5', '7', '10', '14'].map((n) => ({
                  value: n,
                  label:
                    blockRepeatMode === 'DAILY'
                      ? `${n} Gün`
                      : `${n} Hafta`,
                }))}
              />
            )}
          </div>
          <Input
            label="Kapatma Nedeni / Açıklama"
            maxLength={160}
            showCharCount
            value={blockReason}
            onChange={(e) => setBlockReason(e.target.value)}
            placeholder="Örn: Tapu Dairesi Randevusu / Öğle Arası"
          />
        </div>
      </Modal>

      {/* Modal 3: Kapatılan Saati Tekrar Açma */}
      <Modal
        isOpen={Boolean(selectedBlockedSlot)}
        onClose={() => setSelectedBlockedSlot(null)}
        title="Kapalı Saat Dilimi"
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              pill
              onClick={() => setSelectedBlockedSlot(null)}
            >
              Kapat
            </Button>
            {selectedBlockedSlot && (
              <Button
                variant="danger"
                pill
                leftIcon={<Trash2 size={14} />}
                disabled={submitting}
                onClick={() => void handleDeleteBlocked(selectedBlockedSlot.id)}
              >
                Kilidi Kaldır (Randevuya Aç)
              </Button>
            )}
          </>
        }
      >
        {selectedBlockedSlot && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <Badge variant="warning">Randevuya Kapalı</Badge>
            <div style={{ fontWeight: 700, fontSize: '15px' }}>
              {selectedBlockedSlot.reason}
            </div>
            <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
              Başlangıç: {formatDateTimeTR(selectedBlockedSlot.start_time)}
              <br />
              Bitiş: {formatDateTimeTR(selectedBlockedSlot.end_time)}
            </div>
          </div>
        )}
      </Modal>

      {/* Modal 4: Kurumsal Mesai Saatleri ve Çalışma Günleri Ayarı */}
      <Modal
        isOpen={workModalOpen}
        onClose={() => setWorkModalOpen(false)}
        title="Kurumsal Mesai Saatleri ve Çalışma Günleri"
        size="sm"
        footer={
          <Button
            variant="primary"
            pill
            disabled={submitting}
            onClick={() => void handleSaveWorkingHours()}
          >
            {submitting ? 'Kaydediliyor...' : 'Mesai Ayarlarını Kaydet'}
          </Button>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Select
              label="Mesai Başlangıcı (TSİ)"
              value={workStart}
              onChange={setWorkStart}
              options={HOUR_OPTIONS}
            />
            <Select
              label="Mesai Bitişi (TSİ)"
              value={workEnd}
              onChange={setWorkEnd}
              options={HOUR_OPTIONS}
            />
          </div>

          <div>
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 700,
                color: 'var(--color-text-secondary)',
                marginBottom: '8px',
              }}
            >
              Ofis Çalışma Günleri
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {WEEKDAYS_TR.map((day) => {
                const active = workingDays.includes(day);
                return (
                  <Button
                    key={day}
                    variant={active ? 'primary' : 'outline'}
                    size="sm"
                    pill
                    onClick={() =>
                      setWorkingDays((prev) =>
                        prev.includes(day)
                          ? prev.filter((d) => d !== day)
                          : [...prev, day],
                      )
                    }
                  >
                    {day}
                  </Button>
                );
              })}
            </div>
          </div>

          <div
            style={{
              paddingTop: '10px',
              borderTop: '1px solid var(--color-border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={breakEnabled}
                onChange={(e) => setBreakEnabled(e.target.checked)}
                style={{ width: '16px', height: '16px', accentColor: 'var(--color-primary)' }}
              />
              Öğle Arası / Mola Saatlerini Otomatik Kapat
            </label>
            {breakEnabled && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <Select
                  label="Mola Başlangıcı"
                  value={breakStart}
                  onChange={setBreakStart}
                  options={HOUR_OPTIONS}
                />
                <Select
                  label="Mola Bitişi"
                  value={breakEnd}
                  onChange={setBreakEnd}
                  options={HOUR_OPTIONS}
                />
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* Modal 5: FR-5.11 Manuel Randevu Oluşturma */}
      <Modal
        isOpen={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        title="Manuel Randevu Oluştur (Doğrudan Onaylı)"
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              pill
              onClick={() => setManualModalOpen(false)}
            >
              Vazgeç
            </Button>
            <Button
              variant="primary"
              pill
              disabled={submitting}
              leftIcon={<CalendarPlus size={14} />}
              onClick={() => void handleCreateManualAppointment()}
            >
              {submitting ? 'Oluşturuluyor...' : 'Randevuyu Kaydet'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Select
            label="Kayıtlı Müşteri"
            value={manualCustomerId}
            onChange={setManualCustomerId}
            options={crmCustomers.map((c) => ({
              value: String(c.id),
              label: `${c.full_name} (${c.mobile_phone})`,
            }))}
          />
          <Select
            label="İlgili İlan (Opsiyonel)"
            value={manualPropertyId}
            onChange={setManualPropertyId}
            options={[
              { value: '', label: 'Genel / İlan Seçilmedi' },
              ...agencyProperties.map((p) => ({
                value: String(p.id),
                label: `#${p.id} ${p.title.slice(0, 42)}`,
              })),
            ]}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <Input
              label="Tarih"
              type="date"
              min={todayKey}
              value={manualDate}
              onChange={(e) => setManualDate(e.target.value)}
            />
            <Select
              label="Saat"
              value={manualHour}
              onChange={setManualHour}
              options={HOUR_OPTIONS}
            />
          </div>
          <Select
            label="Görüşme Şekli"
            value={manualType}
            onChange={(v) => setManualType(v as AppointmentType)}
            options={[
              { value: 'FIZIKI', label: 'Fiziki Gösterim' },
              { value: 'TELEFON', label: 'Telefon / Online' },
            ]}
          />
          <Select
            label="Randevu Amacı"
            value={manualPurpose}
            onChange={(v) => setManualPurpose(v as AppointmentPurpose)}
            options={[
              { value: 'ILAN_GOSTERIMI', label: 'İlan Gösterimi' },
              {
                value: 'MULK_SATIS_YETKISI',
                label: 'Mülk Satış / Kiralama Yetkisi',
              },
              { value: 'GENEL_DANISMANLIK', label: 'Genel Danışmanlık' },
            ]}
          />
        </div>
      </Modal>
    </PageContainer>
  );
}

export default CalendarPage;
