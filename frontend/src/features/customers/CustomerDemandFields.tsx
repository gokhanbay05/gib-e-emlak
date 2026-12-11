import React from 'react';
import { Sparkles } from 'lucide-react';
import { Input, Select } from '../../components/core';
import { formatDigitsOnly } from '../../utils/formatters';

export interface CustomerDemandFieldsProps {
  demandPropType: string;
  demandRoomCount: string;
  demandMinBudget: string;
  demandMaxBudget: string;
  demandCity: string;
  demandDistrict: string;
  demandExtraNotes: string;
  budgetError?: string;
  onPropTypeChange: (v: string) => void;
  onRoomCountChange: (v: string) => void;
  onMinBudgetChange: (v: string) => void;
  onMaxBudgetChange: (v: string) => void;
  onCityChange: (v: string) => void;
  onDistrictChange: (v: string) => void;
  onExtraNotesChange: (v: string) => void;
}

export function CustomerDemandFields({
  demandPropType,
  demandRoomCount,
  demandMinBudget,
  demandMaxBudget,
  demandCity,
  demandDistrict,
  demandExtraNotes,
  budgetError,
  onPropTypeChange,
  onRoomCountChange,
  onMinBudgetChange,
  onMaxBudgetChange,
  onCityChange,
  onDistrictChange,
  onExtraNotesChange,
}: CustomerDemandFieldsProps) {
  return (
    <div
      style={{
        padding: '12px',
        borderRadius: '12px',
        backgroundColor: 'var(--color-bg-surface-alt)',
        border: '1px solid var(--color-border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '12.5px',
          fontWeight: 700,
          color: 'var(--color-ai-accent, #7c3aed)',
        }}
      >
        <Sparkles size={14} />
        <span>Arama Talebi (AI Mülk Eşleştirme Kriterleri)</span>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 140px), 1fr))',
          gap: '10px',
        }}
      >
        <Select
          label="Mülk Türü"
          value={demandPropType}
          onChange={onPropTypeChange}
          options={[
            { value: '', label: 'Fark Etmez' },
            { value: 'DAIRE', label: 'Daire' },
            { value: 'MUSTAKIL', label: 'Müstakil Ev' },
            { value: 'VILLA', label: 'Villa' },
            { value: 'ISYERI', label: 'İşyeri' },
            { value: 'ARSA', label: 'Arsa' },
          ]}
        />
        <Select
          label="Oda Sayısı"
          value={demandRoomCount}
          onChange={onRoomCountChange}
          options={[
            { value: '', label: 'Fark Etmez' },
            { value: '1+0', label: '1+0' },
            { value: '1+1', label: '1+1' },
            { value: '2+1', label: '2+1' },
            { value: '3+1', label: '3+1' },
            { value: '4+1', label: '4+1' },
            { value: '5+1', label: '5+1' },
          ]}
        />
        <Input
          label="Min Bütçe (TL)"
          value={demandMinBudget}
          onChange={(e) =>
            onMinBudgetChange(formatDigitsOnly(e.target.value, 11))
          }
          placeholder="Örn: 2500000"
        />
        <Input
          label="Maks Bütçe (TL)"
          value={demandMaxBudget}
          onChange={(e) =>
            onMaxBudgetChange(formatDigitsOnly(e.target.value, 11))
          }
          placeholder="Örn: 5000000"
          error={budgetError}
        />
        <Input
          label="Tercih İl"
          value={demandCity}
          onChange={(e) => onCityChange(e.target.value)}
          placeholder="Örn: Ankara"
        />
        <Input
          label="Tercih İlçe"
          value={demandDistrict}
          onChange={(e) => onDistrictChange(e.target.value)}
          placeholder="Örn: Çankaya"
        />
      </div>
      <Input
        label="Ek İstekler (AI Semantik Eşleştirme)"
        value={demandExtraNotes}
        maxLength={300}
        showCharCount
        onChange={(e) => onExtraNotesChange(e.target.value)}
        placeholder="Örn: Metroya yakın, asansörlü, güney cephe"
      />
    </div>
  );
}
