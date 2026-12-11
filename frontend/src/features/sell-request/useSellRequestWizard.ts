import { useEffect, useMemo, useState } from 'react';
import { createAgencySellRequest, fetchAgencies } from '../../api/agencies';
import { verifyTcIdentity } from '../../api/engagement';
import {
  fetchDistricts,
  fetchNeighborhoods,
  fetchProvinces,
} from '../../api/locations';
import type {
  AgencyRecord,
  ListingType,
  LocationOption,
  PropertyType,
  UserSession,
} from '../../types';
import { normalizeTurkish } from '../../utils/formatters';
import { isValidTcIdentityNo } from '../../utils/validation';

export const SELL_REQUEST_STEPS = [
  { step: 1, title: '1. Emlak Ofisi Seçimi' },
  { step: 2, title: '2. İşlem & Gayrimenkul Türü' },
  { step: 3, title: '3. Konum & Teknik Özellikler' },
  { step: 4, title: '4. Kimlik, İletişim & Onay' },
];

export function useSellRequestWizard(
  session: UserSession,
  onSuccess: (msg: string) => void,
) {
  const [step, setStep] = useState(1);
  const [agencies, setAgencies] = useState<AgencyRecord[]>([]);
  const [selectedAgencyId, setSelectedAgencyId] = useState<number>(1);

  const [agencySearch, setAgencySearch] = useState('');
  const [agencyCityFilter, setAgencyCityFilter] = useState('');
  const [agencySortBy, setAgencySortBy] = useState<'default' | 'rating_desc'>(
    'default',
  );
  const [inspectAgencyModal, setInspectAgencyModal] =
    useState<AgencyRecord | null>(null);

  const [listingType, setListingType] = useState<ListingType>('SATILIK');
  const [propertyType, setPropertyType] = useState<PropertyType>('DAIRE');
  const [roomCount, setRoomCount] = useState('3+1');

  const [city, setCity] = useState('Ankara');
  const [district, setDistrict] = useState('Çankaya');
  const [neighborhood, setNeighborhood] = useState('Ayrancı Mah.');
  const [addressDetail, setAddressDetail] = useState('');
  const [grossSqm, setGrossSqm] = useState('135');
  const [expectedPrice, setExpectedPrice] = useState('5450000');

  const nameParts =
    session.role !== 'VISITOR' ? session.full_name.split(' ') : [];
  const [firstName, setFirstName] = useState(nameParts[0] ?? '');
  const [lastName, setLastName] = useState(
    nameParts.slice(1).join(' ') || '',
  );
  const [tcIdentityNo, setTcIdentityNo] = useState('');
  const [tcVerifyMsg, setTcVerifyMsg] = useState<string | null>(null);
  const [tcVerified, setTcVerified] = useState(false);
  const [phone, setPhone] = useState(
    session.role !== 'VISITOR' ? session.phone : '',
  );
  const [email, setEmail] = useState(
    session.role !== 'VISITOR' ? session.email : '',
  );
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [provinces, setProvinces] = useState<LocationOption[]>([]);
  const [districts, setDistricts] = useState<LocationOption[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<LocationOption[]>([]);

  useEffect(() => {
    void fetchAgencies()
      .then((res) => {
        setAgencies(res.agencies);
        if (res.agencies[0]) setSelectedAgencyId(res.agencies[0].id);
      })
      .catch(() => {});
    void fetchProvinces()
      .then((res) => setProvinces(res.provinces))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const found = provinces.find((p) => p.name === city);
    if (!found) return;
    void fetchDistricts(found.id)
      .then((res) => setDistricts(res.districts))
      .catch(() => {});
  }, [city, provinces]);

  useEffect(() => {
    const found = districts.find((d) => d.name === district);
    if (!found) return;
    void fetchNeighborhoods(found.id)
      .then((res) => setNeighborhoods(res.neighborhoods))
      .catch(() => {});
  }, [district, districts]);

  const filteredAgencies = useMemo(() => {
    const q = normalizeTurkish(agencySearch.trim());
    const list = agencies.filter((ag) => {
      if (agencyCityFilter && ag.city !== agencyCityFilter) return false;
      if (q) {
        const hay = normalizeTurkish(
          `${ag.name} ${ag.authorized_person} ${ag.city} ${ag.district} ${ag.ttbs_document_no}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (agencySortBy === 'rating_desc') {
      return [...list].sort((a, b) => {
        const rA = a.review_stats?.average ?? 0;
        const rB = b.review_stats?.average ?? 0;
        if (rB !== rA) return rB - rA;
        return (b.review_stats?.count ?? 0) - (a.review_stats?.count ?? 0);
      });
    }
    return list;
  }, [agencies, agencySearch, agencyCityFilter, agencySortBy]);

  const selectedAgency =
    agencies.find((a) => a.id === selectedAgencyId) ?? agencies[0];

  const handleVerifyTc = async () => {
    setError(null);
    setTcVerifyMsg(null);
    if (!isValidTcIdentityNo(tcIdentityNo)) {
      setTcVerified(false);
      setTcVerifyMsg('Geçerli bir 11 haneli T.C. Kimlik Numarası giriniz.');
      return;
    }
    try {
      const res = await verifyTcIdentity(tcIdentityNo);
      setTcVerified(res.is_valid);
      setTcVerifyMsg(res.message);
    } catch {
      setTcVerified(false);
    }
  };

  const handleSubmit = async () => {
    if (!firstName.trim() || !lastName.trim() || !phone.trim()) {
      setError(
        'Lütfen ad, soyad ve cep telefonu bilgilerinizi eksiksiz giriniz.',
      );
      return;
    }
    if (!isValidTcIdentityNo(tcIdentityNo)) {
      setError(
        'İlan/satış başvurusu için geçerli 11 haneli T.C. Kimlik Numarası girilmesi zorunludur.',
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await createAgencySellRequest(selectedAgencyId, {
        owner_first_name: firstName.trim(),
        owner_last_name: lastName.trim(),
        mobile_phone: phone.trim(),
        email: email.trim() || undefined,
        tc_identity_no: tcIdentityNo.trim(),
        listing_type: listingType,
        property_type: propertyType,
        room_count: roomCount,
        gross_sqm: Number(grossSqm) || 120,
        expected_price: Number(expectedPrice) || 1000000,
        city,
        district,
        neighborhood,
        address_detail: addressDetail.trim() || undefined,
        property_notes: notes.trim() || undefined,
      });
      onSuccess(
        `${res.message} (Takip No: ${res.sell_request.reference_no})`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Başvuru gönderilemedi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return {
    step,
    setStep,
    selectedAgencyId,
    setSelectedAgencyId,
    agencySearch,
    setAgencySearch,
    agencyCityFilter,
    setAgencyCityFilter,
    agencySortBy,
    setAgencySortBy,
    inspectAgencyModal,
    setInspectAgencyModal,
    listingType,
    setListingType,
    propertyType,
    setPropertyType,
    roomCount,
    setRoomCount,
    city,
    setCity,
    district,
    setDistrict,
    neighborhood,
    setNeighborhood,
    addressDetail,
    setAddressDetail,
    grossSqm,
    setGrossSqm,
    expectedPrice,
    setExpectedPrice,
    firstName,
    setFirstName,
    lastName,
    setLastName,
    tcIdentityNo,
    setTcIdentityNo,
    tcVerifyMsg,
    setTcVerifyMsg,
    tcVerified,
    setTcVerified,
    phone,
    setPhone,
    email,
    setEmail,
    notes,
    setNotes,
    submitting,
    error,
    provinces,
    districts,
    neighborhoods,
    filteredAgencies,
    selectedAgency,
    handleVerifyTc,
    handleSubmit,
  };
}
