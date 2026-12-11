import React from 'react';
import { Calendar } from 'lucide-react';
import { Badge } from '../../components/core';
import type { CustomerDetailRecord } from '../../types';
import {
  formatAppointmentPurposeLabel,
  formatAppointmentStatusLabel,
  formatAppointmentTypeLabel,
  formatDateTimeTR,
} from '../../utils/formatters';

export interface CustomerDetailAppointmentsProps {
  customer: CustomerDetailRecord;
}

export function CustomerDetailAppointments({
  customer,
}: CustomerDetailAppointmentsProps) {
  const effectiveTypes =
    customer.customer_types && customer.customer_types.length > 0
      ? customer.customer_types
      : [customer.customer_type];
  const hideForOwnerOnlyWithoutAppointments =
    customer.appointments.length === 0 &&
    effectiveTypes.every((t) => t === 'SATICI' || t === 'KIRALAYAN');

  if (hideForOwnerOnlyWithoutAppointments) return null;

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
        <Calendar size={15} color="var(--color-primary)" />
        <span>
          Randevular ve Görüşme Notları ({customer.appointments.length})
        </span>
      </div>
      {customer.appointments.length === 0 ? (
        <div
          style={{
            padding: '12px',
            borderRadius: '10px',
            backgroundColor: 'var(--color-bg-surface-alt)',
            fontSize: '12.5px',
            color: 'var(--color-text-muted)',
          }}
        >
          Bu müşteriye ait randevu kaydı bulunmuyor.
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          {customer.appointments.map((appt) => (
            <div
              key={appt.id}
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: 'var(--color-bg-surface-alt)',
                border: '1px solid var(--color-border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: '13px' }}>
                  {formatDateTimeTR(appt.start_time)}
                </span>
                <Badge
                  variant={
                    appt.status === 'TAMAMLANDI'
                      ? 'verified'
                      : appt.status === 'ONAY_BEKLIYOR'
                        ? 'warning'
                        : appt.status === 'AKTIF'
                          ? 'primary'
                          : 'neutral'
                  }
                >
                  {formatAppointmentStatusLabel(appt.status)}
                </Badge>
              </div>
              <div
                style={{
                  fontSize: '12.5px',
                  color: 'var(--color-text-body)',
                }}
              >
                {appt.property_title ||
                  formatAppointmentPurposeLabel(appt.purpose)}{' '}
                •{' '}
                <span style={{ color: 'var(--color-text-muted)' }}>
                  {formatAppointmentTypeLabel(appt.appointment_type)}
                </span>
              </div>
              {appt.meeting_notes && (
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--color-text-muted)',
                    marginTop: '2px',
                    paddingTop: '4px',
                    borderTop: '1px dashed var(--color-border-subtle)',
                  }}
                >
                  <strong>Görüşme Notu:</strong> {appt.meeting_notes}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
