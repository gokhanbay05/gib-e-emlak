import React, { useEffect, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { Button, Input, Modal, Select } from '../../components/core';
import type {
  AppointmentPurpose,
  AppointmentType,
  CustomerRecord,
  PropertyRecord,
} from '../../types';
import { HOUR_OPTIONS, toDateKey } from './calendarUtils';
import type { CreateManualAppointmentParams } from './useCalendarData';

export interface ManualAppointmentModalProps {
  isOpen: boolean;
  todayKey: string;
  crmCustomers: CustomerRecord[];
  agencyProperties: PropertyRecord[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (params: CreateManualAppointmentParams) => void;
}

export function ManualAppointmentModal({
  isOpen,
  todayKey,
  crmCustomers,
  agencyProperties,
  submitting,
  onClose,
  onSubmit,
}: ManualAppointmentModalProps) {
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

  useEffect(() => {
    if (crmCustomers[0] && !manualCustomerId) {
      setManualCustomerId(String(crmCustomers[0].id));
    }
  }, [crmCustomers, manualCustomerId]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Manuel Randevu Oluştur (Doğrudan Onaylı)"
      size="sm"
      footer={
        <>
          <Button variant="outline" pill onClick={onClose}>
            Vazgeç
          </Button>
          <Button
            variant="primary"
            pill
            disabled={submitting}
            leftIcon={<CalendarPlus size={14} />}
            onClick={() =>
              onSubmit({
                customerId: manualCustomerId,
                propertyId: manualPropertyId,
                date: manualDate,
                hour: manualHour,
                type: manualType,
                purpose: manualPurpose,
              })
            }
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
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '10px',
          }}
        >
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
  );
}
