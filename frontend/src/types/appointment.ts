export type AppointmentType = 'FIZIKI' | 'TELEFON';
export type AppointmentPurpose =
  | 'ILAN_GOSTERIMI'
  | 'MULK_SATIS_YETKISI'
  | 'GENEL_DANISMANLIK';
export type AppointmentStatus =
  | 'ONAY_BEKLIYOR'
  | 'AKTIF'
  | 'TAMAMLANDI'
  | 'IPTAL_EDILDI'
  | 'DUSTU';

export interface CalendarAppointmentRecord {
  [key: string]: unknown;
  id: number;
  agency_id: number;
  agency_name: string;
  property_id: number | null;
  property_title: string;
  property_location: string;
  customer_id: number | null;
  customer_name: string;
  customer_phone: string;
  customer_type: string;
  advisor_name?: string;
  appointment_type: AppointmentType;
  purpose: AppointmentPurpose;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  meeting_notes: string;
  rating_dismissed?: boolean;
  rating_submitted?: boolean;
  cancelled_by?: string;
  cancel_reason?: string;
  cancelled_at: string | null;
  can_cancel: boolean;
  hours_until_start: number;
  created_at: string;
}

export interface BlockedSlotRecord {
  [key: string]: unknown;
  id: number;
  agency_id: number;
  advisor_name?: string;
  start_time: string;
  end_time: string;
  reason: string;
  created_at: string;
}

export interface CalendarCounts {
  total_appointments: number;
  pending_appointments?: number;
  active_appointments: number;
  completed_appointments: number;
  cancelled_appointments: number;
  dropped_appointments?: number;
  blocked_slots_count: number;
}

export interface CalendarOverviewResponse {
  agency_id: number;
  appointments: CalendarAppointmentRecord[];
  blocked_slots: BlockedSlotRecord[];
  counts: CalendarCounts;
  working_hours: {
    start_hour: number;
    end_hour: number;
    break_start_hour?: number | null;
    break_end_hour?: number | null;
    working_days?: string[];
  };
}

export interface BlockedSlotCreatePayload {
  agency_id: number;
  advisor_name?: string;
  start_time: string;
  end_time: string;
  reason: string;
  repeat_mode?: 'NONE' | 'DAILY' | 'WEEKLY';
  repeat_count?: number;
}
