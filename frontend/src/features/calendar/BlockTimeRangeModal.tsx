import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { Button, Input, Modal, Select } from '../../components/core';
import { HOUR_OPTIONS } from './calendarUtils';
import type { CreateBlockedRangeParams } from './useCalendarData';

export interface BlockTimeRangeModalProps {
  isOpen: boolean;
  todayKey: string;
  initialDate: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (
    params: CreateBlockedRangeParams,
    onSuccess: () => void,
  ) => void;
}

export function BlockTimeRangeModal({
  isOpen,
  todayKey,
  initialDate,
  submitting,
  onClose,
  onSubmit,
}: BlockTimeRangeModalProps) {
  const [blockDate, setBlockDate] = useState(initialDate);
  const [blockStartHour, setBlockStartHour] = useState('12:00');
  const [blockEndHour, setBlockEndHour] = useState('14:00');
  const [blockReason, setBlockReason] = useState('Noter / Tapu Dairesi İşlemi');
  const [blockRepeatMode, setBlockRepeatMode] = useState<
    'NONE' | 'DAILY' | 'WEEKLY'
  >('NONE');
  const [blockRepeatCount, setBlockRepeatCount] = useState('3');

  useEffect(() => {
    if (isOpen) {
      setBlockDate(initialDate);
    }
  }, [isOpen, initialDate]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Takvimde Saat Aralığı Kapat"
      size="sm"
      footer={
        <>
          <Button variant="outline" pill onClick={onClose}>
            Vazgeç
          </Button>
          <Button
            variant="primary"
            pill
            leftIcon={<Lock size={14} />}
            disabled={submitting}
            onClick={() =>
              onSubmit(
                {
                  date: blockDate,
                  startHour: blockStartHour,
                  endHour: blockEndHour,
                  reason: blockReason,
                  repeatMode: blockRepeatMode,
                  repeatCount: blockRepeatCount,
                },
                () => {
                  onClose();
                  setBlockRepeatMode('NONE');
                },
              )
            }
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
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px',
          }}
        >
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
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px',
          }}
        >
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
                  blockRepeatMode === 'DAILY' ? `${n} Gün` : `${n} Hafta`,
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
  );
}
