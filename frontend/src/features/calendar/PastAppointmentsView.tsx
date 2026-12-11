import React from 'react';
import { FileText } from 'lucide-react';
import { Badge, Button, Input } from '../../components/core';
import type { CalendarAppointmentRecord } from '../../types';
import {
  formatAppointmentPurposeLabel,
  formatAppointmentStatusLabel,
  formatDateTimeTR,
} from '../../utils/formatters';

export interface PastAppointmentsViewProps {
  pastStartDate: string;
  pastEndDate: string;
  onChangeStartDate: (val: string) => void;
  onChangeEndDate: (val: string) => void;
  pastAppointments: CalendarAppointmentRecord[];
  onSelectProperty?: (propertyId: number) => void;
  onSelectAppointment: (appt: CalendarAppointmentRecord) => void;
}

export function PastAppointmentsView({
  pastStartDate,
  pastEndDate,
  onChangeStartDate,
  onChangeEndDate,
  pastAppointments,
  onSelectProperty,
  onSelectAppointment,
}: PastAppointmentsViewProps) {
  return (
    <div
      style={{
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
          gap: '10px',
        }}
      >
        <Input
          label="Başlangıç Tarihi"
          type="date"
          value={pastStartDate}
          onChange={(e) => onChangeStartDate(e.target.value)}
        />
        <Input
          label="Bitiş Tarihi"
          type="date"
          value={pastEndDate}
          onChange={(e) => onChangeEndDate(e.target.value)}
        />
      </div>

      {pastAppointments.length === 0 ? (
        <div
          style={{
            padding: '24px',
            textAlign: 'center',
            color: 'var(--color-text-muted)',
            fontSize: '13.5px',
          }}
        >
          Seçili tarih aralığında geçmiş randevu kaydı bulunamadı.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {pastAppointments.map((appt) => (
            <div
              key={appt.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
                padding: '12px 14px',
                borderRadius: '12px',
                border: '1px solid var(--color-border-subtle)',
                backgroundColor: 'var(--color-bg-surface-alt)',
              }}
            >
              <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <strong style={{ fontSize: '14px' }}>
                    {appt.customer_name}
                  </strong>
                  <Badge variant="neutral">
                    {formatAppointmentStatusLabel(appt.status)}
                  </Badge>
                </div>
                <div
                  style={{
                    fontSize: '12.5px',
                    color: 'var(--color-text-muted)',
                    marginTop: '2px',
                  }}
                >
                  {formatDateTimeTR(appt.start_time)} •{' '}
                  {appt.property_title &&
                  appt.property_id &&
                  onSelectProperty ? (
                    <button
                      type="button"
                      onClick={() =>
                        onSelectProperty(appt.property_id as number)
                      }
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: 'var(--color-primary)',
                        fontWeight: 600,
                        textDecoration: 'underline',
                        cursor: 'pointer',
                        fontSize: 'inherit',
                        textAlign: 'left',
                      }}
                    >
                      {appt.property_title}
                    </button>
                  ) : (
                    appt.property_title ||
                    formatAppointmentPurposeLabel(appt.purpose)
                  )}
                </div>
                {appt.meeting_notes && (
                  <div
                    style={{
                      fontSize: '12.5px',
                      marginTop: '4px',
                      color: 'var(--color-text-body)',
                    }}
                  >
                    Not: {appt.meeting_notes}
                  </div>
                )}
              </div>
              <Button
                variant="outline-primary"
                size="sm"
                pill
                leftIcon={<FileText size={13} />}
                onClick={() => onSelectAppointment(appt)}
              >
                {appt.meeting_notes ? 'Notu Düzenle' : 'Not Ekle'}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
