import React from 'react';
import { Building2, Calendar, TrendingUp, Users } from 'lucide-react';
import { Card } from '../../components/core';
import { formatPriceTL } from '../../lib/utils';
import type {
  CalendarCounts,
  CustomerCategoryCounts,
  PropertyCounts,
} from '../../types';

export type ReportDetailModalType =
  | 'closed_deals'
  | 'customers'
  | 'appointments'
  | null;

export interface ReportKpiCardsProps {
  counts: PropertyCounts;
  soldCount: number;
  rentedCount: number;
  totalSaleVolume: number;
  totalMonthlyRentVolume: number;
  customerCounts: CustomerCategoryCounts;
  newCustomersCount: number;
  calendarCounts: CalendarCounts;
  onOpenDetail: (modal: Exclude<ReportDetailModalType, null>) => void;
}

export function ReportKpiCards({
  counts,
  soldCount,
  rentedCount,
  totalSaleVolume,
  totalMonthlyRentVolume,
  customerCounts,
  newCustomersCount,
  calendarCounts,
  onOpenDetail,
}: ReportKpiCardsProps) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns:
          'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
        gap: '16px',
        marginBottom: '20px',
      }}
    >
      <Card
        style={{ cursor: 'pointer' }}
        onClick={() => onOpenDetail('closed_deals')}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Building2 size={24} color="var(--color-primary)" />
          <div>
            <div
              style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}
            >
              Portföy ({counts.AKTIF} Aktif · {soldCount} Satıldı ·{' '}
              {rentedCount} Kiralandı)
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800 }}>
              {counts.ALL} İlan
            </div>
            <div
              style={{
                fontSize: '11px',
                color: 'var(--color-primary)',
                fontWeight: 600,
              }}
            >
              Satılan/Kiralanan detayı için tıklayın →
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <TrendingUp size={24} color="var(--color-whatsapp)" />
          <div>
            <div
              style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}
            >
              Satılık Portföy Hacmi
            </div>
            <div style={{ fontSize: '20px', fontWeight: 800 }}>
              {formatPriceTL(totalSaleVolume)}
            </div>
            <div
              style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}
            >
              Kira Hacmi: {formatPriceTL(totalMonthlyRentVolume)} / ay
            </div>
          </div>
        </div>
      </Card>

      <Card
        style={{ cursor: 'pointer' }}
        onClick={() => onOpenDetail('customers')}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Users size={24} color="var(--color-verified)" />
          <div>
            <div
              style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}
            >
              Müşteriler ({customerCounts.ALICI} Alıcı · {customerCounts.SATICI}{' '}
              Satıcı · {customerCounts.KIRALAYAN} Kiraya Veren ·{' '}
              {customerCounts.KIRACI} Kiracı · +{newCustomersCount} Yeni)
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800 }}>
              {customerCounts.ALL} Kişi
            </div>
            <div
              style={{
                fontSize: '11px',
                color: 'var(--color-primary)',
                fontWeight: 600,
              }}
            >
              Müşteri kırılım tablosu →
            </div>
          </div>
        </div>
      </Card>

      <Card
        style={{ cursor: 'pointer' }}
        onClick={() => onOpenDetail('appointments')}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Calendar size={24} color="var(--color-ai-accent)" />
          <div>
            <div
              style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}
            >
              Dönem Randevuları ({calendarCounts.active_appointments} Onaylı ·{' '}
              {calendarCounts.completed_appointments} Tamam ·{' '}
              {calendarCounts.cancelled_appointments} İptal)
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800 }}>
              {calendarCounts.total_appointments} Randevu
            </div>
            <div
              style={{
                fontSize: '11px',
                color: 'var(--color-primary)',
                fontWeight: 600,
              }}
            >
              Randevu kayıtlarını incele →
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
