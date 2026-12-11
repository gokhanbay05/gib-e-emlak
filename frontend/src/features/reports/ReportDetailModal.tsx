import React from 'react';
import { Badge, Button, Modal } from '../../components/core';
import { formatPriceTL } from '../../lib/utils';
import type {
  CalendarAppointmentRecord,
  CustomerRecord,
  PropertyRecord,
} from '../../types';
import {
  formatAppointmentPurposeLabel,
  formatAppointmentStatusLabel,
  formatAppointmentTypeLabel,
  formatCustomerTypeLabel,
  formatDateTR,
  formatDateTimeTR,
  formatPropertyStatusLabel,
} from '../../utils/formatters';
import type { ReportDetailModalType } from './ReportKpiCards';

export interface ReportDetailModalProps {
  detailModal: ReportDetailModalType;
  closedDeals: PropertyRecord[];
  customers: CustomerRecord[];
  appointments: CalendarAppointmentRecord[];
  onClose: () => void;
}

export function ReportDetailModal({
  detailModal,
  closedDeals,
  customers,
  appointments,
  onClose,
}: ReportDetailModalProps) {
  return (
    <Modal
      isOpen={Boolean(detailModal)}
      onClose={onClose}
      title={
        detailModal === 'closed_deals'
          ? `Satılan & Kiralanan Mülkler (${closedDeals.length})`
          : detailModal === 'customers'
            ? `Müşteri Kırılım Tablosu (${customers.length})`
            : `Dönem Randevu Kayıtları (${appointments.length})`
      }
      size="lg"
      footer={
        <Button variant="outline" pill onClick={onClose}>
          Kapat
        </Button>
      }
    >
      <div style={{ overflowX: 'auto' }}>
        {detailModal === 'closed_deals' &&
          (closedDeals.length === 0 ? (
            <div
              style={{
                padding: '16px',
                textAlign: 'center',
                color: 'var(--color-text-muted)',
              }}
            >
              Seçili tarih aralığında satılan veya kiralanan mülk bulunamadı.
            </div>
          ) : (
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '12.5px',
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--color-border-default)',
                    textAlign: 'left',
                  }}
                >
                  <th style={{ padding: '8px' }}>İlan</th>
                  <th style={{ padding: '8px' }}>Mülk Sahibi</th>
                  <th style={{ padding: '8px' }}>Konum</th>
                  <th style={{ padding: '8px' }}>Fiyat</th>
                  <th style={{ padding: '8px' }}>İşlem Tarihi</th>
                  <th style={{ padding: '8px' }}>Durum</th>
                </tr>
              </thead>
              <tbody>
                {closedDeals.map((p) => (
                  <tr
                    key={p.id}
                    style={{
                      borderBottom: '1px solid var(--color-border-subtle)',
                    }}
                  >
                    <td style={{ padding: '8px', fontWeight: 600 }}>
                      {p.title}
                    </td>
                    <td style={{ padding: '8px' }}>
                      {p.owner?.full_name || '-'}
                    </td>
                    <td style={{ padding: '8px' }}>
                      {p.district} / {p.city}
                    </td>
                    <td style={{ padding: '8px', fontWeight: 700 }}>
                      {formatPriceTL(p.price)}
                    </td>
                    <td style={{ padding: '8px' }}>
                      {formatDateTR(p.status_changed_at || p.created_at)}
                    </td>
                    <td style={{ padding: '8px' }}>
                      <Badge variant="primary">
                        {formatPropertyStatusLabel(p.status)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}

        {detailModal === 'customers' &&
          (customers.length === 0 ? (
            <div
              style={{
                padding: '16px',
                textAlign: 'center',
                color: 'var(--color-text-muted)',
              }}
            >
              Kayıtlı müşteri bulunamadı.
            </div>
          ) : (
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '12.5px',
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--color-border-default)',
                    textAlign: 'left',
                  }}
                >
                  <th style={{ padding: '8px' }}>Ad Soyad</th>
                  <th style={{ padding: '8px' }}>Tipler</th>
                  <th style={{ padding: '8px' }}>Telefon</th>
                  <th style={{ padding: '8px' }}>Kayıt Tarihi</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr
                    key={c.id}
                    style={{
                      borderBottom: '1px solid var(--color-border-subtle)',
                    }}
                  >
                    <td style={{ padding: '8px', fontWeight: 600 }}>
                      {c.full_name}
                    </td>
                    <td style={{ padding: '8px' }}>
                      {(c.customer_types || [c.customer_type])
                        .map(formatCustomerTypeLabel)
                        .join(', ')}
                    </td>
                    <td style={{ padding: '8px' }}>{c.mobile_phone}</td>
                    <td style={{ padding: '8px' }}>
                      {formatDateTR(c.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}

        {detailModal === 'appointments' &&
          (appointments.length === 0 ? (
            <div
              style={{
                padding: '16px',
                textAlign: 'center',
                color: 'var(--color-text-muted)',
              }}
            >
              Seçili tarih aralığında randevu kaydı bulunamadı.
            </div>
          ) : (
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '12.5px',
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--color-border-default)',
                    textAlign: 'left',
                  }}
                >
                  <th style={{ padding: '8px' }}>Tarih</th>
                  <th style={{ padding: '8px' }}>Müşteri</th>
                  <th style={{ padding: '8px' }}>Tip / Amaç</th>
                  <th style={{ padding: '8px' }}>Durum</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((a) => (
                  <tr
                    key={a.id}
                    style={{
                      borderBottom: '1px solid var(--color-border-subtle)',
                    }}
                  >
                    <td style={{ padding: '8px' }}>
                      {formatDateTimeTR(a.start_time)}
                    </td>
                    <td style={{ padding: '8px', fontWeight: 600 }}>
                      {a.customer_name}
                    </td>
                    <td style={{ padding: '8px' }}>
                      {formatAppointmentTypeLabel(a.appointment_type)} ·{' '}
                      {formatAppointmentPurposeLabel(a.purpose)}
                    </td>
                    <td style={{ padding: '8px' }}>
                      <Badge variant="neutral">
                        {formatAppointmentStatusLabel(a.status)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
      </div>
    </Modal>
  );
}
