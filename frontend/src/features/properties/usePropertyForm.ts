import { useMemo, useState } from 'react';
import { ApiError } from '../../api/client';
import { createProperty, updatePropertyById } from '../../api/properties';
import type { AgencyAdvisor } from '../../lib/advisors';
import type {
  AgencySellRequestSummary,
  CustomerRecord,
  HeatingType,
  ListingType,
  PropertyRecord,
  PropertyStatus,
  PropertyType,
  UserSession,
} from '../../types';
import { propertySchema, zodErrorsToMap } from '../../utils/validation';
import { ALL_SELECTABLE_FEATURES } from './propertyFormConstants';
import {
  applySellRequestToFormValues,
  buildPropertyPayload,
  createDefaultFormValues,
  mapPropertyToFormValues,
  type PropertyFormValues,
} from './propertyFormPayload';
import type { StatusConfirmState } from './usePropertiesPortfolio';

interface UsePropertyFormParams {
  agencyId: number;
  session: UserSession;
  advisors: AgencyAdvisor[];
  isPortfolioManager: boolean;
  customers: CustomerRecord[];
  eligibleOwners: CustomerRecord[];
  setStatusConfirm: (s: StatusConfirmState | null) => void;
  onSaved: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function usePropertyForm({
  agencyId,
  session,
  advisors,
  isPortfolioManager,
  customers,
  eligibleOwners,
  setStatusConfirm,
  onSaved,
  onNotify,
}: UsePropertyFormParams) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [originalEditingStatus, setOriginalEditingStatus] =
    useState<PropertyStatus | null>(null);

  const [ownerId, setOwnerId] = useState<number>(0);
  const [ownerTc, setOwnerTc] = useState('');
  const [title, setTitle] = useState('');
  const [listingType, setListingType] = useState<ListingType>('SATILIK');
  const [propertyType, setPropertyType] = useState<PropertyType>('DAIRE');
  const [price, setPrice] = useState('5400000');
  const [grossSqm, setGrossSqm] = useState('135');
  const [netSqm, setNetSqm] = useState('120');
  const [roomCount, setRoomCount] = useState('3+1');
  const [floorNumber, setFloorNumber] = useState('3');
  const [buildingFloors, setBuildingFloors] = useState('6');
  const [buildingAge, setBuildingAge] = useState('3');
  const [bathroomCount, setBathroomCount] = useState('1');
  const [isCreditEligible, setIsCreditEligible] = useState('true');
  const [isFurnished, setIsFurnished] = useState('false');
  const [deedStatus, setDeedStatus] = useState('Kat Mülkiyetli');
  const [usageStatus, setUsageStatus] = useState('Boş / Hemen Teslim');
  const [advisorName, setAdvisorName] = useState(
    session.full_name || 'Selim Karahan',
  );
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(
    ALL_SELECTABLE_FEATURES.slice(0, 10),
  );
  const [heatingType, setHeatingType] =
    useState<HeatingType>('DOGALGAZ_KOMBI');
  const [city, setCity] = useState('Ankara');
  const [district, setDistrict] = useState('Çankaya');
  const [neighborhood, setNeighborhood] = useState('Kızılırmak Mah.');
  const [addressDetail, setAddressDetail] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<PropertyStatus>('AKTIF');
  const [imageUrl, setImageUrl] = useState('');
  const [extraImagesText, setExtraImagesText] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const ownerOptions = useMemo(() => {
    const list = [...eligibleOwners];
    if (editingId && ownerId && !list.some((c) => c.id === ownerId)) {
      const existing = customers.find((c) => c.id === ownerId);
      if (existing) list.unshift(existing);
    }
    return list.map((c) => ({
      value: String(c.id),
      label: `${c.full_name} (${c.mobile_phone})`,
    }));
  }, [eligibleOwners, customers, editingId, ownerId]);

  const toggleFeature = (feat: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat],
    );
  };

  const applyFormValues = (v: PropertyFormValues) => {
    setOwnerId(v.ownerId);
    setOwnerTc(v.ownerTc);
    setTitle(v.title);
    setListingType(v.listingType);
    setPropertyType(v.propertyType);
    setPrice(v.price);
    setGrossSqm(v.grossSqm);
    setNetSqm(v.netSqm);
    setRoomCount(v.roomCount);
    setFloorNumber(v.floorNumber);
    setBuildingFloors(v.buildingFloors);
    setBuildingAge(v.buildingAge);
    setBathroomCount(v.bathroomCount);
    setIsCreditEligible(v.isCreditEligible);
    setIsFurnished(v.isFurnished);
    setDeedStatus(v.deedStatus);
    setUsageStatus(v.usageStatus);
    setAdvisorName(v.advisorName);
    setSelectedFeatures(v.selectedFeatures);
    setHeatingType(v.heatingType);
    setCity(v.city);
    setDistrict(v.district);
    setNeighborhood(v.neighborhood);
    setAddressDetail(v.addressDetail);
    setDescription(v.description);
    setStatus(v.status);
    setImageUrl(v.imageUrl);
    setExtraImagesText(v.extraImagesText);
    setLatitude(v.latitude);
    setLongitude(v.longitude);
  };

  const openCreateModal = () => {
    const defaults = createDefaultFormValues(
      agencyId,
      eligibleOwners[0],
      isPortfolioManager,
      advisors,
      session.full_name,
    );
    setEditingId(null);
    setOriginalEditingStatus(null);
    applyFormValues(defaults);
    setErrors({});
    setUploadError(null);
    setModalOpen(true);
  };

  const openCreateFromSellRequest = (req: AgencySellRequestSummary) => {
    const defaults = createDefaultFormValues(
      agencyId,
      eligibleOwners[0],
      isPortfolioManager,
      advisors,
      session.full_name,
    );
    setEditingId(null);
    setOriginalEditingStatus(null);
    applyFormValues(applySellRequestToFormValues(defaults, req));
    setErrors({});
    setUploadError(null);
    setModalOpen(true);
  };

  const openEditModal = (p: PropertyRecord) => {
    setEditingId(p.id);
    setOriginalEditingStatus(p.status);
    applyFormValues(mapPropertyToFormValues(agencyId, p));
    setErrors({});
    setUploadError(null);
    setModalOpen(true);
  };

  const executeSaveProperty = async (targetStatus: PropertyStatus) => {
    setErrors({});
    const { payload, validationTarget } = buildPropertyPayload(
      {
        agencyId,
        ownerId,
        ownerTc,
        title,
        listingType,
        propertyType,
        price,
        grossSqm,
        netSqm,
        roomCount,
        floorNumber,
        buildingFloors,
        buildingAge,
        bathroomCount,
        isCreditEligible,
        isFurnished,
        deedStatus,
        usageStatus,
        advisorName,
        selectedFeatures,
        heatingType,
        city,
        district,
        neighborhood,
        addressDetail,
        description,
        status: targetStatus,
        imageUrl,
        extraImagesText,
        latitude,
        longitude,
      },
      targetStatus,
    );

    const parsed = propertySchema.safeParse(validationTarget);
    if (!parsed.success) {
      const errMap = zodErrorsToMap(parsed.error);
      setErrors(errMap);
      onNotify(
        Object.values(errMap)[0] || 'Lütfen form alanlarını kontrol ediniz.',
      );
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const res = await updatePropertyById(editingId, payload);
        onNotify(res.message);
      } else {
        const res = await createProperty(payload);
        onNotify(res.message);
      }
      setModalOpen(false);
      await onSaved();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        setErrors(err.fieldErrors);
      }
      onNotify(err instanceof Error ? err.message : 'İlan kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProperty = async (overrideStatus?: PropertyStatus) => {
    const targetStatus = overrideStatus ?? status;
    if (
      (targetStatus === 'SATILDI' || targetStatus === 'KIRALANDI') &&
      originalEditingStatus !== targetStatus
    ) {
      setStatusConfirm({
        mode: 'form',
        propertyTitle: title.trim() || 'Seçili İlan',
        nextStatus: targetStatus,
      });
      return;
    }
    await executeSaveProperty(targetStatus);
  };

  return {
    modalOpen,
    setModalOpen,
    editingId,
    ownerId,
    setOwnerId,
    ownerTc,
    setOwnerTc,
    title,
    setTitle,
    listingType,
    setListingType,
    propertyType,
    setPropertyType,
    price,
    setPrice,
    grossSqm,
    setGrossSqm,
    netSqm,
    setNetSqm,
    roomCount,
    setRoomCount,
    floorNumber,
    setFloorNumber,
    buildingFloors,
    setBuildingFloors,
    buildingAge,
    setBuildingAge,
    bathroomCount,
    setBathroomCount,
    isCreditEligible,
    setIsCreditEligible,
    isFurnished,
    setIsFurnished,
    deedStatus,
    setDeedStatus,
    usageStatus,
    setUsageStatus,
    advisorName,
    setAdvisorName,
    selectedFeatures,
    setSelectedFeatures,
    toggleFeature,
    heatingType,
    setHeatingType,
    city,
    setCity,
    district,
    setDistrict,
    neighborhood,
    setNeighborhood,
    addressDetail,
    setAddressDetail,
    description,
    setDescription,
    status,
    setStatus,
    imageUrl,
    setImageUrl,
    extraImagesText,
    setExtraImagesText,
    latitude,
    setLatitude,
    longitude,
    setLongitude,
    errors,
    uploadError,
    setUploadError,
    saving,
    ownerOptions,
    openCreateModal,
    openCreateFromSellRequest,
    openEditModal,
    executeSaveProperty,
    handleSaveProperty,
  };
}
