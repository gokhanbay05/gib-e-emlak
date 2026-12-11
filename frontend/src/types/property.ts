export type ListingType = 'SATILIK' | 'KIRALIK';
export type PropertyType = 'DAIRE' | 'MUSTAKIL' | 'VILLA' | 'ISYERI' | 'ARSA';
export type RoomCountType = '1+0' | '1+1' | '2+1' | '3+1' | '4+1' | '5+1';
export type HeatingType =
  | 'DOGALGAZ_KOMBI'
  | 'MERKEZI'
  | 'YERDEN_ISITMA'
  | 'KLIMA'
  | 'SOBA';
export type PropertyStatus =
  | 'TASLAK'
  | 'AKTIF'
  | 'SATILDI'
  | 'KIRALANDI'
  | 'PASIF';

export interface PropertyAgencySummary {
  id: number;
  name: string;
  authorized_person: string;
  phone: string;
  mobile_phone: string;
  fax: string;
  tax_office: string;
  tax_number: string;
  city: string;
  district: string;
  neighborhood: string;
  address: string;
  ttbs_document_no: string;
  is_ttbs_verified: boolean;
  ttbs_status?: 'APPROVED' | 'PENDING_APPROVAL';
  logo_url: string;
}

export interface PropertyOwnerSummary {
  id: number;
  full_name: string;
  mobile_phone: string;
  home_phone?: string;
  email?: string;
  tc_identity_no: string;
  tc_identity_masked?: string;
  is_tc_verified: boolean;
  customer_type: string;
}

export interface PropertyRecord {
  [key: string]: unknown;
  id: number;
  agency_id: number;
  owner_customer_id: number;
  title: string;
  listing_type: ListingType;
  property_type: PropertyType;
  gross_sqm: number;
  net_sqm: number;
  room_count: string;
  floor_number: number;
  building_floors: number;
  heating_type: HeatingType;
  price: number;
  city: string;
  district: string;
  neighborhood: string;
  address_detail: string;
  agent_description: string;
  status: PropertyStatus;
  is_owner_id_verified: boolean;
  image_url: string;
  images?: string[];
  building_age?: number;
  bathroom_count?: number;
  is_credit_eligible?: boolean;
  is_furnished?: boolean;
  deed_status?: string;
  usage_status?: string;
  features?: string[];
  advisor_name?: string;
  latitude?: number;
  longitude?: number;
  created_at: string;
  status_changed_at?: string;
  owner: PropertyOwnerSummary | null;
  agency?: PropertyAgencySummary | null;
}

export interface PropertyInfoSheetData {
  document_no: string;
  generated_at: string;
  property: PropertyRecord;
  seeker_customer: {
    id: number;
    full_name: string;
    customer_type: string;
    mobile_phone: string;
    home_phone: string;
    email: string;
    tc_identity_no: string;
    notes: string;
  } | null;
}

export interface PropertyCounts {
  ALL: number;
  TASLAK?: number;
  AKTIF: number;
  SATILDI: number;
  KIRALANDI: number;
  PASIF: number;
  [key: string]: number | undefined;
}

export interface LocationOption {
  id: number;
  name: string;
}
