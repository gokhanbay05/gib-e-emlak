import React from 'react';
import { MapPin } from 'lucide-react';
import { Input, Select } from '../../components/core';
import type { ListingType, LocationOption } from '../../types';
import { formatDigitsOnly } from '../../utils/formatters';

export interface StepLocationPriceProps {
  listingType: ListingType;
  city: string;
  district: string;
  neighborhood: string;
  grossSqm: string;
  expectedPrice: string;
  addressDetail: string;
  provinces: LocationOption[];
  districts: LocationOption[];
  neighborhoods: LocationOption[];
  onCityChange: (v: string) => void;
  onDistrictChange: (v: string) => void;
  onNeighborhoodChange: (v: string) => void;
  onGrossSqmChange: (v: string) => void;
  onExpectedPriceChange: (v: string) => void;
  onAddressDetailChange: (v: string) => void;
}

export function StepLocationPrice({
  listingType,
  city,
  district,
  neighborhood,
  grossSqm,
  expectedPrice,
  addressDetail,
  provinces,
  districts,
  neighborhoods,
  onCityChange,
  onDistrictChange,
  onNeighborhoodChange,
  onGrossSqmChange,
  onExpectedPriceChange,
  onAddressDetailChange,
}: StepLocationPriceProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>
        Konum, Metrekare ve Beklenen Fiyat
      </h3>

      <div className="resp-grid-3">
        <Select
          label="İl"
          value={city}
          onChange={onCityChange}
          options={provinces.map((p) => ({
            value: p.name,
            label: p.name,
          }))}
        />
        <Select
          label="İlçe"
          value={district}
          onChange={onDistrictChange}
          options={districts.map((d) => ({
            value: d.name,
            label: d.name,
          }))}
        />
        <Select
          label="Mahalle"
          value={neighborhood}
          onChange={onNeighborhoodChange}
          options={neighborhoods.map((n) => ({
            value: n.name,
            label: n.name,
          }))}
        />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
          gap: '14px',
        }}
      >
        <Input
          label="Brüt Kullanım Alanı (m²)"
          value={grossSqm}
          onChange={(e) => onGrossSqmChange(formatDigitsOnly(e.target.value, 5))}
          placeholder="Örn: 135"
        />
        <Input
          label={
            listingType === 'SATILIK'
              ? 'Beklenen Satış Fiyatı (TL)'
              : 'Beklenen Aylık Kira (TL)'
          }
          value={expectedPrice}
          onChange={(e) =>
            onExpectedPriceChange(formatDigitsOnly(e.target.value, 10))
          }
          placeholder="Örn: 5450000"
        />
      </div>

      <Input
        label="Açık Adres / Site Adı (Opsiyonel)"
        value={addressDetail}
        onChange={(e) => onAddressDetailChange(e.target.value)}
        icon={<MapPin size={15} />}
        placeholder="Örn: Hoşdere Cad. Çamlık Apt. No:14"
      />
    </div>
  );
}
