import { useEffect, useMemo, useState } from 'react';
import { fetchAgencySellRequests } from '../../api/agencies';
import { fetchCalendarOverview } from '../../api/appointments';
import { fetchCustomers } from '../../api/customers';
import { fetchProperties } from '../../api/properties';
import { getAdvisorsForAgency } from '../../lib/advisors';
import type {
  AgencySellRequestSummary,
  CalendarAppointmentRecord,
  CalendarCounts,
  CustomerCategoryCounts,
  CustomerRecord,
  PropertyCounts,
  PropertyRecord,
  UserSession,
} from '../../types';
import {
  computeAdvisorMetrics,
  computeAppointmentBreakdown,
  computeCustomerTypeBreakdown,
  computeDistrictBreakdown,
  computeHourlyDistribution,
  computeTypeDistribution,
  inDateRange,
  toIsoDate,
  validateDateRange,
} from './reportAnalytics';

export function useReportsData(session: UserSession) {
  const agencyId = session.agency?.id ?? 1;

  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 6);
    return toIsoDate(d);
  });
  const [endDate, setEndDate] = useState(() => toIsoDate(new Date()));

  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [counts, setCounts] = useState<PropertyCounts>({
    ALL: 0,
    TASLAK: 0,
    AKTIF: 0,
    SATILDI: 0,
    KIRALANDI: 0,
    PASIF: 0,
  });
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [customerCounts, setCustomerCounts] = useState<CustomerCategoryCounts>({
    ALL: 0,
    ALICI: 0,
    SATICI: 0,
    KIRALAYAN: 0,
    KIRACI: 0,
  });
  const [appointments, setAppointments] = useState<CalendarAppointmentRecord[]>(
    [],
  );
  const [calendarCounts, setCalendarCounts] = useState<CalendarCounts>({
    total_appointments: 0,
    pending_appointments: 0,
    active_appointments: 0,
    completed_appointments: 0,
    cancelled_appointments: 0,
    dropped_appointments: 0,
    blocked_slots_count: 0,
  });
  const [sellRequests, setSellRequests] = useState<AgencySellRequestSummary[]>(
    [],
  );

  const rangeError = useMemo(
    () => validateDateRange(startDate, endDate),
    [startDate, endDate],
  );

  useEffect(() => {
    if (rangeError) return;
    void fetchProperties({ agency_id: agencyId })
      .then((res) => {
        setProperties(res.properties);
        setCounts(res.counts);
      })
      .catch(() => {});
    void fetchCustomers({ agency_id: agencyId })
      .then((res) => {
        setCustomers(res.customers);
        setCustomerCounts(res.counts);
      })
      .catch(() => {});
    void fetchCalendarOverview({
      agency_id: agencyId,
      start_date: startDate,
      end_date: endDate,
    })
      .then((res) => {
        setAppointments(res.appointments);
        setCalendarCounts(res.counts);
      })
      .catch(() => {});
    void fetchAgencySellRequests(agencyId)
      .then((res) => setSellRequests(res.sell_requests))
      .catch(() => {});
  }, [agencyId, startDate, endDate, rangeError]);

  const advisors = useMemo(
    () => getAdvisorsForAgency(agencyId, session.agency),
    [agencyId, session.agency],
  );

  const soldProperties = useMemo(
    () =>
      properties.filter(
        (p) =>
          p.status === 'SATILDI' &&
          inDateRange(p.status_changed_at || p.created_at, startDate, endDate),
      ),
    [properties, startDate, endDate],
  );

  const rentedProperties = useMemo(
    () =>
      properties.filter(
        (p) =>
          p.status === 'KIRALANDI' &&
          inDateRange(p.status_changed_at || p.created_at, startDate, endDate),
      ),
    [properties, startDate, endDate],
  );

  const closedDeals = useMemo(
    () => [...soldProperties, ...rentedProperties],
    [soldProperties, rentedProperties],
  );

  const propertiesInRange = useMemo(
    () =>
      properties.filter((p) => inDateRange(p.created_at, startDate, endDate)),
    [properties, startDate, endDate],
  );

  const newCustomersInRange = useMemo(
    () =>
      customers.filter((c) => inDateRange(c.created_at, startDate, endDate)),
    [customers, startDate, endDate],
  );

  const customerTypeBreakdown = useMemo(
    () =>
      computeCustomerTypeBreakdown(
        customers,
        customerCounts,
        newCustomersInRange,
      ),
    [customers, customerCounts, newCustomersInRange],
  );

  const hasAnyRecordInRange =
    closedDeals.length > 0 ||
    propertiesInRange.length > 0 ||
    appointments.length > 0 ||
    newCustomersInRange.length > 0;

  const totalSaleVolume = useMemo(
    () =>
      properties
        .filter((p) => p.listing_type === 'SATILIK')
        .reduce((acc, p) => acc + Number(p.price || 0), 0),
    [properties],
  );

  const totalMonthlyRentVolume = useMemo(
    () =>
      properties
        .filter((p) => p.listing_type === 'KIRALIK')
        .reduce((acc, p) => acc + Number(p.price || 0), 0),
    [properties],
  );

  const hourlyDistribution = useMemo(
    () => computeHourlyDistribution(appointments),
    [appointments],
  );
  const appointmentBreakdown = useMemo(
    () => computeAppointmentBreakdown(appointments),
    [appointments],
  );
  const advisorMetrics = useMemo(
    () => computeAdvisorMetrics(advisors, properties, startDate, endDate),
    [advisors, properties, startDate, endDate],
  );
  const districtBreakdown = useMemo(
    () => computeDistrictBreakdown(properties),
    [properties],
  );
  const typeDistribution = useMemo(
    () => computeTypeDistribution(properties),
    [properties],
  );

  return {
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    rangeError,
    counts,
    customers,
    customerCounts,
    appointments,
    calendarCounts,
    sellRequests,
    advisors,
    soldProperties,
    rentedProperties,
    closedDeals,
    newCustomersInRange,
    customerTypeBreakdown,
    hasAnyRecordInRange,
    totalSaleVolume,
    totalMonthlyRentVolume,
    hourlyDistribution,
    appointmentBreakdown,
    advisorMetrics,
    districtBreakdown,
    typeDistribution,
  };
}
