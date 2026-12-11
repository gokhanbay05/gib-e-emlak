import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Avatar, Card } from '../../components/core';
import type { AgencyAdvisor } from '../../lib/advisors';

export interface StorefrontAdvisorsSidebarProps {
  advisors: AgencyAdvisor[];
  selectedAdvisorId: number | null;
  onSelectAdvisor: (advisorId: number | null) => void;
}

export function StorefrontAdvisorsSidebar({
  advisors,
  selectedAdvisorId,
  onSelectAdvisor,
}: StorefrontAdvisorsSidebarProps) {
  return (
    <Card>
      <div style={{ marginBottom: '14px' }}>
        <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800 }}>
          Danışmanlarımız ({advisors.length})
        </h3>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        {advisors.map((adv) => {
          const isSelected = selectedAdvisorId === adv.id;
          return (
            <div
              key={adv.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '10px',
                borderRadius: '12px',
                backgroundColor: isSelected
                  ? 'var(--color-primary-soft)'
                  : 'transparent',
                border: isSelected
                  ? '1px solid var(--color-primary-border)'
                  : '1px solid transparent',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onClick={() => onSelectAdvisor(isSelected ? null : adv.id)}
            >
              <Avatar
                src={adv.avatar_url}
                name={adv.full_name}
                size="lg"
                shape="rounded"
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '14px' }}>
                  {adv.full_name}
                </div>
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  {adv.title}
                </div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    color: 'var(--color-primary)',
                    fontSize: '12px',
                    fontWeight: 700,
                    marginTop: '4px',
                  }}
                >
                  <span>Danışmanın İlanları</span>
                  <ArrowRight size={12} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
