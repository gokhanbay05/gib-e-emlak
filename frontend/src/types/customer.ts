import type { PropertyRecord } from './property';

export type CustomerType = 'ALICI' | 'SATICI' | 'KIRALAYAN' | 'KIRACI';

export interface CustomerDemand {
  property_type?: string | null;
  min_budget?: number | null;
  max_budget?: number | null;
  city?: string | null;
  district?: string | null;
  room_count?: string | null;
  extra_notes?: string | null;
}

export interface CustomerMatchItem {
  property: PropertyRecord;
  score: number;
  reasons: string[];
}

export interface CustomerRecord {
  [key: string]: unknown;
  id: number;
  agency_id: number | null;
  first_name: string;
  last_name: string;
  full_name: string;
  mobile_phone: string;
  home_phone: string;
  email: string;
  tc_identity_no: string;
  tc_identity_masked?: string;
  is_tc_verified: boolean;
  customer_type: CustomerType;
  customer_types?: CustomerType[];
  demand?: CustomerDemand | null;
  source: string;
  notes: string;
  property_count: number;
  appointment_count: number;
  created_at: string;
}

export interface CustomerCategoryCounts {
  ALL: number;
  ALICI: number;
  SATICI: number;
  KIRALAYAN: number;
  KIRACI: number;
  [key: string]: number;
}

export interface CustomerOwnedProperty {
  [key: string]: unknown;
  id: number;
  title: string;
  listing_type: string;
  property_type: string;
  room_count: string;
  gross_sqm: number;
  net_sqm: number;
  floor_number: number;
  building_floors: number;
  heating_type: string;
  price: number;
  city: string;
  district: string;
  neighborhood: string;
  status: string;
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
}

export interface CustomerAppointmentItem {
  [key: string]: unknown;
  id: number;
  appointment_type: string;
  purpose: string;
  property_id: number | null;
  property_title: string;
  start_time: string;
  end_time: string;
  status: string;
  meeting_notes: string;
}

export interface CustomerDetailRecord extends CustomerRecord {
  owned_properties: CustomerOwnedProperty[];
  appointments: CustomerAppointmentItem[];
}

export interface CustomerCreatePayload {
  agency_id: number;
  first_name: string;
  last_name: string;
  mobile_phone: string;
  home_phone?: string;
  email?: string;
  tc_identity_no?: string;
  customer_type: CustomerType | string;
  customer_types?: CustomerType[];
  demand?: CustomerDemand | null;
  notes?: string;
}

export interface CustomerUpdatePayload {
  first_name: string;
  last_name: string;
  mobile_phone: string;
  home_phone?: string;
  email?: string;
  tc_identity_no?: string;
  customer_type: CustomerType | string;
  customer_types?: CustomerType[];
  demand?: CustomerDemand | null;
  notes?: string;
}
