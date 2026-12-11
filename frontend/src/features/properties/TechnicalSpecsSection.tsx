import React from 'react';
import { Input, Select } from '../../components/core';
import type { ListingType, PropertyStatus, PropertyType } from '../../types';
import { formatDigitsOnly } from '../../utils/formatters';
import { getAllowedStatusOptions } from './propertyFormConstants';

export interface TechnicalSpecsSectionProps {
  editingId: number | null;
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
  errors: Record<string, string>;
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
}

export function TechnicalSpecsSection({
  editingId,
  listingType,
  propertyType,
  roomCount,
  price,
  status,
  grossSqm,
  netSqm,
  floorNumber,
  buildingFloors,
  buildingAge,
  bathroomCount,
  isCreditEligible,
  isFurnished,
  deedStatus,
  usageStatus,
  errors,
  onListingTypeChange,
  onPropertyTypeChange,
  onRoomCountChange,
  onPriceChange,
  onStatusChange,
  onGrossSqmChange,
  onNetSqmChange,
  onFloorNumberChange,
  onBuildingFloorsChange,
  onBuildingAgeChange,
  onBathroomCountChange,
  onIsCreditEligibleChange,
  onIsFurnishedChange,
  onDeedStatusChange,
  onUsageStatusChange,
  onClearFeaturesForLand,
}: TechnicalSpecsSectionProps) {
  return (
    <>
      {/* 2. Temel İşlem & Fiyat & Oda */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 120px), 1fr))',
          gap: '10px',
        }}
      >
        <Select
          label="İşlem Türü"
          value={listingType}
          onChange={(v) => {
            const nextLt = v as ListingType;
            onListingTypeChange(nextLt);
            if (nextLt === 'SATILIK' && status === 'KIRALANDI') {
              onStatusChange('AKTIF');
            } else if (nextLt === 'KIRALIK' && status === 'SATILDI') {
              onStatusChange('AKTIF');
            }
          }}
          options={[
            { value: 'SATILIK', label: 'Satılık' },
            { value: 'KIRALIK', label: 'Kiralık' },
          ]}
        />
        <Select
          label="Emlak Türü"
          value={propertyType}
          onChange={(v) => {
            const nextType = v as PropertyType;
            onPropertyTypeChange(nextType);
            if (nextType === 'ARSA') {
              onRoomCountChange('-');
              onBathroomCountChange('0');
              onFloorNumberChange('0');
              onBuildingFloorsChange('0');
              onClearFeaturesForLand();
            } else if (roomCount === '-') {
              onRoomCountChange('3+1');
            }
          }}
          options={[
            { value: 'DAIRE', label: 'Daire' },
            { value: 'MUSTAKIL', label: 'Müstakil Ev' },
            { value: 'VILLA', label: 'Villa' },
            { value: 'ISYERI', label: 'İşyeri' },
            { value: 'ARSA', label: 'Arsa' },
          ]}
        />
        <Select
          label={
            propertyType === 'ARSA' ? 'Oda Sayısı (Opsiyonel)' : 'Oda Sayısı'
          }
          value={roomCount}
          onChange={onRoomCountChange}
          options={
            propertyType === 'ARSA'
              ? [
                  { value: '-', label: 'Belirtilmedi (-)' },
                  ...['1+0', '1+1', '2+1', '3+1', '4+1', '5+1'].map((r) => ({
                    value: r,
                    label: r,
                  })),
                ]
              : ['1+0', '1+1', '2+1', '3+1', '4+1', '5+1'].map((r) => ({
                  value: r,
                  label: r,
                }))
          }
        />
        <Input
          label="Fiyat (TL)"
          value={price}
          onChange={(e) => onPriceChange(formatDigitsOnly(e.target.value, 11))}
          error={errors.price}
        />
        {editingId && (
          <Select
            label="İlan Durumu"
            value={status}
            onChange={(v) => onStatusChange(v as PropertyStatus)}
            options={getAllowedStatusOptions(listingType)}
            error={errors.status}
          />
        )}
      </div>

      {/* 3. Metrekare, Kat, Bina Yaşı ve Banyo Sayısı */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 90px), 1fr))',
          gap: '10px',
        }}
      >
        <Input
          label="Brüt m²"
          value={grossSqm}
          onChange={(e) => onGrossSqmChange(formatDigitsOnly(e.target.value, 5))}
          error={errors.gross_sqm}
        />
        <Input
          label="Net m²"
          value={netSqm}
          onChange={(e) => onNetSqmChange(formatDigitsOnly(e.target.value, 5))}
          error={errors.net_sqm}
        />
        <Input
          label="Bulunduğu Kat (-3 ve üstü)"
          type="number"
          min={-3}
          max={99}
          value={floorNumber}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === '' || raw === '-') {
              onFloorNumberChange(raw);
              return;
            }
            const parsed = Number(raw);
            if (!Number.isNaN(parsed)) {
              onFloorNumberChange(
                String(Math.max(-3, Math.min(99, Math.trunc(parsed)))),
              );
            }
          }}
          error={errors.floor_number}
        />
        <Input
          label="Bina Kat Sayısı"
          value={buildingFloors}
          onChange={(e) =>
            onBuildingFloorsChange(formatDigitsOnly(e.target.value, 2))
          }
          error={errors.building_floors}
        />
        <Input
          label="Bina Yaşı"
          value={buildingAge}
          onChange={(e) =>
            onBuildingAgeChange(formatDigitsOnly(e.target.value, 2))
          }
        />
        <Input
          label="Banyo Sayısı"
          type="number"
          min={0}
          max={20}
          value={bathroomCount}
          onChange={(e) =>
            onBathroomCountChange(formatDigitsOnly(e.target.value, 2))
          }
        />
      </div>

      {/* 4. Kredi, Eşya, Tapu, Kullanım Durumu */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 120px), 1fr))',
          gap: '10px',
        }}
      >
        <Select
          label="Krediye Uygunluk"
          value={isCreditEligible}
          onChange={onIsCreditEligibleChange}
          options={[
            { value: 'true', label: 'Krediye Uygun' },
            { value: 'false', label: 'Uygun Değil' },
          ]}
        />
        <Select
          label="Eşya Durumu"
          value={isFurnished}
          onChange={onIsFurnishedChange}
          options={[
            { value: 'false', label: 'Eşyalı Değil (Boş)' },
            { value: 'true', label: 'Eşyalı (Mobilyalı)' },
          ]}
        />
        <Select
          label="Tapu Durumu"
          value={deedStatus}
          onChange={onDeedStatusChange}
          options={[
            { value: 'Kat Mülkiyetli', label: 'Kat Mülkiyetli' },
            { value: 'Kat İrtifaklı', label: 'Kat İrtifaklı' },
            { value: 'Müstakil Tapulu', label: 'Müstakil Tapulu' },
            { value: 'Hisseli Tapu', label: 'Hisseli Tapu' },
          ]}
        />
        <Select
          label="Kullanım Durumu"
          value={usageStatus}
          onChange={onUsageStatusChange}
          options={[
            { value: 'Boş / Hemen Teslim', label: 'Boş / Hemen Teslim' },
            { value: 'Kiracılı', label: 'Kiracılı' },
            { value: 'Mülk Sahibi Oturuyor', label: 'Mülk Sahibi Oturuyor' },
          ]}
        />
      </div>
    </>
  );
}
