import React from 'react';
import { ChevronLeft, RotateCcw, Search } from 'lucide-react';
import { Button, Input, Select } from '../../components/core';
import type { ListingDisplayMode } from '../../lib/router';
import type { LocationOption } from '../../types';
import { formatDigitsOnly } from '../../utils/formatters';
import { ROOM_OPTIONS } from './useMarketplaceSearch';

export interface MarketplaceFilterContentProps {
  displayMode: ListingDisplayMode;
  listingType: string;
  propertyType: string;
  roomCount: string;
  city: string;
  district: string;
  neighborhood: string;
  minPrice: string;
  maxPrice: string;
  minSqm: string;
  maxSqm: string;
  provinces: LocationOption[];
  districts: LocationOption[];
  neighborhoods: LocationOption[];
  priceRangeError: string | null;
  sqmRangeError: string | null;
  onChangeDisplayMode: (mode: ListingDisplayMode) => void;
  onChangeListingTypeState: (val: string) => void;
  onChangeListingType: (tx: 'ALL' | 'SATILIK' | 'KIRALIK') => void;
  onChangePropertyType: (val: string) => void;
  onChangeRoomCount: (val: string) => void;
  onChangeCity: (val: string) => void;
  onChangeDistrict: (val: string) => void;
  onChangeNeighborhood: (val: string) => void;
  onChangeMinPrice: (val: string) => void;
  onChangeMaxPrice: (val: string) => void;
  onChangeMinSqm: (val: string) => void;
  onChangeMaxSqm: (val: string) => void;
}

export function MarketplaceFilterContent({
  displayMode,
  listingType,
  propertyType,
  roomCount,
  city,
  district,
  neighborhood,
  minPrice,
  maxPrice,
  minSqm,
  maxSqm,
  provinces,
  districts,
  neighborhoods,
  priceRangeError,
  sqmRangeError,
  onChangeDisplayMode,
  onChangeListingTypeState,
  onChangeListingType,
  onChangePropertyType,
  onChangeRoomCount,
  onChangeCity,
  onChangeDistrict,
  onChangeNeighborhood,
  onChangeMinPrice,
  onChangeMaxPrice,
  onChangeMinSqm,
  onChangeMaxSqm,
}: MarketplaceFilterContentProps) {
  return (
    <>
      {displayMode === 'map' && (
        <Button
          variant="outline"
          size="sm"
          pill
          fullWidth
          leftIcon={<ChevronLeft size={15} />}
          onClick={() => onChangeDisplayMode('grid')}
        >
          Listelemeye Dön
        </Button>
      )}

      {/* İlan Türü Radio Seçimi */}
      <div className="filter-group-block">
        <div className="filter-group-title">İlan Türü</div>
        <div className="filter-radio-list">
          {[
            { value: 'ALL', label: 'Tümü (Satılık & Kiralık)' },
            { value: 'SATILIK', label: 'Satılık' },
            { value: 'KIRALIK', label: 'Kiralık' },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`filter-radio-item ${listingType === opt.value ? 'is-checked' : ''}`}
              onClick={() => {
                onChangeListingTypeState(opt.value);
                onChangeListingType(opt.value as 'ALL' | 'SATILIK' | 'KIRALIK');
              }}
            >
              <span className="filter-radio-dot" />
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Konum Seçicileri */}
      <div className="filter-group-block">
        <div className="filter-group-title">Konum</div>
        <Select
          value={city}
          onChange={(val) => {
            onChangeCity(val);
            onChangeDistrict('');
            onChangeNeighborhood('');
          }}
          placeholder="İl Seçiniz"
          options={provinces.map((p) => ({ value: p.name, label: p.name }))}
        />
        <Select
          value={district}
          onChange={(val) => {
            onChangeDistrict(val);
            onChangeNeighborhood('');
          }}
          placeholder="İlçe Seçiniz"
          disabled={!city}
          options={districts.map((d) => ({ value: d.name, label: d.name }))}
        />
        <Select
          value={neighborhood}
          onChange={onChangeNeighborhood}
          placeholder="Semt / Mahalle Seçiniz"
          disabled={!district}
          options={neighborhoods.map((n) => ({ value: n.name, label: n.name }))}
        />
      </div>

      {/* Kategori Seçimi */}
      <div className="filter-group-block">
        <div className="filter-group-title">Kategori</div>
        <div className="filter-two-col">
          {[
            { value: 'ALL', label: 'Tümü' },
            { value: 'DAIRE', label: 'Konut / Daire' },
            { value: 'MUSTAKIL_VILLA', label: 'Müstakil & Villa' },
            { value: 'MUSTAKIL', label: 'Müstakil Ev' },
            { value: 'VILLA', label: 'Villa' },
            { value: 'ISYERI', label: 'İşyeri' },
            { value: 'ARSA', label: 'Arsa' },
          ].map((cat) => (
            <button
              key={cat.value}
              type="button"
              className={`filter-radio-item ${propertyType === cat.value ? 'is-checked' : ''}`}
              onClick={() => onChangePropertyType(cat.value)}
            >
              <span className="filter-radio-dot" />
              <span>{cat.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Fiyat Aralığı */}
      <div className="filter-group-block">
        <div className="filter-group-title">Fiyat (TL)</div>
        <div className="filter-two-col">
          <Input
            inputSize="sm"
            placeholder="En Az TL"
            value={minPrice}
            onChange={(e) => onChangeMinPrice(formatDigitsOnly(e.target.value, 11))}
          />
          <Input
            inputSize="sm"
            placeholder="En Çok TL"
            value={maxPrice}
            onChange={(e) => onChangeMaxPrice(formatDigitsOnly(e.target.value, 11))}
          />
        </div>
        {priceRangeError && (
          <div
            role="alert"
            style={{
              marginTop: '6px',
              padding: '6px 9px',
              borderRadius: '8px',
              backgroundColor: 'var(--color-danger-bg)',
              color: 'var(--color-danger-text)',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            {priceRangeError}
          </div>
        )}
      </div>

      {/* Metrekare (Brüt) */}
      <div className="filter-group-block">
        <div className="filter-group-title">m² (Brüt)</div>
        <div className="filter-two-col">
          <Input
            inputSize="sm"
            placeholder="En Az m²"
            value={minSqm}
            onChange={(e) => onChangeMinSqm(formatDigitsOnly(e.target.value, 6))}
          />
          <Input
            inputSize="sm"
            placeholder="En Çok m²"
            value={maxSqm}
            onChange={(e) => onChangeMaxSqm(formatDigitsOnly(e.target.value, 6))}
          />
        </div>
        {sqmRangeError && (
          <div
            role="alert"
            style={{
              marginTop: '6px',
              padding: '6px 9px',
              borderRadius: '8px',
              backgroundColor: 'var(--color-danger-bg)',
              color: 'var(--color-danger-text)',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            {sqmRangeError}
          </div>
        )}
      </div>

      {/* Oda Sayısı */}
      <div className="filter-group-block">
        <div className="filter-group-title">Oda Sayısı</div>
        <Select
          value={roomCount}
          onChange={onChangeRoomCount}
          options={ROOM_OPTIONS.map((r) => ({
            value: r,
            label: r === 'ALL' ? 'Tüm Oda Sayıları' : r,
          }))}
        />
      </div>
    </>
  );
}

export interface MarketplaceFilterFooterProps {
  hasRangeError: boolean;
  priceRangeError: string | null;
  sqmRangeError: string | null;
  resultCount: number;
  onNotify: (msg: string) => void;
  onCloseMobileFilter: () => void;
  onSearch: () => void;
  onReset: () => void;
}

export function MarketplaceFilterFooter({
  hasRangeError,
  priceRangeError,
  sqmRangeError,
  resultCount,
  onNotify,
  onCloseMobileFilter,
  onSearch,
  onReset,
}: MarketplaceFilterFooterProps) {
  return (
    <>
      <Button
        variant="primary"
        pill
        fullWidth
        disabled={hasRangeError}
        leftIcon={<Search size={15} />}
        onClick={() => {
          if (hasRangeError) {
            onNotify(priceRangeError || sqmRangeError || 'Lütfen geçerli bir aralık giriniz.');
            return;
          }
          onCloseMobileFilter();
          onSearch();
        }}
      >
        Ara ({resultCount})
      </Button>
      <Button
        variant="outline"
        size="icon"
        pill
        onClick={onReset}
        title="Filtreleri Sıfırla"
      >
        <RotateCcw size={15} />
      </Button>
    </>
  );
}
