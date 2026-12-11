import React, { useEffect, useMemo, useState } from 'react';
import { fetchAgencies } from '../api/agencies';
import { fetchAgencyReviews } from '../api/engagement';
import {
  addFavorite,
  fetchFavorites,
  removeFavorite,
} from '../api/favorites';
import { fetchProperties } from '../api/properties';
import { Breadcrumb, Select } from '../components/core';
import { DetailSplitLayout, PageContainer } from '../components/layout';
import PropertyHorizontalCard from '../components/property/PropertyHorizontalCard';
import { StorefrontAdvisorsSidebar } from '../features/storefront/StorefrontAdvisorsSidebar';
import { StorefrontHeaderCard } from '../features/storefront/StorefrontHeaderCard';
import { StorefrontReviewsModal } from '../features/storefront/StorefrontReviewsModal';
import { StorefrontReviewsSection } from '../features/storefront/StorefrontReviewsSection';
import {
  getAdvisorsForAgency,
  getPropertyAdvisor,
} from '../lib/advisors';
import type {
  AgencyRecord,
  AgencyReviewRecord,
  PropertyRecord,
  UserSession,
} from '../types';

export interface AgencyStorefrontPageProps {
  agencyId: number | null;
  initialAdvisorId: number | null;
  session: UserSession;
  onSelectProperty: (property: PropertyRecord) => void;
  onBackToDirectory: () => void;
  onBackToMarketplace: () => void;
  onRequireAuth: (reason: string) => void;
  onNotify: (msg: string) => void;
}

export function AgencyStorefrontPage({
  agencyId,
  initialAdvisorId,
  session,
  onSelectProperty,
  onBackToDirectory,
  onBackToMarketplace,
  onRequireAuth,
  onNotify,
}: AgencyStorefrontPageProps) {
  const [agencies, setAgencies] = useState<AgencyRecord[]>([]);
  const activeAgencyId = agencyId || 1;
  const [selectedAdvisorId, setSelectedAdvisorId] = useState<number | null>(
    initialAdvisorId,
  );
  const [propertyTypeFilter, setPropertyTypeFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<string>('created_at:desc');
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(new Set());
  const [showOfficePhone, setShowOfficePhone] = useState(false);
  const [reviews, setReviews] = useState<AgencyReviewRecord[]>([]);
  const [reviewStats, setReviewStats] = useState<{ average: number; count: number }>({
    average: 0,
    count: 0,
  });
  const [reviewsModalOpen, setReviewsModalOpen] = useState(false);

  const commentCount = useMemo(
    () => reviews.filter((r) => Boolean(r.comment && r.comment.trim())).length,
    [reviews],
  );

  const isAgent = session.role === 'AGENT';

  useEffect(() => {
    setSelectedAdvisorId(initialAdvisorId);
  }, [initialAdvisorId]);

  useEffect(() => {
    void fetchAgencyReviews(activeAgencyId)
      .then((res) => {
        setReviews(res.reviews);
        setReviewStats({ average: res.average, count: res.count });
      })
      .catch(() => {});
  }, [activeAgencyId]);

  useEffect(() => {
    void fetchAgencies()
      .then((res) => setAgencies(res.agencies))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const [sortBy, sortDir] = sortKey.split(':');
    void fetchProperties({
      agency_id: activeAgencyId,
      status: 'AKTIF',
      property_type:
        propertyTypeFilter !== 'ALL' ? propertyTypeFilter : undefined,
      sort_by: sortBy,
      sort_dir: sortDir,
    })
      .then((res) => setProperties(res.properties))
      .catch(() => {});
  }, [activeAgencyId, propertyTypeFilter, sortKey]);

  useEffect(() => {
    if (session.role === 'VISITOR' || !session.id) return;
    void fetchFavorites(session.id)
      .then((res) => setFavoriteIds(new Set(res.favorite_property_ids)))
      .catch(() => {});
  }, [session]);

  const currentAgency =
    agencies.find((a) => a.id === activeAgencyId) ?? agencies[0];
  const advisors = useMemo(
    () => getAdvisorsForAgency(activeAgencyId, currentAgency),
    [activeAgencyId, currentAgency],
  );
  const selectedAdvisor =
    advisors.find((a) => a.id === selectedAdvisorId) ?? null;

  const displayedProperties = useMemo(() => {
    if (!selectedAdvisorId) return properties;
    return properties.filter(
      (p) => getPropertyAdvisor(p).id === selectedAdvisorId,
    );
  }, [properties, selectedAdvisorId]);

  const handleToggleFavorite = async (propertyId: number) => {
    if (session.role === 'VISITOR') {
      onRequireAuth('Favorilere eklemek için lütfen giriş yapınız.');
      return;
    }
    if (isAgent) return;
    const currentlyFav = favoriteIds.has(propertyId);
    if (currentlyFav) {
      await removeFavorite(session.id, propertyId);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        next.delete(propertyId);
        return next;
      });
      onNotify('İlan favorilerinizden çıkarıldı.');
    } else {
      await addFavorite(session.id, propertyId);
      setFavoriteIds((prev) => new Set(prev).add(propertyId));
      onNotify('İlan favorilerinize eklendi.');
    }
  };

  return (
    <PageContainer size="wide">
      <Breadcrumb
        items={[
          { label: 'Ana Sayfa', onClick: onBackToMarketplace },
          { label: 'Emlak Ofisleri', onClick: onBackToDirectory },
          {
            label: currentAgency?.name ?? 'Emlak Ofisi',
            onClick: () => setSelectedAdvisorId(null),
          },
          ...(selectedAdvisor ? [{ label: selectedAdvisor.full_name }] : []),
        ]}
      />

      <StorefrontHeaderCard
        currentAgency={currentAgency}
        activeListingsCount={properties.length}
        reviewStats={reviewStats}
        commentCount={commentCount}
        showOfficePhone={showOfficePhone}
        onToggleOfficePhone={() => setShowOfficePhone((v) => !v)}
        onOpenReviewsModal={() => setReviewsModalOpen(true)}
      />

      <DetailSplitLayout
        sidebarPosition="left"
        sidebar={
          <StorefrontAdvisorsSidebar
            advisors={advisors}
            selectedAdvisorId={selectedAdvisorId}
            onSelectAdvisor={setSelectedAdvisorId}
          />
        }
        main={
          <>
            <div className="results-header-card">
              <div className="results-count-text">
                <strong>
                  {selectedAdvisor
                    ? selectedAdvisor.full_name.toLocaleUpperCase('tr-TR')
                    : currentAgency?.name ?? 'Emlak Ofisi'}
                </strong>{' '}
                için <strong>{displayedProperties.length}</strong> ilan bulundu
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 155px), 1fr))',
                  gap: '8px',
                  width: '100%',
                }}
              >
                <Select
                  selectSize="sm"
                  pill
                  value={selectedAdvisorId ? String(selectedAdvisorId) : 'ALL'}
                  onChange={(val) =>
                    setSelectedAdvisorId(val === 'ALL' ? null : Number(val))
                  }
                  options={[
                    { value: 'ALL', label: 'Danışman: Tümü' },
                    ...advisors.map((a) => ({
                      value: String(a.id),
                      label: `Danışman: ${a.full_name}`,
                    })),
                  ]}
                />

                <Select
                  selectSize="sm"
                  pill
                  value={propertyTypeFilter}
                  onChange={setPropertyTypeFilter}
                  options={[
                    { value: 'ALL', label: 'Emlak Türü: Tümü' },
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
                  value={sortKey}
                  onChange={setSortKey}
                  options={[
                    { value: 'created_at:desc', label: 'Sırala: En Yeni' },
                    { value: 'price:asc', label: 'Fiyat (Artan)' },
                    { value: 'price:desc', label: 'Fiyat (Azalan)' },
                  ]}
                />
              </div>
            </div>

            <div className="property-cards-stack">
              {displayedProperties.map((p) => (
                <PropertyHorizontalCard
                  key={p.id}
                  property={p}
                  isFavorited={favoriteIds.has(p.id)}
                  hideCustomerActions={isAgent}
                  onSelect={onSelectProperty}
                  onToggleFavorite={(id) => void handleToggleFavorite(id)}
                  onSelectAgency={(_agId, advId) => {
                    if (advId) setSelectedAdvisorId(advId);
                  }}
                />
              ))}
            </div>

            <StorefrontReviewsSection
              reviews={reviews}
              reviewStats={reviewStats}
            />
          </>
        }
      />

      <StorefrontReviewsModal
        isOpen={reviewsModalOpen}
        onClose={() => setReviewsModalOpen(false)}
        agencyName={currentAgency?.name ?? 'Emlak Ofisi'}
        reviews={reviews}
        reviewStats={reviewStats}
        commentCount={commentCount}
      />
    </PageContainer>
  );
}

export default AgencyStorefrontPage;
