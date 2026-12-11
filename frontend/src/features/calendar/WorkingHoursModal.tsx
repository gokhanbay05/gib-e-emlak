import React from 'react';
import { Button, Modal, Select } from '../../components/core';
import { HOUR_OPTIONS, WEEKDAYS_TR } from './calendarUtils';

export interface WorkingHoursModalProps {
  isOpen: boolean;
  workStart: string;
  workEnd: string;
  workingDays: string[];
  breakEnabled: boolean;
  breakStart: string;
  breakEnd: string;
  submitting: boolean;
  onChangeWorkStart: (val: string) => void;
  onChangeWorkEnd: (val: string) => void;
  onChangeWorkingDays: React.Dispatch<React.SetStateAction<string[]>>;
  onChangeBreakEnabled: (val: boolean) => void;
  onChangeBreakStart: (val: string) => void;
  onChangeBreakEnd: (val: string) => void;
  onClose: () => void;
  onSave: () => void;
}

export function WorkingHoursModal({
  isOpen,
  workStart,
  workEnd,
  workingDays,
  breakEnabled,
  breakStart,
  breakEnd,
  submitting,
  onChangeWorkStart,
  onChangeWorkEnd,
  onChangeWorkingDays,
  onChangeBreakEnabled,
  onChangeBreakStart,
  onChangeBreakEnd,
  onClose,
  onSave,
}: WorkingHoursModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Kurumsal Mesai Saatleri ve Çalışma Günleri"
      size="sm"
      footer={
        <Button
          variant="primary"
          pill
          disabled={submitting}
          onClick={onSave}
        >
          {submitting ? 'Kaydediliyor...' : 'Mesai Ayarlarını Kaydet'}
        </Button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px',
          }}
        >
          <Select
            label="Mesai Başlangıcı (TSİ)"
            value={workStart}
            onChange={onChangeWorkStart}
            options={HOUR_OPTIONS}
          />
          <Select
            label="Mesai Bitişi (TSİ)"
            value={workEnd}
            onChange={onChangeWorkEnd}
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
                    onChangeWorkingDays((prev) =>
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
              onChange={(e) => onChangeBreakEnabled(e.target.checked)}
              style={{
                width: '16px',
                height: '16px',
                accentColor: 'var(--color-primary)',
              }}
            />
            Öğle Arası / Mola Saatlerini Otomatik Kapat
          </label>
          {breakEnabled && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '12px',
              }}
            >
              <Select
                label="Mola Başlangıcı"
                value={breakStart}
                onChange={onChangeBreakStart}
                options={HOUR_OPTIONS}
              />
              <Select
                label="Mola Bitişi"
                value={breakEnd}
                onChange={onChangeBreakEnd}
                options={HOUR_OPTIONS}
              />
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
