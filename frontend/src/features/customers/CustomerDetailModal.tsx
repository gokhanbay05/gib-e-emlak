import React from 'react';
import { Building2, Mail, Phone, ShieldCheck } from 'lucide-react';
import { Avatar, Badge, Button, Modal } from '../../components/core';
import type { CustomerDetailRecord, PropertyRecord } from '../../types';
import { formatCustomerTypeLabel } from '../../utils/formatters';
import { getCustomerTypeBadgeVariant } from './customerHelpers';
import { CustomerDetailAppointments } from './CustomerDetailAppointments';
import { CustomerDetailDemand } from './CustomerDetailDemand';
import { CustomerDetailOwnedProperties } from './CustomerDetailOwnedProperties';

export interface CustomerDetailModalProps {
  isOpen: boolean;
  customer: CustomerDetailRecord | null;
  loading: boolean;
  error: string | null;
  agencyId: number;
  onClose: () => void;
  onSelectProperty?: (property: PropertyRecord) => void;
}

export function CustomerDetailModal({
  isOpen,
  customer,
  loading,
  error,
  agencyId,
  onClose,
  onSelectProperty,
}: CustomerDetailModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        customer ? `Müşteri Detayı — ${customer.full_name}` : 'Müşteri Detayı'
      }
      size="lg"
      footer={
        <Button variant="outline" pill onClick={onClose}>
          Kapat
        </Button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {loading && (
          <div
            style={{
              padding: '24px',
              textAlign: 'center',
              color: 'var(--color-text-muted)',
              fontSize: '13.5px',
            }}
          >
            Müşteri bilgileri yükleniyor...
          </div>
        )}

        {error && (
          <div
            style={{
              padding: '12px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-danger-bg)',
              color: 'var(--color-danger-text)',
              fontSize: '13px',
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        {!loading && !error && customer && (
          <>
            {/* Temel Bilgiler */}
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
                  gap: '12px',
                  flexWrap: 'wrap',
                }}
              >
                <Avatar name={customer.full_name} size="md" />
                <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                  <div style={{ fontWeight: 800, fontSize: '16px' }}>
                    {customer.full_name}
                  </div>
                  <div
                    style={{
                      marginTop: '5px',
                      display: 'flex',
                      gap: '6px',
                      flexWrap: 'wrap',
                    }}
                  >
                    {(customer.customer_types &&
                    customer.customer_types.length > 0
                      ? customer.customer_types
                      : [customer.customer_type]
                    ).map((t) => (
                      <Badge key={t} variant={getCustomerTypeBadgeVariant(t)}>
                        {formatCustomerTypeLabel(t)}
                      </Badge>
                    ))}
                    {customer.property_count > 0 && (
                      <Badge
                        variant="neutral"
                        icon={<Building2 size={11} />}
                      >
                        {customer.property_count} Mülk
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
                  gap: '8px',
                  fontSize: '13px',
                  color: 'var(--color-text-body)',
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Phone size={13} color="var(--color-primary)" />
                  <span>{customer.mobile_phone}</span>
                </div>
                {customer.email && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Mail size={13} color="var(--color-text-muted)" />
                    <span style={{ wordBreak: 'break-all' }}>
                      {customer.email}
                    </span>
                  </div>
                )}
                {customer.tc_identity_no && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <ShieldCheck size={13} color="var(--color-whatsapp)" />
                    <span>
                      T.C. Kimlik:{' '}
                      {customer.tc_identity_masked ||
                        (customer.tc_identity_no.length === 11
                          ? `${customer.tc_identity_no.slice(0, 3)}******${customer.tc_identity_no.slice(-2)}`
                          : customer.tc_identity_no)}
                    </span>
                  </div>
                )}
              </div>

              {customer.notes && (
                <div
                  style={{
                    fontSize: '12.5px',
                    color: 'var(--color-text-muted)',
                    borderTop: '1px solid var(--color-border-subtle)',
                    paddingTop: '8px',
                  }}
                >
                  <strong>Danışman Notu:</strong> {customer.notes}
                </div>
              )}
            </div>

            <CustomerDetailDemand demand={customer.demand} />

            <CustomerDetailOwnedProperties
              customer={customer}
              agencyId={agencyId}
              onCloseModal={onClose}
              onSelectProperty={onSelectProperty}
            />

            <CustomerDetailAppointments customer={customer} />
          </>
        )}
      </div>
    </Modal>
  );
}
