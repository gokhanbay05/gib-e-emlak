import React from 'react';
import { Button, Modal } from '../../components/core';

export interface KvkkConsentCheckboxProps {
  accepted: boolean;
  error?: string;
  onToggle: (checked: boolean) => void;
  onOpenModal: () => void;
}

export function KvkkConsentCheckbox({
  accepted,
  error,
  onToggle,
  onOpenModal,
}: KvkkConsentCheckboxProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <label
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '10px',
          padding: '10px 12px',
          borderRadius: '10px',
          backgroundColor: 'var(--color-bg-surface-alt)',
          border: error
            ? '1px solid var(--color-danger-text)'
            : '1px solid var(--color-border-subtle)',
          cursor: 'pointer',
          fontSize: '12.5px',
          lineHeight: 1.45,
          color: 'var(--color-text-body)',
        }}
      >
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => onToggle(e.target.checked)}
          style={{
            marginTop: '2px',
            width: '17px',
            height: '17px',
            accentColor: 'var(--color-primary)',
            flexShrink: 0,
            cursor: 'pointer',
          }}
        />
        <span>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onOpenModal();
            }}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'var(--color-primary)',
              fontWeight: 700,
              textDecoration: 'underline',
              cursor: 'pointer',
              fontSize: 'inherit',
            }}
          >
            6698 sayılı KVKK Aydınlatma Metni
          </button>
          &apos;ni okudum, kişisel verilerimin güvenli şekilde işlenmesine açık rıza
          veriyorum.
        </span>
      </label>
      {error && (
        <span
          style={{
            fontSize: '12px',
            color: 'var(--color-danger-text)',
            fontWeight: 600,
          }}
        >
          {error}
        </span>
      )}
    </div>
  );
}

export interface KvkkConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept: () => void;
}

export function KvkkConsentModal({
  isOpen,
  onClose,
  onAccept,
}: KvkkConsentModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="KVKK Aydınlatma Metni ve Açık Rıza"
      size="md"
      footer={
        <>
          <Button variant="outline" pill onClick={onClose}>
            Kapat
          </Button>
          <Button variant="primary" pill onClick={onAccept}>
            Okudum ve Onaylıyorum
          </Button>
        </>
      }
    >
      <div
        style={{
          fontSize: '13px',
          lineHeight: 1.65,
          color: 'var(--color-text-body)',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <p style={{ margin: 0 }}>
          <strong>1. Veri Sorumlusu:</strong> GİB e-Emlak Kurumsal Taşınmaz
          Platformu kapsamında kişisel verileriniz 6698 sayılı Kişisel
          Verilerin Korunması Kanunu (&quot;KVKK&quot;) uyarınca işlenmektedir.
        </p>
        <p style={{ margin: 0 }}>
          <strong>2. İşlenen Veriler ve Amaç:</strong> Ad-soyad, e-posta,
          telefon numarası, kurumsal üyeliklerde TTBS yetki belgesi bilgisi ve
          randevu/portföy işlemlerinde T.C. kimlik doğrulama kayıtları;
          kimlik doğrulama, randevu güvenliği ve mevzuat yükümlülüklerinin
          yerine getirilmesi amacıyla işlenir.
        </p>
        <p style={{ margin: 0 }}>
          <strong>3. Veri Güvenliği ve Gizlilik:</strong> Şifreleriniz tek
          yönlü tuzlu bcrypt algoritmasıyla saklanır; T.C. kimlik numaraları
          kamuya açık ilanlarda ve A4 bilgi fişlerinde paylaşılmaz, yetkili
          ekranlarda maskeli görüntülenir.
        </p>
      </div>
    </Modal>
  );
}
