import type { AgencyRecord, PropertyRecord } from '../../types';
import {
  DEFAULT_ADVISORS,
  type AgencyAdvisor,
  type AgencyLike,
} from './defaultAdvisors';

export type { AgencyAdvisor, AgencyLike };

const CUSTOM_ADVISORS_STORAGE_KEY = 'gib_agency_custom_advisors_v2';
const PERMISSION_MAP_STORAGE_KEY = 'gib_agency_advisor_permissions_v2';

function getPermissionOverrides(): Record<number, boolean> {
  try {
    const raw = localStorage.getItem(PERMISSION_MAP_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<number, boolean>) : {};
  } catch {
    return {};
  }
}

export function getAllAdvisors(): AgencyAdvisor[] {
  const overrides = getPermissionOverrides();
  let list = [...DEFAULT_ADVISORS];
  try {
    const raw = localStorage.getItem(CUSTOM_ADVISORS_STORAGE_KEY);
    if (raw) {
      const custom = JSON.parse(raw) as AgencyAdvisor[];
      list = [...list, ...custom];
    }
  } catch {
    // ignore
  }
  return list.map((adv) => ({
    ...adv,
    can_manage_office: adv.is_founder
      ? true
      : overrides[adv.id] !== undefined
        ? overrides[adv.id]
        : Boolean(adv.can_manage_office),
  }));
}

export function getAdvisorsForAgency(
  agencyId: number,
  agency?: AgencyLike | null,
): AgencyAdvisor[] {
  const overrides = getPermissionOverrides();
  if (agency?.advisors && agency.advisors.length > 0) {
    return agency.advisors.map((adv) => ({
      ...adv,
      can_manage_office: adv.is_founder
        ? true
        : overrides[adv.id] !== undefined
          ? overrides[adv.id]
          : Boolean(adv.can_manage_office),
    }));
  }
  const all = getAllAdvisors();
  const list = all.filter((a) => a.agency_id === agencyId);
  if (list.length > 0) return list;
  if (agency) {
    const resolvedAgencyId = agency.id ?? agencyId;
    return [
      {
        id: resolvedAgencyId * 1000,
        agency_id: resolvedAgencyId,
        full_name: agency.authorized_person || 'Ofis Yetkilisi',
        title: 'Şirket Yetkilisi & Sorumlu Emlak Danışmanı',
        phone: agency.mobile_phone || agency.phone || '',
        avatar_url: agency.logo_url || '',
        experience_years: 10,
        specialty: 'Kurumsal Portföy Yönetimi',
        is_founder: true,
        can_manage_office: true,
      },
    ];
  }
  return [];
}

export function removeCustomAdvisor(
  agencyId: number,
  advisorIdOrName: number | string,
): void {
  try {
    const raw = localStorage.getItem(CUSTOM_ADVISORS_STORAGE_KEY);
    if (!raw) return;
    const custom = JSON.parse(raw) as AgencyAdvisor[];
    const filtered = custom.filter(
      (a) =>
        !(
          a.agency_id === agencyId &&
          (a.id === advisorIdOrName ||
            a.full_name.toLocaleLowerCase('tr-TR') ===
              String(advisorIdOrName).toLocaleLowerCase('tr-TR'))
        ),
    );
    localStorage.setItem(CUSTOM_ADVISORS_STORAGE_KEY, JSON.stringify(filtered));
  } catch {
    // ignore
  }
}

export function addCustomAdvisor(
  advisor: Omit<AgencyAdvisor, 'id'>,
): AgencyAdvisor {
  const all = getAllAdvisors();
  const nextId = Math.max(300, ...all.map((a) => a.id)) + 1;
  const created: AgencyAdvisor = { ...advisor, id: nextId };
  try {
    const raw = localStorage.getItem(CUSTOM_ADVISORS_STORAGE_KEY);
    const custom = raw ? (JSON.parse(raw) as AgencyAdvisor[]) : [];
    custom.push(created);
    localStorage.setItem(CUSTOM_ADVISORS_STORAGE_KEY, JSON.stringify(custom));
  } catch {
    // ignore
  }
  return created;
}

export function toggleAdvisorOfficePermission(
  advisorId: number,
  canManage: boolean,
): void {
  const overrides = getPermissionOverrides();
  overrides[advisorId] = canManage;
  try {
    localStorage.setItem(
      PERMISSION_MAP_STORAGE_KEY,
      JSON.stringify(overrides),
    );
  } catch {
    // ignore
  }
}

/**
 * Bir ilanın sorumlu gayrimenkul danışmanını döndürür.
 * Eğer ilan oluşturulurken advisor_name seçildiyse o danışmanı eşleştirir.
 */
export function getPropertyAdvisor(property: PropertyRecord): AgencyAdvisor {
  const agencyAdvisors = getAdvisorsForAgency(
    property.agency_id || 1,
    property.agency as AgencyRecord | undefined,
  );
  if (property.advisor_name) {
    const matched = agencyAdvisors.find(
      (a) =>
        a.full_name.toLocaleLowerCase('tr-TR') ===
        property.advisor_name?.toLocaleLowerCase('tr-TR'),
    );
    if (matched) return matched;
  }
  if (agencyAdvisors.length > 0) {
    return agencyAdvisors[property.id % agencyAdvisors.length];
  }
  return {
    id: (property.agency_id || 1) * 1000,
    agency_id: property.agency_id || 1,
    full_name:
      property.advisor_name ||
      property.agency?.authorized_person ||
      'Sorumlu Danışman',
    title: 'Gayrimenkul Danışmanı',
    phone: property.agency?.phone || '',
    avatar_url: property.agency?.logo_url || '',
    experience_years: 5,
    specialty: 'Portföy Danışmanı',
    can_manage_office: false,
  };
}
