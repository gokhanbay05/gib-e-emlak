import React from 'react';
import { Button } from '../../components/core';
import { toIstanbulTimeHHMM } from '../../lib/utils';
import type {
  BlockedSlotRecord,
  CalendarAppointmentRecord,
} from '../../types';
import { formatAppointmentStatusLabel } from '../../utils/formatters';
import { HOUR_OPTIONS, type DayEventsBucket } from './calendarUtils';

export interface CalendarDayScheduleProps {
  cursorDayEvents: DayEventsBucket;
  onSelectAppointment: (appt: CalendarAppointmentRecord) => void;
  onSelectBlockedSlot: (slot: BlockedSlotRecord) => void;
}

export function CalendarDaySchedule({
  cursorDayEvents,
  onSelectAppointment,
  onSelectBlockedSlot,
}: CalendarDayScheduleProps) {
  return (
    <div
      style={{
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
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
            <span
              style={{
                fontWeight: 700,
                fontSize: '13px',
                color: 'var(--color-text-muted)',
              }}
            >
              {opt.value}
            </span>
            <div
              style={{
                display: 'flex',
                gap: '8px',
                flexWrap: 'wrap',
                alignItems: 'center',
              }}
            >
              {hourAppts.map((appt) => (
                <Button
                  key={appt.id}
                  variant={
                    appt.status === 'ONAY_BEKLIYOR'
                      ? 'outline-primary'
                      : 'outline'
                  }
                  size="sm"
                  pill
                  onClick={() => onSelectAppointment(appt)}
                >
                  {appt.customer_name} (
                  {formatAppointmentStatusLabel(appt.status)})
                </Button>
              ))}
              {hourBlocks.map((blk) => (
                <Button
                  key={blk.id}
                  variant="ghost"
                  size="sm"
                  pill
                  onClick={() => onSelectBlockedSlot(blk)}
                >
                  🔒 {blk.reason}
                </Button>
              ))}
              {hourAppts.length === 0 && hourBlocks.length === 0 && (
                <span
                  style={{
                    fontSize: '12px',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  Müsait
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
