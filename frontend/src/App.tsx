import React, { useRef, useState } from 'react';
import { AppRoutes } from './AppRoutes';
import { AppNavbar } from './components/layout';
import AiSearchModal from './components/modals/AiSearchModal';
import CancellationNoticeModal from './components/modals/CancellationNoticeModal';
import RatingModal from './components/modals/RatingModal';
import { useAppRouter } from './hooks/useAppRouter';
import { useEngagementNotices } from './hooks/useEngagementNotices';
import { useSession } from './hooks/useSession';
import { useTheme } from './hooks/useTheme';
import { pushRouteToHistory } from './lib/router';
import type { PropertyRecord, UserSession } from './types';

export function App() {
  const [selectedProperty, setSelectedProperty] =
    useState<PropertyRecord | null>(null);
  const [aiSearchOpen, setAiSearchOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3400);
  };

  const expiredRedirectRef = useRef<() => void>(() => {});
  const {
    session,
    authPromptMessage,
    setAuthPromptMessage,
    updateSession,
    clearSession,
  } = useSession(() => expiredRedirectRef.current());

  const { colorScheme, toggleColorScheme } = useTheme();
  const { route, setRoute, navigateTo, isHomeHeroMode, motionPageKey } =
    useAppRouter(session.role, showToast);

  expiredRedirectRef.current = () => {
    const next = pushRouteToHistory({ page: 'auth', authTab: 'login' }, true);
    setRoute(next);
  };

  const {
    pendingReview,
    setPendingReview,
    setReviewDeferredForSession,
    pendingCancellation,
    setPendingCancellation,
    setCancelNoticeDeferred,
    resetNoticeDeferrals,
  } = useEngagementNotices(session);

  const handleSelectProperty = (property: PropertyRecord) => {
    setSelectedProperty(property);
    navigateTo('property-detail', { propertyId: property.id });
  };

  const handleSelectAgency = (agencyId: number, advisorId?: number) => {
    navigateTo('agency-storefront', {
      agencyId,
      advisorId: advisorId ?? null,
    });
  };

  const handleRequireAuth = (reason: string) => {
    setAuthPromptMessage(reason);
    navigateTo('auth', { authTab: 'login' });
  };

  const handleLoginSuccess = (user: UserSession) => {
    resetNoticeDeferrals();
    updateSession(user);
    setAuthPromptMessage(null);
    showToast(`Hoş geldiniz, ${user.full_name}`);
    if (user.role === 'AGENT') {
      const next = pushRouteToHistory({ page: 'properties' });
      setRoute(next);
    } else {
      const next = pushRouteToHistory({
        page: 'marketplace',
        listingType: 'ALL',
        searchQuery: '',
      });
      setRoute(next);
    }
  };

  const handleLogout = () => {
    clearSession();
    showToast('Oturumunuz güvenli şekilde kapatıldı.');
    const next = pushRouteToHistory({
      page: 'marketplace',
      listingType: 'ALL',
      searchQuery: '',
    });
    setRoute(next);
  };

  return (
    <div>
      <AppNavbar
        activePage={route.page}
        listingType={route.listingType}
        isHomeHeroMode={isHomeHeroMode}
        session={session}
        colorScheme={colorScheme}
        searchQuery={route.searchQuery}
        onSearchSubmit={(submittedText) => {
          const cleaned = submittedText.trim();
          if (route.page === 'agencies-directory') {
            navigateTo('agencies-directory', { searchQuery: cleaned });
          } else {
            navigateTo('marketplace', {
              listingType: route.listingType,
              searchQuery: cleaned,
            });
          }
        }}
        onToggleColorScheme={toggleColorScheme}
        onNavigate={(page, opts) =>
          navigateTo(page, {
            ...opts,
            ...(opts?.searchQuery === ''
              ? { city: '', district: '', neighborhood: '' }
              : {}),
          })
        }
        onLogout={handleLogout}
      />

      <div
        style={{
          position: 'relative',
          overflowX: 'clip',
          minHeight: 'calc(100vh - var(--navbar-height, 68px))',
        }}
      >
        <AppRoutes
          route={route}
          session={session}
          selectedProperty={selectedProperty}
          authPromptMessage={authPromptMessage}
          isHomeHeroMode={isHomeHeroMode}
          motionPageKey={motionPageKey}
          navigateTo={navigateTo}
          onSelectProperty={handleSelectProperty}
          onSelectAgency={handleSelectAgency}
          onRequireAuth={handleRequireAuth}
          onLoginSuccess={handleLoginSuccess}
          onSessionUpdate={updateSession}
          onLogout={handleLogout}
          onOpenAiSearch={() => setAiSearchOpen(true)}
          onNotify={showToast}
        />
      </div>

      <AiSearchModal
        isOpen={aiSearchOpen}
        onClose={() => setAiSearchOpen(false)}
        onSelectProperty={handleSelectProperty}
      />

      <RatingModal
        pending={pendingReview}
        session={session}
        onRemindLater={() => {
          setPendingReview(null);
          setReviewDeferredForSession(true);
        }}
        onCompleted={(msg) => {
          setPendingReview(null);
          showToast(msg);
        }}
      />

      <CancellationNoticeModal
        pending={pendingCancellation}
        onRemindLater={() => {
          setPendingCancellation(null);
          setCancelNoticeDeferred(true);
        }}
        onDismissed={(msg) => {
          setPendingCancellation(null);
          showToast(msg);
        }}
      />

      {toastMessage && <div className="app-toast">{toastMessage}</div>}
    </div>
  );
}

export default App;
