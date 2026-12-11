import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchCustomerDetail,
  fetchCustomerMatches,
  fetchCustomers,
} from '../../api/customers';
import type {
  CustomerCategoryCounts,
  CustomerDetailRecord,
  CustomerMatchItem,
  CustomerRecord,
} from '../../types';
import { normalizeTurkish } from '../../utils/formatters';
import { CUSTOMERS_PAGE_SIZE } from './customerHelpers';

export function useCustomers(agencyId: number, globalSearchQuery: string) {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [counts, setCounts] = useState<CustomerCategoryCounts>({
    ALL: 0,
    ALICI: 0,
    SATICI: 0,
    KIRALAYAN: 0,
    KIRACI: 0,
  });
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [sortKey, setSortKey] = useState<string>('created_at:desc');
  const [page, setPage] = useState(1);
  const [revealedTcIds, setRevealedTcIds] = useState<Record<number, boolean>>(
    {},
  );

  // AI Eşleştirme Modalı
  const [matchModalCustomer, setMatchModalCustomer] =
    useState<CustomerRecord | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchItems, setMatchItems] = useState<CustomerMatchItem[]>([]);
  const [matchHasDemand, setMatchHasDemand] = useState(true);
  const [matchError, setMatchError] = useState<string | null>(null);

  // Müşteri Detay Modalı (FR-2.8 / UC-5.5)
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailCustomer, setDetailCustomer] =
    useState<CustomerDetailRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    try {
      const [sortBy, sortDir] = sortKey.split(':');
      const res = await fetchCustomers({
        agency_id: agencyId,
        customer_type: typeFilter !== 'ALL' ? typeFilter : undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
      });
      setCustomers(res.customers);
      setCounts(res.counts);
    } catch {
      // ignore
    }
  }, [agencyId, typeFilter, sortKey]);

  useEffect(() => {
    void loadCustomers();
    const handleFocus = () => {
      if (document.visibilityState === 'visible') {
        void loadCustomers();
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [loadCustomers]);

  const filteredList = useMemo(() => {
    const rawQuery = `${globalSearchQuery} ${localSearch}`.trim();
    const q = normalizeTurkish(rawQuery);
    if (!q) return customers;
    const queryDigits = rawQuery.replace(/\D/g, '');
    const isPhoneLikeQuery =
      queryDigits.length > 0 && !/[a-zçğıöşü]/i.test(rawQuery);
    return customers.filter((c) => {
      const hay = normalizeTurkish(
        `${c.full_name} ${c.mobile_phone} ${c.home_phone || ''} ${c.email} ${c.tc_identity_no} ${c.notes}`,
      );
      if (hay.includes(q)) return true;
      if (isPhoneLikeQuery) {
        const mobileDigits = (c.mobile_phone || '').replace(/\D/g, '');
        const homeDigits = (c.home_phone || '').replace(/\D/g, '');
        if (
          mobileDigits.includes(queryDigits) ||
          homeDigits.includes(queryDigits)
        ) {
          return true;
        }
      }
      return false;
    });
  }, [customers, globalSearchQuery, localSearch]);

  useEffect(() => {
    setPage(1);
  }, [typeFilter, localSearch, globalSearchQuery, sortKey]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredList.length / CUSTOMERS_PAGE_SIZE),
  );
  const paginatedList = useMemo(
    () =>
      filteredList.slice(
        (page - 1) * CUSTOMERS_PAGE_SIZE,
        page * CUSTOMERS_PAGE_SIZE,
      ),
    [filteredList, page],
  );

  const toggleRevealTc = (customerId: number) => {
    setRevealedTcIds((prev) => ({
      ...prev,
      [customerId]: !prev[customerId],
    }));
  };

  const openAiMatches = async (c: CustomerRecord) => {
    setMatchModalCustomer(c);
    setMatchItems([]);
    setMatchHasDemand(true);
    setMatchError(null);
    setMatchLoading(true);
    try {
      const res = await fetchCustomerMatches(c.id);
      setMatchHasDemand(res.has_demand);
      setMatchItems(res.matches);
    } catch (err) {
      setMatchError(
        err instanceof Error ? err.message : 'Uygun mülkler getirilemedi.',
      );
    } finally {
      setMatchLoading(false);
    }
  };

  const openCustomerDetail = async (c: CustomerRecord) => {
    setDetailModalOpen(true);
    setDetailCustomer(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const res = await fetchCustomerDetail(c.id);
      setDetailCustomer(res.customer);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'Müşteri detayları yüklenemedi.',
      );
    } finally {
      setDetailLoading(false);
    }
  };

  return {
    customers,
    counts,
    typeFilter,
    setTypeFilter,
    localSearch,
    setLocalSearch,
    sortKey,
    setSortKey,
    page,
    setPage,
    totalPages,
    filteredList,
    paginatedList,
    revealedTcIds,
    toggleRevealTc,
    loadCustomers,
    matchModalCustomer,
    setMatchModalCustomer,
    matchLoading,
    matchItems,
    matchHasDemand,
    matchError,
    openAiMatches,
    detailModalOpen,
    setDetailModalOpen,
    detailCustomer,
    detailLoading,
    detailError,
    openCustomerDetail,
  };
}
