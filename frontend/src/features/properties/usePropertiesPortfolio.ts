import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  approveSellRequest,
  fetchAgencyById,
  fetchAgencySellRequests,
  rejectSellRequest,
} from '../../api/agencies';
import { fetchCustomers } from '../../api/customers';
import {
  fetchProperties,
  openAuthenticatedPrintSheet,
  updatePropertyStatus,
} from '../../api/properties';
import { getAdvisorsForAgency, type AgencyLike } from '../../lib/advisors';
import type {
  AgencySellRequestSummary,
  CustomerRecord,
  PropertyCounts,
  PropertyRecord,
  PropertyStatus,
  UserSession,
} from '../../types';
import { normalizeTurkish } from '../../utils/formatters';

export interface StatusConfirmState {
  mode: 'quick' | 'form';
  propertyId?: number;
  propertyTitle: string;
  nextStatus: PropertyStatus;
}

export function usePropertiesPortfolio(
  session: UserSession,
  globalSearchQuery: string,
  onNotify: (msg: string) => void,
) {
  const agencyId = session.agency?.id ?? 1;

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

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [listingTypeFilter, setListingTypeFilter] = useState<string>('ALL');
  const [propertyTypeFilter, setPropertyTypeFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc'>(
    'newest',
  );
  const [localSearch, setLocalSearch] = useState('');
  const [selectedBrochureIds, setSelectedBrochureIds] = useState<number[]>([]);
  const [statusConfirm, setStatusConfirm] = useState<StatusConfirmState | null>(
    null,
  );

  const [liveAgency, setLiveAgency] = useState<AgencyLike | null>(
    session.agency ?? null,
  );
  const advisors = useMemo(
    () => getAdvisorsForAgency(agencyId, liveAgency),
    [agencyId, liveAgency],
  );
  const [sellRequests, setSellRequests] = useState<AgencySellRequestSummary[]>(
    [],
  );
  const [sellRequestBusyId, setSellRequestBusyId] = useState<number | null>(
    null,
  );

  const loadPortfolio = useCallback(async () => {
    try {
      const res = await fetchProperties({
        agency_id: agencyId,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        listing_type:
          listingTypeFilter !== 'ALL' ? listingTypeFilter : undefined,
        property_type:
          propertyTypeFilter !== 'ALL' ? propertyTypeFilter : undefined,
      });
      setProperties(res.properties);
      setCounts(res.counts);
    } catch {
      // ignore
    }
  }, [agencyId, statusFilter, listingTypeFilter, propertyTypeFilter]);

  useEffect(() => {
    if (statusFilter === 'SELL_REQUESTS') return;
    void loadPortfolio();
  }, [statusFilter, loadPortfolio]);

  const loadSellRequests = useCallback(async () => {
    try {
      const res = await fetchAgencySellRequests(agencyId);
      setSellRequests(res.sell_requests);
    } catch {
      // ignore
    }
  }, [agencyId]);

  useEffect(() => {
    void fetchCustomers({ agency_id: agencyId })
      .then((res) => setCustomers(res.customers))
      .catch(() => {});
    void loadSellRequests();
  }, [agencyId, loadSellRequests]);

  useEffect(() => {
    setLiveAgency(session.agency ?? null);
    if (!session.agency?.id) return;
    let cancelled = false;
    void fetchAgencyById(session.agency.id)
      .then((res) => {
        if (!cancelled && res.agency) {
          setLiveAgency(res.agency);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session.agency?.id]);

  const eligibleOwners = useMemo(
    () =>
      customers.filter((c) => {
        const types =
          c.customer_types && c.customer_types.length > 0
            ? c.customer_types
            : [c.customer_type];
        return types.some((t) => t === 'SATICI' || t === 'KIRALAYAN');
      }),
    [customers],
  );

  const filteredList = useMemo(() => {
    const combinedQuery = normalizeTurkish(
      `${globalSearchQuery} ${localSearch}`.trim(),
    );
    const filtered = !combinedQuery
      ? [...properties]
      : properties.filter((p) => {
          const hay = normalizeTurkish(
            `${p.id} ${p.title} ${p.city} ${p.district} ${p.neighborhood} ${p.owner?.full_name ?? ''}`,
          );
          return hay.includes(combinedQuery);
        });

    filtered.sort((a, b) => {
      if (sortBy === 'price_asc') {
        return Number(a.price || 0) - Number(b.price || 0);
      }
      if (sortBy === 'price_desc') {
        return Number(b.price || 0) - Number(a.price || 0);
      }
      const dateDiff =
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return Number.isNaN(dateDiff) || dateDiff === 0 ? b.id - a.id : dateDiff;
    });
    return filtered;
  }, [properties, globalSearchQuery, localSearch, sortBy]);

  const isPortfolioManager = useMemo(() => {
    const me = advisors.find(
      (a) =>
        a.full_name.trim().toLowerCase() ===
        session.full_name.trim().toLowerCase(),
    );
    const isFounderMatch =
      Boolean(liveAgency?.authorized_person) &&
      (liveAgency?.authorized_person ?? '').trim().toLowerCase() ===
        session.full_name.trim().toLowerCase();
    return Boolean(isFounderMatch || me?.is_founder || me?.can_manage_office);
  }, [advisors, liveAgency, session.full_name]);

  const executeQuickStatusChange = async (
    propertyId: number,
    nextStatus: PropertyStatus,
  ) => {
    try {
      const res = await updatePropertyStatus(propertyId, nextStatus);
      setProperties((prev) =>
        prev.map((p) => (p.id === propertyId ? res.property : p)),
      );
      onNotify(res.message);
      void loadPortfolio();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Durum güncellenemedi.');
    }
  };

  const handleQuickStatusChange = (
    property: PropertyRecord,
    nextStatus: PropertyStatus,
  ) => {
    if (
      (nextStatus === 'SATILDI' || nextStatus === 'KIRALANDI') &&
      property.status !== nextStatus
    ) {
      setStatusConfirm({
        mode: 'quick',
        propertyId: property.id,
        propertyTitle: property.title,
        nextStatus,
      });
      return;
    }
    void executeQuickStatusChange(property.id, nextStatus);
  };

  const handleOpenPrintSheet = async (url: string) => {
    try {
      await openAuthenticatedPrintSheet(url);
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Bilgi fişi açılamadı. Lütfen tekrar deneyin.',
      );
    }
  };

  const handleApproveSellRequest = async (customerId: number) => {
    setSellRequestBusyId(customerId);
    try {
      const res = await approveSellRequest(agencyId, customerId);
      onNotify(res.message);
      await loadSellRequests();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Başvuru onaylanamadı.',
      );
    } finally {
      setSellRequestBusyId(null);
    }
  };

  const handleRejectSellRequest = async (customerId: number) => {
    setSellRequestBusyId(customerId);
    try {
      const res = await rejectSellRequest(agencyId, customerId);
      onNotify(res.message);
      await loadSellRequests();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Başvuru reddedilemedi.',
      );
    } finally {
      setSellRequestBusyId(null);
    }
  };

  const toggleBrochureId = (propertyId: number) => {
    setSelectedBrochureIds((prev) =>
      prev.includes(propertyId)
        ? prev.filter((id) => id !== propertyId)
        : [...prev, propertyId],
    );
  };

  const hasActiveFilters =
    statusFilter !== 'ALL' ||
    listingTypeFilter !== 'ALL' ||
    propertyTypeFilter !== 'ALL' ||
    localSearch.trim().length > 0 ||
    globalSearchQuery.trim().length > 0;

  const resetPortfolioFilters = () => {
    setStatusFilter('ALL');
    setListingTypeFilter('ALL');
    setPropertyTypeFilter('ALL');
    setLocalSearch('');
  };

  return {
    agencyId,
    counts,
    customers,
    setCustomers,
    advisors,
    isPortfolioManager,
    eligibleOwners,
    sellRequests,
    sellRequestBusyId,
    statusFilter,
    setStatusFilter,
    listingTypeFilter,
    setListingTypeFilter,
    propertyTypeFilter,
    setPropertyTypeFilter,
    sortBy,
    setSortBy,
    localSearch,
    setLocalSearch,
    selectedBrochureIds,
    toggleBrochureId,
    statusConfirm,
    setStatusConfirm,
    filteredList,
    hasActiveFilters,
    resetPortfolioFilters,
    loadPortfolio,
    loadSellRequests,
    executeQuickStatusChange,
    handleQuickStatusChange,
    handleOpenPrintSheet,
    handleApproveSellRequest,
    handleRejectSellRequest,
  };
}
