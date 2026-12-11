import React from 'react';
import { Plus } from 'lucide-react';
import { Badge, Button, Card } from '../../components/core';
import { formatPriceTL } from '../../lib/utils';
import type { AgencySellRequestSummary } from '../../types';
import {
  formatListingTypeLabel,
  formatPropertyTypeLabel,
} from '../../utils/formatters';

export interface SellRequestsListProps {
  sellRequests: AgencySellRequestSummary[];
  busyCustomerId: number | null;
  onApprove: (customerId: number) => void;
  onReject: (customerId: number) => void;
  onCreateFromRequest: (req: AgencySellRequestSummary) => void;
}

export function SellRequestsList({
  sellRequests,
  busyCustomerId,
  onApprove,
  onReject,
  onCreateFromRequest,
}: SellRequestsListProps) {
  const pendingOrApproved = sellRequests.filter(
    (req) => !req.property_id && (req.status || 'PENDING') !== 'REJECTED',
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {pendingOrApproved.length === 0 ? (
        <Card padding="lg">
          <div
            style={{
              textAlign: 'center',
              padding: '20px 12px',
              color: 'var(--color-text-muted)',
              fontSize: '14px',
            }}
          >
            Ofisinize iletilmiş bekleyen ev satış / kiralama başvurusu
            bulunmuyor.
          </div>
        </Card>
      ) : (
        pendingOrApproved.map((req) => {
          const reqStatus = req.status || 'PENDING';
          const busy = busyCustomerId === req.customer_id;
          return (
            <Card key={req.reference_no} padding="md">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '14px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      flexWrap: 'wrap',
                      marginBottom: '6px',
                    }}
                  >
                    <Badge variant="primary">{req.reference_no}</Badge>
                    <Badge
                      variant={
                        reqStatus === 'APPROVED'
                          ? 'verified'
                          : reqStatus === 'REJECTED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {reqStatus === 'APPROVED'
                        ? 'Onaylandı'
                        : reqStatus === 'REJECTED'
                          ? 'Reddedildi'
                          : 'Onay Bekliyor'}
                    </Badge>
                    <span style={{ fontWeight: 700, fontSize: '14.5px' }}>
                      {formatListingTypeLabel(req.listing_type)}{' '}
                      {formatPropertyTypeLabel(req.property_type)} •{' '}
                      {req.room_count} ({req.gross_sqm} m²)
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: '13px',
                      color: 'var(--color-text-body)',
                      marginBottom: '4px',
                    }}
                  >
                    <strong>Mülk Sahibi:</strong> {req.owner_full_name} •{' '}
                    {req.mobile_phone}
                  </div>
                  <div
                    style={{
                      fontSize: '12.5px',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    {req.neighborhood}, {req.district} / {req.city} • Beklenen
                    Fiyat:{' '}
                    <strong style={{ color: 'var(--color-primary)' }}>
                      {formatPriceTL(req.expected_price)}
                    </strong>
                  </div>
                  {req.notes && (
                    <div
                      style={{
                        fontSize: '12px',
                        color: 'var(--color-text-muted)',
                        marginTop: '6px',
                      }}
                    >
                      {req.notes}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    gap: '8px',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                  }}
                >
                  {reqStatus === 'PENDING' && (
                    <>
                      <Button
                        variant="primary"
                        size="sm"
                        pill
                        disabled={busy}
                        onClick={() => onApprove(req.customer_id)}
                      >
                        Kabul Et
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        pill
                        disabled={busy}
                        onClick={() => onReject(req.customer_id)}
                      >
                        Reddet
                      </Button>
                    </>
                  )}
                  {reqStatus === 'APPROVED' && !req.property_id && (
                    <Button
                      variant="primary"
                      size="sm"
                      pill
                      leftIcon={<Plus size={14} />}
                      onClick={() => onCreateFromRequest(req)}
                    >
                      İlan Olarak Hazırla
                    </Button>
                  )}
                  {req.property_id && (
                    <Badge variant="verified">
                      İlan Yayına Alındı (#{req.property_id})
                    </Badge>
                  )}
                </div>
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}
