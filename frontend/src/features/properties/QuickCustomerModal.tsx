import React from 'react';
import { Button, Input, Modal } from '../../components/core';
import {
  formatDigitsOnly,
  formatTurkishPhone,
  sanitizeNameInput,
} from '../../utils/formatters';

export interface QuickCustomerModalProps {
  isOpen: boolean;
  firstName: string;
  lastName: string;
  phone: string;
  tc: string;
  email: string;
  errors: Record<string, string>;
  saving: boolean;
  onClose: () => void;
  onFirstNameChange: (v: string) => void;
  onLastNameChange: (v: string) => void;
  onPhoneChange: (v: string) => void;
  onTcChange: (v: string) => void;
  onEmailChange: (v: string) => void;
  onSubmit: () => void;
}

export function QuickCustomerModal({
  isOpen,
  firstName,
  lastName,
  phone,
  tc,
  email,
  errors,
  saving,
  onClose,
  onFirstNameChange,
  onLastNameChange,
  onPhoneChange,
  onTcChange,
  onEmailChange,
  onSubmit,
}: QuickCustomerModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Hızlı Mülk Sahibi Ekle"
      size="sm"
      footer={
        <>
          <Button variant="outline" pill onClick={onClose}>
            Vazgeç
          </Button>
          <Button variant="primary" pill disabled={saving} onClick={onSubmit}>
            {saving ? 'Ekleniyor...' : 'Kaydet ve İlana Bağla'}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
          Mevcut ilan formunuzdaki bilgiler korunur; yeni mülk sahibi kaydedilip
          otomatik seçilir.
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 140px), 1fr))',
            gap: '10px',
          }}
        >
          <Input
            label="Ad *"
            value={firstName}
            maxLength={50}
            onChange={(e) =>
              onFirstNameChange(sanitizeNameInput(e.target.value))
            }
            error={errors.first_name}
          />
          <Input
            label="Soyad *"
            value={lastName}
            maxLength={50}
            onChange={(e) => onLastNameChange(sanitizeNameInput(e.target.value))}
            error={errors.last_name}
          />
        </div>
        <Input
          label="Cep Telefonu *"
          value={phone}
          onChange={(e) => onPhoneChange(formatTurkishPhone(e.target.value))}
          placeholder="0 (532) 123 45 67"
          error={errors.mobile_phone}
        />
        <Input
          label="T.C. Kimlik Numarası (11 Hane) *"
          value={tc}
          onChange={(e) => onTcChange(formatDigitsOnly(e.target.value, 11))}
          placeholder="11 haneli T.C. Kimlik No"
          error={errors.tc_identity_no}
        />
        <Input
          label="E-Posta (Opsiyonel)"
          type="email"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          error={errors.email}
        />
      </div>
    </Modal>
  );
}
