import React from 'react';
import { Button, Input, Modal } from '../../components/core';
import type { CalendarAppointmentRecord } from '../../types';
import { formatDateTimeTR } from '../../utils/formatters';

export interface CancelAppointmentModalProps {
  cancelTarget: CalendarAppointmentRecord | null;
  cancelReason: string;
  saving: boolean;
  onClose: () => void;
  onChangeReason: (val: string) => void;
  onConfirm: () => void;
}

export function CancelAppointmentModal({
  cancelTarget,
  cancelReason,
  saving,
  onClose,
  onChangeReason,
  onConfirm,
}: CancelAppointmentModalProps) {
  return (
    <Modal
      isOpen={Boolean(cancelTarget)}
      onClose={onClose}
      title="Randevuyu İptal Et"
      size="sm"
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%' }}>
          <Button
            variant="outline"
            size="sm"
            pill
            disabled={saving}
            onClick={onClose}
          >
            Vazgeç
          </Button>
          <Button
            variant="danger"
            size="sm"
            pill
            disabled={saving}
            onClick={onConfirm}
          >
            {saving ? 'İptal Ediliyor...' : 'İptali Onayla'}
          </Button>
        </div>
      }
    >
      {cancelTarget && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ fontSize: '13.5px', color: 'var(--color-text-body)', lineHeight: 1.5 }}>
            <strong>{cancelTarget.property_title || 'Gayrimenkul Gösterimi'}</strong>{' '}
            randevunuzu ({formatDateTimeTR(cancelTarget.start_time)}) iptal etmek üzeresiniz.
            Danışmanınıza otomatik bildirim gönderilecektir.
          </div>
          <Input
            label="İptal Nedeni (Opsiyonel)"
            multiline
            rows={2}
            value={cancelReason}
            onChange={(e) => onChangeReason(e.target.value)}
            placeholder="Örn: Programım değişti, farklı bir gün tekrar planlayacağım..."
          />
        </div>
      )}
    </Modal>
  );
}
