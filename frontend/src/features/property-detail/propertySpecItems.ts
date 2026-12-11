import type { SpecGridItem } from '../../components/core';
import type { AgencyAdvisor } from '../../lib/advisors';
import type { PropertyRecord } from '../../types';
import {
  formatDateTR,
  formatHeatingTypeLabel,
  formatListingTypeLabel,
  formatPropertyTypeLabel,
} from '../../utils/formatters';

export function buildPropertySpecItems(
  property: PropertyRecord,
  advisor: AgencyAdvisor,
): SpecGridItem[] {
  const buildingAge =
    property.building_age !== undefined
      ? property.building_age
      : (property.id % 8) + 1;
  const bathroomCount =
    property.bathroom_count !== undefined
      ? property.bathroom_count
      : property.gross_sqm >= 140
        ? 2
        : 1;
  const isCreditEligible =
    property.is_credit_eligible !== undefined
      ? property.is_credit_eligible
      : property.listing_type === 'SATILIK';
  const isFurnished = Boolean(property.is_furnished);
  const deedStatus = property.deed_status || 'Kat Mülkiyetli';
  const usageStatus = property.usage_status || 'Boş / Hemen Teslim';

  return [
    {
      label: 'İlan No',
      value: `${150000 + property.id}-${property.agency_id}`,
      highlight: true,
    },
    {
      label: 'Son Güncelleme',
      value: formatDateTR(property.created_at),
    },
    {
      label: 'İlan Durumu',
      value: formatListingTypeLabel(property.listing_type),
    },
    {
      label: 'Gayrimenkul Tipi',
      value: formatPropertyTypeLabel(property.property_type),
    },
    { label: 'Oda Sayısı', value: property.room_count },
    { label: 'Banyo Sayısı', value: String(bathroomCount) },
    {
      label: 'Brüt / Net m²',
      value: `${property.gross_sqm} m² / ${property.net_sqm} m²`,
    },
    {
      label: 'Bina Yaşı',
      value: buildingAge === 0 ? 'Sıfır Bina' : `${buildingAge} Yaşında`,
    },
    {
      label: 'Bulunduğu Kat',
      value: `${property.floor_number}. Kat`,
    },
    {
      label: 'Bina Kat Sayısı',
      value: `${property.building_floors} Katlı`,
    },
    {
      label: 'Isınma Tipi',
      value: formatHeatingTypeLabel(property.heating_type),
    },
    {
      label: 'Krediye Uygunluk',
      value: isCreditEligible ? 'Krediye Uygun' : 'Uygun Değil',
    },
    { label: 'Tapu Durumu', value: deedStatus },
    {
      label: 'Eşya Durumu',
      value: isFurnished ? 'Eşyalı' : 'Eşyalı Değil',
    },
    { label: 'Kullanım Durumu', value: usageStatus },
    { label: 'Sorumlu Danışman', value: advisor.full_name },
  ];
}
