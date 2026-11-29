import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  CheckSquare,
  Edit3,
  ExternalLink,
  MapPin,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Square,
} from 'lucide-react';
import {
  approveSellRequest,
  fetchAgencyById,
  fetchAgencySellRequests,
  rejectSellRequest,
} from '../api/agencies';
import { ApiError } from '../api/client';
import { createCustomer, fetchCustomers } from '../api/customers';
import {
  fetchDistricts,
  fetchNeighborhoods,
  fetchProvinces,
} from '../api/locations';
import {
  buildBulkPropertyPrintSheetUrl,
  buildPropertyPrintSheetUrl,
  createProperty,
  fetchProperties,
  openAuthenticatedPrintSheet,
  updatePropertyById,
  updatePropertyStatus,
  uploadPropertyImageFile,
} from '../api/properties';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Tabs,
} from '../components/core';
import { PageContainer } from '../components/layout';
import {
  getAdvisorsForAgency,
  getPropertyAdvisor,
  type AgencyLike,
} from '../lib/advisors';
import { formatPriceTL, getPropertyGallery } from '../lib/utils';
import type {
  AgencySellRequestSummary,
  CustomerRecord,
  HeatingType,
  ListingType,
  LocationOption,
  PropertyCounts,
  PropertyRecord,
  PropertyStatus,
  PropertyType,
  UserSession,
} from '../types';
import {
  formatDigitsOnly,
  formatHeatingTypeLabel,
  formatListingTypeLabel,
  formatPropertyTypeLabel,
  formatTurkishPhone,
  normalizeTurkish,
  sanitizeNameInput,
} from '../utils/formatters';
import {
  propertySchema,
  quickCustomerSchema,
  zodErrorsToMap,
} from '../utils/validation';

export interface PropertiesPageProps {
  session: UserSession;
  globalSearchQuery: string;
  onSelectProperty: (property: PropertyRecord) => void;
  onNotify: (msg: string) => void;
}

const ALL_SELECTABLE_FEATURES = [
  'Çelik Kapı',
  'Ankastre Mutfak',
  'Ebeveyn Banyosu',
  'Balkon',
  'Görüntülü Diafon',
  'Fiber İnternet',
  'Parke & Seramik Zemin',
  'Vestiyer',
  'Açık & Kapalı Otopark',
  '7/24 Güvenlik & Kamera',
  'Asansör',
  'Isı Yalıtımı (Mantolama)',
  'Çocuk Oyun Alanı',
  'Jeneratör & Hidrofor',
  'Açık / Kapalı Yüzme Havuzu',
  'Akıllı Ev Sistemi',
];

function maskTcIdentity(tc?: string | null, masked?: string | null): string {
  if (masked && masked.trim()) return masked;
  const cleaned = (tc || '').replace(/\D/g, '');
  if (cleaned.length >= 6) {
    return `${cleaned.slice(0, 3)}*****${cleaned.slice(-3)}`;
  }
  return cleaned ? '***' : '-';
}

const CITY_DEFAULT_COORDS: Record<string, { lat: number; lng: number }> = {
  Ankara: { lat: 39.9208, lng: 32.8541 },
  İstanbul: { lat: 41.0082, lng: 28.9784 },
  İzmir: { lat: 38.4237, lng: 27.1428 },
  Antalya: { lat: 36.8841, lng: 30.7056 },
  Bursa: { lat: 40.1885, lng: 29.061 },
};

const LOCATION_MAP_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    'osm-tiles': {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles-layer',
      type: 'raster',
      source: 'osm-tiles',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

function LocationPinMap({
  latitude,
  longitude,
  city,
  onPick,
}: {
  latitude: string;
  longitude: string;
  city: string;
  onPick: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  const parsedLat = latitude.trim() ? Number(latitude) : Number.NaN;
  const parsedLng = longitude.trim() ? Number(longitude) : Number.NaN;
  const hasValidCoords =
    !Number.isNaN(parsedLat) &&
    !Number.isNaN(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  useEffect(() => {
    if (!containerRef.current) return;
    const fallback = CITY_DEFAULT_COORDS[city] ?? CITY_DEFAULT_COORDS.Ankara;
    const initialCenter: [number, number] = hasValidCoords
      ? [parsedLng, parsedLat]
      : [fallback.lng, fallback.lat];

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: LOCATION_MAP_STYLE,
      center: initialCenter,
      zoom: hasValidCoords ? 14 : 11,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    mapRef.current = map;

    if (hasValidCoords) {
      markerRef.current = new maplibregl.Marker({ color: '#991b1b' })
        .setLngLat([parsedLng, parsedLat])
        .addTo(map);
    }

    map.on('click', (ev) => {
      const { lat, lng } = ev.lngLat;
      if (!markerRef.current) {
        markerRef.current = new maplibregl.Marker({ color: '#991b1b' })
          .setLngLat([lng, lat])
          .addTo(map);
      } else {
        markerRef.current.setLngLat([lng, lat]);
      }
      onPickRef.current(lat, lng);
    });

    const resizeTimer = window.setTimeout(() => {
      map.resize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // Mount once per modal open; coordinate & city updates are synced below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (hasValidCoords) {
      if (!markerRef.current) {
        markerRef.current = new maplibregl.Marker({ color: '#991b1b' })
          .setLngLat([parsedLng, parsedLat])
          .addTo(map);
      } else {
        markerRef.current.setLngLat([parsedLng, parsedLat]);
      }
      map.easeTo({
        center: [parsedLng, parsedLat],
        zoom: Math.max(map.getZoom(), 14),
        duration: 280,
      });
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [hasValidCoords, parsedLat, parsedLng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || hasValidCoords) return;
    const target = CITY_DEFAULT_COORDS[city];
    if (target) {
      map.easeTo({ center: [target.lng, target.lat], zoom: 11, duration: 280 });
    }
  }, [city, hasValidCoords]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '220px',
          borderRadius: '12px',
          overflow: 'hidden',
          border: '1px solid var(--color-border-default)',
        }}
      />
      <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>
        Harita üzerine tıklayarak mülkün konumunu pinleyebilir veya yukarıdaki
        enlem/boylam alanlarını elle güncelleyebilirsiniz.
      </div>
    </div>
  );
}

/**
 * Madde 8: İlan detay sayfasında yer alan tüm alanların (Bina Yaşı, Banyo Sayısı,
 * Krediye Uygunluk, Eşya Durumu, Tapu Durumu, Kullanım Durumu, Sorumlu Danışman,
 * Çoklu Fotoğraf ve İç/Dış Özellikler) gerçek veritabanına kaydedilip düzenlenebildiği
 * Kurumsal Portföy Yönetimi sayfası.
 */
export function PropertiesPage({
  session,
  globalSearchQuery,
  onSelectProperty,
  onNotify,
}: PropertiesPageProps) {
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

  // Ekleme / Düzenleme Modalı
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [originalEditingStatus, setOriginalEditingStatus] =
    useState<PropertyStatus | null>(null);
  const [statusConfirm, setStatusConfirm] = useState<{
    mode: 'quick' | 'form';
    propertyId?: number;
    propertyTitle: string;
    nextStatus: PropertyStatus;
  } | null>(null);
  const [ownerId, setOwnerId] = useState<number>(0);
  const [ownerTc, setOwnerTc] = useState('');
  const [title, setTitle] = useState('');
  const [listingType, setListingType] = useState<ListingType>('SATILIK');
  const [propertyType, setPropertyType] = useState<PropertyType>('DAIRE');
  const [price, setPrice] = useState('5400000');
  const [grossSqm, setGrossSqm] = useState('135');
  const [netSqm, setNetSqm] = useState('120');
  const [roomCount, setRoomCount] = useState('3+1');
  const [floorNumber, setFloorNumber] = useState('3');
  const [buildingFloors, setBuildingFloors] = useState('6');
  const [buildingAge, setBuildingAge] = useState('3');
  const [bathroomCount, setBathroomCount] = useState('1');
  const [isCreditEligible, setIsCreditEligible] = useState('true');
  const [isFurnished, setIsFurnished] = useState('false');
  const [deedStatus, setDeedStatus] = useState('Kat Mülkiyetli');
  const [usageStatus, setUsageStatus] = useState('Boş / Hemen Teslim');
  const [advisorName, setAdvisorName] = useState(
    session.full_name || 'Selim Karahan',
  );
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(
    ALL_SELECTABLE_FEATURES.slice(0, 10),
  );
  const [heatingType, setHeatingType] =
    useState<HeatingType>('DOGALGAZ_KOMBI');
  const [city, setCity] = useState('Ankara');
  const [district, setDistrict] = useState('Çankaya');
  const [neighborhood, setNeighborhood] = useState('Kızılırmak Mah.');
  const [addressDetail, setAddressDetail] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<PropertyStatus>('AKTIF');
  const [imageUrl, setImageUrl] = useState('');
  const [extraImagesText, setExtraImagesText] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [liveAgency, setLiveAgency] = useState<AgencyLike | null>(
    session.agency ?? null,
  );
  const advisors = useMemo(
    () => getAdvisorsForAgency(agencyId, liveAgency),
    [agencyId, liveAgency],
  );
  const [sellRequests, setSellRequests] = useState<AgencySellRequestSummary[]>([]);
  const [sellRequestBusyId, setSellRequestBusyId] = useState<number | null>(null);

  // FR-3.3: İlan formundan çıkmadan Hızlı Müşteri Ekleme alt modalı
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [qcFirstName, setQcFirstName] = useState('');
  const [qcLastName, setQcLastName] = useState('');
  const [qcPhone, setQcPhone] = useState('');
  const [qcTc, setQcTc] = useState('');
  const [qcEmail, setQcEmail] = useState('');
  const [qcErrors, setQcErrors] = useState<Record<string, string>>({});
  const [qcSaving, setQcSaving] = useState(false);

  const [provinces, setProvinces] = useState<LocationOption[]>([]);
  const [districts, setDistricts] = useState<LocationOption[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<LocationOption[]>([]);

  const loadPortfolio = async () => {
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
  };

  useEffect(() => {
    if (statusFilter === 'SELL_REQUESTS') return;
    void loadPortfolio();
  }, [agencyId, statusFilter, listingTypeFilter, propertyTypeFilter]);

  const loadSellRequests = async () => {
    try {
      const res = await fetchAgencySellRequests(agencyId);
      setSellRequests(res.sell_requests);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void fetchCustomers({ agency_id: agencyId })
      .then((res) => setCustomers(res.customers))
      .catch(() => {});
    void loadSellRequests();
    void fetchProvinces()
      .then((res) => setProvinces(res.provinces))
      .catch(() => {});
  }, [agencyId]);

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

  useEffect(() => {
    const found = provinces.find((p) => p.name === city);
    if (!found) {
      setDistricts([]);
      return;
    }
    void fetchDistricts(found.id)
      .then((res) => setDistricts(res.districts))
      .catch(() => {});
  }, [city, provinces]);

  useEffect(() => {
    const found = districts.find((d) => d.name === district);
    if (!found) {
      setNeighborhoods([]);
      return;
    }
    void fetchNeighborhoods(found.id)
      .then((res) => setNeighborhoods(res.neighborhoods))
      .catch(() => {});
  }, [district, districts]);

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

  const ownerOptions = useMemo(() => {
    const list = [...eligibleOwners];
    if (editingId && ownerId && !list.some((c) => c.id === ownerId)) {
      const existing = customers.find((c) => c.id === ownerId);
      if (existing) list.unshift(existing);
    }
    return list.map((c) => ({
      value: String(c.id),
      label: `${c.full_name} (${c.mobile_phone})`,
    }));
  }, [eligibleOwners, customers, editingId, ownerId]);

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

  const toggleFeature = (feat: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat],
    );
  };

  const isPortfolioManager = useMemo(() => {
    const me = advisors.find(
      (a) => a.full_name.trim().toLowerCase() === session.full_name.trim().toLowerCase(),
    );
    const isFounderMatch =
      Boolean(liveAgency?.authorized_person) &&
      (liveAgency?.authorized_person ?? '').trim().toLowerCase() ===
        session.full_name.trim().toLowerCase();
    return Boolean(isFounderMatch || me?.is_founder || me?.can_manage_office);
  }, [advisors, liveAgency, session.full_name]);

  const openCreateFromSellRequest = (req: AgencySellRequestSummary) => {
    openCreateModal();
    setOwnerId(req.customer_id);
    setOwnerTc(req.tc_identity_no || '');
    setListingType((req.listing_type === 'KIRALIK' ? 'KIRALIK' : 'SATILIK') as ListingType);
    const pt = (['DAIRE', 'MUSTAKIL', 'VILLA', 'ISYERI', 'ARSA'].includes(req.property_type)
      ? req.property_type
      : 'DAIRE') as PropertyType;
    setPropertyType(pt);
    if (pt === 'ARSA') {
      setRoomCount('-');
      setBathroomCount('0');
      setFloorNumber('0');
      setBuildingFloors('0');
      setSelectedFeatures([]);
    } else {
      setRoomCount(req.room_count || '3+1');
    }
    if (req.gross_sqm > 0) {
      setGrossSqm(String(req.gross_sqm));
      setNetSqm(String(Math.max(10, Math.round(req.gross_sqm * 0.85))));
    }
    if (req.expected_price > 0) {
      setPrice(String(Math.round(req.expected_price)));
    }
    if (req.city) setCity(req.city);
    if (req.district) setDistrict(req.district);
    if (req.neighborhood) setNeighborhood(req.neighborhood);
  };

  const openCreateModal = () => {
    const defaultOwner = eligibleOwners[0];
    setEditingId(null);
    setOriginalEditingStatus(null);
    setOwnerId(defaultOwner?.id ?? 0);
    setOwnerTc(defaultOwner?.tc_identity_no || '');
    setTitle('');
    setListingType('SATILIK');
    setPropertyType('DAIRE');
    setPrice('5250000');
    setGrossSqm('130');
    setNetSqm('115');
    setRoomCount('3+1');
    setFloorNumber('3');
    setBuildingFloors('6');
    setBuildingAge('2');
    setBathroomCount('2');
    setIsCreditEligible('true');
    setIsFurnished('false');
    setDeedStatus('Kat Mülkiyetli');
    setUsageStatus('Boş / Hemen Teslim');
    setAdvisorName(
      isPortfolioManager
        ? (advisors[0]?.full_name ?? session.full_name)
        : session.full_name,
    );
    setSelectedFeatures(ALL_SELECTABLE_FEATURES.slice(0, 10));
    setHeatingType('DOGALGAZ_KOMBI');
    setCity('Ankara');
    setDistrict('Çankaya');
    setNeighborhood('Kızılırmak Mah.');
    setAddressDetail('Dumlupınar Blv. No:14');
    setDescription(
      'Merkezi konumda, metroya ve alışveriş merkezlerine yürüme mesafesinde, krediye uygun ferah gayrimenkul.',
    );
    setStatus('AKTIF');
    setImageUrl('');
    setExtraImagesText('');
    setLatitude('');
    setLongitude('');
    setErrors({});
    setUploadError(null);
    setModalOpen(true);
  };

  const openEditModal = (p: PropertyRecord) => {
    const adv = getPropertyAdvisor(p);
    setEditingId(p.id);
    setOriginalEditingStatus(p.status);
    setOwnerId(p.owner_customer_id);
    setOwnerTc(p.owner?.tc_identity_no || '');
    setTitle(p.title);
    setListingType(p.listing_type);
    setPropertyType(p.property_type);
    setPrice(String(p.price));
    setGrossSqm(String(p.gross_sqm));
    setNetSqm(String(p.net_sqm));
    setRoomCount(p.room_count || (p.property_type === 'ARSA' ? '-' : '3+1'));
    setFloorNumber(String(p.floor_number));
    setBuildingFloors(String(p.building_floors));
    setBuildingAge(String(p.building_age ?? 3));
    setBathroomCount(String(p.bathroom_count ?? 0));
    setIsCreditEligible(
      (p.is_credit_eligible ?? p.listing_type === 'SATILIK') ? 'true' : 'false',
    );
    setIsFurnished(p.is_furnished ? 'true' : 'false');
    setDeedStatus(p.deed_status || 'Kat Mülkiyetli');
    setUsageStatus(p.usage_status || 'Boş / Hemen Teslim');
    setAdvisorName(p.advisor_name || adv.full_name);
    setSelectedFeatures(
      p.features && p.features.length > 0
        ? p.features
        : ALL_SELECTABLE_FEATURES.slice(0, 10),
    );
    setHeatingType(p.heating_type);
    setCity(p.city);
    setDistrict(p.district);
    setNeighborhood(p.neighborhood);
    setAddressDetail(p.address_detail);
    setDescription(p.agent_description);
    setStatus(p.status);
    setImageUrl(p.image_url || '');
    setExtraImagesText((p.images || []).slice(1).join('\n'));
    setLatitude(p.latitude ? String(p.latitude) : '');
    setLongitude(p.longitude ? String(p.longitude) : '');
    setErrors({});
    setUploadError(null);
    setModalOpen(true);
  };

  const getAllowedStatusOptions = (lt: ListingType) => [
    { value: 'TASLAK', label: 'Taslak' },
    { value: 'AKTIF', label: 'Aktif (Yayında)' },
    ...(lt === 'SATILIK'
      ? [{ value: 'SATILDI', label: 'Satıldı' }]
      : [{ value: 'KIRALANDI', label: 'Kiralandı' }]),
    { value: 'PASIF', label: 'Pasif' },
  ];

  const handleQuickCreateCustomer = async () => {
    setQcErrors({});
    const customerType = listingType === 'KIRALIK' ? 'KIRALAYAN' : 'SATICI';
    const payload = {
      agency_id: agencyId,
      first_name: qcFirstName.trim(),
      last_name: qcLastName.trim(),
      mobile_phone: qcPhone.trim(),
      email: qcEmail.trim(),
      tc_identity_no: qcTc.trim(),
      customer_type: customerType as 'SATICI' | 'KIRALAYAN',
      customer_types: [customerType as 'SATICI' | 'KIRALAYAN'],
    };
    const parsed = quickCustomerSchema.safeParse(payload);
    if (!parsed.success) {
      setQcErrors(zodErrorsToMap(parsed.error));
      return;
    }
    setQcSaving(true);
    try {
      const res = await createCustomer(payload);
      setCustomers((prev) => [res.customer, ...prev]);
      setOwnerId(res.customer.id);
      setOwnerTc(res.customer.tc_identity_no || qcTc.trim());
      setQuickCustOpen(false);
      setQcFirstName('');
      setQcLastName('');
      setQcPhone('');
      setQcTc('');
      setQcEmail('');
      onNotify(`Mülk sahibi '${res.customer.full_name}' eklendi ve otomatik seçildi.`);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        setQcErrors(err.fieldErrors);
      }
      onNotify(err instanceof Error ? err.message : 'Hızlı müşteri eklenemedi.');
    } finally {
      setQcSaving(false);
    }
  };

  const executeSaveProperty = async (targetStatus: PropertyStatus) => {
    setErrors({});
    const extraImgs = extraImagesText
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const allImages = [
      ...(imageUrl.trim() ? [imageUrl.trim()] : []),
      ...extraImgs,
    ];

    const latNum = latitude.trim() ? Number(latitude) : null;
    const lngNum = longitude.trim() ? Number(longitude) : null;
    const parsedFloor =
      floorNumber.trim() === '' || floorNumber.trim() === '-'
        ? 0
        : Math.max(-3, Number(floorNumber));
    const parsedBathroom =
      bathroomCount.trim() === '' || Number.isNaN(Number(bathroomCount))
        ? 0
        : Math.max(0, Number(bathroomCount));
    const effectiveRoomCount =
      propertyType === 'ARSA' ? roomCount || '-' : roomCount;

    const payload = {
      agency_id: agencyId,
      owner_customer_id: Number(ownerId),
      owner_tc_identity_no: ownerTc.trim(),
      title: title.trim(),
      listing_type: listingType,
      property_type: propertyType,
      price: Number(price),
      gross_sqm: Number(grossSqm),
      net_sqm: Number(netSqm),
      room_count: effectiveRoomCount,
      floor_number: parsedFloor,
      building_floors: Number(buildingFloors),
      building_age: Number(buildingAge) || 0,
      bathroom_count: parsedBathroom,
      is_credit_eligible: isCreditEligible === 'true',
      is_furnished: isFurnished === 'true',
      deed_status: deedStatus,
      usage_status: usageStatus,
      advisor_name: advisorName,
      features: selectedFeatures,
      heating_type: heatingType,
      city,
      district,
      neighborhood,
      address_detail: addressDetail.trim(),
      agent_description: description.trim(),
      status: targetStatus,
      image_url: imageUrl.trim() || null,
      images: allImages,
      latitude: latNum !== null && !Number.isNaN(latNum) ? latNum : null,
      longitude: lngNum !== null && !Number.isNaN(lngNum) ? lngNum : null,
    };

    const validationTarget =
      propertyType === 'ARSA' && effectiveRoomCount === '-'
        ? { ...payload, room_count: '1+0' as const }
        : payload;

    const parsed = propertySchema.safeParse(validationTarget);
    if (!parsed.success) {
      const errMap = zodErrorsToMap(parsed.error);
      setErrors(errMap);
      onNotify(Object.values(errMap)[0] || 'Lütfen form alanlarını kontrol ediniz.');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const res = await updatePropertyById(editingId, payload);
        onNotify(res.message);
      } else {
        const res = await createProperty(payload);
        onNotify(res.message);
      }
      setModalOpen(false);
      await loadPortfolio();
      await loadSellRequests();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        setErrors(err.fieldErrors);
      }
      onNotify(
        err instanceof Error ? err.message : 'İlan kaydedilemedi.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProperty = async (overrideStatus?: PropertyStatus) => {
    const targetStatus = overrideStatus ?? status;
    if (
      (targetStatus === 'SATILDI' || targetStatus === 'KIRALANDI') &&
      originalEditingStatus !== targetStatus
    ) {
      setStatusConfirm({
        mode: 'form',
        propertyTitle: title.trim() || 'Seçili İlan',
        nextStatus: targetStatus,
      });
      return;
    }
    await executeSaveProperty(targetStatus);
  };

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
      onNotify(
        err instanceof Error ? err.message : 'Durum güncellenemedi.',
      );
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

  const effectiveAgency = liveAgency ?? session.agency;
  const isAgencyPendingApproval =
    effectiveAgency?.ttbs_status === 'PENDING_APPROVAL' ||
    effectiveAgency?.is_ttbs_verified === false;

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

  return (
    <PageContainer
      size="wide"
      title="Portföy Yönetimi"
      actions={
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {selectedBrochureIds.length > 0 && (
            <Button
              variant="outline-primary"
              pill
              leftIcon={<Printer size={15} />}
              onClick={() =>
                void handleOpenPrintSheet(
                  buildBulkPropertyPrintSheetUrl(selectedBrochureIds, true),
                )
              }
            >
              Toplu Broşür ({selectedBrochureIds.length})
            </Button>
          )}
          <Button
            variant="primary"
            pill
            disabled={isAgencyPendingApproval}
            title={
              isAgencyPendingApproval
                ? 'Yetki belgeniz Onay Bekliyor durumundadır'
                : undefined
            }
            leftIcon={<Plus size={16} />}
            onClick={openCreateModal}
          >
            Yeni İlan Ekle
          </Button>
        </div>
      }
    >
      {isAgencyPendingApproval && (
        <Card
          padding="sm"
          style={{
            marginBottom: '16px',
            backgroundColor: 'var(--color-warning-bg)',
            borderColor: 'var(--color-warning-border)',
            color: 'var(--color-warning-text)',
            fontSize: '13px',
            fontWeight: 600,
          }}
        >
          Ofisinizin Taşınmaz Ticareti Yetki Belgesi şu an{' '}
          <strong>Onay Bekliyor</strong> durumundadır. Sistem yöneticisi
          belgenizi manuel olarak onaylayana kadar yeni ilan giremezsiniz.
        </Card>
      )}
      {/* Üst Sekmeler ve Filtre Çubuğu */}
      <Card style={{ marginBottom: '16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            flexWrap: 'wrap',
          }}
        >
          <Tabs
            variant="pills"
            value={statusFilter}
            onChange={setStatusFilter}
            items={[
              { value: 'ALL', label: 'Tümü', count: counts.ALL },
              { value: 'AKTIF', label: 'Aktif', count: counts.AKTIF },
              { value: 'TASLAK', label: 'Taslak', count: counts.TASLAK ?? 0 },
              { value: 'SATILDI', label: 'Satıldı', count: counts.SATILDI },
              {
                value: 'KIRALANDI',
                label: 'Kiralandı',
                count: counts.KIRALANDI,
              },
              { value: 'PASIF', label: 'Pasif', count: counts.PASIF },
              {
                value: 'SELL_REQUESTS',
                label: 'Gelen Başvurular',
                count: sellRequests.filter(
                  (s) => !s.property_id && (s.status || 'PENDING') !== 'REJECTED',
                ).length,
              },
            ]}
          />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
              gap: '10px',
              width: '100%',
            }}
          >
            <div style={{ gridColumn: '1 / -1' }}>
              <Input
                inputSize="sm"
                pill
                icon={<Search size={14} />}
                placeholder="Portföy içinde ara..."
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
              />
            </div>

            <Select
              selectSize="sm"
              pill
              value={listingTypeFilter}
              onChange={setListingTypeFilter}
              options={[
                { value: 'ALL', label: 'İşlem: Tümü' },
                { value: 'SATILIK', label: 'Satılık' },
                { value: 'KIRALIK', label: 'Kiralık' },
              ]}
            />

            <Select
              selectSize="sm"
              pill
              value={propertyTypeFilter}
              onChange={setPropertyTypeFilter}
              options={[
                { value: 'ALL', label: 'Tür: Tümü' },
                { value: 'DAIRE', label: 'Daire' },
                { value: 'MUSTAKIL', label: 'Müstakil Ev' },
                { value: 'VILLA', label: 'Villa' },
                { value: 'ISYERI', label: 'İşyeri' },
                { value: 'ARSA', label: 'Arsa' },
              ]}
            />

            <Select
              selectSize="sm"
              pill
              value={sortBy}
              onChange={(v) =>
                setSortBy(v as 'newest' | 'price_asc' | 'price_desc')
              }
              options={[
                { value: 'newest', label: 'Sıralama: En Yeni' },
                { value: 'price_asc', label: 'Fiyat: Artan' },
                { value: 'price_desc', label: 'Fiyat: Azalan' },
              ]}
            />
          </div>
        </div>
      </Card>

      {/* İlan Kartları Listesi veya Gelen Satış/Kiralama Başvuruları */}
      {statusFilter === 'SELL_REQUESTS' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {sellRequests.filter((req) => !req.property_id && (req.status || 'PENDING') !== 'REJECTED').length === 0 ? (
            <Card padding="lg">
              <div style={{ textAlign: 'center', padding: '20px 12px', color: 'var(--color-text-muted)', fontSize: '14px' }}>
                Ofisinize iletilmiş bekleyen ev satış / kiralama başvurusu bulunmuyor.
              </div>
            </Card>
          ) : (
            sellRequests
              .filter((req) => !req.property_id && (req.status || 'PENDING') !== 'REJECTED')
              .map((req) => {
              const reqStatus = req.status || 'PENDING';
              const busy = sellRequestBusyId === req.customer_id;
              return (
                <Card key={req.reference_no} padding="md">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: '14px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                        <Badge variant="primary">{req.reference_no}</Badge>
                        <Badge
                          variant={
                            reqStatus === 'APPROVED'
                              ? 'verified'
                              : reqStatus === 'REJECTED'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {reqStatus === 'APPROVED'
                            ? 'Onaylandı'
                            : reqStatus === 'REJECTED'
                              ? 'Reddedildi'
                              : 'Onay Bekliyor'}
                        </Badge>
                        <span style={{ fontWeight: 700, fontSize: '14.5px' }}>
                          {formatListingTypeLabel(req.listing_type)}{' '}
                          {formatPropertyTypeLabel(req.property_type)} • {req.room_count} ({req.gross_sqm} m²)
                        </span>
                      </div>
                      <div style={{ fontSize: '13px', color: 'var(--color-text-body)', marginBottom: '4px' }}>
                        <strong>Mülk Sahibi:</strong> {req.owner_full_name} • {req.mobile_phone}
                      </div>
                      <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                        {req.neighborhood}, {req.district} / {req.city} • Beklenen Fiyat:{' '}
                        <strong style={{ color: 'var(--color-primary)' }}>
                          {formatPriceTL(req.expected_price)}
                        </strong>
                      </div>
                      {req.notes && (
                        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '6px' }}>
                          {req.notes}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                      {reqStatus === 'PENDING' && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            pill
                            disabled={busy}
                            onClick={async () => {
                              setSellRequestBusyId(req.customer_id);
                              try {
                                const res = await approveSellRequest(agencyId, req.customer_id);
                                onNotify(res.message);
                                await loadSellRequests();
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'Başvuru onaylanamadı.');
                              } finally {
                                setSellRequestBusyId(null);
                              }
                            }}
                          >
                            Kabul Et
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            pill
                            disabled={busy}
                            onClick={async () => {
                              setSellRequestBusyId(req.customer_id);
                              try {
                                const res = await rejectSellRequest(agencyId, req.customer_id);
                                onNotify(res.message);
                                await loadSellRequests();
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'Başvuru reddedilemedi.');
                              } finally {
                                setSellRequestBusyId(null);
                              }
                            }}
                          >
                            Reddet
                          </Button>
                        </>
                      )}
                      {reqStatus === 'APPROVED' && !req.property_id && (
                        <Button
                          variant="primary"
                          size="sm"
                          pill
                          leftIcon={<Plus size={14} />}
                          onClick={() => openCreateFromSellRequest(req)}
                        >
                          İlan Olarak Hazırla
                        </Button>
                      )}
                      {req.property_id && (
                        <Badge variant="verified">İlan Yayına Alındı (#{req.property_id})</Badge>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      ) : (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {filteredList.length === 0 ? (
          <Card padding="lg">
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: '10px',
                padding: '24px 12px',
              }}
            >
              <div style={{ fontSize: '16px', fontWeight: 700 }}>
                {counts.ALL === 0 && !hasActiveFilters
                  ? 'Henüz portföyünüzde kayıtlı ilan bulunmuyor'
                  : 'Arama veya filtre kriterlerinize uygun ilan bulunamadı'}
              </div>
              <div
                style={{
                  fontSize: '13px',
                  color: 'var(--color-text-muted)',
                  maxWidth: '460px',
                }}
              >
                {counts.ALL === 0 && !hasActiveFilters
                  ? 'İlk gayrimenkul ilanınızı ekleyerek portföy yönetimine başlayabilirsiniz.'
                  : 'Filtreleri sıfırlayarak tüm portföy ilanlarınızı yeniden görüntüleyebilirsiniz.'}
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                {hasActiveFilters && (
                  <Button
                    variant="outline-primary"
                    pill
                    onClick={resetPortfolioFilters}
                  >
                    Filtreleri Temizle
                  </Button>
                )}
                {counts.ALL === 0 && !hasActiveFilters && (
                  <Button
                    variant="primary"
                    pill
                    disabled={isAgencyPendingApproval}
                    leftIcon={<Plus size={15} />}
                    onClick={openCreateModal}
                  >
                    Yeni İlan Ekle
                  </Button>
                )}
              </div>
            </div>
          </Card>
        ) : (
          filteredList.map((p) => {
          const thumb = getPropertyGallery(p)[0];
          const adv = getPropertyAdvisor(p);
          return (
            <Card key={p.id} padding="sm">
              <div className="portfolio-row-grid">
                <img
                  src={thumb}
                  alt={p.title}
                  onClick={() => onSelectProperty(p)}
                  className="portfolio-row-thumb"
                />

                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '17px',
                        fontWeight: 800,
                        color: 'var(--color-primary)',
                      }}
                    >
                      {formatPriceTL(p.price)}
                    </span>
                    <span
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      {formatListingTypeLabel(p.listing_type)}{' '}
                      {formatPropertyTypeLabel(p.property_type)} •{' '}
                      {p.room_count} • {p.gross_sqm} m² (Net {p.net_sqm} m²) •
                      Kat {p.floor_number}/{p.building_floors}
                    </span>
                  </div>

                  <div
                    onClick={() => onSelectProperty(p)}
                    style={{
                      fontSize: '15px',
                      fontWeight: 700,
                      marginTop: '3px',
                      cursor: 'pointer',
                    }}
                  >
                    {p.title}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                      marginTop: '5px',
                      fontSize: '12.5px',
                      color: 'var(--color-text-muted)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <MapPin size={13} color="var(--color-primary)" />
                      {p.district} / {p.city} ({p.neighborhood})
                    </span>
                    <span>Danışman: <strong>{adv.full_name}</strong></span>
                    {p.owner && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <ShieldCheck size={13} color="var(--color-whatsapp)" />
                        Mülk Sahibi: <strong>{p.owner.full_name}</strong> (T.C.{' '}
                        {maskTcIdentity(
                          p.owner.tc_identity_no,
                          p.owner.tc_identity_masked,
                        )}
                        )
                      </span>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <Select
                    selectSize="sm"
                    pill
                    inline
                    value={p.status}
                    onChange={(val) =>
                      handleQuickStatusChange(p, val as PropertyStatus)
                    }
                    options={getAllowedStatusOptions(p.listing_type)}
                  />

                  <Button
                    variant="outline"
                    size="sm"
                    pill
                    leftIcon={<Edit3 size={13} />}
                    onClick={() => openEditModal(p)}
                  >
                    Düzenle
                  </Button>

                  <Button
                    variant={
                      selectedBrochureIds.includes(p.id)
                        ? 'primary'
                        : 'outline'
                    }
                    size="xs"
                    pill
                    onClick={() =>
                      setSelectedBrochureIds((prev) =>
                        prev.includes(p.id)
                          ? prev.filter((id) => id !== p.id)
                          : [...prev, p.id],
                      )
                    }
                    title="Toplu Portföy Broşürüne Ekle/Çıkar"
                  >
                    {selectedBrochureIds.includes(p.id)
                      ? 'Broşürde ✓'
                      : 'Broşüre Ekle'}
                  </Button>

                  <Button
                    variant="outline"
                    size="icon-sm"
                    pill
                    onClick={() =>
                      void handleOpenPrintSheet(
                        buildPropertyPrintSheetUrl(p.id, null, true),
                      )
                    }
                    title="A4 Bilgi Fişi Yazdır"
                  >
                    <Printer size={14} />
                  </Button>

                  <Button
                    variant="ghost"
                    size="icon-sm"
                    pill
                    onClick={() => onSelectProperty(p)}
                    title="İlan Detayına Git"
                  >
                    <ExternalLink size={14} />
                  </Button>
                </div>
              </div>
            </Card>
          );
        })
        )}
      </div>
      )}

      {/* Ortalanmış Tam Kapsamlı İlan Ekleme / Düzenleme Modalı */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingId
            ? 'Gayrimenkul İlanını Düzenle'
            : 'Yeni Gayrimenkul İlanı Ekle'
        }
        size="xl"
        footer={
          <>
            <Button
              variant="outline"
              pill
              onClick={() => setModalOpen(false)}
            >
              Vazgeç
            </Button>
            <Button
              variant="outline-primary"
              pill
              disabled={saving}
              onClick={() => void handleSaveProperty('TASLAK')}
            >
              Taslak Olarak Kaydet
            </Button>
            <Button
              variant="primary"
              pill
              disabled={saving}
              onClick={() =>
                void handleSaveProperty(
                  status === 'TASLAK' ? 'AKTIF' : status,
                )
              }
            >
              {saving ? 'Kaydediliyor...' : 'Kaydet ve Yayınla'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* 1. Mülk Sahibi & Sorumlu Danışman */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <Select
                label="Mülk Sahibi (Satıcı / Kiraya Veren)"
                value={String(ownerId)}
                onChange={(val) => {
                  const cid = Number(val);
                  setOwnerId(cid);
                  const found = customers.find((c) => c.id === cid);
                  setOwnerTc(found?.tc_identity_no || '');
                }}
                options={
                  ownerOptions.length > 0
                    ? ownerOptions
                    : [{ value: '0', label: 'Uygun mülk sahibi bulunamadı' }]
                }
                error={errors.owner_customer_id}
              />
              {eligibleOwners.length === 0 && (
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--color-warning-text)',
                    backgroundColor: 'var(--color-warning-bg)',
                    border: '1px solid var(--color-warning-border)',
                    borderRadius: '8px',
                    padding: '6px 10px',
                    fontWeight: 600,
                  }}
                >
                  Satıcı veya Kiraya Veren tipinde kayıtlı müşteri bulunamadı.
                  Aşağıdan hızlıca ekleyebilirsiniz.
                </div>
              )}
              <Button
                variant="outline-primary"
                size="xs"
                pill
                leftIcon={<Plus size={12} />}
                onClick={() => {
                  setQcErrors({});
                  setQuickCustOpen(true);
                }}
              >
                Hızlı Müşteri Ekle
              </Button>
            </div>
            <Input
              label="Mülk Sahibi T.C. Kimlik No (11 Hane)"
              value={ownerTc}
              onChange={(e) =>
                setOwnerTc(formatDigitsOnly(e.target.value, 11))
              }
              error={errors.owner_tc_identity_no}
            />
            <div style={{ gridColumn: '1 / -1' }}>
              <Select
                label="Sorumlu Gayrimenkul Danışmanı"
                value={isPortfolioManager ? advisorName : session.full_name}
                onChange={setAdvisorName}
                disabled={!isPortfolioManager}
                options={
                  isPortfolioManager
                    ? advisors.map((a) => ({
                        value: a.full_name,
                        label: `${a.full_name} (${a.title})`,
                      }))
                    : [
                        {
                          value: session.full_name,
                          label: `${session.full_name} (Danışman)`,
                        },
                      ]
                }
              />
            </div>
          </div>

          <Input
            label="İlan Başlığı (10–100 karakter)"
            value={title}
            maxLength={100}
            showCharCount
            onChange={(e) => setTitle(e.target.value)}
            error={errors.title}
            placeholder="Örn: Çankaya Ayrancı'da Metroya Yakın 3+1 Satılık Daire"
          />

          {/* 2. Temel İşlem & Fiyat & Oda */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 120px), 1fr))',
              gap: '10px',
            }}
          >
            <Select
              label="İşlem Türü"
              value={listingType}
              onChange={(v) => {
                const nextLt = v as ListingType;
                setListingType(nextLt);
                if (nextLt === 'SATILIK' && status === 'KIRALANDI') {
                  setStatus('AKTIF');
                } else if (nextLt === 'KIRALIK' && status === 'SATILDI') {
                  setStatus('AKTIF');
                }
              }}
              options={[
                { value: 'SATILIK', label: 'Satılık' },
                { value: 'KIRALIK', label: 'Kiralık' },
              ]}
            />
            <Select
              label="Emlak Türü"
              value={propertyType}
              onChange={(v) => {
                const nextType = v as PropertyType;
                setPropertyType(nextType);
                if (nextType === 'ARSA') {
                  setRoomCount('-');
                  setBathroomCount('0');
                  setFloorNumber('0');
                  setBuildingFloors('0');
                  setSelectedFeatures([]);
                } else if (roomCount === '-') {
                  setRoomCount('3+1');
                }
              }}
              options={[
                { value: 'DAIRE', label: 'Daire' },
                { value: 'MUSTAKIL', label: 'Müstakil Ev' },
                { value: 'VILLA', label: 'Villa' },
                { value: 'ISYERI', label: 'İşyeri' },
                { value: 'ARSA', label: 'Arsa' },
              ]}
            />
            <Select
              label={
                propertyType === 'ARSA'
                  ? 'Oda Sayısı (Opsiyonel)'
                  : 'Oda Sayısı'
              }
              value={roomCount}
              onChange={setRoomCount}
              options={
                propertyType === 'ARSA'
                  ? [
                      { value: '-', label: 'Belirtilmedi (-)' },
                      ...['1+0', '1+1', '2+1', '3+1', '4+1', '5+1'].map(
                        (r) => ({ value: r, label: r }),
                      ),
                    ]
                  : ['1+0', '1+1', '2+1', '3+1', '4+1', '5+1'].map((r) => ({
                      value: r,
                      label: r,
                    }))
              }
            />
            <Input
              label="Fiyat (TL)"
              value={price}
              onChange={(e) => setPrice(formatDigitsOnly(e.target.value, 11))}
              error={errors.price}
            />
            {editingId && (
              <Select
                label="İlan Durumu"
                value={status}
                onChange={(v) => setStatus(v as PropertyStatus)}
                options={getAllowedStatusOptions(listingType)}
                error={errors.status}
              />
            )}
          </div>

          {/* 3. Metrekare, Kat, Bina Yaşı ve Banyo Sayısı */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 90px), 1fr))',
              gap: '10px',
            }}
          >
            <Input
              label="Brüt m²"
              value={grossSqm}
              onChange={(e) =>
                setGrossSqm(formatDigitsOnly(e.target.value, 5))
              }
              error={errors.gross_sqm}
            />
            <Input
              label="Net m²"
              value={netSqm}
              onChange={(e) => setNetSqm(formatDigitsOnly(e.target.value, 5))}
              error={errors.net_sqm}
            />
            <Input
              label="Bulunduğu Kat (-3 ve üstü)"
              type="number"
              min={-3}
              max={99}
              value={floorNumber}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '' || raw === '-') {
                  setFloorNumber(raw);
                  return;
                }
                const parsed = Number(raw);
                if (!Number.isNaN(parsed)) {
                  setFloorNumber(
                    String(Math.max(-3, Math.min(99, Math.trunc(parsed)))),
                  );
                }
              }}
              error={errors.floor_number}
            />
            <Input
              label="Bina Kat Sayısı"
              value={buildingFloors}
              onChange={(e) =>
                setBuildingFloors(formatDigitsOnly(e.target.value, 2))
              }
              error={errors.building_floors}
            />
            <Input
              label="Bina Yaşı"
              value={buildingAge}
              onChange={(e) =>
                setBuildingAge(formatDigitsOnly(e.target.value, 2))
              }
            />
            <Input
              label="Banyo Sayısı"
              type="number"
              min={0}
              max={20}
              value={bathroomCount}
              onChange={(e) =>
                setBathroomCount(formatDigitsOnly(e.target.value, 2))
              }
            />
          </div>

          {/* 4. Kredi, Eşya, Tapu, Kullanım Durumu */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 120px), 1fr))',
              gap: '10px',
            }}
          >
            <Select
              label="Krediye Uygunluk"
              value={isCreditEligible}
              onChange={setIsCreditEligible}
              options={[
                { value: 'true', label: 'Krediye Uygun' },
                { value: 'false', label: 'Uygun Değil' },
              ]}
            />
            <Select
              label="Eşya Durumu"
              value={isFurnished}
              onChange={setIsFurnished}
              options={[
                { value: 'false', label: 'Eşyalı Değil (Boş)' },
                { value: 'true', label: 'Eşyalı (Mobilyalı)' },
              ]}
            />
            <Select
              label="Tapu Durumu"
              value={deedStatus}
              onChange={setDeedStatus}
              options={[
                { value: 'Kat Mülkiyetli', label: 'Kat Mülkiyetli' },
                { value: 'Kat İrtifaklı', label: 'Kat İrtifaklı' },
                { value: 'Müstakil Tapulu', label: 'Müstakil Tapulu' },
                { value: 'Hisseli Tapu', label: 'Hisseli Tapu' },
              ]}
            />
            <Select
              label="Kullanım Durumu"
              value={usageStatus}
              onChange={setUsageStatus}
              options={[
                { value: 'Boş / Hemen Teslim', label: 'Boş / Hemen Teslim' },
                { value: 'Kiracılı', label: 'Kiracılı' },
                { value: 'Mülk Sahibi Oturuyor', label: 'Mülk Sahibi Oturuyor' },
              ]}
            />
          </div>

          {/* 5. Isınma & Konum */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 120px), 1fr))',
              gap: '10px',
            }}
          >
            <Select
              label="Isınma Tipi"
              value={heatingType}
              onChange={(v) => setHeatingType(v as HeatingType)}
              options={(
                [
                  'DOGALGAZ_KOMBI',
                  'MERKEZI',
                  'YERDEN_ISITMA',
                  'KLIMA',
                  'SOBA',
                ] as HeatingType[]
              ).map((h) => ({
                value: h,
                label: formatHeatingTypeLabel(h),
              }))}
            />
            <Select
              label="İl"
              value={city}
              onChange={(val) => {
                setCity(val);
                setDistrict('');
                setNeighborhood('');
                setNeighborhoods([]);
              }}
              options={provinces.map((p) => ({
                value: p.name,
                label: p.name,
              }))}
              error={errors.city}
            />
            <Select
              label="İlçe"
              value={district}
              onChange={(val) => {
                setDistrict(val);
                setNeighborhood('');
              }}
              options={districts.map((d) => ({
                value: d.name,
                label: d.name,
              }))}
              error={errors.district}
            />
            <Select
              label="Mahalle"
              value={neighborhood}
              onChange={setNeighborhood}
              options={neighborhoods.map((n) => ({
                value: n.name,
                label: n.name,
              }))}
              error={errors.neighborhood}
            />
          </div>

          {/* 6. İç ve Dış Özellikler Çoklu Seçim (Madde 8: İlan verirken seçilebilir) */}
          <div>
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 700,
                color: 'var(--color-text-body)',
                marginBottom: '8px',
              }}
            >
              İç ve Dış Özellikler ({propertyType === 'ARSA' ? 0 : selectedFeatures.length} Seçili)
            </div>
            {propertyType === 'ARSA' ? (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--color-bg-surface-alt)',
                  border: '1px solid var(--color-border-subtle)',
                  fontSize: '12.5px',
                  color: 'var(--color-text-muted)',
                }}
              >
                Arsa türünde konut iç/dış özellikleri seçilemez.
              </div>
            ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))',
                gap: '8px',
              }}
            >
              {ALL_SELECTABLE_FEATURES.map((feat) => {
                const checked = selectedFeatures.includes(feat);
                return (
                  <button
                    key={feat}
                    type="button"
                    onClick={() => toggleFeature(feat)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 11px',
                      borderRadius: '10px',
                      border: checked
                        ? '1.5px solid var(--color-primary)'
                        : '1px solid var(--color-border-default)',
                      backgroundColor: checked
                        ? 'var(--color-primary-soft)'
                        : 'var(--color-bg-surface)',
                      color: checked
                        ? 'var(--color-primary)'
                        : 'var(--color-text-body)',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    {checked ? (
                      <CheckSquare size={15} />
                    ) : (
                      <Square size={15} />
                    )}
                    <span>{feat}</span>
                  </button>
                );
              })}
            </div>
            )}
          </div>

          {/* 7. Adres, Harita Konumu (NFR-3.4), Açıklama ve Cihazdan Görsel Yükleme */}
          <Input
            label="Açık Adres"
            value={addressDetail}
            maxLength={300}
            showCharCount
            onChange={(e) => setAddressDetail(e.target.value)}
            error={errors.address_detail}
          />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
              gap: '10px',
              alignItems: 'end',
            }}
          >
            <Input
              label="Harita Enlem (Latitude — Opsiyonel)"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              placeholder="Örn: 39.9035"
            />
            <Input
              label="Harita Boylam (Longitude — Opsiyonel)"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              placeholder="Örn: 32.8597"
            />
            <Button
              variant="outline"
              size="sm"
              pill
              leftIcon={<MapPin size={14} />}
              onClick={() => {
                if (!navigator.geolocation) {
                  onNotify('Tarayıcınız konum servisini desteklemiyor.');
                  return;
                }
                navigator.geolocation.getCurrentPosition(
                  (pos) => {
                    setLatitude(pos.coords.latitude.toFixed(6));
                    setLongitude(pos.coords.longitude.toFixed(6));
                    onNotify('Mevcut harita konumu işaretlendi.');
                  },
                  () => onNotify('Konum izni alınamadı, koordinatları elle girebilirsiniz.'),
                );
              }}
            >
              Konumumu İşaretle
            </Button>
          </div>

          {modalOpen && (
            <LocationPinMap
              latitude={latitude}
              longitude={longitude}
              city={city}
              onPick={(lat, lng) => {
                setLatitude(lat.toFixed(6));
                setLongitude(lng.toFixed(6));
              }}
            />
          )}

          <Input
            label="İlan Açıklaması (50–2000 karakter — GİB AI tarafından analiz edilir)"
            multiline
            rows={3}
            maxLength={2000}
            showCharCount
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            error={errors.agent_description}
          />

          <div
            style={{
              padding: '14px',
              borderRadius: '12px',
              border: errors.images
                ? '1px solid var(--color-danger-text)'
                : '1px solid var(--color-border-default)',
              backgroundColor: 'var(--color-bg-surface-alt)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                  İlan Fotoğrafları (En az 1, en fazla 20 adet —{' '}
                  {[
                    imageUrl.trim(),
                    ...extraImagesText.split('\n').map((s) => s.trim()),
                  ].filter(Boolean).length}
                  /20)
                </div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                  JPG/PNG, her biri en fazla 5 MB. İlk fotoğraf kapak görselidir.
                </div>
              </div>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--color-primary)',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Plus size={14} />
                <span>Galeriden Fotoğraf Seç</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  multiple
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const files = Array.from(e.target.files ?? []);
                    if (files.length === 0) return;
                    setUploadError(null);
                    const existingCount = [
                      imageUrl.trim(),
                      ...extraImagesText.split('\n').map((s) => s.trim()),
                    ].filter(Boolean).length;
                    const remainingSlots = Math.max(0, 20 - existingCount);
                    if (remainingSlots === 0) {
                      const limitMsg = 'Bir ilana en fazla 20 fotoğraf yüklenebilir.';
                      setUploadError(limitMsg);
                      onNotify(limitMsg);
                      e.target.value = '';
                      return;
                    }
                    const uploadedUrls: string[] = [];
                    const failedMessages: string[] = [];
                    for (const file of files.slice(0, remainingSlots)) {
                      try {
                        const res = await uploadPropertyImageFile(file);
                        uploadedUrls.push(res.url);
                      } catch (err) {
                        const reason =
                          err instanceof Error
                            ? err.message
                            : 'Dosya yüklenemedi (yalnızca JPG/PNG ve maks. 5 MB desteklenir).';
                        failedMessages.push(`${file.name}: ${reason}`);
                      }
                    }
                    if (uploadedUrls.length > 0) {
                      if (!imageUrl.trim()) {
                        setImageUrl(uploadedUrls[0]);
                        const rest = uploadedUrls.slice(1);
                        if (rest.length > 0) {
                          setExtraImagesText((prev) =>
                            [prev.trim(), ...rest].filter(Boolean).join('\n'),
                          );
                        }
                      } else {
                        setExtraImagesText((prev) =>
                          [prev.trim(), ...uploadedUrls].filter(Boolean).join('\n'),
                        );
                      }
                      onNotify(`${uploadedUrls.length} fotoğraf başarıyla yüklendi.`);
                    }
                    if (failedMessages.length > 0) {
                      const errText = `Fotoğraf yükleme hatası: ${failedMessages.join(' | ')}`;
                      setUploadError(errText);
                      onNotify(errText);
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {uploadError && (
              <span
                role="alert"
                style={{
                  fontSize: '12px',
                  color: 'var(--color-danger-text)',
                  fontWeight: 600,
                }}
              >
                {uploadError}
              </span>
            )}
            {errors.images && (
              <span style={{ fontSize: '12px', color: 'var(--color-danger-text)', fontWeight: 600 }}>
                {errors.images}
              </span>
            )}

            {(imageUrl.trim() || extraImagesText.trim()) && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[imageUrl.trim(), ...extraImagesText.split('\n').map((s) => s.trim())]
                  .filter(Boolean)
                  .map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        width: '84px',
                      }}
                    >
                      <div
                        style={{
                          position: 'relative',
                          width: '84px',
                          height: '62px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          border:
                            idx === 0
                              ? '2px solid var(--color-primary)'
                              : '1px solid var(--color-border-default)',
                        }}
                      >
                        <img
                          src={url}
                          alt={`Foto ${idx + 1}`}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const all = [
                              imageUrl.trim(),
                              ...extraImagesText
                                .split('\n')
                                .map((s) => s.trim()),
                            ].filter(Boolean);
                            all.splice(idx, 1);
                            setImageUrl(all[0] ?? '');
                            setExtraImagesText(all.slice(1).join('\n'));
                          }}
                          style={{
                            position: 'absolute',
                            top: '2px',
                            right: '2px',
                            width: '18px',
                            height: '18px',
                            borderRadius: '50%',
                            border: 'none',
                            background: 'rgba(0,0,0,0.65)',
                            color: '#fff',
                            fontSize: '10px',
                            cursor: 'pointer',
                          }}
                          title="Görseli Kaldır"
                        >
                          ✕
                        </button>
                      </div>
                      {idx === 0 ? (
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            color: 'var(--color-primary)',
                            textAlign: 'center',
                          }}
                        >
                          Kapak
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const all = [
                              imageUrl.trim(),
                              ...extraImagesText
                                .split('\n')
                                .map((s) => s.trim()),
                            ].filter(Boolean);
                            const [selected] = all.splice(idx, 1);
                            if (selected) {
                              all.unshift(selected);
                              setImageUrl(all[0] ?? '');
                              setExtraImagesText(all.slice(1).join('\n'));
                              onNotify(
                                'Seçilen fotoğraf kapak görseli olarak ayarlandı.',
                              );
                            }
                          }}
                          style={{
                            padding: '2px 6px',
                            borderRadius: '6px',
                            border: '1px solid var(--color-border-default)',
                            backgroundColor: 'var(--color-bg-surface)',
                            color: 'var(--color-text-body)',
                            fontSize: '10.5px',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          Kapak Yap
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* FR-3.3 / UI-3.3: İlan Formundan Çıkmadan Hızlı Müşteri Ekleme Modalı */}
      <Modal
        isOpen={quickCustOpen}
        onClose={() => setQuickCustOpen(false)}
        title="Hızlı Mülk Sahibi Ekle"
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              pill
              onClick={() => setQuickCustOpen(false)}
            >
              Vazgeç
            </Button>
            <Button
              variant="primary"
              pill
              disabled={qcSaving}
              onClick={() => void handleQuickCreateCustomer()}
            >
              {qcSaving ? 'Ekleniyor...' : 'Kaydet ve İlana Bağla'}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
            Mevcut ilan formunuzdaki bilgiler korunur; yeni mülk sahibi kaydedilip
            otomatik seçilir.
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))',
              gap: '10px',
            }}
          >
            <Input
              label="Ad *"
              value={qcFirstName}
              maxLength={50}
              onChange={(e) => setQcFirstName(sanitizeNameInput(e.target.value))}
              error={qcErrors.first_name}
            />
            <Input
              label="Soyad *"
              value={qcLastName}
              maxLength={50}
              onChange={(e) => setQcLastName(sanitizeNameInput(e.target.value))}
              error={qcErrors.last_name}
            />
          </div>
          <Input
            label="Cep Telefonu *"
            value={qcPhone}
            onChange={(e) => setQcPhone(formatTurkishPhone(e.target.value))}
            placeholder="0 (532) 123 45 67"
            error={qcErrors.mobile_phone}
          />
          <Input
            label="T.C. Kimlik Numarası (11 Hane) *"
            value={qcTc}
            onChange={(e) => setQcTc(formatDigitsOnly(e.target.value, 11))}
            placeholder="11 haneli T.C. Kimlik No"
            error={qcErrors.tc_identity_no}
          />
          <Input
            label="E-Posta (Opsiyonel)"
            type="email"
            value={qcEmail}
            onChange={(e) => setQcEmail(e.target.value)}
            error={qcErrors.email}
          />
        </div>
      </Modal>

      {/* UC-3.2: SATILDI / KIRALANDI Durum Değişikliği Onay Modalı */}
      <Modal
        isOpen={Boolean(statusConfirm)}
        onClose={() => setStatusConfirm(null)}
        title="İlan Durumu Değişikliği Onayı"
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              pill
              onClick={() => setStatusConfirm(null)}
            >
              Vazgeç
            </Button>
            <Button
              variant="primary"
              pill
              onClick={() => {
                if (!statusConfirm) return;
                const current = statusConfirm;
                setStatusConfirm(null);
                if (current.mode === 'quick' && current.propertyId) {
                  void executeQuickStatusChange(
                    current.propertyId,
                    current.nextStatus,
                  );
                } else {
                  void executeSaveProperty(current.nextStatus);
                }
              }}
            >
              Onayla ve Güncelle
            </Button>
          </>
        }
      >
        {statusConfirm && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13.5px' }}>
            <div>
              <strong>{statusConfirm.propertyTitle}</strong> ilanının durumunu{' '}
              <strong>
                {statusConfirm.nextStatus === 'SATILDI'
                  ? 'Satıldı'
                  : 'Kiralandı'}
              </strong>{' '}
              olarak güncellemek istediğinize emin misiniz?
            </div>
            <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
              Bu işlem sonrasında ilan aktif vitrinden kaldırılacak ve kapanan
              işlem olarak performans raporlarına işlenecektir.
            </div>
          </div>
        )}
      </Modal>
    </PageContainer>
  );
}

export default PropertiesPage;
