import React from 'react';
import { ArrowLeft, KeyRound, Lock, Mail } from 'lucide-react';
import { Button, Input } from '../../components/core';
import { formatDigitsOnly } from '../../utils/formatters';

export interface ForgotPasswordFlowProps {
  forgotStep: 'request' | 'reset';
  forgotEmail: string;
  resetCode: string;
  newPassword: string;
  fieldErrors: Record<string, string>;
  submitting: boolean;
  banners: React.ReactNode;
  onChangeForgotEmail: (val: string) => void;
  onChangeResetCode: (val: string) => void;
  onChangeNewPassword: (val: string) => void;
  onRequestCode: () => void;
  onConfirmReset: () => void;
  onBackToLogin: () => void;
}

export function ForgotPasswordFlow({
  forgotStep,
  forgotEmail,
  resetCode,
  newPassword,
  fieldErrors,
  submitting,
  banners,
  onChangeForgotEmail,
  onChangeResetCode,
  onChangeNewPassword,
  onRequestCode,
  onConfirmReset,
  onBackToLogin,
}: ForgotPasswordFlowProps) {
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
          <KeyRound size={24} />
        </div>
        <h1 style={{ margin: '0 0 6px', fontSize: '21px', fontWeight: 800 }}>
          Şifre Sıfırlama
        </h1>
        <p
          style={{
            margin: 0,
            fontSize: '13px',
            color: 'var(--color-text-muted)',
          }}
        >
          {forgotStep === 'request'
            ? 'Kayıtlı e-posta adresinizi girin, tek kullanımlık sıfırlama kodu gönderelim.'
            : `${forgotEmail} adresinize gönderilen 6 haneli kodu ve yeni şifrenizi giriniz.`}
        </p>
      </div>

      {banners}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {forgotStep === 'request' ? (
          <>
            <Input
              label="Kayıtlı E-Posta Adresi"
              type="email"
              inputSize="lg"
              icon={<Mail size={16} />}
              value={forgotEmail}
              onChange={(e) => onChangeForgotEmail(e.target.value)}
              placeholder="ornek@eposta.com"
              error={fieldErrors.forgot_email}
            />
            <Button
              variant="primary"
              size="lg"
              pill
              fullWidth
              disabled={submitting}
              onClick={onRequestCode}
            >
              {submitting ? 'Gönderiliyor...' : 'Sıfırlama Kodu Gönder'}
            </Button>
          </>
        ) : (
          <>
            <Input
              label="6 Haneli Sıfırlama Kodu"
              inputSize="lg"
              inputMode="numeric"
              value={resetCode}
              onChange={(e) => onChangeResetCode(formatDigitsOnly(e.target.value, 6))}
              placeholder="Örn: 482913"
              error={fieldErrors.code}
            />
            <Input
              label="Yeni Şifre (En az 8 karakter, harf, rakam ve sembol)"
              type="password"
              inputSize="lg"
              icon={<Lock size={16} />}
              value={newPassword}
              onChange={(e) => onChangeNewPassword(e.target.value)}
              placeholder="Yeni güçlü şifreniz"
              error={fieldErrors.new_password}
            />
            <Button
              variant="primary"
              size="lg"
              pill
              fullWidth
              disabled={submitting}
              onClick={onConfirmReset}
            >
              {submitting ? 'Güncelleniyor...' : 'Şifremi Güncelle'}
            </Button>
          </>
        )}

        <button
          type="button"
          onClick={onBackToLogin}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px',
            background: 'none',
            border: 'none',
            padding: '4px 0',
            color: 'var(--color-text-muted)',
            fontSize: '12.5px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <ArrowLeft size={14} />
          Üye Girişine Dön
        </button>
      </div>
    </>
  );
}
