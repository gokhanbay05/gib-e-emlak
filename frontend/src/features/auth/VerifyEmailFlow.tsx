import React from 'react';
import { ArrowLeft, Mail } from 'lucide-react';
import { Button, Input } from '../../components/core';
import { formatDigitsOnly } from '../../utils/formatters';

export interface VerifyEmailFlowProps {
  pendingVerifyEmail: string;
  verifyCode: string;
  codeError?: string;
  submitting: boolean;
  resendCooldown: number;
  banners: React.ReactNode;
  onChangeVerifyCode: (val: string) => void;
  onConfirmCode: () => void;
  onResendCode: () => void;
  onBackToLogin: () => void;
}

export function VerifyEmailFlow({
  pendingVerifyEmail,
  verifyCode,
  codeError,
  submitting,
  resendCooldown,
  banners,
  onChangeVerifyCode,
  onConfirmCode,
  onResendCode,
  onBackToLogin,
}: VerifyEmailFlowProps) {
  return (
    <>
      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            display: 'inline-flex',
            padding: '10px',
            borderRadius: '14px',
            backgroundColor: 'var(--color-primary-soft)',
            color: 'var(--color-primary)',
            marginBottom: '10px',
          }}
        >
          <Mail size={24} />
        </div>
        <h1 style={{ margin: '0 0 6px', fontSize: '21px', fontWeight: 800 }}>
          E-Posta Doğrulaması
        </h1>
        <p
          style={{
            margin: 0,
            fontSize: '13px',
            color: 'var(--color-text-muted)',
            wordBreak: 'break-word',
          }}
        >
          <strong>{pendingVerifyEmail}</strong> adresine gönderilen 6
          haneli doğrulama kodunu giriniz.
        </p>
      </div>

      {banners}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <Input
          label="6 Haneli Doğrulama Kodu"
          inputSize="lg"
          inputMode="numeric"
          value={verifyCode}
          onChange={(e) => onChangeVerifyCode(formatDigitsOnly(e.target.value, 6))}
          placeholder="Örn: 482913"
          error={codeError}
        />

        <Button
          variant="primary"
          size="lg"
          pill
          fullWidth
          disabled={submitting}
          onClick={onConfirmCode}
        >
          {submitting ? 'Doğrulanıyor...' : 'Kodu Doğrula ve Giriş Yap'}
        </Button>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
            fontSize: '12.5px',
          }}
        >
          <button
            type="button"
            onClick={onBackToLogin}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'var(--color-text-muted)',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={14} />
            Giriş Ekranına Dön
          </button>

          <button
            type="button"
            disabled={resendCooldown > 0 || submitting}
            onClick={onResendCode}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color:
                resendCooldown > 0
                  ? 'var(--color-text-muted)'
                  : 'var(--color-primary)',
              fontWeight: 700,
              cursor: resendCooldown > 0 ? 'default' : 'pointer',
            }}
          >
            {resendCooldown > 0
              ? `Tekrar Gönder (${resendCooldown}s)`
              : 'Tekrar Kod Gönder'}
          </button>
        </div>
      </div>
    </>
  );
}
