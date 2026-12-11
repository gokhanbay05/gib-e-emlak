import React, { useEffect, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import type { NavDestination, UserSession } from '../../types';
import type { AuthTabKey, ProfileTabKey } from '../../lib/router';
import { cn } from '../../lib/utils';
import { Button } from '../core';
import { NavbarLinks } from './navbar/NavbarLinks';
import { NavbarDesktopSearch, NavbarMobileSearch } from './navbar/NavbarSearch';
import { UserPopoverMenu } from './navbar/UserPopoverMenu';
import '../../css/layout/AppNavbar.css';

export interface AppNavbarProps {
  activePage: NavDestination;
  listingType: 'ALL' | 'SATILIK' | 'KIRALIK';
  isHomeHeroMode: boolean;
  session: UserSession;
  colorScheme: 'light' | 'dark';
  searchQuery: string;
  onSearchSubmit: (submittedText: string) => void;
  onToggleColorScheme: () => void;
  onNavigate: (
    page: NavDestination,
    opts?: {
      profileTab?: ProfileTabKey;
      authTab?: AuthTabKey;
      listingType?: 'ALL' | 'SATILIK' | 'KIRALIK';
      agencyId?: number | null;
      searchQuery?: string;
    },
  ) => void;
  onLogout: () => void;
}

export function AppNavbar({
  activePage,
  listingType,
  isHomeHeroMode,
  session,
  colorScheme,
  searchQuery,
  onSearchSubmit,
  onToggleColorScheme,
  onNavigate,
  onLogout,
}: AppNavbarProps) {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [draftSearch, setDraftSearch] = useState(searchQuery);

  const isVisitor = session.role === 'VISITOR';
  const isAgent = session.role === 'AGENT';

  useEffect(() => {
    setDraftSearch(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    setMobileSearchOpen(false);
  }, [activePage, listingType]);

  const showTopSearchBar =
    !isHomeHeroMode &&
    (activePage === 'marketplace' || activePage === 'property-detail');

  return (
    <>
      <header className="app-navbar">
        <div className="app-navbar-inner">
          {/* Sol Küme: Çizimdeki Mimari GİB [e-emlak] Logosu + İkon/Yazı Menüleri */}
          <div className="navbar-left-cluster">
            <button
              type="button"
              className="brand-logo-link"
              onClick={() =>
                onNavigate('marketplace', {
                  listingType: 'ALL',
                  searchQuery: '',
                })
              }
            >
              <span className="brand-gib-text">GİB</span>
              <span className="brand-eemlak-box">e-emlak</span>
            </button>

            <NavbarLinks
              activePage={activePage}
              listingType={listingType}
              searchQuery={searchQuery}
              isAgent={isAgent}
              onNavigate={onNavigate}
            />
          </div>

          {/* Orta Sabit Slot (Masaüstü Arama Çubuğu) */}
          <NavbarDesktopSearch
            visible={showTopSearchBar}
            draftSearch={draftSearch}
            onChangeDraft={setDraftSearch}
            onSubmit={onSearchSubmit}
          />

          {/* Sağ Aksiyonlar: [Mobil Arama İkonu] + [Sat/İlan Ekle] + [En Sağda PP Avatar & Tema Menüsü] */}
          <div className="navbar-actions">
            {showTopSearchBar && (
              <button
                type="button"
                className={cn(
                  'mobile-search-toggle-btn',
                  mobileSearchOpen && 'is-open',
                )}
                onClick={() => setMobileSearchOpen((v) => !v)}
                aria-label="Arama Çubuğunu Aç"
                title="Ara"
              >
                {mobileSearchOpen ? <X size={17} /> : <Search size={17} />}
              </button>
            )}

            {!isAgent && (
              <Button
                variant="primary"
                size="sm"
                className="navbar-cta-btn"
                leftIcon={<Plus size={16} />}
                onClick={() =>
                  isVisitor
                    ? onNavigate('auth', { authTab: 'login' })
                    : onNavigate('sell-request')
                }
                title="Evini Sat / Kiraya Ver"
              >
                <span className="nav-cta-text">Evini Sat / Kiraya Ver</span>
              </Button>
            )}

            {/* En Sağda PP / Hesap Tetikleyici (Popover menüsü sağa hizalı olduğu için ekran dışına taşmaz) */}
            <UserPopoverMenu
              session={session}
              colorScheme={colorScheme}
              onToggleColorScheme={onToggleColorScheme}
              onNavigate={onNavigate}
              onLogout={onLogout}
            />
          </div>
        </div>
      </header>

      {/* Mobilde Büyüteç İkonuna Tıklanınca Açılan Arama Barı */}
      <NavbarMobileSearch
        visible={showTopSearchBar && mobileSearchOpen}
        draftSearch={draftSearch}
        onChangeDraft={setDraftSearch}
        onSubmit={onSearchSubmit}
        onClose={() => setMobileSearchOpen(false)}
      />
    </>
  );
}

export default AppNavbar;
