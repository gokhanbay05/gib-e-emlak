import React from 'react';
import type { CustomerType } from '../../types';
import { formatCustomerTypeLabel } from '../../utils/formatters';
import { ALL_CUSTOMER_TYPES } from './customerHelpers';

export interface CustomerTypeSelectorProps {
  selectedTypes: CustomerType[];
  error?: string;
  onToggleType: (t: CustomerType) => void;
}

export function CustomerTypeSelector({
  selectedTypes,
  error,
  onToggleType,
}: CustomerTypeSelectorProps) {
  return (
    <div>
      <div
        style={{
          fontSize: '12.5px',
          fontWeight: 600,
          color: 'var(--color-text-body)',
          marginBottom: '6px',
        }}
      >
        Müşteri Tipi (Birden fazla seçebilirsiniz)
      </div>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {ALL_CUSTOMER_TYPES.map((t) => {
          const active = selectedTypes.includes(t);
          return (
            <button
              key={t}
              type="button"
              onClick={() => onToggleType(t)}
              style={{
                padding: '6px 12px',
                borderRadius: '999px',
                border: active
                  ? '1.5px solid var(--color-primary)'
                  : '1px solid var(--color-border-default)',
                backgroundColor: active
                  ? 'var(--color-primary-soft)'
                  : 'var(--color-bg-surface)',
                color: active
                  ? 'var(--color-primary)'
                  : 'var(--color-text-body)',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {formatCustomerTypeLabel(t)}
            </button>
          );
        })}
      </div>
      {error && (
        <span
          style={{
            fontSize: '11.5px',
            color: 'var(--color-danger-text)',
            display: 'block',
            marginTop: '4px',
          }}
        >
          {error}
        </span>
      )}
    </div>
  );
}
