import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button, Input, Modal, Select } from '../../components/core';
import type { CalendarAppointmentRecord } from '../../types';
import {
  formatAppointmentPurposeLabel,
  formatAppointmentTypeLabel,
  formatDateTimeTR,
} from '../../utils/formatters';

export interface AppointmentDetailModalProps {
  appointment: CalendarAppointmentRecord | null;
  submitting: boolean;
  onClose: () => void;
  onApprove: (apptId: number) => void;
  onSave: (
    appt: CalendarAppointmentRecord,
    editStatus: string,
    editNotes: string,
  ) => void;
}

export function AppointmentDetailModal({
  appointment,
  submitting,
  onClose,
  onApprove,
  onSave,
}: AppointmentDetailModalProps) {
  const [editStatus, setEditStatus] = useState('AKTIF');
  const [editNotes, setEditNotes] = useState('');

  useEffect(() => {
    if (appointment) {
      setEditStatus(appointment.status);
      setEditNotes(appointment.meeting_notes || '');
    }
  }, [appointment]);

  const canAddNotesToSelected = Boolean(
    appointment &&
      (appointment.hours_until_start <= 0 ||
        appointment.status === 'TAMAMLANDI' ||
        editStatus === 'TAMAMLANDI'),
  );

  return (
    <Modal
      isOpen={Boolean(appointment)}
      onClose={onClose}
      title="Randevu Detayı ve Durum Yönetimi"
      size="sm"
      footer={
        <>
          <Button variant="outline" pill onClick={onClose}>
            Kapat
          </Button>
          {appointment?.status === 'ONAY_BEKLIYOR' ? (
            <Button
              variant="primary"
              pill
              disabled={submitting}
              leftIcon={<CheckCircle2 size={14} />}
              onClick={() => onApprove(appointment.id)}
            >
              {submitting ? 'Onaylanıyor...' : 'Talebi Onayla'}
            </Button>
          ) : (
            <Button
              variant="primary"
              pill
              disabled={submitting || !appointment}
              onClick={() => {
                if (appointment) onSave(appointment, editStatus, editNotes);
              }}
            >
              {submitting ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
            </Button>
          )}
        </>
      }
    >
      {appointment && (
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
              {appointment.customer_name}
              {appointment.customer_phone
                ? ` (${appointment.customer_phone})`
                : ''}
            </div>
            <div style={{ fontSize: '13px', color: 'var(--color-text-body)' }}>
              {appointment.property_title ||
                formatAppointmentPurposeLabel(appointment.purpose)}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
              {formatDateTimeTR(appointment.start_time)} •{' '}
              {formatAppointmentTypeLabel(appointment.appointment_type)}
              {appointment.advisor_name
                ? ` • Danışman: ${appointment.advisor_name}`
                : ''}
            </div>
          </div>

          {appointment.status === 'ONAY_BEKLIYOR' ? (
            <div
              style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}
            >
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
                  ...(appointment.can_cancel ||
                  appointment.status === 'IPTAL_EDILDI'
                    ? [{ value: 'IPTAL_EDILDI', label: 'İptal Edildi' }]
                    : []),
                  ...(appointment.status === 'DUSTU'
                    ? [{ value: 'DUSTU', label: 'Düştü (Onay Süresi Doldu)' }]
                    : []),
                ]}
              />

              {appointment.status === 'AKTIF' && !appointment.can_cancel && (
                <div
                  style={{
                    fontSize: '11.5px',
                    color: 'var(--color-text-muted)',
                  }}
                >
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
  );
}
