import React from 'react';
import { Lock } from 'lucide-react';
import { Button, Input, Modal } from '../../components/core';

export interface PasswordVerifyModalProps {
  isOpen: boolean;
  currentPassword: string;
  saving: boolean;
  errorMsg: string | null;
  onClose: () => void;
  onChangePassword: (val: string) => void;
  onConfirm: () => void;
}

export function PasswordVerifyModal({
  isOpen,
  currentPassword,
  saving,
  errorMsg,
  onClose,
  onChangePassword,
  onConfirm,
}: PasswordVerifyModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Güvenlik Doğrulaması"
      size="sm"
      footer={
        <>
          <Button variant="outline" pill onClick={onClose}>
            İptal
          </Button>
          <Button
            variant="primary"
            pill
            disabled={saving}
            onClick={onConfirm}
          >
            {saving ? 'Doğrulanıyor...' : 'Onayla ve Kaydet'}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <p
          style={{
            margin: 0,
            fontSize: '13px',
            color: 'var(--color-text-body)',
          }}
        >
          Hesap bilgilerinizdeki değişiklikleri kaydetmek için lütfen mevcut
          şifrenizi giriniz.
        </p>
        <Input
          label="Mevcut Şifreniz"
          type="password"
          value={currentPassword}
          onChange={(e) => onChangePassword(e.target.value)}
          icon={<Lock size={15} />}
          placeholder="Mevcut şifrenizi girin"
        />
        {errorMsg && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-danger-bg)',
              color: 'var(--color-danger-text)',
              fontSize: '12.5px',
              fontWeight: 600,
            }}
          >
            {errorMsg}
          </div>
        )}
      </div>
    </Modal>
  );
}
