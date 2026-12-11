import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Badge, Button, Card } from '../../components/core';
import type { CalendarAppointmentRecord } from '../../types';
import {
  formatAppointmentPurposeLabel,
  formatAppointmentTypeLabel,
  formatDateTimeTR,
} from '../../utils/formatters';

export interface PendingApprovalsBannerProps {
  pendingAppointments: CalendarAppointmentRecord[];
  submitting: boolean;
  onApprove: (apptId: number) => void;
}

export function PendingApprovalsBanner({
  pendingAppointments,
  submitting,
  onApprove,
}: PendingApprovalsBannerProps) {
  if (pendingAppointments.length === 0) return null;

  return (
    <Card
      padding="md"
      style={{
        marginBottom: '16px',
        borderColor: 'var(--color-warning-border)',
        backgroundColor: 'var(--color-bg-surface)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          marginBottom: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Badge variant="warning">
            Onay Bekleyen Talepler ({pendingAppointments.length})
          </Badge>
          <span
            style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}
          >
            Talepler yalnızca onaylanır; müsait değilseniz ilgili saati
            kapatınız (6 saat kala onaylanmayan talepler otomatik düşer).
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {pendingAppointments.map((appt) => (
          <div
            key={appt.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              padding: '10px 12px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-bg-surface-alt)',
              border: '1px solid var(--color-border-subtle)',
            }}
          >
            <div style={{ minWidth: 0, flex: '1 1 220px' }}>
              <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                {appt.customer_name}
                {appt.customer_phone ? ` (${appt.customer_phone})` : ''}
              </div>
              <div
                style={{
                  fontSize: '12px',
                  color: 'var(--color-text-muted)',
                  marginTop: '2px',
                }}
              >
                <strong>{formatDateTimeTR(appt.start_time)}</strong> •{' '}
                {formatAppointmentTypeLabel(appt.appointment_type)} •{' '}
                {appt.property_title ||
                  formatAppointmentPurposeLabel(appt.purpose)}
              </div>
            </div>
            <Button
              variant="primary"
              size="sm"
              pill
              disabled={submitting}
              leftIcon={<CheckCircle2 size={14} />}
              onClick={() => onApprove(appt.id)}
            >
              Onayla
            </Button>
          </div>
        ))}
      </div>
    </Card>
  );
}
