import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Map as MapIcon,
  SlidersHorizontal,
} from 'lucide-react';
import { Button, Select } from '../../components/core';
import type { ListingDisplayMode } from '../../lib/router';
import { formatListingTypeLabel } from '../../utils/formatters';

function truncateSearchChip(text: string, maxLen = 22): string {
  const cleaned = text.trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen)}...`;
}

export interface MarketplaceResultsToolbarProps {
  committedSearchQuery: string;
  listingType: string;
  resultCount: number;
  displayMode: ListingDisplayMode;
  sortKey: string;
  onCommitSearch: (q: string) => void;
  onOpenMobileFilter: () => void;
  onChangeDisplayMode: (mode: ListingDisplayMode) => void;
  onChangeSortKey: (key: string) => void;
}

export function MarketplaceResultsToolbar({
  committedSearchQuery,
  listingType,
  resultCount,
  displayMode,
  sortKey,
  onCommitSearch,
  onOpenMobileFilter,
  onChangeDisplayMode,
  onChangeSortKey,
}: MarketplaceResultsToolbarProps) {
  return (
    <div className="results-header-card">
      <div className="results-count-text">
        {committedSearchQuery ? (
          <>
            <strong>"{truncateSearchChip(committedSearchQuery)}"</strong>{' '}
            aramanızda{' '}
          </>
        ) : null}
        <strong>
          {listingType === 'ALL'
            ? 'Gayrimenkul İlanları'
            : `${formatListingTypeLabel(listingType)} Ev Fiyatları`}
        </strong>{' '}
        için <strong>{resultCount}</strong> ilan bulundu
        {committedSearchQuery && (
          <Button
            variant="ghost"
            size="xs"
            pill
            style={{ marginLeft: '8px' }}
            onClick={() => onCommitSearch('')}
          >
            Temizle ✕
          </Button>
        )}
      </div>

      <div
        className="results-toolbar-right"
        style={{ flexWrap: 'nowrap', alignItems: 'center' }}
      >
        <Button
          variant="outline"
          size="sm"
          pill
          className="mobile-filter-trigger-only"
          leftIcon={<SlidersHorizontal size={14} />}
          onClick={onOpenMobileFilter}
        >
          Filtrele
        </Button>

        <Button
          variant="outline-primary"
          size="sm"
          pill
          leftIcon={<MapIcon size={14} />}
          onClick={() => onChangeDisplayMode('map')}
        >
          Harita
        </Button>

        <div className="results-view-toggle-group">
          <Button
            variant={displayMode === 'grid' ? 'primary' : 'outline'}
            size="icon-sm"
            pill
            onClick={() => onChangeDisplayMode('grid')}
            title="Kare Kart (Vitrin) Görünümü"
          >
            <LayoutGrid size={15} />
          </Button>

          <Button
            variant={displayMode === 'horizontal' ? 'primary' : 'outline'}
            size="icon-sm"
            pill
            onClick={() => onChangeDisplayMode('horizontal')}
            title="Geniş Liste Görünümü"
          >
            <List size={15} />
          </Button>
        </div>

        <div className="results-sort-select-wrap">
          <Select
            selectSize="sm"
            pill
            inline
            value={sortKey}
            onChange={onChangeSortKey}
            options={[
              { value: 'created_at:desc', label: 'Sırala: En Yeni İlanlar' },
              { value: 'price:asc', label: 'Fiyata Göre (Artan)' },
              { value: 'price:desc', label: 'Fiyata Göre (Azalan)' },
              {
                value: 'gross_sqm:desc',
                label: 'Metrekare (Büyükten Küçüğe)',
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}

export interface MarketplacePaginationBarProps {
  totalItems: number;
  pageSize: number;
  safePage: number;
  totalPages: number;
  onChangePage: (page: number) => void;
}

export function MarketplacePaginationBar({
  totalItems,
  pageSize,
  safePage,
  totalPages,
  onChangePage,
}: MarketplacePaginationBarProps) {
  if (totalItems <= pageSize) return null;

  const go = (page: number) => {
    onChangePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="pagination-bar-wrap">
      <Button
        variant="outline"
        size="sm"
        pill
        disabled={safePage <= 1}
        leftIcon={<ChevronLeft size={14} />}
        onClick={() => go(Math.max(1, safePage - 1))}
      >
        Önceki
      </Button>
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
        <Button
          key={pageNum}
          variant={pageNum === safePage ? 'primary' : 'outline'}
          size="sm"
          pill
          onClick={() => go(pageNum)}
        >
          {pageNum}
        </Button>
      ))}
      <Button
        variant="outline"
        size="sm"
        pill
        disabled={safePage >= totalPages}
        rightIcon={<ChevronRight size={14} />}
        onClick={() => go(Math.min(totalPages, safePage + 1))}
      >
        Sonraki
      </Button>
    </div>
  );
}
