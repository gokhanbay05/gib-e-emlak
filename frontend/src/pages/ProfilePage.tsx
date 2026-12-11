import React from 'react';
import {
  Calendar,
  FileText,
  Heart,
  LogOut,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import ChatPanel from '../components/chat/ChatPanel';
import { Avatar, Badge, Button, Card, Tabs } from '../components/core';
import { PageContainer } from '../components/layout';
import { CancelAppointmentModal } from '../features/profile/CancelAppointmentModal';
import { PasswordVerifyModal } from '../features/profile/PasswordVerifyModal';
import { ProfileAccountTab } from '../features/profile/ProfileAccountTab';
import { ProfileAppointmentsTab } from '../features/profile/ProfileAppointmentsTab';
import { ProfileFavoritesTab } from '../features/profile/ProfileFavoritesTab';
import { ProfileSellRequestsTab } from '../features/profile/ProfileSellRequestsTab';
import { useProfileData } from '../features/profile/useProfileData';
import type { ProfileTabKey } from '../lib/router';
import type { PropertyRecord, UserSession } from '../types';

export interface ProfilePageProps {
  session: UserSession;
  initialTab?: ProfileTabKey;
  onTabChange?: (tab: ProfileTabKey) => void;
  onSessionUpdate: (user: UserSession) => void;
  onSelectProperty: (property: PropertyRecord) => void;
  onOpenProperty?: (propertyId: number) => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

/**
 * Yan çekmecesiz (LayoutPanel/Drawer olmadan), yatay sekmeli "Profilim" sayfası.
 * Emlakçı (AGENT) rolündeyken müşteri sekmeleri (Favorilerim, Randevularım, Satış Başvurularım) gizlenir.
 */
export function ProfilePage({
  session,
  initialTab = 'favorites',
  onTabChange,
  onSessionUpdate,
  onSelectProperty,
  onOpenProperty,
  onLogout,
  onNotify,
}: ProfilePageProps) {
  const data = useProfileData({
    session,
    initialTab,
    onTabChange,
    onSessionUpdate,
    onNotify,
  });

  const tabItems = data.isAgent
    ? [
        { value: 'messages', label: 'Müşteri Mesajları', icon: <MessageSquare size={15} /> },
        { value: 'security', label: 'Hesap Bilgilerim & Güvenlik', icon: <ShieldCheck size={15} /> },
      ]
    : [
        { value: 'favorites', label: 'Favori İlanlarım', icon: <Heart size={15} />, count: data.favorites.length },
        { value: 'appointments', label: 'Randevularım', icon: <Calendar size={15} />, count: data.appointments.length },
        { value: 'sell-requests', label: 'Satış & Kiralama Başvurularım', icon: <FileText size={15} />, count: data.sellRequests.length },
        { value: 'messages', label: 'Mesajlarım', icon: <MessageSquare size={15} /> },
        { value: 'security', label: 'Hesap Bilgilerim & Güvenlik', icon: <ShieldCheck size={15} /> },
      ];

  return (
    <PageContainer
      size="default"
      title="Profilim"
      actions={
        <Button
          variant="danger"
          size="sm"
          pill
          leftIcon={<LogOut size={14} />}
          onClick={onLogout}
        >
          Oturumu Kapat
        </Button>
      }
    >
      {/* Üst Kullanıcı Kimlik Özeti Kartı */}
      <Card style={{ marginBottom: '18px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
            <Avatar src={data.avatarUrl || session.avatar_url} name={session.full_name} size="lg" />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '18px', fontWeight: 800 }}>
                {session.full_name}
              </div>
              <div
                style={{
                  fontSize: '13px',
                  color: 'var(--color-text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '6px 10px',
                  marginTop: '2px',
                  wordBreak: 'break-word',
                }}
              >
                <span>{session.email}</span>
                <span>•</span>
                <span style={{ whiteSpace: 'nowrap' }}>{session.phone}</span>
              </div>
            </div>
          </div>

          <Badge variant={data.isAgent ? 'verified' : 'primary'}>
            {data.isAgent
              ? `Kurumsal Emlak Danışmanı (${session.agency?.name ?? ''})`
              : 'Bireysel Müşteri Hesabı'}
          </Badge>
        </div>
      </Card>

      <div style={{ marginBottom: '18px' }}>
        <Tabs
          variant="pills"
          items={tabItems}
          value={data.activeTab}
          onChange={(val) => {
            const next = val as ProfileTabKey;
            data.setActiveTab(next);
            onTabChange?.(next);
          }}
        />
      </div>

      {!data.isAgent && data.activeTab === 'favorites' && (
        <ProfileFavoritesTab
          favorites={data.favorites}
          onSelectProperty={onSelectProperty}
          onRemoveFavorite={(id) => void data.handleRemoveFavorite(id)}
        />
      )}

      {!data.isAgent && data.activeTab === 'appointments' && (
        <ProfileAppointmentsTab
          appointments={data.appointments}
          statusFilter={data.appointmentStatusFilter}
          onChangeStatusFilter={data.setAppointmentStatusFilter}
          onOpenAppointmentChat={(appt) => void data.handleOpenAppointmentChat(appt)}
          onRequestCancelAppointment={(appt) => {
            data.setCancelTarget(appt);
            data.setCancelReason('');
          }}
        />
      )}

      {!data.isAgent && data.activeTab === 'sell-requests' && (
        <ProfileSellRequestsTab
          sellRequests={data.sellRequests}
          onOpenMessages={() => {
            data.setActiveTab('messages');
            onTabChange?.('messages');
          }}
          onOpenProperty={onOpenProperty}
        />
      )}

      {data.activeTab === 'messages' && (
        <ChatPanel
          session={session}
          initialThreadId={data.selectedChatThreadId}
          onOpenProperty={onOpenProperty}
          onNotify={onNotify}
        />
      )}

      {data.activeTab === 'security' && (
        <ProfileAccountTab
          session={session}
          isAgent={data.isAgent}
          avatarUrl={data.avatarUrl}
          uploadingAvatar={data.uploadingAvatar}
          avatarInputRef={data.avatarInputRef}
          firstName={data.firstName}
          lastName={data.lastName}
          email={data.email}
          phone={data.phone}
          newPassword={data.newPassword}
          onAvatarSelected={(e) => void data.handleAvatarSelected(e)}
          onChangeFirstName={data.setFirstName}
          onChangeLastName={data.setLastName}
          onChangeEmail={data.setEmail}
          onChangePhone={data.setPhone}
          onChangeNewPassword={data.setNewPassword}
          onOpenPasswordModal={() => {
            data.setErrorMsg(null);
            data.setPasswordModalOpen(true);
          }}
        />
      )}

      <PasswordVerifyModal
        isOpen={data.passwordModalOpen}
        currentPassword={data.currentPassword}
        saving={data.saving}
        errorMsg={data.errorMsg}
        onClose={() => data.setPasswordModalOpen(false)}
        onChangePassword={data.setCurrentPassword}
        onConfirm={() => void data.handleConfirmUpdateProfile()}
      />

      <CancelAppointmentModal
        cancelTarget={data.cancelTarget}
        cancelReason={data.cancelReason}
        saving={data.saving}
        onClose={() => data.setCancelTarget(null)}
        onChangeReason={data.setCancelReason}
        onConfirm={() => void data.handleConfirmCancelAppointment()}
      />
    </PageContainer>
  );
}

export default ProfilePage;
