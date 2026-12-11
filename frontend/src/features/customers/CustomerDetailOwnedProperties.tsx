import React from 'react';
import { Building2, ExternalLink } from 'lucide-react';
import { Badge, Card } from '../../components/core';
import { formatPriceTL } from '../../lib/utils';
import type { CustomerDetailRecord, PropertyRecord } from '../../types';
import {
  formatListingTypeLabel,
  formatPropertyStatusLabel,
  formatPropertyTypeLabel,
} from '../../utils/formatters';
import { toPropertyRecord } from './customerHelpers';

export interface CustomerDetailOwnedPropertiesProps {
  customer: CustomerDetailRecord;
  agencyId: number;
  onCloseModal: () => void;
  onSelectProperty?: (property: PropertyRecord) => void;
}

export function CustomerDetailOwnedProperties({
  customer,
  agencyId,
  onCloseModal,
  onSelectProperty,
}: CustomerDetailOwnedPropertiesProps) {
  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontWeight: 700,
          fontSize: '14px',
          marginBottom: '8px',
        }}
      >
        <Building2 size={15} color="var(--color-primary)" />
        <span>Kayıtlı Mülkler ({customer.owned_properties.length})</span>
      </div>
      {customer.owned_properties.length === 0 ? (
        <div
          style={{
            padding: '12px',
            borderRadius: '10px',
            backgroundColor: 'var(--color-bg-surface-alt)',
            fontSize: '12.5px',
            color: 'var(--color-text-muted)',
          }}
        >
          Bu müşteriye bağlı mülk kaydı bulunmuyor.
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          {customer.owned_properties.map((p) => (
            <Card
              key={p.id}
              padding="sm"
              style={{
                cursor: onSelectProperty ? 'pointer' : 'default',
              }}
              onClick={() => {
                if (onSelectProperty) {
                  onCloseModal();
                  onSelectProperty(toPropertyRecord(p, customer, agencyId));
                }
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ fontWeight: 700, fontSize: '13.5px' }}>
                      {p.title}
                    </span>
                    <Badge variant="neutral">
                      {formatPropertyStatusLabel(p.status)}
                    </Badge>
                  </div>
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--color-text-muted)',
                      marginTop: '3px',
                    }}
                  >
                    {p.district} / {p.city} •{' '}
                    {formatListingTypeLabel(p.listing_type)}{' '}
                    {formatPropertyTypeLabel(p.property_type)} • {p.room_count}{' '}
                    • {p.gross_sqm} m²
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <span
                    style={{
                      fontWeight: 800,
                      fontSize: '14px',
                      color: 'var(--color-primary)',
                    }}
                  >
                    {formatPriceTL(p.price)}
                  </span>
                  {onSelectProperty && (
                    <ExternalLink
                      size={14}
                      color="var(--color-text-muted)"
                    />
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
