import React from 'react';
import { Trash2 } from 'lucide-react';
import { Badge, Button, Modal } from '../../components/core';
import type { BlockedSlotRecord } from '../../types';
import { formatDateTimeTR } from '../../utils/formatters';

export interface UnblockSlotModalProps {
  blockedSlot: BlockedSlotRecord | null;
  submitting: boolean;
  onClose: () => void;
  onDelete: (slotId: number) => void;
}

export function UnblockSlotModal({
  blockedSlot,
  submitting,
  onClose,
  onDelete,
}: UnblockSlotModalProps) {
  return (
    <Modal
      isOpen={Boolean(blockedSlot)}
      onClose={onClose}
      title="Kapalı Saat Dilimi"
      size="sm"
      footer={
        <>
          <Button variant="outline" pill onClick={onClose}>
            Kapat
          </Button>
          {blockedSlot && (
            <Button
              variant="danger"
              pill
              leftIcon={<Trash2 size={14} />}
              disabled={submitting}
              onClick={() => onDelete(blockedSlot.id)}
            >
              Kilidi Kaldır (Randevuya Aç)
            </Button>
          )}
        </>
      }
    >
      {blockedSlot && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <Badge variant="warning">Randevuya Kapalı</Badge>
          <div style={{ fontWeight: 700, fontSize: '15px' }}>
            {blockedSlot.reason}
          </div>
          <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
            Başlangıç: {formatDateTimeTR(blockedSlot.start_time)}
            <br />
            Bitiş: {formatDateTimeTR(blockedSlot.end_time)}
          </div>
        </div>
      )}
    </Modal>
  );
}
