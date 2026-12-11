import React from 'react';
import { Search, Sparkles } from 'lucide-react';
import { Button } from '../../components/core';

export interface MarketplaceHeroProps {
  heroDraftQuery: string;
  onChangeHeroDraftQuery: (q: string) => void;
  onCommitSearch: (q: string) => void;
  onOpenAiSearch: () => void;
  onQuickFilter: (
    listingType: 'SATILIK' | 'KIRALIK',
    propertyType: string,
  ) => void;
}

export function MarketplaceHero({
  heroDraftQuery,
  onChangeHeroDraftQuery,
  onCommitSearch,
  onOpenAiSearch,
  onQuickFilter,
}: MarketplaceHeroProps) {
  return (
    <section className="hepsi-hero-banner">
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '-40%',
          right: '-10%',
          width: '420px',
          height: '420px',
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(124, 29, 52, 0.38) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      <div className="hepsi-hero-inner">
        <div>
          <h1 className="hepsi-hero-title">
            Doğru Ev,{' '}
            <span className="highlight-accent">Güvenilir Süreç.</span>
          </h1>
          <p className="hepsi-hero-subtitle">
            Yetkili emlak ofisleri ve doğrulanmış portföylerle taşınmazınızı güvenle keşfedin.
          </p>
        </div>

        <div className="hepsi-hero-search-card">
          <form
            className="hepsi-hero-search-row"
            onSubmit={(e) => {
              e.preventDefault();
              onCommitSearch(heroDraftQuery);
            }}
          >
            <div className="hepsi-hero-input-box">
              <Sparkles size={17} color="var(--color-ai-accent)" />
              <input
                type="text"
                className="hepsi-hero-input"
                placeholder="Konum, ilan no ya da emlak ofisi adıyla arayın (Örn. Çankaya, Kadıköy, 3+1)"
                value={heroDraftQuery}
                onChange={(e) => onChangeHeroDraftQuery(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              pill
              leftIcon={<Search size={16} />}
            >
              Ara
            </Button>

            <Button
              variant="ai"
              size="lg"
              pill
              leftIcon={<Sparkles size={16} />}
              onClick={onOpenAiSearch}
            >
              GİB AI ile Ara
            </Button>
          </form>

          <div className="hepsi-hero-chips">
            <button
              type="button"
              className="hepsi-quick-chip"
              onClick={() => onQuickFilter('SATILIK', 'DAIRE')}
            >
              Fırsat Satılık Daireler
            </button>
            <button
              type="button"
              className="hepsi-quick-chip"
              onClick={() => onQuickFilter('KIRALIK', 'DAIRE')}
            >
              Fırsat Kiralık Daireler
            </button>
            <button
              type="button"
              className="hepsi-quick-chip"
              onClick={() => onQuickFilter('SATILIK', 'MUSTAKIL_VILLA')}
            >
              Müstakil Ev & Villalar
            </button>
            <button
              type="button"
              className="hepsi-quick-chip"
              onClick={() => onCommitSearch('Ankara')}
            >
              Ankara İlanları
            </button>
            <button
              type="button"
              className="hepsi-quick-chip"
              onClick={() => onCommitSearch('İstanbul')}
            >
              İstanbul İlanları
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
