import React from 'react';
import { BarChart3 } from 'lucide-react';
import { Avatar, Badge, Card } from '../../components/core';
import { formatPriceTL } from '../../lib/utils';
import type {
  AdvisorMetricItem,
  TypeDistributionItem,
} from './reportAnalytics';

export interface AdvisorPerformanceSectionProps {
  advisorCount: number;
  advisorMetrics: AdvisorMetricItem[];
  typeDistribution: TypeDistributionItem[];
}

export function AdvisorPerformanceSection({
  advisorCount,
  advisorMetrics,
  typeDistribution,
}: AdvisorPerformanceSectionProps) {
  return (
    <div className="reports-two-col-wide">
      <Card padding="lg">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '14px',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 700 }}>
            Danışman Bazlı Portföy Performansı
          </h3>
          <Badge variant="primary">{advisorCount} Danışman</Badge>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {advisorMetrics.map((m) => (
            <div key={m.advisor.id} className="reports-advisor-row">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  minWidth: 0,
                }}
              >
                <Avatar
                  src={m.advisor.avatar_url}
                  name={m.advisor.full_name}
                  size="md"
                  shape="rounded"
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '14px' }}>
                    {m.advisor.full_name}
                  </div>
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    {m.advisor.specialty}
                  </div>
                </div>
              </div>

              <div className="reports-advisor-metrics">
                <div>
                  <div
                    style={{
                      fontSize: '11.5px',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    Aktif / Kapanan
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                    {m.activeCount} Aktif • {m.closedCount} Satış/Kira
                  </div>
                </div>
                <Badge variant="verified">
                  {formatPriceTL(m.saleVolume)}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card padding="lg">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '14px',
          }}
        >
          <BarChart3 size={18} color="var(--color-primary)" />
          <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 700 }}>
            Gayrimenkul Türü Dağılımı
          </h3>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {typeDistribution.map((item) => (
            <div key={item.type}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '13px',
                  fontWeight: 600,
                  marginBottom: '4px',
                }}
              >
                <span>{item.label}</span>
                <span>
                  {item.count} İlan (%{item.pct})
                </span>
              </div>
              <div
                style={{
                  height: '8px',
                  borderRadius: '999px',
                  backgroundColor: 'var(--color-bg-muted)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.max(item.count > 0 ? 6 : 0, item.pct)}%`,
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
    </div>
  );
}
