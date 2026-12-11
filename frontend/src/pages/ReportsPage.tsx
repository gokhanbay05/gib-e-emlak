import React, { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Button, Card, Input } from '../components/core';
import { PageContainer } from '../components/layout';
import { AdvisorPerformanceSection } from '../features/reports/AdvisorPerformanceSection';
import { AppointmentHoursChart } from '../features/reports/AppointmentHoursChart';
import { CustomerBreakdownSection } from '../features/reports/CustomerBreakdownSection';
import { DistrictAndRequestsSection } from '../features/reports/DistrictAndRequestsSection';
import { toIsoDate } from '../features/reports/reportAnalytics';
import {
  exportReportsCsv,
  printReportsPdf,
} from '../features/reports/reportExport';
import { ReportDetailModal } from '../features/reports/ReportDetailModal';
import {
  ReportKpiCards,
  type ReportDetailModalType,
} from '../features/reports/ReportKpiCards';
import { useReportsData } from '../features/reports/useReportsData';
import type { UserSession } from '../types';

export interface ReportsPageProps {
  session: UserSession;
}

/**
 * Modül 6: Raporlama & Analitik.
 * - Maks 12 aylık tarih aralığı filtresi (UC-6.1)
 * - Randevu saat dağılımı + Tip/Amaç/Durum kırılımı (FR-6.1..6.3, BR-5.8)
 * - Tıklanabilir detay tabloları (FR-6.4..6.6, UI-6.2)
 * - Ofis logolu yazdırılabilir PDF ve Excel (CSV) dışa aktarma (FR-6.8, UC-6.2)
 */
export function ReportsPage({ session }: ReportsPageProps) {
  const [detailModal, setDetailModal] = useState<ReportDetailModalType>(null);
  const r = useReportsData(session);

  const exportPayload = {
    agency: session.agency,
    startDate: r.startDate,
    endDate: r.endDate,
    counts: r.counts,
    soldProperties: r.soldProperties,
    rentedProperties: r.rentedProperties,
    closedDeals: r.closedDeals,
    customerCounts: r.customerCounts,
    newCustomersInRange: r.newCustomersInRange,
    calendarCounts: r.calendarCounts,
    appointmentBreakdown: r.appointmentBreakdown,
  };

  return (
    <PageContainer
      size="wide"
      title="Performans & Analitik"
      actions={
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button
            variant="outline"
            size="sm"
            pill
            leftIcon={<Download size={14} />}
            disabled={Boolean(r.rangeError)}
            onClick={() =>
              exportReportsCsv({ ...exportPayload, appointments: r.appointments })
            }
          >
            Excel (CSV) İndir
          </Button>
          <Button
            variant="primary"
            size="sm"
            pill
            leftIcon={<Printer size={14} />}
            disabled={Boolean(r.rangeError)}
            onClick={() => printReportsPdf(exportPayload)}
          >
            PDF / Yazdır
          </Button>
        </div>
      }
    >
      <Card style={{ marginBottom: '16px' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
            gap: '12px',
            alignItems: 'end',
          }}
        >
          <Input
            label="Rapor Başlangıç Tarihi"
            type="date"
            value={r.startDate}
            onChange={(e) => r.setStartDate(e.target.value)}
          />
          <Input
            label="Rapor Bitiş Tarihi (Maks 12 Ay)"
            type="date"
            value={r.endDate}
            onChange={(e) => r.setEndDate(e.target.value)}
          />
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { label: 'Son 30 Gün', months: 1 },
              { label: 'Son 6 Ay', months: 6 },
              { label: 'Son 12 Ay', months: 12 },
            ].map((preset) => (
              <Button
                key={preset.label}
                variant="outline"
                size="sm"
                pill
                onClick={() => {
                  const now = new Date();
                  const past = new Date();
                  past.setMonth(now.getMonth() - preset.months);
                  r.setStartDate(toIsoDate(past));
                  r.setEndDate(toIsoDate(now));
                }}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </div>
        {r.rangeError && (
          <div
            style={{
              marginTop: '10px',
              padding: '9px 12px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-danger-bg)',
              color: 'var(--color-danger-text)',
              fontSize: '12.5px',
              fontWeight: 600,
            }}
          >
            {r.rangeError}
          </div>
        )}
      </Card>

      {!r.rangeError && !r.hasAnyRecordInRange && (
        <Card
          padding="sm"
          style={{
            marginBottom: '16px',
            backgroundColor: 'var(--color-warning-bg)',
            borderColor: 'var(--color-warning-border)',
            color: 'var(--color-warning-text)',
            fontSize: '13.5px',
            fontWeight: 600,
          }}
        >
          Bu tarih aralığında kayıt bulunamadı ({r.startDate} — {r.endDate}).
          Farklı bir dönem seçerek rapor verilerini inceleyebilirsiniz.
        </Card>
      )}

      <ReportKpiCards
        counts={r.counts}
        soldCount={r.soldProperties.length}
        rentedCount={r.rentedProperties.length}
        totalSaleVolume={r.totalSaleVolume}
        totalMonthlyRentVolume={r.totalMonthlyRentVolume}
        customerCounts={r.customerCounts}
        newCustomersCount={r.newCustomersInRange.length}
        calendarCounts={r.calendarCounts}
        onOpenDetail={setDetailModal}
      />

      <CustomerBreakdownSection
        customerTypeBreakdown={r.customerTypeBreakdown}
        newCustomersCount={r.newCustomersInRange.length}
      />

      <AppointmentHoursChart
        hourlyDistribution={r.hourlyDistribution}
        appointmentBreakdown={r.appointmentBreakdown}
        calendarCounts={r.calendarCounts}
      />

      <AdvisorPerformanceSection
        advisorCount={r.advisors.length}
        advisorMetrics={r.advisorMetrics}
        typeDistribution={r.typeDistribution}
      />

      <DistrictAndRequestsSection
        districtBreakdown={r.districtBreakdown}
        sellRequests={r.sellRequests}
      />

      <ReportDetailModal
        detailModal={detailModal}
        closedDeals={r.closedDeals}
        customers={r.customers}
        appointments={r.appointments}
        onClose={() => setDetailModal(null)}
      />
    </PageContainer>
  );
}

export default ReportsPage;
