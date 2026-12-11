import React from 'react';
import { Building2, Camera, Lock } from 'lucide-react';
import { Avatar, Button, Card, Input } from '../../components/core';
import type { UserSession } from '../../types';
import { formatTurkishPhone, sanitizeNameInput } from '../../utils/formatters';

export interface ProfileAccountTabProps {
  session: UserSession;
  isAgent: boolean;
  avatarUrl: string;
  uploadingAvatar: boolean;
  avatarInputRef: React.RefObject<HTMLInputElement | null>;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  newPassword: string;
  onAvatarSelected: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onChangeFirstName: (val: string) => void;
  onChangeLastName: (val: string) => void;
  onChangeEmail: (val: string) => void;
  onChangePhone: (val: string) => void;
  onChangeNewPassword: (val: string) => void;
  onOpenPasswordModal: () => void;
}

export function ProfileAccountTab({
  session,
  isAgent,
  avatarUrl,
  uploadingAvatar,
  avatarInputRef,
  firstName,
  lastName,
  email,
  phone,
  newPassword,
  onAvatarSelected,
  onChangeFirstName,
  onChangeLastName,
  onChangeEmail,
  onChangePhone,
  onChangeNewPassword,
  onOpenPasswordModal,
}: ProfileAccountTabProps) {
  return (
    <Card padding="lg">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
          paddingBottom: '18px',
          marginBottom: '18px',
          borderBottom: '1px solid var(--color-border-default)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <Avatar src={avatarUrl || session.avatar_url} name={session.full_name} size="xl" />
          <div>
            <div style={{ fontWeight: 700, fontSize: '15px' }}>
              Profil Fotoğrafı
            </div>
            <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
              Mesajlaşma ve değerlendirmelerde görünecek profil görseliniz (PNG / JPG / WebP)
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%' }}>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={onAvatarSelected}
          />
          <Button
            variant="outline"
            size="sm"
            pill
            disabled={uploadingAvatar}
            leftIcon={<Camera size={15} />}
            onClick={() => avatarInputRef.current?.click()}
          >
            {uploadingAvatar ? 'Yükleniyor...' : 'Fotoğraf Seç & Yükle'}
          </Button>
        </div>
      </div>

      <h3 style={{ margin: '0 0 16px', fontSize: '17px', fontWeight: 700 }}>
        Kişisel Bilgiler ve Güvenlik Ayarları
      </h3>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '16px',
        }}
      >
        <Input
          label="Ad"
          value={firstName}
          onChange={(e) => onChangeFirstName(sanitizeNameInput(e.target.value))}
        />
        <Input
          label="Soyad"
          value={lastName}
          onChange={(e) => onChangeLastName(sanitizeNameInput(e.target.value))}
        />
        <Input
          label="E-Posta Adresi"
          type="email"
          value={email}
          onChange={(e) => onChangeEmail(e.target.value)}
        />
        <Input
          label="Cep Telefonu"
          value={phone}
          onChange={(e) => onChangePhone(formatTurkishPhone(e.target.value))}
        />
        <Input
          label="Yeni Şifre (Değiştirmek istemiyorsanız boş bırakın)"
          type="password"
          value={newPassword}
          onChange={(e) => onChangeNewPassword(e.target.value)}
          placeholder="Yeni şifreniz"
        />
      </div>

      {isAgent && session.agency && (
        <div
          style={{
            marginTop: '20px',
            padding: '14px 16px',
            borderRadius: '12px',
            backgroundColor: 'var(--color-bg-surface-alt)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <Building2 size={20} color="var(--color-primary)" style={{ flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
              Bağlı Kurumsal İşletme: {session.agency.name}
            </div>
            <div
              style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}
            >
              Taşınmaz Ticareti Yetki Belge No:{' '}
              <strong>{session.agency.ttbs_document_no}</strong> •{' '}
              {session.agency.address}
            </div>
          </div>
        </div>
      )}

      <div
        style={{
          marginTop: '20px',
          display: 'flex',
          justifyContent: 'flex-end',
        }}
      >
        <Button
          variant="primary"
          pill
          leftIcon={<Lock size={15} />}
          onClick={onOpenPasswordModal}
        >
          Bilgilerimi Güncelle
        </Button>
      </div>
    </Card>
  );
}
