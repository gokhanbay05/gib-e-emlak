import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ApiError } from '../api/client';
import {
  createCustomer,
  deleteCustomer,
  fetchCustomerDetail,
  fetchCustomerMatches,
  fetchCustomers,
  updateCustomer,
} from '../api/customers';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Tabs,
  type BadgeVariant,
} from '../components/core';
import { PageContainer } from '../components/layout';
import { formatPriceTL, getPropertyGallery } from '../lib/utils';
import type {
  CustomerCategoryCounts,
  CustomerDemand,
  CustomerDetailRecord,
  CustomerMatchItem,
  CustomerOwnedProperty,
  CustomerRecord,
  CustomerType,
  HeatingType,
  ListingType,
  PropertyRecord,
  PropertyStatus,
  PropertyType,
  UserSession,
} from '../types';
import {
  formatAppointmentPurposeLabel,
  formatAppointmentStatusLabel,
  formatAppointmentTypeLabel,
  formatCustomerTypeLabel,
  formatDateTimeTR,
  formatDigitsOnly,
  formatListingTypeLabel,
  formatPropertyStatusLabel,
  formatPropertyTypeLabel,
  formatTurkishPhone,
  normalizeTurkish,
  sanitizeNameInput,
} from '../utils/formatters';
import { customerSchema, zodErrorsToMap } from '../utils/validation';

export interface CustomersPageProps {
  session: UserSession;
  globalSearchQuery: string;
  onSelectProperty?: (property: PropertyRecord) => void;
  onNotify: (msg: string) => void;
}

const ALL_CUSTOMER_TYPES: CustomerType[] = [
  'ALICI',
  'SATICI',
  'KIRALAYAN',
  'KIRACI',
];
const PAGE_SIZE = 20;

function getCustomerTypeBadgeVariant(t: CustomerType): BadgeVariant {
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

function toPropertyRecord(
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

/**
 * Ortalanmış Modal kullanan Müşteri Yönetimi sayfası.
 * Çoklu müşteri tipi (BR-2.2), telefon tekilliği (BR-2.3), bağlı mülk korumalı silme (BR-2.4),
 * Satıcı/Kiralayan zorunlu T.C. (BR-2.5), AI Müşteri-Ev Eşleştirme (FR-2.10) ve 20'li sayfalama (NFR-2.5).
 */
export function CustomersPage({
  session,
  globalSearchQuery,
  onSelectProperty,
  onNotify,
}: CustomersPageProps) {
  const agencyId = session.agency?.id ?? 1;
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [counts, setCounts] = useState<CustomerCategoryCounts>({
    ALL: 0,
    ALICI: 0,
    SATICI: 0,
    KIRALAYAN: 0,
    KIRACI: 0,
  });
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [sortKey, setSortKey] = useState<string>('created_at:desc');
  const [page, setPage] = useState(1);

  // Ekle / Düzenle Modalı
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] =
    useState<CustomerRecord | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [mobilePhone, setMobilePhone] = useState('');
  const [email, setEmail] = useState('');
  const [tcNo, setTcNo] = useState('');
  const [selectedTypes, setSelectedTypes] = useState<CustomerType[]>(['ALICI']);
  const [notes, setNotes] = useState('');

  // Alıcı / Kiracı Talep Bilgileri (Modül 2 AI Eşleştirme)
  const [demandPropType, setDemandPropType] = useState('');
  const [demandMinBudget, setDemandMinBudget] = useState('');
  const [demandMaxBudget, setDemandMaxBudget] = useState('');
  const [demandCity, setDemandCity] = useState('');
  const [demandDistrict, setDemandDistrict] = useState('');
  const [demandRoomCount, setDemandRoomCount] = useState('');
  const [demandExtraNotes, setDemandExtraNotes] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [duplicateTarget, setDuplicateTarget] = useState<{
    id: number;
    name: string;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [revealedTcIds, setRevealedTcIds] = useState<Record<number, boolean>>(
    {},
  );

  // AI Eşleştirme Modalı
  const [matchModalCustomer, setMatchModalCustomer] =
    useState<CustomerRecord | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchItems, setMatchItems] = useState<CustomerMatchItem[]>([]);
  const [matchHasDemand, setMatchHasDemand] = useState(true);
  const [matchError, setMatchError] = useState<string | null>(null);

  // Müşteri Detay Modalı (FR-2.8 / UC-5.5)
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailCustomer, setDetailCustomer] =
    useState<CustomerDetailRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const loadCustomers = async () => {
    try {
      const [sortBy, sortDir] = sortKey.split(':');
      const res = await fetchCustomers({
        agency_id: agencyId,
        customer_type: typeFilter !== 'ALL' ? typeFilter : undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
      });
      setCustomers(res.customers);
      setCounts(res.counts);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadCustomers();
    const handleFocus = () => {
      if (document.visibilityState === 'visible') {
        void loadCustomers();
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [agencyId, typeFilter, sortKey]);

  const filteredList = useMemo(() => {
    const rawQuery = `${globalSearchQuery} ${localSearch}`.trim();
    const q = normalizeTurkish(rawQuery);
    if (!q) return customers;
    const queryDigits = rawQuery.replace(/\D/g, '');
    const isPhoneLikeQuery =
      queryDigits.length > 0 && !/[a-zçğıöşü]/i.test(rawQuery);
    return customers.filter((c) => {
      const hay = normalizeTurkish(
        `${c.full_name} ${c.mobile_phone} ${c.home_phone || ''} ${c.email} ${c.tc_identity_no} ${c.notes}`,
      );
      if (hay.includes(q)) return true;
      if (isPhoneLikeQuery) {
        const mobileDigits = (c.mobile_phone || '').replace(/\D/g, '');
        const homeDigits = (c.home_phone || '').replace(/\D/g, '');
        if (
          mobileDigits.includes(queryDigits) ||
          homeDigits.includes(queryDigits)
        ) {
          return true;
        }
      }
      return false;
    });
  }, [customers, globalSearchQuery, localSearch]);

  useEffect(() => {
    setPage(1);
  }, [typeFilter, localSearch, globalSearchQuery, sortKey]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const paginatedList = useMemo(
    () => filteredList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredList, page],
  );

  const toggleType = (t: CustomerType) => {
    setSelectedTypes((prev) => {
      if (prev.includes(t)) {
        if (prev.length === 1) return prev; // En az 1 tip zorunlu
        return prev.filter((item) => item !== t);
      }
      return [...prev, t];
    });
  };

  const resetDemand = (d?: CustomerDemand | null) => {
    setDemandPropType(d?.property_type || '');
    setDemandMinBudget(d?.min_budget ? String(d.min_budget) : '');
    setDemandMaxBudget(d?.max_budget ? String(d.max_budget) : '');
    setDemandCity(d?.city || '');
    setDemandDistrict(d?.district || '');
    setDemandRoomCount(d?.room_count || '');
    setDemandExtraNotes(d?.extra_notes || '');
  };

  const openNewCustomer = () => {
    setEditingCustomer(null);
    setFirstName('');
    setLastName('');
    setMobilePhone('');
    setEmail('');
    setTcNo('');
    setSelectedTypes(['ALICI']);
    setNotes('');
    resetDemand(null);
    setErrors({});
    setDuplicateTarget(null);
    setConfirmDelete(false);
    setModalOpen(true);
  };

  const openEditCustomer = (c: CustomerRecord) => {
    setEditingCustomer(c);
    setFirstName(c.first_name);
    setLastName(c.last_name);
    setMobilePhone(c.mobile_phone);
    setEmail(c.email || '');
    setTcNo(c.tc_identity_no || '');
    const types =
      c.customer_types && c.customer_types.length > 0
        ? c.customer_types
        : [c.customer_type];
    setSelectedTypes(types);
    setNotes(c.notes || '');
    resetDemand(c.demand);
    setErrors({});
    setDuplicateTarget(null);
    setConfirmDelete(false);
    setModalOpen(true);
  };

  const openAiMatches = async (c: CustomerRecord) => {
    setMatchModalCustomer(c);
    setMatchItems([]);
    setMatchHasDemand(true);
    setMatchError(null);
    setMatchLoading(true);
    try {
      const res = await fetchCustomerMatches(c.id);
      setMatchHasDemand(res.has_demand);
      setMatchItems(res.matches);
    } catch (err) {
      setMatchError(
        err instanceof Error ? err.message : 'Uygun mülkler getirilemedi.',
      );
    } finally {
      setMatchLoading(false);
    }
  };

  const openCustomerDetail = async (c: CustomerRecord) => {
    setDetailModalOpen(true);
    setDetailCustomer(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const res = await fetchCustomerDetail(c.id);
      setDetailCustomer(res.customer);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'Müşteri detayları yüklenemedi.',
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const isSeekerSelected = selectedTypes.some(
    (t) => t === 'ALICI' || t === 'KIRACI',
  );
  const isOwnerSelected = selectedTypes.some(
    (t) => t === 'SATICI' || t === 'KIRALAYAN',
  );

  const handleSaveCustomer = async () => {
    setErrors({});
    setDuplicateTarget(null);

    const demandPayload: CustomerDemand | null = isSeekerSelected
      ? {
          property_type: demandPropType || null,
          min_budget: demandMinBudget ? Number(demandMinBudget) : null,
          max_budget: demandMaxBudget ? Number(demandMaxBudget) : null,
          city: demandCity.trim() || null,
          district: demandDistrict.trim() || null,
          room_count: demandRoomCount || null,
          extra_notes: demandExtraNotes.trim() || null,
        }
      : null;

    if (
      demandPayload?.min_budget &&
      demandPayload?.max_budget &&
      demandPayload.min_budget > demandPayload.max_budget
    ) {
      setErrors({
        demand_budget: 'Minimum bütçe maksimum bütçeden büyük olamaz.',
      });
      return;
    }

    const payload = {
      agency_id: agencyId,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      mobile_phone: mobilePhone.trim(),
      email: email.trim(),
      tc_identity_no: tcNo.trim(),
      customer_type: selectedTypes[0] ?? 'ALICI',
      customer_types: selectedTypes,
      demand: demandPayload,
      notes: notes.trim(),
    };

    const parsed = customerSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(zodErrorsToMap(parsed.error));
      return;
    }

    setSaving(true);
    try {
      if (editingCustomer) {
        const res = await updateCustomer(editingCustomer.id, payload);
        onNotify(res.message);
      } else {
        const res = await createCustomer(payload);
        onNotify(res.message);
      }
      setModalOpen(false);
      await loadCustomers();
    } catch (err) {
      if (err instanceof ApiError) {
        if (Object.keys(err.fieldErrors).length > 0) {
          setErrors(err.fieldErrors);
        }
        const raw = err.rawDetail;
        if (raw?.existing_customer_id) {
          setDuplicateTarget({
            id: Number(raw.existing_customer_id),
            name: String(raw.existing_customer_name || 'Mevcut Müşteri'),
          });
        }
        onNotify(err.message);
      } else {
        onNotify(
          err instanceof Error ? err.message : 'Müşteri kaydedilemedi.',
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustomer = async () => {
    if (!editingCustomer) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    try {
      const res = await deleteCustomer(editingCustomer.id);
      onNotify(res.message);
      setModalOpen(false);
      await loadCustomers();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Müşteri kaydı silinemedi.',
      );
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PageContainer
      size="wide"
      title="Müşteri Yönetimi"
      actions={
        <Button
          variant="primary"
          pill
          leftIcon={<Plus size={16} />}
          onClick={openNewCustomer}
        >
          Yeni Müşteri Ekle
        </Button>
      }
    >
      <Card style={{ marginBottom: '16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <Tabs
            variant="pills"
            value={typeFilter}
            onChange={setTypeFilter}
            items={[
              { value: 'ALL', label: 'Tüm Müşteriler', count: counts.ALL },
              { value: 'ALICI', label: 'Alıcı', count: counts.ALICI },
              { value: 'SATICI', label: 'Satıcı', count: counts.SATICI },
              {
                value: 'KIRALAYAN',
                label: 'Kiraya Veren',
                count: counts.KIRALAYAN,
              },
              { value: 'KIRACI', label: 'Kiracı', count: counts.KIRACI },
            ]}
          />

          <div style={{ flex: '1 1 200px', minWidth: '160px' }}>
            <Input
              inputSize="sm"
              pill
              icon={<Search size={14} />}
              placeholder="Ad, telefon veya T.C. ile ara..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
            />
          </div>

          <Select
            selectSize="sm"
            pill
            inline
            value={sortKey}
            onChange={setSortKey}
            options={[
              { value: 'created_at:desc', label: 'Sırala: En Yeni' },
              { value: 'name:asc', label: 'Ad Soyad (A-Z)' },
              { value: 'customer_type:asc', label: 'Müşteri Tipi' },
              { value: 'property_count:desc', label: 'Mülk Sayısı' },
            ]}
          />
        </div>
      </Card>

      {filteredList.length === 0 ? (
        <Card padding="lg">
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: '10px',
              padding: '24px 12px',
            }}
          >
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                backgroundColor: 'var(--color-bg-surface-alt)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-text-muted)',
              }}
            >
              <Search size={20} />
            </div>
            <div style={{ fontWeight: 800, fontSize: '15.5px' }}>
              Müşteri kaydı bulunamadı
            </div>
            <div
              style={{
                fontSize: '13px',
                color: 'var(--color-text-muted)',
                maxWidth: '420px',
              }}
            >
              {localSearch.trim() ||
              globalSearchQuery.trim() ||
              typeFilter !== 'ALL'
                ? 'Seçili kategori veya arama kriterleriyle eşleşen müşteri bulunamadı. Filtreleri temizleyebilir veya yeni müşteri ekleyebilirsiniz.'
                : 'Henüz kayıtlı bir müşteri bulunmuyor. İlk müşterinizi ekleyerek CRM ve AI eşleştirme sürecini başlatabilirsiniz.'}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                flexWrap: 'wrap',
                marginTop: '4px',
              }}
            >
              {(localSearch.trim() || typeFilter !== 'ALL') && (
                <Button
                  variant="outline"
                  size="sm"
                  pill
                  onClick={() => {
                    setLocalSearch('');
                    setTypeFilter('ALL');
                  }}
                >
                  Filtreleri Temizle
                </Button>
              )}
              <Button
                variant="primary"
                size="sm"
                pill
                leftIcon={<Plus size={14} />}
                onClick={openNewCustomer}
              >
                Yeni Müşteri Ekle
              </Button>
            </div>
          </div>
        </Card>
      ) : (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fill, minmax(min(100%, 310px), 1fr))',
          gap: '14px',
        }}
      >
        {paginatedList.map((c) => {
          const types =
            c.customer_types && c.customer_types.length > 0
              ? c.customer_types
              : [c.customer_type];
          const canMatch = types.some((t) => t === 'ALICI' || t === 'KIRACI');

          return (
            <Card key={c.id}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    gap: '12px',
                    alignItems: 'center',
                    minWidth: 0,
                    flex: '1 1 160px',
                  }}
                >
                  <Avatar name={c.full_name} size="md" />
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: '15px',
                        wordBreak: 'break-word',
                      }}
                    >
                      {c.full_name}
                    </div>
                    <div
                      style={{
                        marginTop: '4px',
                        display: 'flex',
                        gap: '5px',
                        flexWrap: 'wrap',
                      }}
                    >
                      {types.map((t) => (
                        <Badge key={t} variant={getCustomerTypeBadgeVariant(t)}>
                          {formatCustomerTypeLabel(t)}
                        </Badge>
                      ))}
                      {c.property_count > 0 && (
                        <Badge
                          variant="neutral"
                          icon={<Building2 size={11} />}
                        >
                          {c.property_count} Mülk
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexWrap: 'wrap',
                  }}
                >
                  <Button
                    variant="outline-primary"
                    size="sm"
                    pill
                    leftIcon={<FileText size={13} />}
                    onClick={() => void openCustomerDetail(c)}
                  >
                    Detay
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    pill
                    leftIcon={<Edit3 size={13} />}
                    onClick={() => openEditCustomer(c)}
                  >
                    Düzenle
                  </Button>
                </div>
              </div>

              <div
                style={{
                  marginTop: '12px',
                  paddingTop: '12px',
                  borderTop: '1px solid var(--color-border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  fontSize: '12.5px',
                  color: 'var(--color-text-body)',
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Phone size={13} color="var(--color-primary)" />
                  <span>{c.mobile_phone}</span>
                </div>
                {c.email && (
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Mail size={13} color="var(--color-text-muted)" />
                    <span style={{ wordBreak: 'break-all' }}>{c.email}</span>
                  </div>
                )}
                {c.tc_identity_no && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <ShieldCheck size={13} color="var(--color-whatsapp)" />
                      <span>
                        T.C. Kimlik:{' '}
                        {revealedTcIds[c.id]
                          ? c.tc_identity_no
                          : c.tc_identity_masked ||
                            (c.tc_identity_no.length === 11
                              ? `${c.tc_identity_no.slice(0, 3)}******${c.tc_identity_no.slice(-2)}`
                              : c.tc_identity_no)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedTcIds((prev) => ({
                          ...prev,
                          [c.id]: !prev[c.id],
                        }))
                      }
                      aria-label={
                        revealedTcIds[c.id]
                          ? 'T.C. Kimlik numarasını gizle'
                          : 'T.C. Kimlik numarasını göster'
                      }
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        border: 'none',
                        background: 'transparent',
                        padding: '2px 4px',
                        cursor: 'pointer',
                        color: 'var(--color-text-muted)',
                        fontSize: '11.5px',
                        fontWeight: 600,
                      }}
                    >
                      {revealedTcIds[c.id] ? (
                        <EyeOff size={13} />
                      ) : (
                        <Eye size={13} />
                      )}
                    </button>
                  </div>
                )}
                {c.notes && (
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--color-text-muted)',
                      marginTop: '2px',
                    }}
                  >
                    Not: {c.notes}
                  </div>
                )}

                {canMatch && (
                  <div style={{ marginTop: '6px' }}>
                    <button
                      type="button"
                      onClick={() => void openAiMatches(c)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 12px',
                        borderRadius: '999px',
                        border: '1px solid rgba(124, 58, 237, 0.35)',
                        backgroundColor: 'rgba(124, 58, 237, 0.08)',
                        color: 'var(--color-ai-accent, #7c3aed)',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Sparkles size={13} />
                      <span>AI Uygun Mülkleri Bul</span>
                    </button>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      )}

      {totalPages > 1 && (
        <div
          style={{
            marginTop: '18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <Button
            variant="outline"
            size="sm"
            pill
            disabled={page <= 1}
            leftIcon={<ChevronLeft size={14} />}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Önceki
          </Button>
          <span
            style={{
              fontSize: '13px',
              fontWeight: 700,
              color: 'var(--color-text-body)',
            }}
          >
            Sayfa {page} / {totalPages} ({filteredList.length} kayıt)
          </span>
          <Button
            variant="outline"
            size="sm"
            pill
            disabled={page >= totalPages}
            rightIcon={<ChevronRight size={14} />}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Sonraki
          </Button>
        </div>
      )}

      {/* Müşteri Ekle / Düzenle Modalı */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingCustomer ? 'Müşteri Bilgilerini Düzenle' : 'Yeni Müşteri Kaydı'
        }
        size="md"
        footer={
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              {editingCustomer && (
                <Button
                  variant={confirmDelete ? 'primary' : 'outline'}
                  size="sm"
                  pill
                  disabled={deleting}
                  leftIcon={<Trash2 size={14} />}
                  onClick={() => void handleDeleteCustomer()}
                >
                  {deleting
                    ? 'Siliniyor...'
                    : confirmDelete
                      ? 'Silmeyi Onayla'
                      : 'Müşteriyi Sil'}
                </Button>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <Button
                variant="outline"
                pill
                onClick={() => setModalOpen(false)}
              >
                Vazgeç
              </Button>
              <Button
                variant="primary"
                pill
                disabled={saving}
                onClick={() => void handleSaveCustomer()}
              >
                {saving ? 'Kaydediliyor...' : 'Kaydet'}
              </Button>
            </div>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
          {duplicateTarget && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: 'var(--color-warning-bg)',
                border: '1px solid var(--color-warning-border)',
                color: 'var(--color-warning-text)',
                fontSize: '12.5px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <span>
                Bu telefon numarası <strong>{duplicateTarget.name}</strong>{' '}
                kaydında mevcut.
              </span>
              <Button
                variant="outline"
                size="xs"
                pill
                onClick={() => {
                  const found = customers.find(
                    (c) => c.id === duplicateTarget.id,
                  );
                  if (found) openEditCustomer(found);
                }}
              >
                Mevcut Kaydı Aç
              </Button>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
              gap: '12px',
            }}
          >
            <Input
              label="Ad"
              value={firstName}
              maxLength={50}
              onChange={(e) => setFirstName(sanitizeNameInput(e.target.value))}
              error={errors.first_name}
            />
            <Input
              label="Soyad"
              value={lastName}
              maxLength={50}
              onChange={(e) => setLastName(sanitizeNameInput(e.target.value))}
              error={errors.last_name}
            />
          </div>

          {/* BR-2.2 Çoklu Müşteri Tipi Seçimi */}
          <div>
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 600,
                color: 'var(--color-text-body)',
                marginBottom: '6px',
              }}
            >
              Müşteri Tipi (Birden fazla seçebilirsiniz)
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {ALL_CUSTOMER_TYPES.map((t) => {
                const active = selectedTypes.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleType(t)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '999px',
                      border: active
                        ? '1.5px solid var(--color-primary)'
                        : '1px solid var(--color-border-default)',
                      backgroundColor: active
                        ? 'var(--color-primary-soft)'
                        : 'var(--color-bg-surface)',
                      color: active
                        ? 'var(--color-primary)'
                        : 'var(--color-text-body)',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {formatCustomerTypeLabel(t)}
                  </button>
                );
              })}
            </div>
            {errors.customer_type && (
              <span
                style={{
                  fontSize: '11.5px',
                  color: 'var(--color-danger-text)',
                  display: 'block',
                  marginTop: '4px',
                }}
              >
                {errors.customer_type}
              </span>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
              gap: '12px',
            }}
          >
            <Input
              label={
                isOwnerSelected
                  ? 'T.C. Kimlik Numarası (11 Hane — Zorunlu *)'
                  : 'T.C. Kimlik Numarası (11 Hane — Opsiyonel)'
              }
              value={tcNo}
              onChange={(e) => setTcNo(formatDigitsOnly(e.target.value, 11))}
              error={errors.tc_identity_no}
            />
            <Input
              label="Cep Telefonu"
              value={mobilePhone}
              onChange={(e) =>
                setMobilePhone(formatTurkishPhone(e.target.value))
              }
              error={errors.mobile_phone}
            />
          </div>

          <Input
            label="E-Posta Adresi"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />

          {/* FR-2.9: Alıcı / Kiracı Talep Bilgileri (AI Eşleştirme için) */}
          {isSeekerSelected && (
            <div
              style={{
                padding: '12px',
                borderRadius: '12px',
                backgroundColor: 'var(--color-bg-surface-alt)',
                border: '1px solid var(--color-border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  color: 'var(--color-ai-accent, #7c3aed)',
                }}
              >
                <Sparkles size={14} />
                <span>Arama Talebi (AI Mülk Eşleştirme Kriterleri)</span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    'repeat(auto-fit, minmax(min(100%, 140px), 1fr))',
                  gap: '10px',
                }}
              >
                <Select
                  label="Mülk Türü"
                  value={demandPropType}
                  onChange={setDemandPropType}
                  options={[
                    { value: '', label: 'Fark Etmez' },
                    { value: 'DAIRE', label: 'Daire' },
                    { value: 'MUSTAKIL', label: 'Müstakil Ev' },
                    { value: 'VILLA', label: 'Villa' },
                    { value: 'ISYERI', label: 'İşyeri' },
                    { value: 'ARSA', label: 'Arsa' },
                  ]}
                />
                <Select
                  label="Oda Sayısı"
                  value={demandRoomCount}
                  onChange={setDemandRoomCount}
                  options={[
                    { value: '', label: 'Fark Etmez' },
                    { value: '1+0', label: '1+0' },
                    { value: '1+1', label: '1+1' },
                    { value: '2+1', label: '2+1' },
                    { value: '3+1', label: '3+1' },
                    { value: '4+1', label: '4+1' },
                    { value: '5+1', label: '5+1' },
                  ]}
                />
                <Input
                  label="Min Bütçe (TL)"
                  value={demandMinBudget}
                  onChange={(e) =>
                    setDemandMinBudget(formatDigitsOnly(e.target.value, 11))
                  }
                  placeholder="Örn: 2500000"
                />
                <Input
                  label="Maks Bütçe (TL)"
                  value={demandMaxBudget}
                  onChange={(e) =>
                    setDemandMaxBudget(formatDigitsOnly(e.target.value, 11))
                  }
                  placeholder="Örn: 5000000"
                  error={errors.demand_budget}
                />
                <Input
                  label="Tercih İl"
                  value={demandCity}
                  onChange={(e) => setDemandCity(e.target.value)}
                  placeholder="Örn: Ankara"
                />
                <Input
                  label="Tercih İlçe"
                  value={demandDistrict}
                  onChange={(e) => setDemandDistrict(e.target.value)}
                  placeholder="Örn: Çankaya"
                />
              </div>
              <Input
                label="Ek İstekler (AI Semantik Eşleştirme)"
                value={demandExtraNotes}
                maxLength={300}
                showCharCount
                onChange={(e) => setDemandExtraNotes(e.target.value)}
                placeholder="Örn: Metroya yakın, asansörlü, güney cephe"
              />
            </div>
          )}

          <Input
            label="Danışman Notu"
            multiline
            rows={2}
            maxLength={500}
            showCharCount
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            error={errors.notes}
          />
        </div>
      </Modal>

      {/* AI Müşteri-Ev Eşleştirme Sonuçları Modalı (FR-2.10 / UC-2.3) */}
      <Modal
        isOpen={Boolean(matchModalCustomer)}
        onClose={() => setMatchModalCustomer(null)}
        title={
          matchModalCustomer
            ? `AI Uygun Mülk Önerileri — ${matchModalCustomer.full_name}`
            : 'AI Uygun Mülk Önerileri'
        }
        size="lg"
        footer={
          <Button
            variant="outline"
            pill
            onClick={() => setMatchModalCustomer(null)}
          >
            Kapat
          </Button>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {matchLoading && (
            <div
              style={{
                padding: '24px',
                textAlign: 'center',
                color: 'var(--color-text-muted)',
                fontSize: '13.5px',
              }}
            >
              Ofis portföyünüz yapay zekâ ile analiz ediliyor...
            </div>
          )}

          {matchError && (
            <div
              style={{
                padding: '12px',
                borderRadius: '10px',
                backgroundColor: 'var(--color-danger-bg)',
                color: 'var(--color-danger-text)',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              {matchError}
            </div>
          )}

          {!matchLoading && !matchError && !matchHasDemand && matchModalCustomer && (
            <div
              style={{
                padding: '14px',
                borderRadius: '12px',
                backgroundColor: 'var(--color-warning-bg)',
                border: '1px solid var(--color-warning-border)',
                color: 'var(--color-warning-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: '13.5px' }}>
                  Arama Talebi Bilgileri Eksik
                </div>
                <div style={{ fontSize: '12.5px', marginTop: '3px', lineHeight: 1.45 }}>
                  Bu müşteri için bütçe, konum, mülk türü veya oda sayısı gibi
                  talep kriterleri tanımlanmamış. Daha isabetli yapay zekâ
                  eşleştirmesi için talep bilgilerini tamamlayınız.
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                pill
                leftIcon={<Edit3 size={14} />}
                onClick={() => {
                  const target = matchModalCustomer;
                  setMatchModalCustomer(null);
                  openEditCustomer(target);
                }}
              >
                Talep Bilgilerini Tamamla
              </Button>
            </div>
          )}

          {!matchLoading && !matchError && matchItems.length === 0 && (
            <div
              style={{
                padding: '20px',
                textAlign: 'center',
                color: 'var(--color-text-muted)',
                fontSize: '13.5px',
              }}
            >
              Ofis portföyünüzde bu müşterinin kriterlerine uygun aktif ilan
              bulunamadı.
            </div>
          )}

          {!matchLoading &&
            matchItems.map((m) => {
              const p = m.property;
              const thumb = getPropertyGallery(p)[0];
              return (
                <Card
                  key={p.id}
                  padding="sm"
                  style={{ cursor: onSelectProperty ? 'pointer' : 'default' }}
                  onClick={() => {
                    if (onSelectProperty) {
                      setMatchModalCustomer(null);
                      onSelectProperty(p);
                    }
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      gap: '12px',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <img
                      src={thumb}
                      alt={p.title}
                      style={{
                        width: '92px',
                        height: '72px',
                        borderRadius: '10px',
                        objectFit: 'cover',
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          style={{
                            fontWeight: 800,
                            fontSize: '15px',
                            color: 'var(--color-primary)',
                          }}
                        >
                          {formatPriceTL(p.price)}
                        </span>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '3px 9px',
                            borderRadius: '999px',
                            backgroundColor: 'rgba(124, 58, 237, 0.12)',
                            color: 'var(--color-ai-accent, #7c3aed)',
                            fontSize: '11.5px',
                            fontWeight: 800,
                          }}
                        >
                          <Sparkles size={11} />%{m.score} Uyum
                        </span>
                      </div>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: '13.5px',
                          marginTop: '3px',
                        }}
                      >
                        {p.title}
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: 'var(--color-text-muted)',
                          marginTop: '3px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                        >
                          <MapPin size={12} color="var(--color-primary)" />
                          {p.district} / {p.city}
                        </span>
                        <span>
                          {formatListingTypeLabel(p.listing_type)}{' '}
                          {formatPropertyTypeLabel(p.property_type)} •{' '}
                          {p.room_count} • {p.gross_sqm} m²
                        </span>
                      </div>
                      {m.reasons.length > 0 && (
                        <div
                          style={{
                            display: 'flex',
                            gap: '5px',
                            flexWrap: 'wrap',
                            marginTop: '6px',
                          }}
                        >
                          {m.reasons.map((r) => (
                            <Badge key={r} variant="neutral">
                              {r}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    {onSelectProperty && (
                      <ExternalLink
                        size={16}
                        color="var(--color-text-muted)"
                      />
                    )}
                  </div>
                </Card>
              );
            })}
        </div>
      </Modal>

      {/* Müşteri Detay Modalı (FR-2.8 / UC-5.5) */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={
          detailCustomer
            ? `Müşteri Detayı — ${detailCustomer.full_name}`
            : 'Müşteri Detayı'
        }
        size="lg"
        footer={
          <Button
            variant="outline"
            pill
            onClick={() => setDetailModalOpen(false)}
          >
            Kapat
          </Button>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {detailLoading && (
            <div
              style={{
                padding: '24px',
                textAlign: 'center',
                color: 'var(--color-text-muted)',
                fontSize: '13.5px',
              }}
            >
              Müşteri bilgileri yükleniyor...
            </div>
          )}

          {detailError && (
            <div
              style={{
                padding: '12px',
                borderRadius: '10px',
                backgroundColor: 'var(--color-danger-bg)',
                color: 'var(--color-danger-text)',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              {detailError}
            </div>
          )}

          {!detailLoading && !detailError && detailCustomer && (
            <>
              {/* Temel Bilgiler */}
              <div
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--color-bg-surface-alt)',
                  border: '1px solid var(--color-border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <Avatar name={detailCustomer.full_name} size="md" />
                  <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                    <div style={{ fontWeight: 800, fontSize: '16px' }}>
                      {detailCustomer.full_name}
                    </div>
                    <div
                      style={{
                        marginTop: '5px',
                        display: 'flex',
                        gap: '6px',
                        flexWrap: 'wrap',
                      }}
                    >
                      {(detailCustomer.customer_types &&
                      detailCustomer.customer_types.length > 0
                        ? detailCustomer.customer_types
                        : [detailCustomer.customer_type]
                      ).map((t) => (
                        <Badge key={t} variant={getCustomerTypeBadgeVariant(t)}>
                          {formatCustomerTypeLabel(t)}
                        </Badge>
                      ))}
                      {detailCustomer.property_count > 0 && (
                        <Badge
                          variant="neutral"
                          icon={<Building2 size={11} />}
                        >
                          {detailCustomer.property_count} Mülk
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns:
                      'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
                    gap: '8px',
                    fontSize: '13px',
                    color: 'var(--color-text-body)',
                  }}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Phone size={13} color="var(--color-primary)" />
                    <span>{detailCustomer.mobile_phone}</span>
                  </div>
                  {detailCustomer.email && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <Mail size={13} color="var(--color-text-muted)" />
                      <span style={{ wordBreak: 'break-all' }}>
                        {detailCustomer.email}
                      </span>
                    </div>
                  )}
                  {detailCustomer.tc_identity_no && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <ShieldCheck size={13} color="var(--color-whatsapp)" />
                      <span>
                        T.C. Kimlik:{' '}
                        {detailCustomer.tc_identity_masked ||
                          (detailCustomer.tc_identity_no.length === 11
                            ? `${detailCustomer.tc_identity_no.slice(0, 3)}******${detailCustomer.tc_identity_no.slice(-2)}`
                            : detailCustomer.tc_identity_no)}
                      </span>
                    </div>
                  )}
                </div>

                {detailCustomer.notes && (
                  <div
                    style={{
                      fontSize: '12.5px',
                      color: 'var(--color-text-muted)',
                      borderTop: '1px solid var(--color-border-subtle)',
                      paddingTop: '8px',
                    }}
                  >
                    <strong>Danışman Notu:</strong> {detailCustomer.notes}
                  </div>
                )}
              </div>

              {/* Kayıtlı Arama Talebi Bilgileri (UC-2.2) */}
              {(() => {
                const d = detailCustomer.demand;
                if (!d) return null;
                const hasAnyDemand = Boolean(
                  d.property_type ||
                    d.room_count ||
                    d.min_budget ||
                    d.max_budget ||
                    d.city ||
                    d.district ||
                    d.extra_notes,
                );
                if (!hasAnyDemand) return null;
                const locationText = [d.district, d.city]
                  .filter(Boolean)
                  .join(' / ');
                const budgetText =
                  d.min_budget && d.max_budget
                    ? `${formatPriceTL(d.min_budget)} – ${formatPriceTL(d.max_budget)}`
                    : d.min_budget
                      ? `En az ${formatPriceTL(d.min_budget)}`
                      : d.max_budget
                        ? `En fazla ${formatPriceTL(d.max_budget)}`
                        : '';
                return (
                  <div
                    style={{
                      padding: '14px',
                      borderRadius: '12px',
                      backgroundColor: 'var(--color-bg-surface-alt)',
                      border: '1px solid var(--color-border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontWeight: 700,
                        fontSize: '14px',
                        color: 'var(--color-ai-accent, #7c3aed)',
                      }}
                    >
                      <Sparkles size={15} />
                      <span>Kayıtlı Arama Talebi</span>
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns:
                          'repeat(auto-fit, minmax(min(100%, 170px), 1fr))',
                        gap: '8px',
                        fontSize: '12.5px',
                        color: 'var(--color-text-body)',
                      }}
                    >
                      {d.property_type && (
                        <div>
                          <span style={{ color: 'var(--color-text-muted)' }}>
                            Mülk Türü:{' '}
                          </span>
                          <strong>
                            {formatPropertyTypeLabel(d.property_type)}
                          </strong>
                        </div>
                      )}
                      {d.room_count && (
                        <div>
                          <span style={{ color: 'var(--color-text-muted)' }}>
                            Oda Sayısı:{' '}
                          </span>
                          <strong>{d.room_count}</strong>
                        </div>
                      )}
                      {budgetText && (
                        <div>
                          <span style={{ color: 'var(--color-text-muted)' }}>
                            Bütçe Aralığı:{' '}
                          </span>
                          <strong>{budgetText}</strong>
                        </div>
                      )}
                      {locationText && (
                        <div>
                          <span style={{ color: 'var(--color-text-muted)' }}>
                            Tercih Konum:{' '}
                          </span>
                          <strong>{locationText}</strong>
                        </div>
                      )}
                    </div>
                    {d.extra_notes && (
                      <div
                        style={{
                          fontSize: '12.5px',
                          color: 'var(--color-text-muted)',
                          borderTop: '1px solid var(--color-border-subtle)',
                          paddingTop: '8px',
                        }}
                      >
                        <strong>Talep Notları:</strong> {d.extra_notes}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Sahip Olduğu İlanlar (owned_properties) */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: 700,
                    fontSize: '14px',
                    marginBottom: '8px',
                  }}
                >
                  <Building2 size={15} color="var(--color-primary)" />
                  <span>
                    Kayıtlı Mülkler ({detailCustomer.owned_properties.length})
                  </span>
                </div>
                {detailCustomer.owned_properties.length === 0 ? (
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--color-bg-surface-alt)',
                      fontSize: '12.5px',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    Bu müşteriye bağlı mülk kaydı bulunmuyor.
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    {detailCustomer.owned_properties.map((p) => (
                      <Card
                        key={p.id}
                        padding="sm"
                        style={{
                          cursor: onSelectProperty ? 'pointer' : 'default',
                        }}
                        onClick={() => {
                          if (onSelectProperty) {
                            setDetailModalOpen(false);
                            onSelectProperty(
                              toPropertyRecord(p, detailCustomer, agencyId),
                            );
                          }
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                flexWrap: 'wrap',
                              }}
                            >
                              <span
                                style={{ fontWeight: 700, fontSize: '13.5px' }}
                              >
                                {p.title}
                              </span>
                              <Badge variant="neutral">
                                {formatPropertyStatusLabel(p.status)}
                              </Badge>
                            </div>
                            <div
                              style={{
                                fontSize: '12px',
                                color: 'var(--color-text-muted)',
                                marginTop: '3px',
                              }}
                            >
                              {p.district} / {p.city} •{' '}
                              {formatListingTypeLabel(p.listing_type)}{' '}
                              {formatPropertyTypeLabel(p.property_type)} •{' '}
                              {p.room_count} • {p.gross_sqm} m²
                            </div>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                            }}
                          >
                            <span
                              style={{
                                fontWeight: 800,
                                fontSize: '14px',
                                color: 'var(--color-primary)',
                              }}
                            >
                              {formatPriceTL(p.price)}
                            </span>
                            {onSelectProperty && (
                              <ExternalLink
                                size={14}
                                color="var(--color-text-muted)"
                              />
                            )}
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              {/* Randevular ve Görüşme Notları (yalnızca satıcı/kiralayan olup randevusu 0 olanlarda gizlenir) */}
              {!(
                detailCustomer.appointments.length === 0 &&
                (detailCustomer.customer_types && detailCustomer.customer_types.length > 0
                  ? detailCustomer.customer_types
                  : [detailCustomer.customer_type]
                ).every((t) => t === 'SATICI' || t === 'KIRALAYAN')
              ) && (
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: 700,
                    fontSize: '14px',
                    marginBottom: '8px',
                  }}
                >
                  <Calendar size={15} color="var(--color-primary)" />
                  <span>
                    Randevular ve Görüşme Notları (
                    {detailCustomer.appointments.length})
                  </span>
                </div>
                {detailCustomer.appointments.length === 0 ? (
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--color-bg-surface-alt)',
                      fontSize: '12.5px',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    Bu müşteriye ait randevu kaydı bulunmuyor.
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    {detailCustomer.appointments.map((appt) => (
                      <div
                        key={appt.id}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--color-bg-surface-alt)',
                          border: '1px solid var(--color-border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span style={{ fontWeight: 700, fontSize: '13px' }}>
                            {formatDateTimeTR(appt.start_time)}
                          </span>
                          <Badge
                            variant={
                              appt.status === 'TAMAMLANDI'
                                ? 'verified'
                                : appt.status === 'ONAY_BEKLIYOR'
                                  ? 'warning'
                                  : appt.status === 'AKTIF'
                                    ? 'primary'
                                    : 'neutral'
                            }
                          >
                            {formatAppointmentStatusLabel(appt.status)}
                          </Badge>
                        </div>
                        <div
                          style={{
                            fontSize: '12.5px',
                            color: 'var(--color-text-body)',
                          }}
                        >
                          {appt.property_title ||
                            formatAppointmentPurposeLabel(appt.purpose)}{' '}
                          •{' '}
                          <span style={{ color: 'var(--color-text-muted)' }}>
                            {formatAppointmentTypeLabel(appt.appointment_type)}
                          </span>
                        </div>
                        {appt.meeting_notes && (
                          <div
                            style={{
                              fontSize: '12px',
                              color: 'var(--color-text-muted)',
                              marginTop: '2px',
                              paddingTop: '4px',
                              borderTop: '1px dashed var(--color-border-subtle)',
                            }}
                          >
                            <strong>Görüşme Notu:</strong> {appt.meeting_notes}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              )}
            </>
          )}
        </div>
      </Modal>
    </PageContainer>
  );
}

export default CustomersPage;
