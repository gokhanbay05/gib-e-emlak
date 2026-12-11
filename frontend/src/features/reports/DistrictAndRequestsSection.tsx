import React from 'react';
import { FileText, MapPin } from 'lucide-react';
import { Badge, Card } from '../../components/core';
import { formatPriceTL } from '../../lib/utils';
import type { AgencySellRequestSummary } from '../../types';
import {
  formatListingTypeLabel,
  formatPropertyTypeLabel,
} from '../../utils/formatters';
import type { DistrictBreakdownItem } from './reportAnalytics';

export interface DistrictAndRequestsSectionProps {
  districtBreakdown: DistrictBreakdownItem[];
  sellRequests: AgencySellRequestSummary[];
}

export function DistrictAndRequestsSection({
  districtBreakdown,
  sellRequests,
}: DistrictAndRequestsSectionProps) {
  return (
    <div className="reports-two-col-equal">
      <Card padding="lg">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '14px',
          }}
        >
          <MapPin size={18} color="var(--color-primary)" />
          <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 700 }}>
            Bölge Bazlı Ortalama m² Birim Fiyatları
          </h3>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {districtBreakdown.map((d) => {
            const avgSaleSqm =
              d.saleCount > 0 ? Math.round(d.saleSqmTotal / d.saleCount) : 0;
            const avgRentSqm =
              d.rentCount > 0 ? Math.round(d.rentSqmTotal / d.rentCount) : 0;
            return (
              <div
                key={`${d.city}-${d.district}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--color-bg-surface-alt)',
                  fontSize: '13px',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>
                    {d.district} / {d.city}
                  </div>
                  <div
                    style={{
                      fontSize: '11.5px',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    {d.count} Kayıtlı İlan
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  {avgSaleSqm > 0 && (
                    <div style={{ fontWeight: 700 }}>
                      Satılık: {avgSaleSqm.toLocaleString('tr-TR')} TL/m²
                    </div>
                  )}
                  {avgRentSqm > 0 && (
                    <div
                      style={{
                        fontSize: '12px',
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      Kiralık: {avgRentSqm.toLocaleString('tr-TR')} TL/m²
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card padding="lg">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} color="var(--color-primary)" />
            <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 700 }}>
              Son Ev Satış & Kiralama Başvuruları
            </h3>
          </div>
          <Badge variant="neutral">{sellRequests.length} Başvuru</Badge>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {sellRequests.length === 0 ? (
            <div
              style={{
                fontSize: '13px',
                color: 'var(--color-text-muted)',
                padding: '12px 0',
              }}
            >
              Henüz satış/kiralama başvurusu bulunmamaktadır.
            </div>
          ) : (
            sellRequests.slice(0, 5).map((req) => (
              <div
                key={req.reference_no}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--color-bg-surface-alt)',
                  fontSize: '13px',
                  gap: '8px',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>
                    {req.owner_full_name} ({req.mobile_phone})
                  </div>
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    {formatListingTypeLabel(req.listing_type)}{' '}
                    {formatPropertyTypeLabel(req.property_type)} •{' '}
                    {req.room_count} ({req.gross_sqm} m²) — {req.district}/
                    {req.city}
                  </div>
                </div>
                <div
                  style={{
                    fontWeight: 800,
                    color: 'var(--color-primary)',
                  }}
                >
                  {formatPriceTL(req.expected_price)}
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
