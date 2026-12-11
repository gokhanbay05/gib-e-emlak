import React from 'react';
import { cn, toIstanbulTimeHHMM } from '../../lib/utils';
import type {
  BlockedSlotRecord,
  CalendarAppointmentRecord,
} from '../../types';
import { formatAppointmentStatusLabel } from '../../utils/formatters';
import {
  WEEKDAYS_TR,
  getAppointmentPillClass,
  toDateKey,
  type CalendarGridDay,
  type DayEventsBucket,
} from './calendarUtils';

export interface CalendarMonthWeekGridProps {
  calendarDays: CalendarGridDay[];
  workingDays: string[];
  eventsByDate: Record<string, DayEventsBucket>;
  todayKey: string;
  onSelectDayToBlock: (dateKey: string) => void;
  onSelectAppointment: (appt: CalendarAppointmentRecord) => void;
  onSelectBlockedSlot: (slot: BlockedSlotRecord) => void;
}

export function CalendarMonthWeekGrid({
  calendarDays,
  workingDays,
  eventsByDate,
  todayKey,
  onSelectDayToBlock,
  onSelectAppointment,
  onSelectBlockedSlot,
}: CalendarMonthWeekGridProps) {
  return (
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
              onClick={() => onSelectDayToBlock(key < todayKey ? todayKey : key)}
            >
              <div className="apple-cal-day-top">
                <span
                  className={cn('apple-cal-day-num', isToday && 'is-today')}
                >
                  {date.getDate()}
                </span>
              </div>

              <div className="apple-cal-events-stack">
                {dayEvents?.appointments.map((appt) => {
                  const pillClass = getAppointmentPillClass(appt.status);
                  return (
                    <button
                      key={`appt-${appt.id}`}
                      type="button"
                      className={cn('apple-cal-event-pill', pillClass)}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectAppointment(appt);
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
                      onSelectBlockedSlot(blk);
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
  );
}
