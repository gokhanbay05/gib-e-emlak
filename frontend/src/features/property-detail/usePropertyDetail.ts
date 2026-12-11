import { useEffect, useState } from 'react';
import { checkPropertyChatAccess } from '../../api/appointments';
import { ensureChatThread } from '../../api/engagement';
import {
  addFavorite,
  fetchFavorites,
  removeFavorite,
} from '../../api/favorites';
import {
  buildPropertyPrintSheetUrl,
  fetchProperties,
  fetchPropertyById,
  openAuthenticatedPrintSheet,
} from '../../api/properties';
import { getPropertyAdvisor } from '../../lib/advisors';
import type { PropertyRecord, UserSession } from '../../types';

export interface UsePropertyDetailParams {
  propertyId: number | null;
  initialProperty: PropertyRecord | null;
  session: UserSession;
  onOpenMessages?: () => void;
  onRequireAuth: (reason: string) => void;
  onNotify: (msg: string) => void;
}

export function usePropertyDetail({
  propertyId,
  initialProperty,
  session,
  onOpenMessages,
  onRequireAuth,
  onNotify,
}: UsePropertyDetailParams) {
  const [property, setProperty] = useState<PropertyRecord | null>(initialProperty);
  const [allProperties, setAllProperties] = useState<PropertyRecord[]>([]);
  const [isFavorited, setIsFavorited] = useState(false);
  const [showPhone, setShowPhone] = useState(false);
  const [activeTab, setActiveTab] = useState('specs');
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [appointmentModalOpen, setAppointmentModalOpen] = useState(false);
  const [hasChatAccess, setHasChatAccess] = useState(false);

  const isAgent = session.role === 'AGENT';

  useEffect(() => {
    const targetId = propertyId ?? initialProperty?.id;
    if (!targetId) return;
    void fetchPropertyById(targetId)
      .then((res) => setProperty(res.property))
      .catch(() => {});
  }, [propertyId, initialProperty]);

  useEffect(() => {
    void fetchProperties({ status: 'AKTIF' })
      .then((res) => setAllProperties(res.properties))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (session.role === 'VISITOR' || !session.id || !property) {
      setIsFavorited(false);
      return;
    }
    void fetchFavorites(session.id)
      .then((res) => setIsFavorited(res.favorite_property_ids.includes(property.id)))
      .catch(() => {});
  }, [session, property]);

  useEffect(() => {
    if (session.role !== 'CUSTOMER' || !session.customer?.id || !property) {
      setHasChatAccess(false);
      return;
    }
    void checkPropertyChatAccess(property.id, session.customer.id)
      .then((res) => setHasChatAccess(res.has_access))
      .catch(() => setHasChatAccess(false));
  }, [session.role, session.customer?.id, property]);

  useEffect(() => {
    const onScroll = () => setShowStickyBar(window.scrollY > 480);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleOpenAppointment = () => {
    if (!property) return;
    if (property.status !== 'AKTIF') {
      onNotify('Bu ilan artık yayında değil.');
      return;
    }
    if (session.role === 'VISITOR') {
      onRequireAuth('Randevu oluşturmak için lütfen giriş yapınız.');
      return;
    }
    setAppointmentModalOpen(true);
  };

  const handleOpenPrintSheet = () => {
    if (!property) return;
    void openAuthenticatedPrintSheet(
      buildPropertyPrintSheetUrl(property.id, null, true),
    ).catch((err) => {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Bilgi fişi açılamadı. Lütfen tekrar deneyin.',
      );
    });
  };

  const handleToggleFavorite = async () => {
    if (!property) return;
    if (session.role === 'VISITOR') {
      onRequireAuth('İlanı favorilerinize eklemek için lütfen üye girişi yapınız.');
      return;
    }
    if (isAgent) return;
    try {
      if (isFavorited) {
        await removeFavorite(session.id, property.id);
        setIsFavorited(false);
        onNotify('İlan favorilerinizden çıkarıldı.');
      } else {
        await addFavorite(session.id, property.id);
        setIsFavorited(true);
        onNotify('İlan favorilerinize eklendi.');
      }
    } catch {
      // ignore
    }
  };

  const handleOpenChat = async () => {
    if (!property) return;
    if (session.role === 'VISITOR' || !session.customer?.id) {
      onRequireAuth('Danışmana uygulama içi mesaj göndermek için giriş yapmalısınız.');
      return;
    }
    const advisor = getPropertyAdvisor(property);
    try {
      await ensureChatThread({
        agency_id: property.agency_id || 1,
        customer_id: session.customer.id,
        property_id: property.id,
        advisor_name: advisor.full_name,
      });
      onNotify(`${advisor.full_name} ile mesajlaşma açılıyor...`);
      onOpenMessages?.();
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Alıcı olarak mesaj göndermek için önce randevu oluşturmalısınız.',
      );
    }
  };

  return {
    property,
    allProperties,
    isFavorited,
    showPhone,
    setShowPhone,
    activeTab,
    setActiveTab,
    showStickyBar,
    appointmentModalOpen,
    setAppointmentModalOpen,
    hasChatAccess,
    setHasChatAccess,
    isAgent,
    handleOpenAppointment,
    handleOpenPrintSheet,
    handleToggleFavorite,
    handleOpenChat,
  };
}
