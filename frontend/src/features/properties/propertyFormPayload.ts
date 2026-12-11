import type { AgencyAdvisor } from '../../lib/advisors';
import { getPropertyAdvisor } from '../../lib/advisors';
import type {
  AgencySellRequestSummary,
  CustomerRecord,
  HeatingType,
  ListingType,
  PropertyRecord,
  PropertyStatus,
  PropertyType,
} from '../../types';
import { ALL_SELECTABLE_FEATURES } from './propertyFormConstants';

export interface PropertyFormValues {
  agencyId: number;
  ownerId: number;
  ownerTc: string;
  title: string;
  listingType: ListingType;
  propertyType: PropertyType;
  price: string;
  grossSqm: string;
  netSqm: string;
  roomCount: string;
  floorNumber: string;
  buildingFloors: string;
  buildingAge: string;
  bathroomCount: string;
  isCreditEligible: string;
  isFurnished: string;
  deedStatus: string;
  usageStatus: string;
  advisorName: string;
  selectedFeatures: string[];
  heatingType: HeatingType;
  city: string;
  district: string;
  neighborhood: string;
  addressDetail: string;
  description: string;
  status: PropertyStatus;
  imageUrl: string;
  extraImagesText: string;
  latitude: string;
  longitude: string;
}

export function createDefaultFormValues(
  agencyId: number,
  defaultOwner: CustomerRecord | undefined,
  isPortfolioManager: boolean,
  advisors: AgencyAdvisor[],
  sessionFullName: string,
): PropertyFormValues {
  return {
    agencyId,
    ownerId: defaultOwner?.id ?? 0,
    ownerTc: defaultOwner?.tc_identity_no || '',
    title: '',
    listingType: 'SATILIK',
    propertyType: 'DAIRE',
    price: '5250000',
    grossSqm: '130',
    netSqm: '115',
    roomCount: '3+1',
    floorNumber: '3',
    buildingFloors: '6',
    buildingAge: '2',
    bathroomCount: '2',
    isCreditEligible: 'true',
    isFurnished: 'false',
    deedStatus: 'Kat Mülkiyetli',
    usageStatus: 'Boş / Hemen Teslim',
    advisorName: isPortfolioManager
      ? (advisors[0]?.full_name ?? sessionFullName)
      : sessionFullName,
    selectedFeatures: ALL_SELECTABLE_FEATURES.slice(0, 10),
    heatingType: 'DOGALGAZ_KOMBI',
    city: 'Ankara',
    district: 'Çankaya',
    neighborhood: 'Kızılırmak Mah.',
    addressDetail: 'Dumlupınar Blv. No:14',
    description:
      'Merkezi konumda, metroya ve alışveriş merkezlerine yürüme mesafesinde, krediye uygun ferah gayrimenkul.',
    status: 'AKTIF',
    imageUrl: '',
    extraImagesText: '',
    latitude: '',
    longitude: '',
  };
}

export function applySellRequestToFormValues(
  base: PropertyFormValues,
  req: AgencySellRequestSummary,
): PropertyFormValues {
  const pt = (
    ['DAIRE', 'MUSTAKIL', 'VILLA', 'ISYERI', 'ARSA'].includes(req.property_type)
      ? req.property_type
      : 'DAIRE'
  ) as PropertyType;
  return {
    ...base,
    ownerId: req.customer_id,
    ownerTc: req.tc_identity_no || '',
    listingType: (req.listing_type === 'KIRALIK'
      ? 'KIRALIK'
      : 'SATILIK') as ListingType,
    propertyType: pt,
    roomCount: pt === 'ARSA' ? '-' : req.room_count || '3+1',
    bathroomCount: pt === 'ARSA' ? '0' : base.bathroomCount,
    floorNumber: pt === 'ARSA' ? '0' : base.floorNumber,
    buildingFloors: pt === 'ARSA' ? '0' : base.buildingFloors,
    selectedFeatures: pt === 'ARSA' ? [] : base.selectedFeatures,
    grossSqm: req.gross_sqm > 0 ? String(req.gross_sqm) : base.grossSqm,
    netSqm:
      req.gross_sqm > 0
        ? String(Math.max(10, Math.round(req.gross_sqm * 0.85)))
        : base.netSqm,
    price:
      req.expected_price > 0
        ? String(Math.round(req.expected_price))
        : base.price,
    city: req.city || base.city,
    district: req.district || base.district,
    neighborhood: req.neighborhood || base.neighborhood,
  };
}

export function mapPropertyToFormValues(
  agencyId: number,
  p: PropertyRecord,
): PropertyFormValues {
  const adv = getPropertyAdvisor(p);
  return {
    agencyId,
    ownerId: p.owner_customer_id,
    ownerTc: p.owner?.tc_identity_no || '',
    title: p.title,
    listingType: p.listing_type,
    propertyType: p.property_type,
    price: String(p.price),
    grossSqm: String(p.gross_sqm),
    netSqm: String(p.net_sqm),
    roomCount: p.room_count || (p.property_type === 'ARSA' ? '-' : '3+1'),
    floorNumber: String(p.floor_number),
    buildingFloors: String(p.building_floors),
    buildingAge: String(p.building_age ?? 3),
    bathroomCount: String(p.bathroom_count ?? 0),
    isCreditEligible: (p.is_credit_eligible ?? p.listing_type === 'SATILIK')
      ? 'true'
      : 'false',
    isFurnished: p.is_furnished ? 'true' : 'false',
    deedStatus: p.deed_status || 'Kat Mülkiyetli',
    usageStatus: p.usage_status || 'Boş / Hemen Teslim',
    advisorName: p.advisor_name || adv.full_name,
    selectedFeatures:
      p.features && p.features.length > 0
        ? p.features
        : ALL_SELECTABLE_FEATURES.slice(0, 10),
    heatingType: p.heating_type,
    city: p.city,
    district: p.district,
    neighborhood: p.neighborhood,
    addressDetail: p.address_detail,
    description: p.agent_description,
    status: p.status,
    imageUrl: p.image_url || '',
    extraImagesText: (p.images || []).slice(1).join('\n'),
    latitude: p.latitude ? String(p.latitude) : '',
    longitude: p.longitude ? String(p.longitude) : '',
  };
}

export function buildPropertyPayload(
  v: PropertyFormValues,
  targetStatus: PropertyStatus,
) {
  const extraImgs = v.extraImagesText
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const allImages = [
    ...(v.imageUrl.trim() ? [v.imageUrl.trim()] : []),
    ...extraImgs,
  ];

  const latNum = v.latitude.trim() ? Number(v.latitude) : null;
  const lngNum = v.longitude.trim() ? Number(v.longitude) : null;
  const parsedFloor =
    v.floorNumber.trim() === '' || v.floorNumber.trim() === '-'
      ? 0
      : Math.max(-3, Number(v.floorNumber));
  const parsedBathroom =
    v.bathroomCount.trim() === '' || Number.isNaN(Number(v.bathroomCount))
      ? 0
      : Math.max(0, Number(v.bathroomCount));
  const effectiveRoomCount =
    v.propertyType === 'ARSA' ? v.roomCount || '-' : v.roomCount;

  const payload = {
    agency_id: v.agencyId,
    owner_customer_id: Number(v.ownerId),
    owner_tc_identity_no: v.ownerTc.trim(),
    title: v.title.trim(),
    listing_type: v.listingType,
    property_type: v.propertyType,
    price: Number(v.price),
    gross_sqm: Number(v.grossSqm),
    net_sqm: Number(v.netSqm),
    room_count: effectiveRoomCount,
    floor_number: parsedFloor,
    building_floors: Number(v.buildingFloors),
    building_age: Number(v.buildingAge) || 0,
    bathroom_count: parsedBathroom,
    is_credit_eligible: v.isCreditEligible === 'true',
    is_furnished: v.isFurnished === 'true',
    deed_status: v.deedStatus,
    usage_status: v.usageStatus,
    advisor_name: v.advisorName,
    features: v.selectedFeatures,
    heating_type: v.heatingType,
    city: v.city,
    district: v.district,
    neighborhood: v.neighborhood,
    address_detail: v.addressDetail.trim(),
    agent_description: v.description.trim(),
    status: targetStatus,
    image_url: v.imageUrl.trim() || null,
    images: allImages,
    latitude: latNum !== null && !Number.isNaN(latNum) ? latNum : null,
    longitude: lngNum !== null && !Number.isNaN(lngNum) ? lngNum : null,
  };

  const validationTarget =
    v.propertyType === 'ARSA' && effectiveRoomCount === '-'
      ? { ...payload, room_count: '1+0' as const }
      : payload;

  return { payload, validationTarget };
}
