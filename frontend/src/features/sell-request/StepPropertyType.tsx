import React from 'react';
import { Home } from 'lucide-react';
import { Select } from '../../components/core';
import type { ListingType, PropertyType } from '../../types';

export interface StepPropertyTypeProps {
  listingType: ListingType;
  propertyType: PropertyType;
  roomCount: string;
  onListingTypeChange: (v: ListingType) => void;
  onPropertyTypeChange: (v: PropertyType) => void;
  onRoomCountChange: (v: string) => void;
}

export function StepPropertyType({
  listingType,
  propertyType,
  roomCount,
  onListingTypeChange,
  onPropertyTypeChange,
  onRoomCountChange,
}: StepPropertyTypeProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>
        İşlem Türü ve Gayrimenkul Kategorisi
      </h3>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
          gap: '12px',
        }}
      >
        {(['SATILIK', 'KIRALIK'] as ListingType[]).map((tx) => (
          <button
            key={tx}
            type="button"
            onClick={() => onListingTypeChange(tx)}
            style={{
              padding: '18px',
              borderRadius: '14px',
              border:
                listingType === tx
                  ? '2px solid var(--color-primary)'
                  : '1px solid var(--color-border-default)',
              backgroundColor:
                listingType === tx
                  ? 'var(--color-primary-soft)'
                  : 'var(--color-bg-surface)',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Home
              size={22}
              color={
                listingType === tx
                  ? 'var(--color-primary)'
                  : 'var(--color-text-muted)'
              }
            />
            <span style={{ fontWeight: 800, fontSize: '15px' }}>
              {tx === 'SATILIK'
                ? 'Evimi Satmak İstiyorum'
                : 'Kiraya Vermek İstiyorum'}
            </span>
          </button>
        ))}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
          gap: '14px',
        }}
      >
        <Select
          label="Gayrimenkul Tipi"
          value={propertyType}
          onChange={(v) => {
            const nextPt = v as PropertyType;
            onPropertyTypeChange(nextPt);
            if (nextPt === 'ARSA') {
              onRoomCountChange('-');
            } else if (nextPt === 'ISYERI') {
              onRoomCountChange('Açık Ofis / Tek Bölüm');
            } else if (
              roomCount === '-' ||
              roomCount === 'Açık Ofis / Tek Bölüm'
            ) {
              onRoomCountChange('3+1');
            }
          }}
          options={[
            { value: 'DAIRE', label: 'Konut / Daire' },
            { value: 'MUSTAKIL', label: 'Müstakil Ev' },
            { value: 'VILLA', label: 'Villa' },
            { value: 'ISYERI', label: 'Ticari Ofis / İşyeri' },
            { value: 'ARSA', label: 'Arsa / Arazi' },
          ]}
        />

        {propertyType !== 'ARSA' && (
          <Select
            label={
              propertyType === 'ISYERI' ? 'Bölüm / Alan Yapısı' : 'Oda Sayısı'
            }
            value={roomCount}
            onChange={onRoomCountChange}
            options={
              propertyType === 'ISYERI'
                ? [
                    {
                      value: 'Açık Ofis / Tek Bölüm',
                      label: 'Açık Ofis / Tek Bölüm',
                    },
                    { value: '1+0', label: '1 Bölüm (1+0)' },
                    { value: '1+1', label: '2 Bölüm (1+1)' },
                    { value: '2+1', label: '3 Bölüm (2+1)' },
                    { value: '3+1', label: '4 Bölüm (3+1)' },
                    { value: '4+1', label: '5+ Bölüm' },
                  ]
                : ['1+0', '1+1', '2+1', '3+1', '4+1', '5+1'].map((r) => ({
                    value: r,
                    label: r,
                  }))
            }
          />
        )}
      </div>
    </div>
  );
}
