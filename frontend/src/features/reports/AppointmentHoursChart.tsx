import React from 'react';
import { BarChart3, Clock } from 'lucide-react';
import { Card } from '../../components/core';
import type { CalendarCounts } from '../../types';
import type {
  AppointmentBreakdownData,
  HourlyBarItem,
} from './reportAnalytics';

export interface AppointmentHoursChartProps {
  hourlyDistribution: HourlyBarItem[];
  appointmentBreakdown: AppointmentBreakdownData;
  calendarCounts: CalendarCounts;
}

export function AppointmentHoursChart({
  hourlyDistribution,
  appointmentBreakdown,
  calendarCounts,
}: AppointmentHoursChartProps) {
  return (
    <div className="reports-two-col-equal" style={{ marginBottom: '20px' }}>
      <Card padding="lg">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '14px',
          }}
        >
          <Clock size={18} color="var(--color-primary)" />
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
            Randevu Saat Yoğunluğu
          </h3>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${hourlyDistribution.length}, minmax(0, 1fr))`,
            gap: '4px',
            alignItems: 'end',
            height: '130px',
            paddingTop: '12px',
          }}
        >
          {hourlyDistribution.map((bar) => (
            <div
              key={bar.label}
              title={`${bar.label}: ${bar.count} randevu`}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
                height: '100%',
                justifyContent: 'flex-end',
              }}
            >
              <span
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  color: 'var(--color-text-body)',
                }}
              >
                {bar.count}
              </span>
              <div
                style={{
                  width: '100%',
                  height: `${Math.max(8, bar.pct * 0.8)}px`,
                  borderRadius: '6px 6px 2px 2px',
                  backgroundColor:
                    bar.count > 0
                      ? 'var(--color-primary)'
                      : 'var(--color-bg-muted)',
                }}
              />
              <span
                style={{
                  fontSize: '9.5px',
                  color: 'var(--color-text-muted)',
                }}
              >
                {bar.label.slice(0, 2)}
              </span>
            </div>
          ))}
        </div>
      </Card>

      <Card padding="lg">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '14px',
          }}
        >
          <BarChart3 size={18} color="var(--color-primary)" />
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
            Randevu Tip, Amaç & Durum Kırılımı
          </h3>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 140px), 1fr))',
            gap: '10px',
          }}
        >
          {[
            { label: 'Fiziki Gösterim', value: appointmentBreakdown.fiziki },
            {
              label: 'Telefon / Online',
              value: appointmentBreakdown.telefon,
            },
            { label: 'Mülk Görme', value: appointmentBreakdown.gosterim },
            {
              label: 'Mülk Listeleme',
              value: appointmentBreakdown.listeleme,
            },
            {
              label: 'Onay Bekleyen',
              value: calendarCounts.pending_appointments ?? 0,
            },
            {
              label: 'Otomatik Düşen',
              value: calendarCounts.dropped_appointments ?? 0,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: 'var(--color-bg-surface-alt)',
                border: '1px solid var(--color-border-subtle)',
              }}
            >
              <div
                style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}
              >
                {stat.label}
              </div>
              <div
                style={{ fontSize: '18px', fontWeight: 800, marginTop: '2px' }}
              >
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
