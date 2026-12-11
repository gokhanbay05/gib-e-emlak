import React from 'react';
import { MessageSquare } from 'lucide-react';
import { Badge, Button, Card } from '../../components/core';
import { formatPriceTL } from '../../lib/utils';
import type { AgencySellRequestSummary } from '../../types';
import {
  formatListingTypeLabel,
  formatPropertyTypeLabel,
} from '../../utils/formatters';

export interface ProfileSellRequestsTabProps {
  sellRequests: AgencySellRequestSummary[];
  onOpenMessages: () => void;
  onOpenProperty?: (propertyId: number) => void;
}

export function ProfileSellRequestsTab({
  sellRequests,
  onOpenMessages,
  onOpenProperty,
}: ProfileSellRequestsTabProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {sellRequests.length === 0 ? (
        <Card padding="lg">
          <div style={{ textAlign: 'center', color: 'var(--color-text-muted)' }}>
            Henüz gönderilmiş bir ev satış veya kiralama başvurunuz bulunmuyor.
          </div>
        </Card>
      ) : (
        sellRequests.map((req) => (
          <Card key={req.reference_no}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <Badge variant="primary">{req.reference_no}</Badge>
                  <Badge
                    variant={
                      req.status === 'APPROVED'
                        ? 'verified'
                        : req.status === 'REJECTED'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {req.status === 'APPROVED'
                      ? 'Onaylandı'
                      : req.status === 'REJECTED'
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
                    color: 'var(--color-text-muted)',
                    marginTop: '4px',
                  }}
                >
                  {req.district} / {req.city} ({req.neighborhood}) • Yetkili
                  Ofis: <strong>{req.agency_name}</strong>
                </div>
                {req.status === 'REJECTED' && req.rejection_reason && (
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--color-danger-text)',
                      marginTop: '4px',
                    }}
                  >
                    Red Notu: {req.rejection_reason}
                  </div>
                )}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                  {req.status === 'APPROVED' && (
                    <Button
                      variant="outline"
                      size="xs"
                      pill
                      leftIcon={<MessageSquare size={12} />}
                      onClick={onOpenMessages}
                    >
                      Danışmana Yaz
                    </Button>
                  )}
                  {req.property_id && onOpenProperty && (
                    <Button
                      variant="outline-primary"
                      size="xs"
                      pill
                      onClick={() => onOpenProperty(req.property_id!)}
                    >
                      Yayındaki İlanı Gör
                    </Button>
                  )}
                </div>
              </div>
              <div
                style={{
                  fontSize: '17px',
                  fontWeight: 800,
                  color: 'var(--color-primary)',
                }}
              >
                {formatPriceTL(req.expected_price)}
              </div>
            </div>
          </Card>
        ))
      )}
    </div>
  );
}
