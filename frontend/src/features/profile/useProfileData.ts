import React, { useEffect, useRef, useState } from 'react';
import { fetchAgencySellRequests } from '../../api/agencies';
import {
  cancelAppointment,
  fetchCalendarOverview,
} from '../../api/appointments';
import { updateProfile } from '../../api/auth';
import { ensureChatThread, uploadAvatarFile } from '../../api/engagement';
import { fetchFavorites, removeFavorite } from '../../api/favorites';
import type { ProfileTabKey } from '../../lib/router';
import type {
  AgencySellRequestSummary,
  CalendarAppointmentRecord,
  FavoriteItemRecord,
  UserSession,
} from '../../types';
import type { AppointmentStatusFilter } from './ProfileAppointmentsTab';

export function useProfileData({
  session,
  initialTab,
  onTabChange,
  onSessionUpdate,
  onNotify,
}: {
  session: UserSession;
  initialTab: ProfileTabKey;
  onTabChange?: (tab: ProfileTabKey) => void;
  onSessionUpdate: (user: UserSession) => void;
  onNotify: (msg: string) => void;
}) {
  const isAgent = session.role === 'AGENT';
  const [activeTab, setActiveTab] = useState<ProfileTabKey>(
    isAgent ? (initialTab === 'messages' ? 'messages' : 'security') : initialTab,
  );
  const [favorites, setFavorites] = useState<FavoriteItemRecord[]>([]);
  const [appointments, setAppointments] = useState<CalendarAppointmentRecord[]>([]);
  const [sellRequests, setSellRequests] = useState<AgencySellRequestSummary[]>([]);

  const nameParts = session.full_name.split(' ');
  const [firstName, setFirstName] = useState(nameParts[0] ?? '');
  const [lastName, setLastName] = useState(nameParts.slice(1).join(' ') || '');
  const [email, setEmail] = useState(session.email);
  const [phone, setPhone] = useState(session.phone);
  const [newPassword, setNewPassword] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(session.avatar_url || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedChatThreadId, setSelectedChatThreadId] = useState<number | null>(null);
  const [cancelTarget, setCancelTarget] = useState<CalendarAppointmentRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [appointmentStatusFilter, setAppointmentStatusFilter] =
    useState<AppointmentStatusFilter>('ALL');

  useEffect(() => {
    setActiveTab(
      isAgent ? (initialTab === 'messages' ? 'messages' : 'security') : initialTab,
    );
  }, [initialTab, isAgent]);

  useEffect(() => {
    setAvatarUrl(session.avatar_url || '');
  }, [session.avatar_url]);

  useEffect(() => {
    if (isAgent || !session.id) return;
    const loadCustomerData = () => {
      void fetchFavorites(session.id).then((res) => setFavorites(res.favorites)).catch(() => {});
      if (session.customer?.id) {
        void fetchCalendarOverview({ agency_id: 0, customer_id: session.customer.id })
          .then((res) => setAppointments(res.appointments))
          .catch(() => {});
        void fetchAgencySellRequests(0, session.customer.id)
          .then((res) => setSellRequests(res.sell_requests))
          .catch(() => {});
      }
    };
    loadCustomerData();
    window.addEventListener('focus', loadCustomerData);
    return () => window.removeEventListener('focus', loadCustomerData);
  }, [session, isAgent]);

  const handleRemoveFavorite = async (propertyId: number) => {
    await removeFavorite(session.id, propertyId);
    setFavorites((prev) => prev.filter((f) => f.property_id !== propertyId));
    onNotify('İlan favorilerinizden çıkarıldı.');
  };

  const handleConfirmCancelAppointment = async () => {
    if (!cancelTarget) return;
    setSaving(true);
    try {
      const res = await cancelAppointment(cancelTarget.id, cancelReason.trim());
      setAppointments((prev) =>
        prev.map((a) => (a.id === cancelTarget.id ? res.appointment : a)),
      );
      setCancelTarget(null);
      setCancelReason('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Randevu iptal edilemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenAppointmentChat = async (appt: CalendarAppointmentRecord) => {
    if (!session.customer?.id) return;
    try {
      const res = await ensureChatThread({
        agency_id: appt.agency_id,
        customer_id: session.customer.id,
        property_id: appt.property_id,
        advisor_name: appt.advisor_name,
      });
      setSelectedChatThreadId(res.thread.id);
      setActiveTab('messages');
      onTabChange?.('messages');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Sohbet odası açılamadı.');
    }
  };

  const handleConfirmUpdateProfile = async () => {
    if (!currentPassword.trim()) {
      setErrorMsg('Değişiklikleri kaydetmek için mevcut şifrenizi giriniz.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await updateProfile(session.id, {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        avatar_url: avatarUrl || undefined,
        current_password: currentPassword,
        new_password: newPassword.trim() || undefined,
      });
      onSessionUpdate(res.user);
      setPasswordModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      onNotify('Profil ve hesap bilgileriniz başarıyla güncellendi.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Bilgiler güncellenemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const res = await uploadAvatarFile(file);
      setAvatarUrl(res.url);
      onSessionUpdate({ ...session, avatar_url: res.url });
      onNotify('Profil fotoğrafı yüklendi! Kalıcı kayıt için "Bilgilerimi Güncelle" ile onaylayabilirsiniz.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Fotoğraf yüklenemedi.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  return {
    isAgent, activeTab, setActiveTab, favorites, appointments, sellRequests,
    firstName, setFirstName, lastName, setLastName, email, setEmail,
    phone, setPhone, newPassword, setNewPassword, avatarUrl, uploadingAvatar,
    avatarInputRef, passwordModalOpen, setPasswordModalOpen, currentPassword,
    setCurrentPassword, saving, errorMsg, setErrorMsg, selectedChatThreadId,
    cancelTarget, setCancelTarget, cancelReason, setCancelReason,
    appointmentStatusFilter, setAppointmentStatusFilter,
    handleRemoveFavorite, handleConfirmCancelAppointment,
    handleOpenAppointmentChat, handleConfirmUpdateProfile, handleAvatarSelected,
  };
}
