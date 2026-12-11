import { useEffect, useMemo, useState } from 'react';
import {
  addFavorite,
  fetchFavorites,
  removeFavorite,
} from '../../api/favorites';
import {
  fetchDistricts,
  fetchNeighborhoods,
  fetchProvinces,
} from '../../api/locations';
import { fetchProperties } from '../../api/properties';
import type { LocationOption, PropertyRecord, UserSession } from '../../types';
import { normalizeTurkish } from '../../utils/formatters';
import { buildHomeShowcaseSummary, findNearestCity } from './marketplaceShowcase';

export const ROOM_OPTIONS = ['ALL', '1+0', '1+1', '2+1', '3+1', '4+1', '5+1'];
export const PAGE_SIZE = 20;

export interface UseMarketplaceSearchParams {
  session: UserSession;
  committedSearchQuery: string;
  initialListingType: 'ALL' | 'SATILIK' | 'KIRALIK';
  initialCity: string;
  initialDistrict: string;
  initialNeighborhood: string;
  isHomeHeroMode: boolean;
  onCommitSearch: (q: string) => void;
  onChangeListingType: (tx: 'ALL' | 'SATILIK' | 'KIRALIK') => void;
  onRequireAuth: (reason: string) => void;
  onNotify: (msg: string) => void;
}

export function useMarketplaceSearch({
  session,
  committedSearchQuery,
  initialListingType,
  initialCity,
  initialDistrict,
  initialNeighborhood,
  isHomeHeroMode,
  onCommitSearch,
  onChangeListingType,
  onRequireAuth,
  onNotify,
}: UseMarketplaceSearchParams) {
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(new Set());
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [detectedCity, setDetectedCity] = useState<string>('İstanbul');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [heroDraftQuery, setHeroDraftQuery] = useState(committedSearchQuery);

  const [listingType, setListingType] = useState<string>(initialListingType);
  const [propertyType, setPropertyType] = useState<string>('ALL');
  const [roomCount, setRoomCount] = useState<string>('ALL');
  const [city, setCity] = useState<string>(initialCity);
  const [district, setDistrict] = useState<string>(initialDistrict);
  const [neighborhood, setNeighborhood] = useState<string>(initialNeighborhood);
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [minSqm, setMinSqm] = useState<string>('');
  const [maxSqm, setMaxSqm] = useState<string>('');
  const [sortKey, setSortKey] = useState<string>('created_at:desc');

  const [provinces, setProvinces] = useState<LocationOption[]>([]);
  const [districts, setDistricts] = useState<LocationOption[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<LocationOption[]>([]);

  const isAgent = session.role === 'AGENT';

  useEffect(() => { setListingType(initialListingType); }, [initialListingType]);
  useEffect(() => {
    setCity(initialCity);
    setDistrict(initialDistrict);
    setNeighborhood(initialNeighborhood);
  }, [initialCity, initialDistrict, initialNeighborhood]);
  useEffect(() => { setHeroDraftQuery(committedSearchQuery); }, [committedSearchQuery]);

  useEffect(() => {
    void fetchProvinces().then((res) => setProvinces(res.provinces)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!city) {
      setDistricts([]);
      setDistrict('');
      setNeighborhoods([]);
      setNeighborhood('');
      return;
    }
    const found = provinces.find((p) => p.name === city);
    if (!found) return;
    void fetchDistricts(found.id).then((res) => setDistricts(res.districts)).catch(() => {});
  }, [city, provinces]);

  useEffect(() => {
    if (!district) {
      setNeighborhoods([]);
      setNeighborhood('');
      return;
    }
    const found = districts.find((d) => d.name === district);
    if (!found) return;
    void fetchNeighborhoods(found.id).then((res) => setNeighborhoods(res.neighborhoods)).catch(() => {});
  }, [district, districts]);

  const priceRangeError =
    minPrice && maxPrice && Number(minPrice) > Number(maxPrice)
      ? 'En az fiyat, en çok fiyattan büyük olamaz.'
      : null;
  const sqmRangeError =
    minSqm && maxSqm && Number(minSqm) > Number(maxSqm)
      ? 'En az m², en çok m² değerinden büyük olamaz.'
      : null;
  const hasRangeError = Boolean(priceRangeError || sqmRangeError);

  const loadProperties = async () => {
    if (hasRangeError) return;
    setLoading(true);
    try {
      const [sortBy, sortDir] = sortKey.split(':');
      const res = await fetchProperties({
        status: 'AKTIF',
        listing_type: listingType !== 'ALL' ? listingType : undefined,
        property_type:
          propertyType !== 'ALL' && propertyType !== 'MUSTAKIL_VILLA'
            ? propertyType
            : undefined,
        room_count: roomCount !== 'ALL' ? roomCount : undefined,
        city: city || undefined,
        district: district || undefined,
        neighborhood: neighborhood || undefined,
        min_price: minPrice ? Number(minPrice) : undefined,
        max_price: maxPrice ? Number(maxPrice) : undefined,
        min_sqm: minSqm ? Number(minSqm) : undefined,
        max_sqm: maxSqm ? Number(maxSqm) : undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
      });
      setProperties(res.properties);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProperties();
  }, [
    listingType, propertyType, roomCount, city, district,
    neighborhood, minPrice, maxPrice, minSqm, maxSqm, sortKey,
  ]);

  useEffect(() => {
    if (session.role === 'VISITOR' || !session.id) {
      setFavoriteIds(new Set());
      return;
    }
    void fetchFavorites(session.id)
      .then((res) => setFavoriteIds(new Set(res.favorite_property_ids)))
      .catch(() => {});
  }, [session]);

  const filteredProperties = useMemo(() => {
    const typeFiltered =
      propertyType === 'MUSTAKIL_VILLA'
        ? properties.filter((p) => p.property_type === 'MUSTAKIL' || p.property_type === 'VILLA')
        : properties;
    const q = normalizeTurkish(committedSearchQuery.trim());
    if (!q) return typeFiltered;
    return typeFiltered.filter((p) => {
      const haystack = normalizeTurkish(
        `${p.id} ${150000 + p.id} ${p.title} ${p.city} ${p.district} ${p.neighborhood} ${p.room_count} ${p.agency?.name ?? ''}`,
      );
      return haystack.includes(q);
    });
  }, [properties, committedSearchQuery, propertyType]);

  useEffect(() => {
    if (!isHomeHeroMode || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setDetectedCity(findNearestCity(pos.coords.latitude, pos.coords.longitude)),
      () => setDetectedCity('İstanbul'),
      { timeout: 3500, maximumAge: 600000 },
    );
  }, [isHomeHeroMode]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    listingType, propertyType, roomCount, city, district,
    neighborhood, minPrice, maxPrice, minSqm, maxSqm, sortKey, committedSearchQuery,
  ]);

  const homeShowcase = useMemo(
    () => buildHomeShowcaseSummary(properties, detectedCity),
    [properties, detectedCity],
  );

  const totalPages = Math.max(1, Math.ceil(filteredProperties.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProperties = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredProperties.slice(start, start + PAGE_SIZE);
  }, [filteredProperties, safePage]);

  const handleToggleFavorite = async (propertyId: number) => {
    if (session.role === 'VISITOR') {
      onRequireAuth('İlanı favorilerinize eklemek için lütfen üye girişi yapınız.');
      return;
    }
    if (isAgent) return;
    const currentlyFav = favoriteIds.has(propertyId);
    try {
      if (currentlyFav) {
        await removeFavorite(session.id, propertyId);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(propertyId);
          return next;
        });
        onNotify('İlan favorilerinizden çıkarıldı.');
      } else {
        await addFavorite(session.id, propertyId);
        setFavoriteIds((prev) => new Set(prev).add(propertyId));
        onNotify('İlan favorilerinize eklendi.');
      }
    } catch {
      // ignore
    }
  };

  const resetFilters = () => {
    setListingType('ALL');
    onChangeListingType('ALL');
    setPropertyType('ALL');
    setRoomCount('ALL');
    setCity('');
    setDistrict('');
    setNeighborhood('');
    setMinPrice('');
    setMaxPrice('');
    setMinSqm('');
    setMaxSqm('');
    setHeroDraftQuery('');
    onCommitSearch('');
  };

  return {
    properties, loading, favoriteIds, mobileFilterOpen, setMobileFilterOpen,
    currentPage, setCurrentPage, heroDraftQuery, setHeroDraftQuery,
    listingType, setListingType, propertyType, setPropertyType,
    roomCount, setRoomCount, city, setCity, district, setDistrict,
    neighborhood, setNeighborhood, minPrice, setMinPrice, maxPrice, setMaxPrice,
    minSqm, setMinSqm, maxSqm, setMaxSqm, sortKey, setSortKey,
    provinces, districts, neighborhoods, isAgent,
    priceRangeError, sqmRangeError, hasRangeError, loadProperties,
    filteredProperties, homeShowcase, totalPages, safePage, paginatedProperties,
    handleToggleFavorite, resetFilters,
  };
}
