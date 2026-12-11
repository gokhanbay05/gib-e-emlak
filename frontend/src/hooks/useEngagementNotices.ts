import { useEffect, useState } from 'react';
import { fetchPendingCancellationNotice } from '../api/appointments';
import { fetchPendingReview } from '../api/engagement';
import type {
  CalendarAppointmentRecord,
  PendingReviewItem,
  UserSession,
} from '../types';

export function useEngagementNotices(session: UserSession) {
  const [pendingReview, setPendingReview] = useState<PendingReviewItem | null>(
    null,
  );
  const [reviewDeferredForSession, setReviewDeferredForSession] =
    useState(false);
  const [pendingCancellation, setPendingCancellation] =
    useState<CalendarAppointmentRecord | null>(null);
  const [cancelNoticeDeferred, setCancelNoticeDeferred] = useState(false);

  // Tamamlanan randevu değerlendirme pop-up'ı (Müşteri giriş yaptığında / açılışta)
  useEffect(() => {
    if (session.role !== 'CUSTOMER' || !session.customer?.id) {
      setPendingReview(null);
      return;
    }
    if (reviewDeferredForSession) return;
    let cancelled = false;
    void fetchPendingReview(session.customer.id)
      .then((res) => {
        if (!cancelled) {
          setPendingReview(res.pending);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session.role, session.customer?.id, reviewDeferredForSession]);

  // Danışman / Ofis giriş yaptığında müşteri tarafından iptal edilen randevu uyarısını göster
  useEffect(() => {
    if (session.role !== 'AGENT' || !session.agency?.id) {
      setPendingCancellation(null);
      return;
    }
    if (cancelNoticeDeferred) return;
    let cancelled = false;
    void fetchPendingCancellationNotice(session.agency.id)
      .then((res) => {
        if (!cancelled) {
          setPendingCancellation(res.pending);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session.role, session.agency?.id, cancelNoticeDeferred]);

  const resetNoticeDeferrals = () => {
    setReviewDeferredForSession(false);
    setCancelNoticeDeferred(false);
  };

  return {
    pendingReview,
    setPendingReview,
    setReviewDeferredForSession,
    pendingCancellation,
    setPendingCancellation,
    setCancelNoticeDeferred,
    resetNoticeDeferrals,
  };
}
