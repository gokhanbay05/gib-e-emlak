import React from 'react';
import { Search } from 'lucide-react';
import { Card, Input, Select, Tabs } from '../../components/core';
import type { PropertyCounts } from '../../types';

export interface PortfolioFiltersCardProps {
  statusFilter: string;
  counts: PropertyCounts;
  sellRequestsPendingCount: number;
  localSearch: string;
  listingTypeFilter: string;
  propertyTypeFilter: string;
  sortBy: 'newest' | 'price_asc' | 'price_desc';
  onStatusFilterChange: (v: string) => void;
  onLocalSearchChange: (v: string) => void;
  onListingTypeFilterChange: (v: string) => void;
  onPropertyTypeFilterChange: (v: string) => void;
  onSortByChange: (v: 'newest' | 'price_asc' | 'price_desc') => void;
}

export function PortfolioFiltersCard({
  statusFilter,
  counts,
  sellRequestsPendingCount,
  localSearch,
  listingTypeFilter,
  propertyTypeFilter,
  sortBy,
  onStatusFilterChange,
  onLocalSearchChange,
  onListingTypeFilterChange,
  onPropertyTypeFilterChange,
  onSortByChange,
}: PortfolioFiltersCardProps) {
  return (
    <Card style={{ marginBottom: '16px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
          flexWrap: 'wrap',
        }}
      >
        <Tabs
          variant="pills"
          value={statusFilter}
          onChange={onStatusFilterChange}
          items={[
            { value: 'ALL', label: 'Tümü', count: counts.ALL },
            { value: 'AKTIF', label: 'Aktif', count: counts.AKTIF },
            {
              value: 'TASLAK',
              label: 'Taslak',
              count: counts.TASLAK ?? 0,
            },
            { value: 'SATILDI', label: 'Satıldı', count: counts.SATILDI },
            {
              value: 'KIRALANDI',
              label: 'Kiralandı',
              count: counts.KIRALANDI,
            },
            { value: 'PASIF', label: 'Pasif', count: counts.PASIF },
            {
              value: 'SELL_REQUESTS',
              label: 'Gelen Başvurular',
              count: sellRequestsPendingCount,
            },
          ]}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
            gap: '10px',
            width: '100%',
          }}
        >
          <div style={{ gridColumn: '1 / -1' }}>
            <Input
              inputSize="sm"
              pill
              icon={<Search size={14} />}
              placeholder="Portföy içinde ara..."
              value={localSearch}
              onChange={(e) => onLocalSearchChange(e.target.value)}
            />
          </div>

          <Select
            selectSize="sm"
            pill
            value={listingTypeFilter}
            onChange={onListingTypeFilterChange}
            options={[
              { value: 'ALL', label: 'İşlem: Tümü' },
              { value: 'SATILIK', label: 'Satılık' },
              { value: 'KIRALIK', label: 'Kiralık' },
            ]}
          />

          <Select
            selectSize="sm"
            pill
            value={propertyTypeFilter}
            onChange={onPropertyTypeFilterChange}
            options={[
              { value: 'ALL', label: 'Tür: Tümü' },
              { value: 'DAIRE', label: 'Daire' },
              { value: 'MUSTAKIL', label: 'Müstakil Ev' },
              { value: 'VILLA', label: 'Villa' },
              { value: 'ISYERI', label: 'İşyeri' },
              { value: 'ARSA', label: 'Arsa' },
            ]}
          />

          <Select
            selectSize="sm"
            pill
            value={sortBy}
            onChange={(v) =>
              onSortByChange(v as 'newest' | 'price_asc' | 'price_desc')
            }
            options={[
              { value: 'newest', label: 'Sıralama: En Yeni' },
              { value: 'price_asc', label: 'Fiyat: Artan' },
              { value: 'price_desc', label: 'Fiyat: Azalan' },
            ]}
          />
        </div>
      </div>
    </Card>
  );
}
