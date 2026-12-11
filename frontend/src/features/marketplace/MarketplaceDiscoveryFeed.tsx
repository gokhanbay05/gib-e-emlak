import React from 'react';
import {
  ArrowRight,
  Building2,
  Home,
  KeyRound,
  MapPin,
  TrendingUp,
} from 'lucide-react';
import { Button, Card, PropertySkeletonList } from '../../components/core';
import PropertyGridCard from '../../components/property/PropertyGridCard';
import PropertyHorizontalCard from '../../components/property/PropertyHorizontalCard';
import { formatPriceTL } from '../../lib/utils';
import type { PropertyRecord } from '../../types';

export interface HomeShowcaseSummary {
  cityLabel: string;
  recentListings: PropertyRecord[];
  satilikAvgSqm: number;
  kiralikAvgSqm: number;
  totalSatilik: number;
  totalKiralik: number;
  cityCount: number;
}

export interface MarketplaceDiscoveryFeedProps {
  loading: boolean;
  hasProperties: boolean;
  homeShowcase: HomeShowcaseSummary;
  favoriteIds: Set<number>;
  isAgent: boolean;
  onSelectProperty: (property: PropertyRecord) => void;
  onToggleFavorite: (id: number) => void;
  onSelectAgency: (agencyId: number, advisorId?: number) => void;
  onExploreListingType: (tx: 'SATILIK' | 'KIRALIK') => void;
}

export function MarketplaceDiscoveryFeed({
  loading,
  hasProperties,
  homeShowcase,
  favoriteIds,
  isAgent,
  onSelectProperty,
  onToggleFavorite,
  onSelectAgency,
  onExploreListingType,
}: MarketplaceDiscoveryFeedProps) {
  return (
    <div style={{ paddingBottom: '72px' }}>
      <section className="home-section-block">
        <div className="home-section-header">
          <h2 className="home-section-title">
            <MapPin size={20} color="var(--color-primary)" />
            <span>{homeShowcase.cityLabel} Bölgenizde Yeni Eklenenler</span>
          </h2>
          <Button
            variant="ghost"
            size="sm"
            pill
            rightIcon={<ArrowRight size={14} />}
            onClick={() => onExploreListingType('SATILIK')}
          >
            Tüm İlanları İncele
          </Button>
        </div>

        {loading && !hasProperties ? (
          <PropertySkeletonList count={4} />
        ) : (
          <>
            <div className="property-cards-grid home-recent-desktop-grid">
              {homeShowcase.recentListings.map((p) => (
                <PropertyGridCard
                  key={p.id}
                  property={p}
                  isFavorited={favoriteIds.has(p.id)}
                  hideCustomerActions={isAgent}
                  onSelect={onSelectProperty}
                  onToggleFavorite={onToggleFavorite}
                  onSelectAgency={onSelectAgency}
                />
              ))}
            </div>
            <div className="home-recent-mobile-stack">
              {homeShowcase.recentListings.map((p) => (
                <PropertyHorizontalCard
                  key={`m-${p.id}`}
                  property={p}
                  isFavorited={favoriteIds.has(p.id)}
                  hideCustomerActions={isAgent}
                  onSelect={onSelectProperty}
                  onToggleFavorite={onToggleFavorite}
                  onSelectAgency={onSelectAgency}
                />
              ))}
            </div>
          </>
        )}
      </section>

      <section className="home-section-block">
        <div className="home-explore-grid">
          <button
            type="button"
            className="home-explore-card"
            onClick={() => onExploreListingType('SATILIK')}
          >
            <div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: 'var(--color-primary)',
                  marginBottom: '6px',
                }}
              >
                <Home size={14} />
                <span>SATILIK PORTFÖY</span>
              </div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: 'var(--color-text-dark)' }}>
                Satılık Evleri Keşfet
              </div>
              <div style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                {homeShowcase.totalSatilik} aktif satılık konut, villa ve arsa ilanı
              </div>
            </div>
            <ArrowRight size={20} color="var(--color-primary)" style={{ flexShrink: 0 }} />
          </button>

          <button
            type="button"
            className="home-explore-card"
            onClick={() => onExploreListingType('KIRALIK')}
          >
            <div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: 'var(--color-secondary)',
                  marginBottom: '6px',
                }}
              >
                <KeyRound size={14} />
                <span>KİRALIK PORTFÖY</span>
              </div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: 'var(--color-text-dark)' }}>
                Kiralık Evleri Keşfet
              </div>
              <div style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                {homeShowcase.totalKiralik} aktif kiralık daire, rezidans ve işyeri ilanı
              </div>
            </div>
            <ArrowRight size={20} color="var(--color-secondary)" style={{ flexShrink: 0 }} />
          </button>
        </div>
      </section>

      <section className="home-section-block">
        <div className="home-section-header">
          <h2 className="home-section-title">
            <TrendingUp size={20} color="var(--color-primary)" />
            <span>{homeShowcase.cityLabel} Bölgesinde Ortalama m² Fiyatları</span>
          </h2>
        </div>

        <div className="home-index-grid">
          <Card padding="md">
            <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--color-text-muted)' }}>
              Satılık Ortalama m² Birim Fiyatı
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--color-primary)', marginTop: '6px' }}>
              {homeShowcase.satilikAvgSqm > 0
                ? `${formatPriceTL(homeShowcase.satilikAvgSqm)} / m²`
                : 'Veri hesaplanıyor'}
            </div>
          </Card>

          <Card padding="md">
            <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--color-text-muted)' }}>
              Kiralık Ortalama m² Birim Fiyatı
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--color-secondary)', marginTop: '6px' }}>
              {homeShowcase.kiralikAvgSqm > 0
                ? `${formatPriceTL(homeShowcase.kiralikAvgSqm)} / m²`
                : 'Veri hesaplanıyor'}
            </div>
          </Card>

          <Card padding="md">
            <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--color-text-muted)' }}>
              {homeShowcase.cityLabel} Doğrulanmış İlan Sayısı
            </div>
            <div
              style={{
                fontSize: '22px',
                fontWeight: 800,
                color: 'var(--color-text-dark)',
                marginTop: '6px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Building2 size={20} color="var(--color-primary)" />
              <span>{homeShowcase.cityCount} Aktif İlan</span>
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
