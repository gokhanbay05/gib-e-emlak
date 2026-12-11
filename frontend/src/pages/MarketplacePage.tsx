import React from 'react';
import { Sparkles } from 'lucide-react';
import {
  Breadcrumb,
  Button,
  Card,
  PropertySkeletonList,
} from '../components/core';
import { PageContainer, SidebarFilterLayout } from '../components/layout';
import PropertyMapView from '../components/map/PropertyMapView';
import PropertyGridCard from '../components/property/PropertyGridCard';
import PropertyHorizontalCard from '../components/property/PropertyHorizontalCard';
import { MarketplaceDiscoveryFeed } from '../features/marketplace/MarketplaceDiscoveryFeed';
import {
  MarketplaceFilterContent,
  MarketplaceFilterFooter,
} from '../features/marketplace/MarketplaceFilterSidebar';
import { MarketplaceHero } from '../features/marketplace/MarketplaceHero';
import {
  MarketplacePaginationBar,
  MarketplaceResultsToolbar,
} from '../features/marketplace/MarketplaceResultsToolbar';
import {
  PAGE_SIZE,
  useMarketplaceSearch,
} from '../features/marketplace/useMarketplaceSearch';
import type { ListingDisplayMode } from '../lib/router';
import type { PropertyRecord, UserSession } from '../types';
import { formatListingTypeLabel } from '../utils/formatters';
import '../css/pages/MarketplacePage.css';

export interface MarketplacePageProps {
  session: UserSession;
  committedSearchQuery: string;
  initialListingType?: 'ALL' | 'SATILIK' | 'KIRALIK';
  initialCity?: string;
  initialDistrict?: string;
  initialNeighborhood?: string;
  displayMode: ListingDisplayMode;
  isHomeHeroMode: boolean;
  onCommitSearch: (q: string) => void;
  onChangeListingType: (tx: 'ALL' | 'SATILIK' | 'KIRALIK') => void;
  onChangeDisplayMode: (mode: ListingDisplayMode) => void;
  onSelectProperty: (property: PropertyRecord) => void;
  onSelectAgency: (agencyId: number, advisorId?: number) => void;
  onRequireAuth: (reason: string) => void;
  onOpenAiSearch: () => void;
  onNotify: (msg: string) => void;
}

export function MarketplacePage({
  session,
  committedSearchQuery,
  initialListingType = 'ALL',
  initialCity = '',
  initialDistrict = '',
  initialNeighborhood = '',
  displayMode,
  isHomeHeroMode,
  onCommitSearch,
  onChangeListingType,
  onChangeDisplayMode,
  onSelectProperty,
  onSelectAgency,
  onRequireAuth,
  onOpenAiSearch,
  onNotify,
}: MarketplacePageProps) {
  const search = useMarketplaceSearch({
    session,
    committedSearchQuery,
    initialListingType,
    initialCity,
    initialDistrict,
    initialNeighborhood,
    isHomeHeroMode,
    onCommitSearch,
    onChangeListingType,
    onRequireAuth,
    onNotify,
  });

  const filterContent = (
    <MarketplaceFilterContent
      displayMode={displayMode}
      listingType={search.listingType}
      propertyType={search.propertyType}
      roomCount={search.roomCount}
      city={search.city}
      district={search.district}
      neighborhood={search.neighborhood}
      minPrice={search.minPrice}
      maxPrice={search.maxPrice}
      minSqm={search.minSqm}
      maxSqm={search.maxSqm}
      provinces={search.provinces}
      districts={search.districts}
      neighborhoods={search.neighborhoods}
      priceRangeError={search.priceRangeError}
      sqmRangeError={search.sqmRangeError}
      onChangeDisplayMode={onChangeDisplayMode}
      onChangeListingTypeState={search.setListingType}
      onChangeListingType={onChangeListingType}
      onChangePropertyType={search.setPropertyType}
      onChangeRoomCount={search.setRoomCount}
      onChangeCity={search.setCity}
      onChangeDistrict={search.setDistrict}
      onChangeNeighborhood={search.setNeighborhood}
      onChangeMinPrice={search.setMinPrice}
      onChangeMaxPrice={search.setMaxPrice}
      onChangeMinSqm={search.setMinSqm}
      onChangeMaxSqm={search.setMaxSqm}
    />
  );

  const filterFooter = (
    <MarketplaceFilterFooter
      hasRangeError={search.hasRangeError}
      priceRangeError={search.priceRangeError}
      sqmRangeError={search.sqmRangeError}
      resultCount={search.filteredProperties.length}
      onNotify={onNotify}
      onCloseMobileFilter={() => search.setMobileFilterOpen(false)}
      onSearch={() => void search.loadProperties()}
      onReset={search.resetFilters}
    />
  );

  if (displayMode === 'map') {
    return (
      <SidebarFilterLayout
        isMapMode
        filterContent={filterContent}
        filterFooter={filterFooter}
        mobileFilterOpen={search.mobileFilterOpen}
        onCloseMobileFilter={() => search.setMobileFilterOpen(false)}
      >
        <PropertyMapView
          properties={search.filteredProperties}
          favoriteIds={search.favoriteIds}
          hideCustomerActions={search.isAgent}
          onSelectProperty={onSelectProperty}
          onToggleFavorite={(id) => void search.handleToggleFavorite(id)}
          onOpenMobileFilter={() => search.setMobileFilterOpen(true)}
          onExitMap={() => onChangeDisplayMode('grid')}
        />
      </SidebarFilterLayout>
    );
  }

  return (
    <PageContainer size="wide">
      {isHomeHeroMode && (
        <MarketplaceHero
          heroDraftQuery={search.heroDraftQuery}
          onChangeHeroDraftQuery={search.setHeroDraftQuery}
          onCommitSearch={onCommitSearch}
          onOpenAiSearch={onOpenAiSearch}
          onQuickFilter={(tx, pt) => {
            search.setListingType(tx);
            search.setPropertyType(pt);
            onChangeListingType(tx);
          }}
        />
      )}

      {isHomeHeroMode ? (
        <MarketplaceDiscoveryFeed
          loading={search.loading}
          hasProperties={search.properties.length > 0}
          homeShowcase={search.homeShowcase}
          favoriteIds={search.favoriteIds}
          isAgent={search.isAgent}
          onSelectProperty={onSelectProperty}
          onToggleFavorite={(id) => void search.handleToggleFavorite(id)}
          onSelectAgency={onSelectAgency}
          onExploreListingType={(tx) => {
            search.setListingType(tx);
            onChangeListingType(tx);
          }}
        />
      ) : (
        <>
          <Breadcrumb
            items={[
              { label: 'Ana Sayfa', onClick: search.resetFilters },
              ...(search.listingType !== 'ALL'
                ? [{ label: `${formatListingTypeLabel(search.listingType)} İlanlar` }]
                : [{ label: 'Arama Sonuçları' }]),
              ...(committedSearchQuery ? [{ label: `"${committedSearchQuery}"` }] : []),
              ...(search.city ? [{ label: search.city }] : []),
              ...(search.district ? [{ label: search.district }] : []),
            ]}
          />

          <SidebarFilterLayout
            filterContent={filterContent}
            filterFooter={filterFooter}
            mobileFilterOpen={search.mobileFilterOpen}
            onCloseMobileFilter={() => search.setMobileFilterOpen(false)}
          >
            <MarketplaceResultsToolbar
              committedSearchQuery={committedSearchQuery}
              listingType={search.listingType}
              resultCount={search.filteredProperties.length}
              displayMode={displayMode}
              sortKey={search.sortKey}
              onCommitSearch={onCommitSearch}
              onOpenMobileFilter={() => search.setMobileFilterOpen(true)}
              onChangeDisplayMode={onChangeDisplayMode}
              onChangeSortKey={search.setSortKey}
            />

            {search.loading && search.properties.length === 0 ? (
              <PropertySkeletonList count={6} />
            ) : search.filteredProperties.length === 0 ? (
              <Card padding="lg">
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '24px 0' }}>
                  <div style={{ fontSize: '16px', fontWeight: 700 }}>
                    Seçtiğiniz filtrelere uygun ilan bulunamadı
                  </div>
                  <Button variant="primary" pill onClick={search.resetFilters}>
                    Tüm Filtreleri Temizle
                  </Button>
                </div>
              </Card>
            ) : displayMode === 'grid' ? (
              <div className="property-cards-grid">
                {search.paginatedProperties.map((p) => (
                  <PropertyGridCard
                    key={p.id}
                    property={p}
                    isFavorited={search.favoriteIds.has(p.id)}
                    hideCustomerActions={search.isAgent}
                    onSelect={onSelectProperty}
                    onToggleFavorite={(id) => void search.handleToggleFavorite(id)}
                    onSelectAgency={onSelectAgency}
                  />
                ))}
              </div>
            ) : (
              <div className="property-cards-stack">
                {search.paginatedProperties.map((p) => (
                  <PropertyHorizontalCard
                    key={p.id}
                    property={p}
                    isFavorited={search.favoriteIds.has(p.id)}
                    hideCustomerActions={search.isAgent}
                    onSelect={onSelectProperty}
                    onToggleFavorite={(id) => void search.handleToggleFavorite(id)}
                    onSelectAgency={onSelectAgency}
                  />
                ))}
              </div>
            )}

            <MarketplacePaginationBar
              totalItems={search.filteredProperties.length}
              pageSize={PAGE_SIZE}
              safePage={search.safePage}
              totalPages={search.totalPages}
              onChangePage={search.setCurrentPage}
            />
          </SidebarFilterLayout>
        </>
      )}

      {/* Sağ Altta Yalnızca İlan Vitrini Sayfasında Görünen HepsiAI Tetikleyicisi */}
      <button type="button" className="floating-hepsi-ai-btn" onClick={onOpenAiSearch}>
        <Sparkles size={17} color="#8b5cf6" />
        <span>
          <strong>GİB</strong>
          <span className="ai-grad-text">AI ile Ara</span>
        </span>
      </button>
    </PageContainer>
  );
}

export default MarketplacePage;
