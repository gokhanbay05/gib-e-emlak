import React from 'react';
import { ImagePlus, Lock, Mail, Phone, Trash2 } from 'lucide-react';
import { Button, Input } from '../../components/core';
import { formatTurkishPhone, sanitizeNameInput } from '../../utils/formatters';
import { KvkkConsentCheckbox } from './KvkkConsentModal';

export interface RegisterCustomerFormProps {
  firstName: string;
  lastName: string;
  regEmail: string;
  regPhone: string;
  regPassword: string;
  regAvatarUrl: string;
  avatarUploading: boolean;
  avatarError: string | null;
  avatarFileRef: React.RefObject<HTMLInputElement | null>;
  kvkkAccepted: boolean;
  fieldErrors: Record<string, string>;
  submitting: boolean;
  onChangeFirstName: (val: string) => void;
  onChangeLastName: (val: string) => void;
  onChangeRegEmail: (val: string) => void;
  onChangeRegPhone: (val: string) => void;
  onChangeRegPassword: (val: string) => void;
  onAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearAvatar: () => void;
  onToggleKvkk: (checked: boolean) => void;
  onOpenKvkkModal: () => void;
  onSubmit: () => void;
}

export function RegisterCustomerForm({
  firstName,
  lastName,
  regEmail,
  regPhone,
  regPassword,
  regAvatarUrl,
  avatarUploading,
  avatarError,
  avatarFileRef,
  kvkkAccepted,
  fieldErrors,
  submitting,
  onChangeFirstName,
  onChangeLastName,
  onChangeRegEmail,
  onChangeRegPhone,
  onChangeRegPassword,
  onAvatarChange,
  onClearAvatar,
  onToggleKvkk,
  onOpenKvkkModal,
  onSubmit,
}: RegisterCustomerFormProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '13px',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
          gap: '10px',
        }}
      >
        <Input
          label="Adınız"
          value={firstName}
          onChange={(e) => onChangeFirstName(sanitizeNameInput(e.target.value))}
          error={fieldErrors.first_name}
          placeholder="Ad"
        />
        <Input
          label="Soyadınız"
          value={lastName}
          onChange={(e) => onChangeLastName(sanitizeNameInput(e.target.value))}
          error={fieldErrors.last_name}
          placeholder="Soyad"
        />
      </div>

      <Input
        label="E-Posta Adresi"
        type="email"
        value={regEmail}
        onChange={(e) => onChangeRegEmail(e.target.value)}
        icon={<Mail size={15} />}
        error={fieldErrors.email}
        placeholder="eposta@ornek.com"
      />

      <Input
        label="Cep Telefonu"
        value={regPhone}
        onChange={(e) => onChangeRegPhone(formatTurkishPhone(e.target.value))}
        icon={<Phone size={15} />}
        error={fieldErrors.phone}
        placeholder="0 (532) 123 45 67"
      />

      <Input
        label="Şifre (En az 8 karakter, harf, rakam ve sembol)"
        type="password"
        value={regPassword}
        onChange={(e) => onChangeRegPassword(e.target.value)}
        icon={<Lock size={15} />}
        error={fieldErrors.password}
        placeholder="Güçlü şifre belirleyin"
      />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '10px 12px',
          borderRadius: '10px',
          border: '1px dashed var(--color-border-strong)',
          backgroundColor: 'var(--color-bg-surface-alt)',
        }}
      >
        <div
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '50%',
            overflow: 'hidden',
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {regAvatarUrl ? (
            <img
              src={regAvatarUrl}
              alt="Profil Fotoğrafı"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <ImagePlus size={18} color="var(--color-text-muted)" />
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '12.5px', fontWeight: 700 }}>
            Profil Fotoğrafı (Opsiyonel)
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>
            PNG, JPG veya WEBP • Maks 2 MB
          </div>
          {avatarError && (
            <div style={{ fontSize: '11.5px', color: 'var(--color-danger-text)', marginTop: '2px' }}>
              {avatarError}
            </div>
          )}
        </div>
        <input
          ref={avatarFileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          style={{ display: 'none' }}
          onChange={onAvatarChange}
        />
        {regAvatarUrl && (
          <Button
            variant="ghost"
            size="xs"
            onClick={onClearAvatar}
            title="Fotoğrafı Kaldır"
          >
            <Trash2 size={14} />
          </Button>
        )}
        <Button
          variant="outline"
          size="xs"
          pill
          disabled={avatarUploading}
          onClick={() => avatarFileRef.current?.click()}
        >
          {avatarUploading ? 'Yükleniyor...' : regAvatarUrl ? 'Değiştir' : 'Fotoğraf Seç'}
        </Button>
      </div>

      <KvkkConsentCheckbox
        accepted={kvkkAccepted}
        error={fieldErrors.kvkk_accepted}
        onToggle={onToggleKvkk}
        onOpenModal={onOpenKvkkModal}
      />

      <Button
        variant="primary"
        size="lg"
        pill
        fullWidth
        disabled={submitting}
        onClick={onSubmit}
      >
        {submitting ? 'Kaydediliyor...' : 'Bireysel Üyeliği Tamamla'}
      </Button>
    </div>
  );
}
