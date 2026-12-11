import React from 'react';
import { CheckSquare, MapPin, Square } from 'lucide-react';
import { Button, Input, Select } from '../../components/core';
import type { HeatingType, LocationOption, PropertyType } from '../../types';
import { formatHeatingTypeLabel } from '../../utils/formatters';
import { LocationPinMap } from './LocationPinMap';
import { ALL_SELECTABLE_FEATURES } from './propertyFormConstants';

export interface LocationFeaturesSectionProps {
  modalOpen: boolean;
  propertyType: PropertyType;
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
  errors: Record<string, string>;
  onHeatingTypeChange: (v: HeatingType) => void;
  onCityChange: (v: string) => void;
  onDistrictChange: (v: string) => void;
  onNeighborhoodChange: (v: string) => void;
  onToggleFeature: (feat: string) => void;
  onAddressDetailChange: (v: string) => void;
  onLatitudeChange: (v: string) => void;
  onLongitudeChange: (v: string) => void;
  onDescriptionChange: (v: string) => void;
  onNotify: (msg: string) => void;
}

export function LocationFeaturesSection({
  modalOpen,
  propertyType,
  heatingType,
  city,
  district,
  neighborhood,
  provinces,
  districts,
  neighborhoods,
  selectedFeatures,
  addressDetail,
  latitude,
  longitude,
  description,
  errors,
  onHeatingTypeChange,
  onCityChange,
  onDistrictChange,
  onNeighborhoodChange,
  onToggleFeature,
  onAddressDetailChange,
  onLatitudeChange,
  onLongitudeChange,
  onDescriptionChange,
  onNotify,
}: LocationFeaturesSectionProps) {
  return (
    <>
      {/* 5. Isınma & Konum */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 120px), 1fr))',
          gap: '10px',
        }}
      >
        <Select
          label="Isınma Tipi"
          value={heatingType}
          onChange={(v) => onHeatingTypeChange(v as HeatingType)}
          options={(
            [
              'DOGALGAZ_KOMBI',
              'MERKEZI',
              'YERDEN_ISITMA',
              'KLIMA',
              'SOBA',
            ] as HeatingType[]
          ).map((h) => ({
            value: h,
            label: formatHeatingTypeLabel(h),
          }))}
        />
        <Select
          label="İl"
          value={city}
          onChange={onCityChange}
          options={provinces.map((p) => ({
            value: p.name,
            label: p.name,
          }))}
          error={errors.city}
        />
        <Select
          label="İlçe"
          value={district}
          onChange={onDistrictChange}
          options={districts.map((d) => ({
            value: d.name,
            label: d.name,
          }))}
          error={errors.district}
        />
        <Select
          label="Mahalle"
          value={neighborhood}
          onChange={onNeighborhoodChange}
          options={neighborhoods.map((n) => ({
            value: n.name,
            label: n.name,
          }))}
          error={errors.neighborhood}
        />
      </div>

      {/* 6. İç ve Dış Özellikler Çoklu Seçim */}
      <div>
        <div
          style={{
            fontSize: '12.5px',
            fontWeight: 700,
            color: 'var(--color-text-body)',
            marginBottom: '8px',
          }}
        >
          İç ve Dış Özellikler (
          {propertyType === 'ARSA' ? 0 : selectedFeatures.length} Seçili)
        </div>
        {propertyType === 'ARSA' ? (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-bg-surface-alt)',
              border: '1px solid var(--color-border-subtle)',
              fontSize: '12.5px',
              color: 'var(--color-text-muted)',
            }}
          >
            Arsa türünde konut iç/dış özellikleri seçilemez.
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))',
              gap: '8px',
            }}
          >
            {ALL_SELECTABLE_FEATURES.map((feat) => {
              const checked = selectedFeatures.includes(feat);
              return (
                <button
                  key={feat}
                  type="button"
                  onClick={() => onToggleFeature(feat)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 11px',
                    borderRadius: '10px',
                    border: checked
                      ? '1.5px solid var(--color-primary)'
                      : '1px solid var(--color-border-default)',
                    backgroundColor: checked
                      ? 'var(--color-primary-soft)'
                      : 'var(--color-bg-surface)',
                    color: checked
                      ? 'var(--color-primary)'
                      : 'var(--color-text-body)',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  {checked ? <CheckSquare size={15} /> : <Square size={15} />}
                  <span>{feat}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 7. Adres, Harita Konumu (NFR-3.4) ve Açıklama */}
      <Input
        label="Açık Adres"
        value={addressDetail}
        maxLength={300}
        showCharCount
        onChange={(e) => onAddressDetailChange(e.target.value)}
        error={errors.address_detail}
      />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
          gap: '10px',
          alignItems: 'end',
        }}
      >
        <Input
          label="Harita Enlem (Latitude — Opsiyonel)"
          value={latitude}
          onChange={(e) => onLatitudeChange(e.target.value)}
          placeholder="Örn: 39.9035"
        />
        <Input
          label="Harita Boylam (Longitude — Opsiyonel)"
          value={longitude}
          onChange={(e) => onLongitudeChange(e.target.value)}
          placeholder="Örn: 32.8597"
        />
        <Button
          variant="outline"
          size="sm"
          pill
          leftIcon={<MapPin size={14} />}
          onClick={() => {
            if (!navigator.geolocation) {
              onNotify('Tarayıcınız konum servisini desteklemiyor.');
              return;
            }
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                onLatitudeChange(pos.coords.latitude.toFixed(6));
                onLongitudeChange(pos.coords.longitude.toFixed(6));
                onNotify('Mevcut harita konumu işaretlendi.');
              },
              () =>
                onNotify(
                  'Konum izni alınamadı, koordinatları elle girebilirsiniz.',
                ),
            );
          }}
        >
          Konumumu İşaretle
        </Button>
      </div>

      {modalOpen && (
        <LocationPinMap
          latitude={latitude}
          longitude={longitude}
          city={city}
          onPick={(lat, lng) => {
            onLatitudeChange(lat.toFixed(6));
            onLongitudeChange(lng.toFixed(6));
          }}
        />
      )}

      <Input
        label="İlan Açıklaması (50–2000 karakter — GİB AI tarafından analiz edilir)"
        multiline
        rows={3}
        maxLength={2000}
        showCharCount
        value={description}
        onChange={(e) => onDescriptionChange(e.target.value)}
        error={errors.agent_description}
      />
    </>
  );
}
