import React from 'react';
import { Plus } from 'lucide-react';
import { Button, Input, Select } from '../../components/core';
import type { AgencyAdvisor } from '../../lib/advisors';
import type { CustomerRecord } from '../../types';
import { formatDigitsOnly } from '../../utils/formatters';

export interface OwnerAdvisorSectionProps {
  ownerId: number;
  ownerTc: string;
  title: string;
  advisorName: string;
  isPortfolioManager: boolean;
  sessionFullName: string;
  advisors: AgencyAdvisor[];
  customers: CustomerRecord[];
  eligibleOwnersCount: number;
  ownerOptions: { value: string; label: string }[];
  errors: Record<string, string>;
  onOwnerChange: (ownerId: number, tc: string) => void;
  onOwnerTcChange: (v: string) => void;
  onAdvisorNameChange: (v: string) => void;
  onTitleChange: (v: string) => void;
  onOpenQuickCustomer: () => void;
}

export function OwnerAdvisorSection({
  ownerId,
  ownerTc,
  title,
  advisorName,
  isPortfolioManager,
  sessionFullName,
  advisors,
  customers,
  eligibleOwnersCount,
  ownerOptions,
  errors,
  onOwnerChange,
  onOwnerTcChange,
  onAdvisorNameChange,
  onTitleChange,
  onOpenQuickCustomer,
}: OwnerAdvisorSectionProps) {
  return (
    <>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 150px), 1fr))',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <Select
            label="Mülk Sahibi (Satıcı / Kiraya Veren)"
            value={String(ownerId)}
            onChange={(val) => {
              const cid = Number(val);
              const found = customers.find((c) => c.id === cid);
              onOwnerChange(cid, found?.tc_identity_no || '');
            }}
            options={
              ownerOptions.length > 0
                ? ownerOptions
                : [{ value: '0', label: 'Uygun mülk sahibi bulunamadı' }]
            }
            error={errors.owner_customer_id}
          />
          {eligibleOwnersCount === 0 && (
            <div
              style={{
                fontSize: '12px',
                color: 'var(--color-warning-text)',
                backgroundColor: 'var(--color-warning-bg)',
                border: '1px solid var(--color-warning-border)',
                borderRadius: '8px',
                padding: '6px 10px',
                fontWeight: 600,
              }}
            >
              Satıcı veya Kiraya Veren tipinde kayıtlı müşteri bulunamadı.
              Aşağıdan hızlıca ekleyebilirsiniz.
            </div>
          )}
          <Button
            variant="outline-primary"
            size="xs"
            pill
            leftIcon={<Plus size={12} />}
            onClick={onOpenQuickCustomer}
          >
            Hızlı Müşteri Ekle
          </Button>
        </div>
        <Input
          label="Mülk Sahibi T.C. Kimlik No (11 Hane)"
          value={ownerTc}
          onChange={(e) => onOwnerTcChange(formatDigitsOnly(e.target.value, 11))}
          error={errors.owner_tc_identity_no}
        />
        <div style={{ gridColumn: '1 / -1' }}>
          <Select
            label="Sorumlu Gayrimenkul Danışmanı"
            value={isPortfolioManager ? advisorName : sessionFullName}
            onChange={onAdvisorNameChange}
            disabled={!isPortfolioManager}
            options={
              isPortfolioManager
                ? advisors.map((a) => ({
                    value: a.full_name,
                    label: `${a.full_name} (${a.title})`,
                  }))
                : [
                    {
                      value: sessionFullName,
                      label: `${sessionFullName} (Danışman)`,
                    },
                  ]
            }
          />
        </div>
      </div>

      <Input
        label="İlan Başlığı (10–100 karakter)"
        value={title}
        maxLength={100}
        showCharCount
        onChange={(e) => onTitleChange(e.target.value)}
        error={errors.title}
        placeholder="Örn: Çankaya Ayrancı'da Metroya Yakın 3+1 Satılık Daire"
      />
    </>
  );
}
