import React from 'react';
import { Lock, Mail } from 'lucide-react';
import { Button, Input } from '../../components/core';

export interface LoginFormProps {
  loginEmail: string;
  loginPassword: string;
  fieldErrors: Record<string, string>;
  submitting: boolean;
  onChangeEmail: (val: string) => void;
  onChangePassword: (val: string) => void;
  onOpenForgotPassword: () => void;
  onSubmit: () => void;
  onSwitchToRegister: () => void;
}

export function LoginForm({
  loginEmail,
  loginPassword,
  fieldErrors,
  submitting,
  onChangeEmail,
  onChangePassword,
  onOpenForgotPassword,
  onSubmit,
  onSwitchToRegister,
}: LoginFormProps) {
  return (
    <>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <Input
          label="E-Posta Adresi"
          type="email"
          inputSize="lg"
          value={loginEmail}
          onChange={(e) => onChangeEmail(e.target.value)}
          icon={<Mail size={16} />}
          placeholder="ornek@eposta.com"
          error={fieldErrors.login_email}
        />

        <Input
          label="Şifre"
          type="password"
          inputSize="lg"
          value={loginPassword}
          onChange={(e) => onChangePassword(e.target.value)}
          icon={<Lock size={16} />}
          placeholder="••••••••"
          error={fieldErrors.login_password}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-6px' }}>
          <button
            type="button"
            onClick={onOpenForgotPassword}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              fontSize: '12.5px',
              fontWeight: 600,
              color: 'var(--color-primary)',
              cursor: 'pointer',
            }}
          >
            Şifremi Unuttum
          </button>
        </div>

        <Button
          variant="primary"
          size="lg"
          pill
          fullWidth
          disabled={submitting}
          onClick={onSubmit}
        >
          {submitting ? 'Giriş Yapılıyor...' : 'Üye Girişi Yap'}
        </Button>
      </div>

      <div
        style={{
          textAlign: 'center',
          fontSize: '13px',
          color: 'var(--color-text-body)',
          marginTop: '6px',
        }}
      >
        Üye Değil misiniz? Hızlıca{' '}
        <button
          type="button"
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: 'var(--color-primary)',
            fontWeight: 700,
            cursor: 'pointer',
          }}
          onClick={onSwitchToRegister}
        >
          Üye Olun
        </button>
      </div>
    </>
  );
}
