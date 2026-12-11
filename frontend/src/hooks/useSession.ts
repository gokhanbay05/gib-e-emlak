import { useEffect, useRef, useState } from 'react';
import { clearStoredAuthToken, getStoredAuthToken } from '../api/client';
import { VISITOR_SESSION, type UserSession } from '../types';

const SESSION_STORAGE_KEY = 'gib_emlak_session_v3';

export function useSession(onSessionExpired?: () => void) {
  const [session, setSession] = useState<UserSession>(() => {
    try {
      const saved = localStorage.getItem(SESSION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as UserSession;
        if (parsed.role !== 'VISITOR' && !getStoredAuthToken()) {
          localStorage.removeItem(SESSION_STORAGE_KEY);
          return VISITOR_SESSION;
        }
        return parsed;
      }
    } catch {
      // ignore
    }
    return VISITOR_SESSION;
  });

  const [authPromptMessage, setAuthPromptMessage] = useState<string | null>(
    null,
  );

  const onExpiredRef = useRef(onSessionExpired);
  onExpiredRef.current = onSessionExpired;

  const updateSession = (user: UserSession) => {
    setSession(user);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
  };

  const clearSession = () => {
    clearStoredAuthToken();
    setSession(VISITOR_SESSION);
    localStorage.removeItem(SESSION_STORAGE_KEY);
  };

  useEffect(() => {
    const onExpired = () => {
      clearStoredAuthToken();
      setSession(VISITOR_SESSION);
      localStorage.removeItem(SESSION_STORAGE_KEY);
      setAuthPromptMessage(
        'Oturum süreniz doldu veya güvenlik doğrulaması gerekiyor. Lütfen tekrar giriş yapınız.',
      );
      onExpiredRef.current?.();
    };
    window.addEventListener('gib-auth-expired', onExpired);
    return () => window.removeEventListener('gib-auth-expired', onExpired);
  }, []);

  return {
    session,
    authPromptMessage,
    setAuthPromptMessage,
    updateSession,
    clearSession,
  };
}
