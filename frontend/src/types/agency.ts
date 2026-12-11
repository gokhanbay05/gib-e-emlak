import type { ListingType, PropertyType } from './property';

export interface AgencyRecord {
  [key: string]: unknown;
  id: number;
  name: string;
  authorized_person: string;
  city: string;
  district: string;
  neighborhood: string;
  address: string;
  phone: string;
  mobile_phone: string;
  fax: string;
  tax_office: string;
  tax_number: string;
  ttbs_document_no: string;
  is_ttbs_verified: boolean;
  ttbs_status?: 'APPROVED' | 'PENDING_APPROVAL';
  logo_url: string;
  description: string;
  working_hours?: {
    start_hour: number;
    end_hour: number;
    break_start_hour?: number | null;
    break_end_hour?: number | null;
    working_days: string[];
  };
  review_stats?: {
    average: number;
    count: number;
  };
  advisors?: {
    id: number;
    agency_id: number;
    full_name: string;
    email?: string;
    title: string;
    phone: string;
    avatar_url: string;
    experience_years: number;
    specialty: string;
    is_founder?: boolean;
    can_manage_office: boolean;
  }[];
  stats: {
    property_count: number;
    active_property_count: number;
    customer_count: number;
    appointment_count: number;
  };
}

export interface TTBSVerifyResult {
  is_valid: boolean;
  ttbs_document_no: string;
  province: string;
  ministry: string;
  status: string;
  message: string;
}

export interface DbTableSummary {
  [key: string]: unknown;
  table_name: string;
  module: string;
  description: string;
  row_count: number;
}

export interface SystemOverview {
  connected: boolean;
  info: string;
  tables: DbTableSummary[];
}

export interface AgencySellRequestPayload {
  owner_first_name: string;
  owner_last_name: string;
  mobile_phone: string;
  email?: string;
  tc_identity_no?: string;
  listing_type: ListingType;
  property_type: PropertyType;
  room_count: string;
  gross_sqm: number;
  expected_price: number;
  city: string;
  district: string;
  neighborhood: string;
  address_detail?: string;
  property_notes?: string;
}

export interface AgencySellRequestSummary {
  [key: string]: unknown;
  reference_no: string;
  agency_id: number;
  agency_name: string;
  customer_id: number;
  owner_full_name: string;
  mobile_phone: string;
  email?: string;
  tc_identity_no?: string;
  listing_type: string;
  property_type: string;
  room_count: string;
  gross_sqm: number;
  expected_price: number;
  city: string;
  district: string;
  neighborhood: string;
  notes: string;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejection_reason?: string;
  property_id?: number | null;
  created_at: string;
}
