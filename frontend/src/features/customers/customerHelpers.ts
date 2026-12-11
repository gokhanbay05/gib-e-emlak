import type { BadgeVariant } from '../../components/core';
import type {
  CustomerDetailRecord,
  CustomerOwnedProperty,
  CustomerType,
  HeatingType,
  ListingType,
  PropertyRecord,
  PropertyStatus,
  PropertyType,
} from '../../types';

export const ALL_CUSTOMER_TYPES: CustomerType[] = [
  'ALICI',
  'SATICI',
  'KIRALAYAN',
  'KIRACI',
];

export const CUSTOMERS_PAGE_SIZE = 20;

export function getCustomerTypeBadgeVariant(t: CustomerType): BadgeVariant {
  switch (t) {
    case 'ALICI':
      return 'primary';
    case 'SATICI':
      return 'verified';
    case 'KIRALAYAN':
      return 'warning';
    case 'KIRACI':
    default:
      return 'neutral';
  }
}

export function toPropertyRecord(
  p: CustomerOwnedProperty,
  customer: CustomerDetailRecord,
  fallbackAgencyId: number,
): PropertyRecord {
  return {
    id: p.id,
    agency_id: customer.agency_id ?? fallbackAgencyId,
    owner_customer_id: customer.id,
    title: p.title,
    listing_type: p.listing_type as ListingType,
    property_type: p.property_type as PropertyType,
    gross_sqm: p.gross_sqm,
    net_sqm: p.net_sqm,
    room_count: p.room_count,
    floor_number: p.floor_number,
    building_floors: p.building_floors,
    heating_type: p.heating_type as HeatingType,
    price: p.price,
    city: p.city,
    district: p.district,
    neighborhood: p.neighborhood,
    address_detail: '',
    agent_description: '',
    status: p.status as PropertyStatus,
    is_owner_id_verified: p.is_owner_id_verified,
    image_url: p.image_url,
    images: p.images,
    building_age: p.building_age,
    bathroom_count: p.bathroom_count,
    is_credit_eligible: p.is_credit_eligible,
    is_furnished: p.is_furnished,
    deed_status: p.deed_status,
    usage_status: p.usage_status,
    features: p.features,
    advisor_name: p.advisor_name,
    latitude: p.latitude,
    longitude: p.longitude,
    created_at: p.created_at,
    owner: null,
  };
}
