import type { PropertyRecord } from './property';

export interface FavoriteItemRecord {
  [key: string]: unknown;
  id: number;
  user_id: number;
  property_id: number;
  created_at: string;
  property: PropertyRecord | null;
}

export interface AgencyReviewRecord {
  id: number;
  agency_id: number;
  appointment_id: number | null;
  reviewer_name: string;
  advisor_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface PendingReviewItem {
  appointment_id: number;
  agency_id: number;
  agency_name: string;
  advisor_name: string;
  property_title: string;
  start_time: string;
}

export interface ChatThreadRecord {
  id: number;
  agency_id: number;
  agency_name: string;
  agency_logo: string;
  customer_id: number;
  customer_name: string;
  customer_avatar: string;
  property_id: number | null;
  property_title: string;
  appointment_id: number | null;
  advisor_name: string;
  thread_type: string;
  subject: string;
  last_message: string;
  last_message_at: string;
}

export interface ChatMessageRecord {
  id: number;
  thread_id: number;
  sender_role: 'CUSTOMER' | 'AGENT' | string;
  sender_name: string;
  sender_avatar: string;
  content: string;
  created_at: string;
}
