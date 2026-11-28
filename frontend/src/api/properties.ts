import type {
  HeatingType,
  ListingType,
  PropertyCounts,
  PropertyInfoSheetData,
  PropertyRecord,
  PropertyStatus,
  PropertyType,
} from '../types';
import { apiRequest, getStoredAuthToken } from './client';

export interface FetchPropertiesParams {
  agency_id?: number;
  listing_type?: string;
  property_type?: string;
  status?: string;
  owner_customer_id?: number;
  city?: string;
  district?: string;
  neighborhood?: string;
  min_price?: number;
  max_price?: number;
  min_sqm?: number;
  max_sqm?: number;
  room_count?: string;
  floor_number?: number;
  building_floors?: number;
  heating_type?: string;
  search?: string;
  sort_by?: string;
  sort_dir?: string;
}

export interface PropertyUpsertPayload {
  agency_id: number;
  owner_customer_id: number;
  owner_tc_identity_no?: string;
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
  image_url?: string | null;
  images?: string[];
  building_age?: number;
  bathroom_count?: number;
  is_credit_eligible?: boolean;
  is_furnished?: boolean;
  deed_status?: string;
  usage_status?: string;
  features?: string[];
  advisor_name?: string;
  latitude?: number | null;
  longitude?: number | null;
}

export function fetchProperties(
  params?: FetchPropertiesParams,
): Promise<{ properties: PropertyRecord[]; counts: PropertyCounts }> {
  const qs = new URLSearchParams();
  if (params?.agency_id !== undefined) {
    qs.set('agency_id', String(params.agency_id));
  }
  if (params?.listing_type && params.listing_type !== 'ALL') {
    qs.set('listing_type', params.listing_type);
  }
  if (params?.property_type && params.property_type !== 'ALL') {
    qs.set('property_type', params.property_type);
  }
  if (params?.status && params.status !== 'ALL') {
    qs.set('status', params.status);
  }
  if (params?.owner_customer_id !== undefined) {
    qs.set('owner_customer_id', String(params.owner_customer_id));
  }
  if (params?.city && params.city.trim()) {
    qs.set('city', params.city.trim());
  }
  if (params?.district && params.district.trim()) {
    qs.set('district', params.district.trim());
  }
  if (params?.neighborhood && params.neighborhood.trim()) {
    qs.set('neighborhood', params.neighborhood.trim());
  }
  if (params?.min_price !== undefined) {
    qs.set('min_price', String(params.min_price));
  }
  if (params?.max_price !== undefined) {
    qs.set('max_price', String(params.max_price));
  }
  if (params?.min_sqm !== undefined) {
    qs.set('min_sqm', String(params.min_sqm));
  }
  if (params?.max_sqm !== undefined) {
    qs.set('max_sqm', String(params.max_sqm));
  }
  if (params?.room_count && params.room_count !== 'ALL') {
    qs.set('room_count', params.room_count);
  }
  if (params?.floor_number !== undefined) {
    qs.set('floor_number', String(params.floor_number));
  }
  if (params?.building_floors !== undefined) {
    qs.set('building_floors', String(params.building_floors));
  }
  if (params?.heating_type && params.heating_type !== 'ALL') {
    qs.set('heating_type', params.heating_type);
  }
  if (params?.search && params.search.trim()) {
    qs.set('search', params.search.trim());
  }
  if (params?.sort_by) {
    qs.set('sort_by', params.sort_by);
  }
  if (params?.sort_dir) {
    qs.set('sort_dir', params.sort_dir);
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<{ properties: PropertyRecord[]; counts: PropertyCounts }>(
    `/api/properties${suffix}`,
  );
}

export function fetchPropertyById(
  propertyId: number,
): Promise<{ property: PropertyRecord }> {
  return apiRequest<{ property: PropertyRecord }>(
    `/api/properties/${propertyId}`,
  );
}

export function createProperty(
  payload: PropertyUpsertPayload,
): Promise<{ message: string; property: PropertyRecord }> {
  return apiRequest<{ message: string; property: PropertyRecord }>(
    '/api/properties',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
}

export function updatePropertyById(
  propertyId: number,
  payload: PropertyUpsertPayload,
): Promise<{ message: string; property: PropertyRecord }> {
  return apiRequest<{ message: string; property: PropertyRecord }>(
    `/api/properties/${propertyId}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
}

export function updatePropertyStatus(
  propertyId: number,
  status: PropertyStatus,
): Promise<{ message: string; property: PropertyRecord }> {
  return apiRequest<{ message: string; property: PropertyRecord }>(
    `/api/properties/${propertyId}/status`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    },
  );
}

export function uploadPropertyImageFile(file: File): Promise<{
  url: string;
  filename: string;
  size_bytes: number;
  content_type: string;
  message: string;
}> {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<{
    url: string;
    filename: string;
    size_bytes: number;
    content_type: string;
    message: string;
  }>('/api/uploads/property-image', {
    method: 'POST',
    body: formData,
  });
}

export function fetchPropertyInfoSheet(
  propertyId: number,
  customerId?: number | null,
): Promise<PropertyInfoSheetData> {
  const suffix =
    customerId !== undefined && customerId !== null
      ? `?customer_id=${customerId}`
      : '';
  return apiRequest<PropertyInfoSheetData>(
    `/api/properties/${propertyId}/info-sheet${suffix}`,
  );
}

export function buildPropertyPrintSheetUrl(
  propertyId: number,
  customerId?: number | null,
  autoPrint = true,
): string {
  const qs = new URLSearchParams();
  if (customerId !== undefined && customerId !== null) {
    qs.set('customer_id', String(customerId));
  }
  qs.set('auto_print', autoPrint ? '1' : '0');
  return `/api/properties/${propertyId}/print-sheet?${qs.toString()}`;
}

export function buildBulkPropertyPrintSheetUrl(
  propertyIds: number[],
  autoPrint = true,
): string {
  const qs = new URLSearchParams();
  qs.set('ids', propertyIds.join(','));
  qs.set('auto_print', autoPrint ? '1' : '0');
  return `/api/properties/bulk-print-sheet?${qs.toString()}`;
}

export async function openAuthenticatedPrintSheet(url: string): Promise<void> {
  const win = window.open('', '_blank');
  if (!win) {
    throw new Error(
      'Yazdırma penceresi açılamadı. Lütfen tarayıcı popup engelleyicisini kapatıp tekrar deneyin.',
    );
  }

  const token = getStoredAuthToken();
  let res: Response;
  try {
    res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    win.close();
    throw new Error(
      'Bilgi fişi yüklenirken sunucuya bağlanılamadı. Lütfen tekrar deneyin.',
    );
  }

  if (!res.ok) {
    win.close();
    let detailMsg = 'Bilgi fişi oluşturulamadı.';
    try {
      const payload = (await res.json()) as {
        detail?: string | { message?: string };
      };
      if (typeof payload?.detail === 'string') {
        detailMsg = payload.detail;
      } else if (
        payload?.detail &&
        typeof payload.detail === 'object' &&
        payload.detail.message
      ) {
        detailMsg = String(payload.detail.message);
      }
    } catch {
      // ignore json parse errors
    }
    throw new Error(detailMsg);
  }

  const html = await res.text();
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export interface AiCriterionChip {
  key: string;
  label: string;
  value: string;
}

export interface AiRecommendationItem {
  property: PropertyRecord;
  score: number;
  explanation: string;
  highlights: string[];
}

export function fetchAiPropertyRecommendations(
  prompt: string,
  excludedKeys: string[] = [],
): Promise<{
  engine: string;
  extracted_criteria?: AiCriterionChip[];
  is_exact_match?: boolean;
  message?: string | null;
  recommendations: AiRecommendationItem[];
}> {
  return apiRequest<{
    engine: string;
    extracted_criteria?: AiCriterionChip[];
    is_exact_match?: boolean;
    message?: string | null;
    recommendations: AiRecommendationItem[];
  }>('/api/properties/ai-recommend', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, excluded_keys: excludedKeys }),
  });
}
