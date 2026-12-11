import React from 'react';
import { Trash2 } from 'lucide-react';
import { Button, Input, Modal } from '../../components/core';
import type { CustomerRecord, CustomerType } from '../../types';
import {
  formatDigitsOnly,
  formatTurkishPhone,
  sanitizeNameInput,
} from '../../utils/formatters';
import { CustomerDemandFields } from './CustomerDemandFields';
import { CustomerTypeSelector } from './CustomerTypeSelector';

export interface CustomerFormModalProps {
  isOpen: boolean;
  editingCustomer: CustomerRecord | null;
  customers: CustomerRecord[];
  firstName: string;
  lastName: string;
  mobilePhone: string;
  email: string;
  tcNo: string;
  selectedTypes: CustomerType[];
  notes: string;
  demandPropType: string;
  demandRoomCount: string;
  demandMinBudget: string;
  demandMaxBudget: string;
  demandCity: string;
  demandDistrict: string;
  demandExtraNotes: string;
  errors: Record<string, string>;
  duplicateTarget: { id: number; name: string } | null;
  confirmDelete: boolean;
  saving: boolean;
  deleting: boolean;
  isSeekerSelected: boolean;
  isOwnerSelected: boolean;
  onClose: () => void;
  onFirstNameChange: (v: string) => void;
  onLastNameChange: (v: string) => void;
  onMobilePhoneChange: (v: string) => void;
  onEmailChange: (v: string) => void;
  onTcNoChange: (v: string) => void;
  onToggleType: (t: CustomerType) => void;
  onNotesChange: (v: string) => void;
  onDemandPropTypeChange: (v: string) => void;
  onDemandRoomCountChange: (v: string) => void;
  onDemandMinBudgetChange: (v: string) => void;
  onDemandMaxBudgetChange: (v: string) => void;
  onDemandCityChange: (v: string) => void;
  onDemandDistrictChange: (v: string) => void;
  onDemandExtraNotesChange: (v: string) => void;
  onOpenExistingDuplicate: (customer: CustomerRecord) => void;
  onSave: () => void;
  onDelete: () => void;
}

export function CustomerFormModal({
  isOpen,
  editingCustomer,
  customers,
  firstName,
  lastName,
  mobilePhone,
  email,
  tcNo,
  selectedTypes,
  notes,
  demandPropType,
  demandRoomCount,
  demandMinBudget,
  demandMaxBudget,
  demandCity,
  demandDistrict,
  demandExtraNotes,
  errors,
  duplicateTarget,
  confirmDelete,
  saving,
  deleting,
  isSeekerSelected,
  isOwnerSelected,
  onClose,
  onFirstNameChange,
  onLastNameChange,
  onMobilePhoneChange,
  onEmailChange,
  onTcNoChange,
  onToggleType,
  onNotesChange,
  onDemandPropTypeChange,
  onDemandRoomCountChange,
  onDemandMinBudgetChange,
  onDemandMaxBudgetChange,
  onDemandCityChange,
  onDemandDistrictChange,
  onDemandExtraNotesChange,
  onOpenExistingDuplicate,
  onSave,
  onDelete,
}: CustomerFormModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        editingCustomer ? 'Müşteri Bilgilerini Düzenle' : 'Yeni Müşteri Kaydı'
      }
      size="md"
      footer={
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            {editingCustomer && (
              <Button
                variant={confirmDelete ? 'primary' : 'outline'}
                size="sm"
                pill
                disabled={deleting}
                leftIcon={<Trash2 size={14} />}
                onClick={onDelete}
              >
                {deleting
                  ? 'Siliniyor...'
                  : confirmDelete
                    ? 'Silmeyi Onayla'
                    : 'Müşteriyi Sil'}
              </Button>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Button variant="outline" pill onClick={onClose}>
              Vazgeç
            </Button>
            <Button variant="primary" pill disabled={saving} onClick={onSave}>
              {saving ? 'Kaydediliyor...' : 'Kaydet'}
            </Button>
          </div>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
        {duplicateTarget && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-warning-bg)',
              border: '1px solid var(--color-warning-border)',
              color: 'var(--color-warning-text)',
              fontSize: '12.5px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            <span>
              Bu telefon numarası <strong>{duplicateTarget.name}</strong>{' '}
              kaydında mevcut.
            </span>
            <Button
              variant="outline"
              size="xs"
              pill
              onClick={() => {
                const found = customers.find(
                  (c) => c.id === duplicateTarget.id,
                );
                if (found) onOpenExistingDuplicate(found);
              }}
            >
              Mevcut Kaydı Aç
            </Button>
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
            gap: '12px',
          }}
        >
          <Input
            label="Ad"
            value={firstName}
            maxLength={50}
            onChange={(e) => onFirstNameChange(sanitizeNameInput(e.target.value))}
            error={errors.first_name}
          />
          <Input
            label="Soyad"
            value={lastName}
            maxLength={50}
            onChange={(e) => onLastNameChange(sanitizeNameInput(e.target.value))}
            error={errors.last_name}
          />
        </div>

        <CustomerTypeSelector
          selectedTypes={selectedTypes}
          error={errors.customer_type}
          onToggleType={onToggleType}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
            gap: '12px',
          }}
        >
          <Input
            label={
              isOwnerSelected
                ? 'T.C. Kimlik Numarası (11 Hane — Zorunlu *)'
                : 'T.C. Kimlik Numarası (11 Hane — Opsiyonel)'
            }
            value={tcNo}
            onChange={(e) => onTcNoChange(formatDigitsOnly(e.target.value, 11))}
            error={errors.tc_identity_no}
          />
          <Input
            label="Cep Telefonu"
            value={mobilePhone}
            onChange={(e) =>
              onMobilePhoneChange(formatTurkishPhone(e.target.value))
            }
            error={errors.mobile_phone}
          />
        </div>

        <Input
          label="E-Posta Adresi"
          type="email"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          error={errors.email}
        />

        {isSeekerSelected && (
          <CustomerDemandFields
            demandPropType={demandPropType}
            demandRoomCount={demandRoomCount}
            demandMinBudget={demandMinBudget}
            demandMaxBudget={demandMaxBudget}
            demandCity={demandCity}
            demandDistrict={demandDistrict}
            demandExtraNotes={demandExtraNotes}
            budgetError={errors.demand_budget}
            onPropTypeChange={onDemandPropTypeChange}
            onRoomCountChange={onDemandRoomCountChange}
            onMinBudgetChange={onDemandMinBudgetChange}
            onMaxBudgetChange={onDemandMaxBudgetChange}
            onCityChange={onDemandCityChange}
            onDistrictChange={onDemandDistrictChange}
            onExtraNotesChange={onDemandExtraNotesChange}
          />
        )}

        <Input
          label="Danışman Notu"
          multiline
          rows={2}
          maxLength={500}
          showCharCount
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          error={errors.notes}
        />
      </div>
    </Modal>
  );
}
