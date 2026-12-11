import React from 'react';
import { Button, Modal } from '../../components/core';
import type { AgencyAdvisor } from '../../lib/advisors';
import type {
  CustomerRecord,
  HeatingType,
  ListingType,
  LocationOption,
  PropertyStatus,
  PropertyType,
} from '../../types';
import { LocationFeaturesSection } from './LocationFeaturesSection';
import { MediaUploadSection } from './MediaUploadSection';
import { OwnerAdvisorSection } from './OwnerAdvisorSection';
import { TechnicalSpecsSection } from './TechnicalSpecsSection';

export interface PropertyFormModalProps {
  isOpen: boolean;
  editingId: number | null;
  saving: boolean;
  ownerId: number;
  ownerTc: string;
  title: string;
  advisorName: string;
  isPortfolioManager: boolean;
  sessionFullName: string;
  advisors: AgencyAdvisor[];
  customers: CustomerRecord[];
  eligibleOwnersCount: number;
  ownerOptions: { value: string; label: string }[];
  listingType: ListingType;
  propertyType: PropertyType;
  roomCount: string;
  price: string;
  status: PropertyStatus;
  grossSqm: string;
  netSqm: string;
  floorNumber: string;
  buildingFloors: string;
  buildingAge: string;
  bathroomCount: string;
  isCreditEligible: string;
  isFurnished: string;
  deedStatus: string;
  usageStatus: string;
  heatingType: HeatingType;
  city: string;
  district: string;
  neighborhood: string;
  provinces: LocationOption[];
  districts: LocationOption[];
  neighborhoods: LocationOption[];
  selectedFeatures: string[];
  addressDetail: string;
  latitude: string;
  longitude: string;
  description: string;
  imageUrl: string;
  extraImagesText: string;
  uploadError: string | null;
  errors: Record<string, string>;
  onClose: () => void;
  onSaveDraft: () => void;
  onSavePublish: () => void;
  onOwnerChange: (ownerId: number, tc: string) => void;
  onOwnerTcChange: (v: string) => void;
  onAdvisorNameChange: (v: string) => void;
  onTitleChange: (v: string) => void;
  onOpenQuickCustomer: () => void;
  onListingTypeChange: (v: ListingType) => void;
  onPropertyTypeChange: (v: PropertyType) => void;
  onRoomCountChange: (v: string) => void;
  onPriceChange: (v: string) => void;
  onStatusChange: (v: PropertyStatus) => void;
  onGrossSqmChange: (v: string) => void;
  onNetSqmChange: (v: string) => void;
  onFloorNumberChange: (v: string) => void;
  onBuildingFloorsChange: (v: string) => void;
  onBuildingAgeChange: (v: string) => void;
  onBathroomCountChange: (v: string) => void;
  onIsCreditEligibleChange: (v: string) => void;
  onIsFurnishedChange: (v: string) => void;
  onDeedStatusChange: (v: string) => void;
  onUsageStatusChange: (v: string) => void;
  onClearFeaturesForLand: () => void;
  onHeatingTypeChange: (v: HeatingType) => void;
  onCityChange: (v: string) => void;
  onDistrictChange: (v: string) => void;
  onNeighborhoodChange: (v: string) => void;
  onToggleFeature: (feat: string) => void;
  onAddressDetailChange: (v: string) => void;
  onLatitudeChange: (v: string) => void;
  onLongitudeChange: (v: string) => void;
  onDescriptionChange: (v: string) => void;
  onImageUrlChange: (v: string) => void;
  onExtraImagesTextChange: (v: string | ((prev: string) => string)) => void;
  onUploadErrorChange: (v: string | null) => void;
  onNotify: (msg: string) => void;
}

export function PropertyFormModal(props: PropertyFormModalProps) {
  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      title={
        props.editingId
          ? 'Gayrimenkul İlanını Düzenle'
          : 'Yeni Gayrimenkul İlanı Ekle'
      }
      size="xl"
      footer={
        <>
          <Button variant="outline" pill onClick={props.onClose}>
            Vazgeç
          </Button>
          <Button
            variant="outline-primary"
            pill
            disabled={props.saving}
            onClick={props.onSaveDraft}
          >
            Taslak Olarak Kaydet
          </Button>
          <Button
            variant="primary"
            pill
            disabled={props.saving}
            onClick={props.onSavePublish}
          >
            {props.saving ? 'Kaydediliyor...' : 'Kaydet ve Yayınla'}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <OwnerAdvisorSection
          ownerId={props.ownerId}
          ownerTc={props.ownerTc}
          title={props.title}
          advisorName={props.advisorName}
          isPortfolioManager={props.isPortfolioManager}
          sessionFullName={props.sessionFullName}
          advisors={props.advisors}
          customers={props.customers}
          eligibleOwnersCount={props.eligibleOwnersCount}
          ownerOptions={props.ownerOptions}
          errors={props.errors}
          onOwnerChange={props.onOwnerChange}
          onOwnerTcChange={props.onOwnerTcChange}
          onAdvisorNameChange={props.onAdvisorNameChange}
          onTitleChange={props.onTitleChange}
          onOpenQuickCustomer={props.onOpenQuickCustomer}
        />

        <TechnicalSpecsSection
          editingId={props.editingId}
          listingType={props.listingType}
          propertyType={props.propertyType}
          roomCount={props.roomCount}
          price={props.price}
          status={props.status}
          grossSqm={props.grossSqm}
          netSqm={props.netSqm}
          floorNumber={props.floorNumber}
          buildingFloors={props.buildingFloors}
          buildingAge={props.buildingAge}
          bathroomCount={props.bathroomCount}
          isCreditEligible={props.isCreditEligible}
          isFurnished={props.isFurnished}
          deedStatus={props.deedStatus}
          usageStatus={props.usageStatus}
          errors={props.errors}
          onListingTypeChange={props.onListingTypeChange}
          onPropertyTypeChange={props.onPropertyTypeChange}
          onRoomCountChange={props.onRoomCountChange}
          onPriceChange={props.onPriceChange}
          onStatusChange={props.onStatusChange}
          onGrossSqmChange={props.onGrossSqmChange}
          onNetSqmChange={props.onNetSqmChange}
          onFloorNumberChange={props.onFloorNumberChange}
          onBuildingFloorsChange={props.onBuildingFloorsChange}
          onBuildingAgeChange={props.onBuildingAgeChange}
          onBathroomCountChange={props.onBathroomCountChange}
          onIsCreditEligibleChange={props.onIsCreditEligibleChange}
          onIsFurnishedChange={props.onIsFurnishedChange}
          onDeedStatusChange={props.onDeedStatusChange}
          onUsageStatusChange={props.onUsageStatusChange}
          onClearFeaturesForLand={props.onClearFeaturesForLand}
        />

        <LocationFeaturesSection
          modalOpen={props.isOpen}
          propertyType={props.propertyType}
          heatingType={props.heatingType}
          city={props.city}
          district={props.district}
          neighborhood={props.neighborhood}
          provinces={props.provinces}
          districts={props.districts}
          neighborhoods={props.neighborhoods}
          selectedFeatures={props.selectedFeatures}
          addressDetail={props.addressDetail}
          latitude={props.latitude}
          longitude={props.longitude}
          description={props.description}
          errors={props.errors}
          onHeatingTypeChange={props.onHeatingTypeChange}
          onCityChange={props.onCityChange}
          onDistrictChange={props.onDistrictChange}
          onNeighborhoodChange={props.onNeighborhoodChange}
          onToggleFeature={props.onToggleFeature}
          onAddressDetailChange={props.onAddressDetailChange}
          onLatitudeChange={props.onLatitudeChange}
          onLongitudeChange={props.onLongitudeChange}
          onDescriptionChange={props.onDescriptionChange}
          onNotify={props.onNotify}
        />

        <MediaUploadSection
          imageUrl={props.imageUrl}
          extraImagesText={props.extraImagesText}
          uploadError={props.uploadError}
          imagesError={props.errors.images}
          onImageUrlChange={props.onImageUrlChange}
          onExtraImagesTextChange={props.onExtraImagesTextChange}
          onUploadErrorChange={props.onUploadErrorChange}
          onNotify={props.onNotify}
        />
      </div>
    </Modal>
  );
}
