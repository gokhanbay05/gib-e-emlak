import React from 'react';
import { Sparkles } from 'lucide-react';
import { formatPriceTL } from '../../lib/utils';
import type { CustomerDemand } from '../../types';
import { formatPropertyTypeLabel } from '../../utils/formatters';

export interface CustomerDetailDemandProps {
  demand?: CustomerDemand | null;
}

export function CustomerDetailDemand({ demand: d }: CustomerDetailDemandProps) {
  if (!d) return null;
  const hasAnyDemand = Boolean(
    d.property_type ||
      d.room_count ||
      d.min_budget ||
      d.max_budget ||
      d.city ||
      d.district ||
      d.extra_notes,
  );
  if (!hasAnyDemand) return null;

  const locationText = [d.district, d.city].filter(Boolean).join(' / ');
  const budgetText =
    d.min_budget && d.max_budget
      ? `${formatPriceTL(d.min_budget)} – ${formatPriceTL(d.max_budget)}`
      : d.min_budget
        ? `En az ${formatPriceTL(d.min_budget)}`
        : d.max_budget
          ? `En fazla ${formatPriceTL(d.max_budget)}`
          : '';

  return (
    <div
      style={{
        padding: '14px',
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
          fontWeight: 700,
          fontSize: '14px',
          color: 'var(--color-ai-accent, #7c3aed)',
        }}
      >
        <Sparkles size={15} />
        <span>Kayıtlı Arama Talebi</span>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 170px), 1fr))',
          gap: '8px',
          fontSize: '12.5px',
          color: 'var(--color-text-body)',
        }}
      >
        {d.property_type && (
          <div>
            <span style={{ color: 'var(--color-text-muted)' }}>
              Mülk Türü:{' '}
            </span>
            <strong>{formatPropertyTypeLabel(d.property_type)}</strong>
          </div>
        )}
        {d.room_count && (
          <div>
            <span style={{ color: 'var(--color-text-muted)' }}>
              Oda Sayısı:{' '}
            </span>
            <strong>{d.room_count}</strong>
          </div>
        )}
        {budgetText && (
          <div>
            <span style={{ color: 'var(--color-text-muted)' }}>
              Bütçe Aralığı:{' '}
            </span>
            <strong>{budgetText}</strong>
          </div>
        )}
        {locationText && (
          <div>
            <span style={{ color: 'var(--color-text-muted)' }}>
              Tercih Konum:{' '}
            </span>
            <strong>{locationText}</strong>
          </div>
        )}
      </div>
      {d.extra_notes && (
        <div
          style={{
            fontSize: '12.5px',
            color: 'var(--color-text-muted)',
            borderTop: '1px solid var(--color-border-subtle)',
            paddingTop: '8px',
          }}
        >
          <strong>Talep Notları:</strong> {d.extra_notes}
        </div>
      )}
    </div>
  );
}
