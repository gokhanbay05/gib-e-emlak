import React from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { Input } from '../core';

export interface SlotPickerGridProps {
  date: string;
  todayIso: string;
  slot: string;
  timeSlots: string[];
  pastHours: Set<string>;
  occupiedHours: Set<string>;
  isWorkingDay: boolean;
  selectedWeekday: string;
  workingDays: string[];
  onDateChange: (nextDate: string) => void;
  onSlotChange: (nextSlot: string) => void;
}

export function SlotPickerGrid({
  date,
  todayIso,
  slot,
  timeSlots,
  pastHours,
  occupiedHours,
  isWorkingDay,
  selectedWeekday,
  workingDays,
  onDateChange,
  onSlotChange,
}: SlotPickerGridProps) {
  return (
    <>
      {!isWorkingDay && (
        <div
          style={{
            padding: '9px 12px',
            borderRadius: '10px',
            backgroundColor: 'var(--color-warning-bg, rgba(245,158,11,0.14))',
            color: '#b45309',
            fontSize: '12.5px',
            fontWeight: 600,
          }}
        >
          Ofis seçili tarihte ({selectedWeekday}) kapalıdır. Lütfen çalışma
          günlerinden ({workingDays.join(', ')}) birini seçiniz.
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
          gap: '12px',
        }}
      >
        <Input
          label="Randevu Tarihi"
          type="date"
          min={todayIso}
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
          icon={<Calendar size={15} />}
        />
        <div className="select-container">
          <label className="select-label">Saat Dilimi</label>
          <div className="select-wrapper">
            <select
              value={slot}
              onChange={(e) => onSlotChange(e.target.value)}
              className="select-field"
            >
              {timeSlots.map((s) => {
                const isPast = pastHours.has(s);
                const isTaken = occupiedHours.has(s);
                const isDisabled = isPast || isTaken;
                const endH = String(Number(s.slice(0, 2)) + 1).padStart(2, '0');
                const statusLabel = isPast
                  ? 'Geçti'
                  : isTaken
                    ? 'Dolu'
                    : 'Müsait';
                return (
                  <option key={s} value={s} disabled={isDisabled}>
                    {`${s} - ${endH}:00 (${statusLabel})`}
                  </option>
                );
              })}
            </select>
            <span className="select-chevron">
              <ChevronDown size={15} />
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
