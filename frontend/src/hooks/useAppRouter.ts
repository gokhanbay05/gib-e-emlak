import { useEffect, useRef, useState } from 'react';
import {
  isCorporateOnlyPage,
  parseRouteFromLocation,
  pushRouteToHistory,
  type AuthTabKey,
  type ListingDisplayMode,
  type ProfileTabKey,
  type RouteState,
} from '../lib/router';
import type { NavDestination, UserSession } from '../types';

export interface NavigateOptions {
  propertyId?: number | null;
  agencyId?: number | null;
  advisorId?: number | null;
  profileTab?: ProfileTabKey;
  authTab?: AuthTabKey;
  listingType?: 'ALL' | 'SATILIK' | 'KIRALIK';
  city?: string;
  district?: string;
  neighborhood?: string;
  viewMode?: ListingDisplayMode;
  searchQuery?: string;
}

export function useAppRouter(
  role: UserSession['role'],
  showToast: (msg: string) => void,
) {
  const [route, setRoute] = useState<RouteState>(() =>
    parseRouteFromLocation(),
  );

  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  // Madde 13: Rol Bazlı Route Guard (Müşteri veya Ziyaretçi kurumsal sayfalara URL'den erişemez)
  useEffect(() => {
    if (isCorporateOnlyPage(route.page) && role !== 'AGENT') {
      const safe = pushRouteToHistory(
        {
          page: 'marketplace',
          listingType: 'ALL',
          searchQuery: '',
        },
        true,
      );
      setRoute(safe);
      showToastRef.current(
        'Bu sayfaya yalnızca yetkili kurumsal emlak ofisi hesapları erişebilir.',
      );
    }
  }, [route.page, role]);

  // Tarayıcı Geri / İleri (popstate) senkronizasyonu
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseRouteFromLocation();
      if (isCorporateOnlyPage(parsed.page) && role !== 'AGENT') {
        const safe = pushRouteToHistory(
          { page: 'marketplace', listingType: 'ALL', searchQuery: '' },
          true,
        );
        setRoute(safe);
        return;
      }
      setRoute(parsed);
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [role]);

  const navigateTo = (page: NavDestination, opts?: NavigateOptions) => {
    if (isCorporateOnlyPage(page) && role !== 'AGENT') {
      showToastRef.current(
        'Bu sayfaya yalnızca yetkili kurumsal emlak ofisi hesapları erişebilir.',
      );
      return;
    }
    const next = pushRouteToHistory({
      page,
      propertyId:
        opts?.propertyId !== undefined ? opts.propertyId : route.propertyId,
      agencyId: opts?.agencyId !== undefined ? opts.agencyId : route.agencyId,
      advisorId:
        opts?.advisorId !== undefined ? opts.advisorId : route.advisorId,
      profileTab: opts?.profileTab ?? route.profileTab,
      authTab: opts?.authTab ?? route.authTab,
      listingType: opts?.listingType ?? route.listingType,
      city: opts?.city !== undefined ? opts.city : route.city,
      district: opts?.district !== undefined ? opts.district : route.district,
      neighborhood:
        opts?.neighborhood !== undefined
          ? opts.neighborhood
          : route.neighborhood,
      viewMode:
        opts?.viewMode !== undefined ? opts.viewMode : route.viewMode,
      searchQuery:
        opts?.searchQuery !== undefined ? opts.searchQuery : route.searchQuery,
    });
    setRoute(next);
    window.scrollTo(0, 0);
  };

  // Madde 4: Ana Sayfa (Hero açık) vs Satılık/Kiralık/Arama/Konum Filtresi görünümü
  const isHomeHeroMode =
    route.page === 'marketplace' &&
    route.listingType === 'ALL' &&
    !route.searchQuery &&
    !route.city &&
    !route.district &&
    !route.neighborhood;

  const motionPageKey =
    route.page === 'marketplace'
      ? isHomeHeroMode
        ? 'marketplace-home'
        : `marketplace-${route.listingType}-list`
      : route.page === 'property-detail'
        ? `detail-${route.propertyId}`
        : route.page === 'agency-storefront'
          ? `storefront-${route.agencyId}`
          : route.page;

  return {
    route,
    setRoute,
    navigateTo,
    isHomeHeroMode,
    motionPageKey,
  };
}
