import React from 'react';
import type { NavigateOptions } from './hooks/useAppRouter';
import type { RouteState } from './lib/router';
import AgenciesDirectoryPage from './pages/AgenciesDirectoryPage';
import AgencyProfilePage from './pages/AgencyProfilePage';
import AgencyStorefrontPage from './pages/AgencyStorefrontPage';
import AuthPage from './pages/AuthPage';
import CalendarPage from './pages/CalendarPage';
import CustomersPage from './pages/CustomersPage';
import MarketplacePage from './pages/MarketplacePage';
import ProfilePage from './pages/ProfilePage';
import PropertiesPage from './pages/PropertiesPage';
import PropertyDetailPage from './pages/PropertyDetailPage';
import ReportsPage from './pages/ReportsPage';
import SellRequestPage from './pages/SellRequestPage';
import type { NavDestination, PropertyRecord, UserSession } from './types';

export interface AppRoutesProps {
  route: RouteState;
  session: UserSession;
  selectedProperty: PropertyRecord | null;
  authPromptMessage: string | null;
  isHomeHeroMode: boolean;
  motionPageKey: string;
  navigateTo: (page: NavDestination, opts?: NavigateOptions) => void;
  onSelectProperty: (property: PropertyRecord) => void;
  onSelectAgency: (agencyId: number, advisorId?: number) => void;
  onRequireAuth: (reason: string) => void;
  onLoginSuccess: (user: UserSession) => void;
  onSessionUpdate: (user: UserSession) => void;
  onLogout: () => void;
  onOpenAiSearch: () => void;
  onNotify: (msg: string) => void;
}

export function AppRoutes({
  route,
  session,
  selectedProperty,
  authPromptMessage,
  isHomeHeroMode,
  motionPageKey,
  navigateTo,
  onSelectProperty,
  onSelectAgency,
  onRequireAuth,
  onLoginSuccess,
  onSessionUpdate,
  onLogout,
  onOpenAiSearch,
  onNotify,
}: AppRoutesProps) {
  const isAllowedCorporate = session.role === 'AGENT';

  return (
    <div key={motionPageKey} style={{ width: '100%' }}>
      {route.page === 'marketplace' && (
        <MarketplacePage
          session={session}
          committedSearchQuery={route.searchQuery}
          initialListingType={route.listingType}
          initialCity={route.city}
          initialDistrict={route.district}
          initialNeighborhood={route.neighborhood}
          displayMode={route.viewMode}
          onChangeDisplayMode={(m) =>
            navigateTo('marketplace', { viewMode: m })
          }
          isHomeHeroMode={isHomeHeroMode}
          onCommitSearch={(q) =>
            navigateTo('marketplace', {
              listingType: route.listingType,
              searchQuery: q.trim(),
            })
          }
          onChangeListingType={(tx) =>
            navigateTo('marketplace', {
              listingType: tx,
              searchQuery: tx === 'ALL' ? '' : route.searchQuery,
              ...(tx === 'ALL'
                ? { city: '', district: '', neighborhood: '' }
                : {}),
            })
          }
          onSelectProperty={onSelectProperty}
          onSelectAgency={onSelectAgency}
          onRequireAuth={onRequireAuth}
          onOpenAiSearch={onOpenAiSearch}
          onNotify={onNotify}
        />
      )}

      {route.page === 'property-detail' && (
        <PropertyDetailPage
          propertyId={route.propertyId}
          initialProperty={selectedProperty}
          session={session}
          onSelectProperty={onSelectProperty}
          onSelectAgency={onSelectAgency}
          onBackToMarketplace={(filters) =>
            navigateTo('marketplace', {
              listingType: filters?.listingType ?? 'ALL',
              city: filters?.city ?? '',
              district: filters?.district ?? '',
              neighborhood: filters?.neighborhood ?? '',
              searchQuery: '',
            })
          }
          onOpenMessages={() =>
            navigateTo('profile', { profileTab: 'messages' })
          }
          onRequireAuth={onRequireAuth}
          onNotify={onNotify}
        />
      )}

      {route.page === 'agencies-directory' && (
        <AgenciesDirectoryPage
          committedSearchQuery={route.searchQuery}
          onSelectAgency={(agId) => onSelectAgency(agId)}
          onBackToHome={() =>
            navigateTo('marketplace', { listingType: 'ALL', searchQuery: '' })
          }
        />
      )}

      {route.page === 'agency-storefront' && (
        <AgencyStorefrontPage
          agencyId={route.agencyId}
          initialAdvisorId={route.advisorId}
          session={session}
          onSelectProperty={onSelectProperty}
          onBackToDirectory={() => navigateTo('agencies-directory')}
          onBackToMarketplace={() =>
            navigateTo('marketplace', {
              listingType: 'ALL',
              city: '',
              district: '',
              neighborhood: '',
              searchQuery: '',
            })
          }
          onRequireAuth={onRequireAuth}
          onNotify={onNotify}
        />
      )}

      {route.page === 'auth' && (
        <AuthPage
          initialTab={route.authTab}
          authPromptMessage={authPromptMessage}
          onLoginSuccess={onLoginSuccess}
        />
      )}

      {route.page === 'profile' && (
        <ProfilePage
          session={session}
          initialTab={route.profileTab}
          onTabChange={(tab) => navigateTo('profile', { profileTab: tab })}
          onSessionUpdate={onSessionUpdate}
          onSelectProperty={onSelectProperty}
          onOpenProperty={(propId) =>
            navigateTo('property-detail', { propertyId: propId })
          }
          onLogout={onLogout}
          onNotify={onNotify}
        />
      )}

      {route.page === 'sell-request' && session.role === 'VISITOR' && (
        <AuthPage
          initialTab="login"
          authPromptMessage="Evini satmak veya kiraya vermek için lütfen üye girişi yapınız."
          onLoginSuccess={onLoginSuccess}
        />
      )}

      {route.page === 'sell-request' && session.role !== 'VISITOR' && (
        <SellRequestPage
          session={session}
          onInspectAgency={(agId) => onSelectAgency(agId)}
          onSuccess={(msg) => {
            onNotify(msg);
            if (session.role === 'CUSTOMER') {
              navigateTo('profile', { profileTab: 'sell-requests' });
            } else {
              navigateTo('marketplace', {
                listingType: 'ALL',
                searchQuery: '',
              });
            }
          }}
        />
      )}

      {isAllowedCorporate && route.page === 'calendar' && (
        <CalendarPage
          session={session}
          onSelectProperty={(propertyId) =>
            navigateTo('property-detail', { propertyId })
          }
          onNotify={onNotify}
        />
      )}

      {isAllowedCorporate && route.page === 'properties' && (
        <PropertiesPage
          session={session}
          globalSearchQuery={route.searchQuery}
          onSelectProperty={onSelectProperty}
          onNotify={onNotify}
        />
      )}

      {isAllowedCorporate && route.page === 'customers' && (
        <CustomersPage
          session={session}
          globalSearchQuery={route.searchQuery}
          onSelectProperty={onSelectProperty}
          onNotify={onNotify}
        />
      )}

      {isAllowedCorporate && route.page === 'agency' && (
        <AgencyProfilePage
          session={session}
          onPreviewStorefront={(agId) => onSelectAgency(agId)}
          onNotify={onNotify}
        />
      )}

      {isAllowedCorporate && route.page === 'reports' && (
        <ReportsPage session={session} />
      )}
    </div>
  );
}

export default AppRoutes;
