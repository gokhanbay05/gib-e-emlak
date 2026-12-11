import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
} from 'lucide-react';
import { Button, Select, Tabs } from '../components/core';
import { PageContainer } from '../components/layout';
import { AppointmentDetailModal } from '../features/calendar/AppointmentDetailModal';
import { BlockTimeRangeModal } from '../features/calendar/BlockTimeRangeModal';
import { CalendarDaySchedule } from '../features/calendar/CalendarDaySchedule';
import { CalendarMonthWeekGrid } from '../features/calendar/CalendarMonthWeekGrid';
import {
  MONTHS_TR,
  buildCalendarDays,
  filterPastAppointments,
  groupEventsByDate,
  toDateKey,
  type CalendarViewMode,
} from '../features/calendar/calendarUtils';
import { ManualAppointmentModal } from '../features/calendar/ManualAppointmentModal';
import { PastAppointmentsView } from '../features/calendar/PastAppointmentsView';
import { PendingApprovalsBanner } from '../features/calendar/PendingApprovalsBanner';
import { UnblockSlotModal } from '../features/calendar/UnblockSlotModal';
import { useCalendarData } from '../features/calendar/useCalendarData';
import { WorkingHoursModal } from '../features/calendar/WorkingHoursModal';
import { getAdvisorsForAgency } from '../lib/advisors';
import type {
  BlockedSlotRecord,
  CalendarAppointmentRecord,
  UserSession,
} from '../types';
import '../css/pages/CalendarPage.css';

export interface CalendarPageProps {
  session: UserSession;
  onSelectProperty?: (propertyId: number) => void;
  onNotify: (msg: string) => void;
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
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [pastStartDate, setPastStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toDateKey(d);
  });
  const [pastEndDate, setPastEndDate] = useState(() => toDateKey(new Date()));

  const [workModalOpen, setWorkModalOpen] = useState(false);
  const [selectedAppt, setSelectedAppt] =
    useState<CalendarAppointmentRecord | null>(null);
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [blockInitialDate, setBlockInitialDate] = useState(() =>
    toDateKey(new Date()),
  );
  const [selectedBlockedSlot, setSelectedBlockedSlot] =
    useState<BlockedSlotRecord | null>(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);

  const todayKey = toDateKey(new Date());
  const cal = useCalendarData({
    agencyId,
    selectedAdvisor,
    session,
    advisors,
    todayKey,
    onNotify,
  });

  const pendingAppointments = useMemo(
    () => cal.appointments.filter((a) => a.status === 'ONAY_BEKLIYOR'),
    [cal.appointments],
  );
  const pastAppointments = useMemo(
    () =>
      filterPastAppointments(cal.appointments, pastStartDate, pastEndDate),
    [cal.appointments, pastStartDate, pastEndDate],
  );
  const calendarDays = useMemo(
    () => buildCalendarDays(cursorDate, viewMode),
    [cursorDate, viewMode],
  );
  const eventsByDate = useMemo(
    () => groupEventsByDate(cal.appointments, cal.blockedSlots),
    [cal.appointments, cal.blockedSlots],
  );

  const cursorKey = toDateKey(cursorDate);
  const cursorDayEvents = eventsByDate[cursorKey] ?? {
    appointments: [],
    blocked: [],
  };

  const handleNavigatePeriod = (dir: -1 | 0 | 1) => {
    if (dir === 0) {
      setCursorDate(new Date());
      return;
    }
    const next = new Date(cursorDate);
    if (viewMode === 'month') next.setMonth(next.getMonth() + dir);
    else if (viewMode === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setDate(next.getDate() + dir);
    setCursorDate(next);
  };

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
            title={`Mesai (${cal.workStart} - ${cal.workEnd} • ${cal.workingDays.length} gün)`}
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
              setBlockInitialDate(targetKey < todayKey ? todayKey : targetKey);
              setBlockModalOpen(true);
            }}
          >
            Saat Aralığı Kapat
          </Button>
        </>
      }
    >
      <PendingApprovalsBanner
        pendingAppointments={pendingAppointments}
        submitting={cal.submitting}
        onApprove={(id) =>
          void cal.handleApproveAppointment(id, () => setSelectedAppt(null))
        }
      />

      <div className="apple-cal-card">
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
            onChange={(v) => setViewMode(v as CalendarViewMode)}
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

        {(viewMode === 'month' || viewMode === 'week') && (
          <CalendarMonthWeekGrid
            calendarDays={calendarDays}
            workingDays={cal.workingDays}
            eventsByDate={eventsByDate}
            todayKey={todayKey}
            onSelectDayToBlock={(dateKey) => {
              setBlockInitialDate(dateKey);
              setBlockModalOpen(true);
            }}
            onSelectAppointment={setSelectedAppt}
            onSelectBlockedSlot={setSelectedBlockedSlot}
          />
        )}

        {viewMode === 'day' && (
          <CalendarDaySchedule
            cursorDayEvents={cursorDayEvents}
            onSelectAppointment={setSelectedAppt}
            onSelectBlockedSlot={setSelectedBlockedSlot}
          />
        )}

        {viewMode === 'past' && (
          <PastAppointmentsView
            pastStartDate={pastStartDate}
            pastEndDate={pastEndDate}
            onChangeStartDate={setPastStartDate}
            onChangeEndDate={setPastEndDate}
            pastAppointments={pastAppointments}
            onSelectProperty={onSelectProperty}
            onSelectAppointment={setSelectedAppt}
          />
        )}
      </div>

      <AppointmentDetailModal
        appointment={selectedAppt}
        submitting={cal.submitting}
        onClose={() => setSelectedAppt(null)}
        onApprove={(id) =>
          void cal.handleApproveAppointment(id, () => setSelectedAppt(null))
        }
        onSave={(appt, status, notes) =>
          void cal.handleSaveAppointmentEdit(appt, status, notes, () =>
            setSelectedAppt(null),
          )
        }
      />

      <BlockTimeRangeModal
        isOpen={blockModalOpen}
        todayKey={todayKey}
        initialDate={blockInitialDate}
        submitting={cal.submitting}
        onClose={() => setBlockModalOpen(false)}
        onSubmit={(params, onSuccess) =>
          void cal.handleCreateBlockedRange(params, onSuccess)
        }
      />

      <UnblockSlotModal
        blockedSlot={selectedBlockedSlot}
        submitting={cal.submitting}
        onClose={() => setSelectedBlockedSlot(null)}
        onDelete={(slotId) =>
          void cal.handleDeleteBlocked(slotId, () =>
            setSelectedBlockedSlot(null),
          )
        }
      />

      <WorkingHoursModal
        isOpen={workModalOpen}
        workStart={cal.workStart}
        workEnd={cal.workEnd}
        workingDays={cal.workingDays}
        breakEnabled={cal.breakEnabled}
        breakStart={cal.breakStart}
        breakEnd={cal.breakEnd}
        submitting={cal.submitting}
        onChangeWorkStart={cal.setWorkStart}
        onChangeWorkEnd={cal.setWorkEnd}
        onChangeWorkingDays={cal.setWorkingDays}
        onChangeBreakEnabled={cal.setBreakEnabled}
        onChangeBreakStart={cal.setBreakStart}
        onChangeBreakEnd={cal.setBreakEnd}
        onClose={() => setWorkModalOpen(false)}
        onSave={() =>
          void cal.handleSaveWorkingHours(() => setWorkModalOpen(false))
        }
      />

      <ManualAppointmentModal
        isOpen={manualModalOpen}
        todayKey={todayKey}
        crmCustomers={cal.crmCustomers}
        agencyProperties={cal.agencyProperties}
        submitting={cal.submitting}
        onClose={() => setManualModalOpen(false)}
        onSubmit={(params) =>
          void cal.handleCreateManualAppointment(params, () =>
            setManualModalOpen(false),
          )
        }
      />
    </PageContainer>
  );
}

export default CalendarPage;
