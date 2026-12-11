import React from 'react';
import { Users } from 'lucide-react';
import { Badge, Card } from '../../components/core';
import type { CustomerBreakdownItem } from './reportAnalytics';

export interface CustomerBreakdownSectionProps {
  customerTypeBreakdown: CustomerBreakdownItem[];
  newCustomersCount: number;
}

export function CustomerBreakdownSection({
  customerTypeBreakdown,
  newCustomersCount,
}: CustomerBreakdownSectionProps) {
  return (
    <Card padding="lg" style={{ marginBottom: '20px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap',
          marginBottom: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Users size={18} color="var(--color-primary)" />
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
            Müşteri Tipi Dağılımı &amp; Dönem Yeni Kayıtları
          </h3>
        </div>
        <Badge variant="primary">
          Dönemde +{newCustomersCount} Yeni Müşteri
        </Badge>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 170px), 1fr))',
          gap: '12px',
        }}
      >
        {customerTypeBreakdown.map((item) => (
          <div
            key={item.type}
            style={{
              padding: '12px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-bg-surface-alt)',
              border: '1px solid var(--color-border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '6px',
              }}
            >
              <span style={{ fontSize: '13px', fontWeight: 700 }}>
                {item.label}
              </span>
              <Badge variant="verified">+{item.newInPeriod} yeni</Badge>
            </div>
            <div style={{ fontSize: '20px', fontWeight: 800 }}>
              {item.totalCount}{' '}
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--color-text-muted)',
                }}
              >
                (%{item.pct})
              </span>
            </div>
            <div
              style={{
                height: '6px',
                borderRadius: '999px',
                backgroundColor: 'var(--color-bg-muted)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.max(item.totalCount > 0 ? 6 : 0, item.pct)}%`,
                  height: '100%',
                  backgroundColor: 'var(--color-primary)',
                  borderRadius: '999px',
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
