import React, { useEffect, useRef, useState } from 'react';
import { AppRoutes } from './AppRoutes';
import { AppNavbar } from './components/layout';
import AiSearchModal from './components/modals/AiSearchModal';
import CancellationNoticeModal from './components/modals/CancellationNoticeModal';
import RatingModal from './components/modals/RatingModal';
import { useAppRouter } from './hooks/useAppRouter';
import { useEngagementNotices } from './hooks/useEngagementNotices';
import { useSession } from './hooks/useSession';
import { useTheme } from './hooks/useTheme';
import { initAnalytics, trackEvent } from './lib/analytics';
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

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    const parts: string[] = [route.page];
    if (route.listingType !== 'ALL') parts.push(route.listingType);
    if (route.viewMode !== 'grid') parts.push(`görünüm:${route.viewMode}`);
    if (route.propertyId) parts.push(`ilan:#${route.propertyId}`);
    if (route.agencyId) parts.push(`ofis:#${route.agencyId}`);
    trackEvent('Sayfa', parts.join(' · '));
  }, [
    route.page,
    route.listingType,
    route.viewMode,
    route.propertyId,
    route.agencyId,
  ]);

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
    trackEvent('İlan Detayı', `#${property.id} — ${property.title}`);
    navigateTo('property-detail', { propertyId: property.id });
  };

  const handleSelectAgency = (agencyId: number, advisorId?: number) => {
    trackEvent('Emlak Ofisi', `Ofis #${agencyId}`);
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
    trackEvent('Oturum', `Giriş yapıldı (${user.role})`);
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
    trackEvent('Oturum', 'Çıkış yapıldı');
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
          onOpenAiSearch={() => {
            trackEvent('AI Arama', 'AI Arama modalı açıldı');
            setAiSearchOpen(true);
          }}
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
