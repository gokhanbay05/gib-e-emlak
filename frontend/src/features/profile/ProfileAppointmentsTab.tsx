import React from 'react';
import { MessageSquare, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Tabs } from '../../components/core';
import type { CalendarAppointmentRecord } from '../../types';
import {
  formatAppointmentPurposeLabel,
  formatAppointmentStatusLabel,
  formatDateTimeTR,
} from '../../utils/formatters';

export type AppointmentStatusFilter =
  | 'ALL'
  | 'ONAY_BEKLIYOR'
  | 'AKTIF'
  | 'TAMAMLANDI'
  | 'IPTAL_EDILDI'
  | 'DUSTU';

export interface ProfileAppointmentsTabProps {
  appointments: CalendarAppointmentRecord[];
  statusFilter: AppointmentStatusFilter;
  onChangeStatusFilter: (val: AppointmentStatusFilter) => void;
  onOpenAppointmentChat: (appt: CalendarAppointmentRecord) => void;
  onRequestCancelAppointment: (appt: CalendarAppointmentRecord) => void;
}

export function ProfileAppointmentsTab({
  appointments,
  statusFilter,
  onChangeStatusFilter,
  onOpenAppointmentChat,
  onRequestCancelAppointment,
}: ProfileAppointmentsTabProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {appointments.length > 0 && (
        <Tabs
          variant="pills"
          value={statusFilter}
          onChange={(v) => onChangeStatusFilter(v as AppointmentStatusFilter)}
          items={[
            { value: 'ALL', label: 'Tümü', count: appointments.length },
            {
              value: 'ONAY_BEKLIYOR',
              label: 'Onay Bekliyor',
              count: appointments.filter((a) => a.status === 'ONAY_BEKLIYOR')
                .length,
            },
            {
              value: 'AKTIF',
              label: 'Onaylandı',
              count: appointments.filter((a) => a.status === 'AKTIF').length,
            },
            {
              value: 'TAMAMLANDI',
              label: 'Tamamlandı',
              count: appointments.filter((a) => a.status === 'TAMAMLANDI')
                .length,
            },
            {
              value: 'IPTAL_EDILDI',
              label: 'İptal',
              count: appointments.filter((a) => a.status === 'IPTAL_EDILDI')
                .length,
            },
            {
              value: 'DUSTU',
              label: 'Düştü',
              count: appointments.filter((a) => a.status === 'DUSTU').length,
            },
          ]}
        />
      )}

      {appointments.length === 0 ? (
        <Card padding="lg">
          <div style={{ textAlign: 'center', color: 'var(--color-text-muted)' }}>
            Kayıtlı randevunuz bulunmuyor.
          </div>
        </Card>
      ) : (
        appointments
          .filter((a) => statusFilter === 'ALL' || a.status === statusFilter)
          .map((appt) => (
            <Card key={appt.id}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: '6px',
                      marginBottom: '6px',
                    }}
                  >
                    <Badge
                      variant={
                        appt.status === 'AKTIF'
                          ? 'success'
                          : appt.status === 'ONAY_BEKLIYOR'
                            ? 'warning'
                            : appt.status === 'IPTAL_EDILDI' ||
                                appt.status === 'DUSTU'
                              ? 'danger'
                              : 'neutral'
                      }
                      style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                    >
                      {formatAppointmentStatusLabel(appt.status)}
                    </Badge>
                    <span style={{ fontWeight: 700, fontSize: '14.5px', lineHeight: 1.35 }}>
                      {appt.property_title ||
                        formatAppointmentPurposeLabel(appt.purpose)}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: '13px',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    Tarih & Saat: <strong>{formatDateTimeTR(appt.start_time)}</strong>{' '}
                    • Ofis: {appt.agency_name}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {appt.status !== 'IPTAL_EDILDI' && (
                    <Button
                      variant="outline-primary"
                      size="sm"
                      pill
                      leftIcon={<MessageSquare size={14} />}
                      onClick={() => onOpenAppointmentChat(appt)}
                    >
                      Sohbeti Aç
                    </Button>
                  )}

                  {(appt.status === 'AKTIF' ||
                    appt.status === 'ONAY_BEKLIYOR') && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-end',
                        gap: '3px',
                      }}
                    >
                      <Button
                        variant="danger"
                        size="sm"
                        pill
                        disabled={!appt.can_cancel}
                        title={
                          appt.can_cancel
                            ? 'Randevuyu iptal et'
                            : 'Randevuya 6 saatten az kaldığı için iptal edilemez'
                        }
                        leftIcon={<Trash2 size={14} />}
                        onClick={() => {
                          if (!appt.can_cancel) return;
                          onRequestCancelAppointment(appt);
                        }}
                      >
                        Randevuyu İptal Et
                      </Button>
                      {!appt.can_cancel && (
                        <span
                          style={{
                            fontSize: '11px',
                            color: 'var(--color-text-muted)',
                          }}
                        >
                          6 saatten az kaldığı için iptal edilemez
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))
      )}
    </div>
  );
}
