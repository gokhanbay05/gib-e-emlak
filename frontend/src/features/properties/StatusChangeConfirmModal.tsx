import React from 'react';
import { Button, Modal } from '../../components/core';
import type { StatusConfirmState } from './usePropertiesPortfolio';

export interface StatusChangeConfirmModalProps {
  statusConfirm: StatusConfirmState | null;
  onClose: () => void;
  onConfirm: (current: StatusConfirmState) => void;
}

export function StatusChangeConfirmModal({
  statusConfirm,
  onClose,
  onConfirm,
}: StatusChangeConfirmModalProps) {
  return (
    <Modal
      isOpen={Boolean(statusConfirm)}
      onClose={onClose}
      title="İlan Durumu Değişikliği Onayı"
      size="sm"
      footer={
        <>
          <Button variant="outline" pill onClick={onClose}>
            Vazgeç
          </Button>
          <Button
            variant="primary"
            pill
            onClick={() => {
              if (!statusConfirm) return;
              const current = statusConfirm;
              onClose();
              onConfirm(current);
            }}
          >
            Onayla ve Güncelle
          </Button>
        </>
      }
    >
      {statusConfirm && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            fontSize: '13.5px',
          }}
        >
          <div>
            <strong>{statusConfirm.propertyTitle}</strong> ilanının durumunu{' '}
            <strong>
              {statusConfirm.nextStatus === 'SATILDI' ? 'Satıldı' : 'Kiralandı'}
            </strong>{' '}
            olarak güncellemek istediğinize emin misiniz?
          </div>
          <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
            Bu işlem sonrasında ilan aktif vitrinden kaldırılacak ve kapanan
            işlem olarak performans raporlarına işlenecektir.
          </div>
        </div>
      )}
    </Modal>
  );
}
