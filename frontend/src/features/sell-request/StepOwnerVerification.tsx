import React from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { Badge, Button, Input } from '../../components/core';
import { formatPriceTL } from '../../lib/utils';
import type { AgencyRecord, ListingType, PropertyType } from '../../types';
import {
  formatDigitsOnly,
  formatListingTypeLabel,
  formatPropertyTypeLabel,
  formatTurkishPhone,
  sanitizeNameInput,
} from '../../utils/formatters';

export interface StepOwnerVerificationProps {
  listingType: ListingType;
  propertyType: PropertyType;
  roomCount: string;
  grossSqm: string;
  expectedPrice: string;
  neighborhood: string;
  district: string;
  city: string;
  selectedAgency?: AgencyRecord;
  tcIdentityNo: string;
  tcVerifyMsg: string | null;
  tcVerified: boolean;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  notes: string;
  error: string | null;
  onTcChange: (v: string) => void;
  onVerifyTc: () => void;
  onFirstNameChange: (v: string) => void;
  onLastNameChange: (v: string) => void;
  onPhoneChange: (v: string) => void;
  onEmailChange: (v: string) => void;
  onNotesChange: (v: string) => void;
}

export function StepOwnerVerification({
  listingType,
  propertyType,
  roomCount,
  grossSqm,
  expectedPrice,
  neighborhood,
  district,
  city,
  selectedAgency,
  tcIdentityNo,
  tcVerifyMsg,
  tcVerified,
  firstName,
  lastName,
  phone,
  email,
  notes,
  error,
  onTcChange,
  onVerifyTc,
  onFirstNameChange,
  onLastNameChange,
  onPhoneChange,
  onEmailChange,
  onNotesChange,
}: StepOwnerVerificationProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>
        Mülk Sahibi Kimlik Doğrulaması ve Başvuru Onayı
      </h3>

      <div
        style={{
          padding: '14px 16px',
          borderRadius: '12px',
          backgroundColor: 'var(--color-bg-surface-alt)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: '14px' }}>
            {formatListingTypeLabel(listingType)}{' '}
            {formatPropertyTypeLabel(propertyType)} • {roomCount} ({grossSqm}{' '}
            m²)
          </div>
          <div
            style={{
              fontSize: '12.5px',
              color: 'var(--color-text-muted)',
            }}
          >
            {neighborhood}, {district} / {city} →{' '}
            <strong>{selectedAgency?.name}</strong>
          </div>
        </div>
        <div
          style={{
            fontSize: '18px',
            fontWeight: 800,
            color: 'var(--color-primary)',
          }}
        >
          {formatPriceTL(Number(expectedPrice))}
        </div>
      </div>

      {/* Zorunlu 11 Haneli T.C. Kimlik Numarası + NVİ Doğrulama Butonu */}
      <div
        style={{
          padding: '14px 16px',
          borderRadius: '12px',
          border: '1px solid var(--color-border-default)',
          backgroundColor: 'var(--color-bg-surface-alt)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ flex: 1, minWidth: '220px' }}>
            <Input
              label="Mülk Sahibi T.C. Kimlik Numarası (Zorunlu - 11 Hane)"
              value={tcIdentityNo}
              onChange={(e) => onTcChange(formatDigitsOnly(e.target.value, 11))}
              icon={<ShieldCheck size={15} />}
              placeholder="Örn: 29481029384"
            />
          </div>
          <Button
            variant="outline-primary"
            pill
            className="sell-nvi-btn"
            onClick={onVerifyTc}
          >
            NVİ ile Doğrula
          </Button>
        </div>
        {tcVerifyMsg && (
          <Badge
            variant={tcVerified ? 'success' : 'danger'}
            icon={<CheckCircle2 size={13} />}
          >
            {tcVerifyMsg}
          </Badge>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
          gap: '12px',
        }}
      >
        <Input
          label="Mülk Sahibi Adı"
          value={firstName}
          onChange={(e) => onFirstNameChange(sanitizeNameInput(e.target.value))}
        />
        <Input
          label="Mülk Sahibi Soyadı"
          value={lastName}
          onChange={(e) => onLastNameChange(sanitizeNameInput(e.target.value))}
        />
        <Input
          label="Cep Telefonu"
          value={phone}
          onChange={(e) => onPhoneChange(formatTurkishPhone(e.target.value))}
        />
        <Input
          label="E-Posta Adresi (Opsiyonel)"
          type="email"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
        />
      </div>

      <Input
        label="Emlak Danışmanına Notunuz"
        multiline
        rows={2}
        value={notes}
        onChange={(e) => onNotesChange(e.target.value)}
        placeholder="Taşınmazın durumu, ekspertiz veya uygun ziyaret saatleri..."
      />

      {error && (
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
          {error}
        </div>
      )}
    </div>
  );
}
