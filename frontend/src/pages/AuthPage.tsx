import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { uploadAgencyLogo } from '../api/agencies';
import {
  forgotPassword,
  loginAccount,
  registerAccount,
  resendVerificationCode,
  resetPassword,
  uploadRegisterAvatar,
  verifyEmailCode,
  verifyTtbsDocument,
} from '../api/auth';
import { ApiError } from '../api/client';
import {
  fetchDistricts,
  fetchNeighborhoods,
  fetchProvinces,
} from '../api/locations';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
  Tabs,
} from '../components/core';
import { PageContainer } from '../components/layout';
import type { AuthTabKey } from '../lib/router';
import type { LocationOption, TTBSVerifyResult, UserSession } from '../types';
import {
  formatDigitsOnly,
  formatTurkishPhone,
  sanitizeNameInput,
} from '../utils/formatters';
import {
  forgotPasswordSchema,
  loginSchema,
  registerAgentSchema,
  registerCustomerSchema,
  resetPasswordSchema,
  zodErrorsToMap,
} from '../utils/validation';

export interface AuthPageProps {
  initialTab?: AuthTabKey;
  authPromptMessage?: string | null;
  onLoginSuccess: (user: UserSession) => void;
}

type AuthSubFlow = 'main' | 'verify-email' | 'forgot-password';

/**
 * Üye Girişi / Kayıt / E-Posta Doğrulama / Şifremi Unuttum / KVKK Onay Ekranı.
 */
export function AuthPage({
  initialTab = 'login',
  authPromptMessage,
  onLoginSuccess,
}: AuthPageProps) {
  const [activeTab, setActiveTab] = useState<AuthTabKey>(initialTab);
  const [subFlow, setSubFlow] = useState<AuthSubFlow>('main');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Giriş
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Kayıt Ortak
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [kvkkAccepted, setKvkkAccepted] = useState(false);
  const [kvkkModalOpen, setKvkkModalOpen] = useState(false);
  const [regAvatarUrl, setRegAvatarUrl] = useState('');
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);

  // Kurumsal Emlak Ofisi Kaydı
  const [ttbsNo, setTtbsNo] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [officePhone, setOfficePhone] = useState('');
  const [city, setCity] = useState('Ankara');
  const [district, setDistrict] = useState('Çankaya');
  const [neighborhood, setNeighborhood] = useState('Kızılırmak Mah.');
  const [addressDetail, setAddressDetail] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const logoFileRef = useRef<HTMLInputElement | null>(null);
  const [ttbsVerification, setTtbsVerification] =
    useState<TTBSVerifyResult | null>(null);
  const [ttbsServiceDown, setTtbsServiceDown] = useState(false);

  // E-posta doğrulama
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Şifremi Unuttum
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [provinces, setProvinces] = useState<LocationOption[]>([]);
  const [districts, setDistricts] = useState<LocationOption[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<LocationOption[]>([]);

  useEffect(() => {
    setActiveTab(initialTab);
    setSubFlow('main');
  }, [initialTab]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  useEffect(() => {
    void fetchProvinces()
      .then((res) => setProvinces(res.provinces))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const found = provinces.find((p) => p.name === city);
    if (!found) {
      setDistricts([]);
      return;
    }
    void fetchDistricts(found.id)
      .then((res) => setDistricts(res.districts))
      .catch(() => {});
  }, [city, provinces]);

  useEffect(() => {
    const found = districts.find((d) => d.name === district);
    if (!found) {
      setNeighborhoods([]);
      return;
    }
    void fetchNeighborhoods(found.id)
      .then((res) => setNeighborhoods(res.neighborhoods))
      .catch(() => {});
  }, [district, districts]);

  const handleLogin = async () => {
    const email = loginEmail.trim();
    const password = loginPassword;
    setFieldErrors({});
    setStatusMessage(null);
    setInfoMessage(null);

    const parsed = loginSchema.safeParse({
      login_email: email,
      login_password: password,
    });
    if (!parsed.success) {
      setFieldErrors(zodErrorsToMap(parsed.error));
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginAccount(email, password);
      onLoginSuccess(res.user);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors);
        }
        const raw = err.rawDetail;
        if (raw?.verification_required) {
          setPendingVerifyEmail(String(raw.email || email));
          setVerifyCode('');
          setDevCodeHint(raw.dev_code ? String(raw.dev_code) : null);
          setInfoMessage(err.message);
          setStatusMessage(null);
          setResendCooldown(60);
          setSubFlow('verify-email');
          return;
        }
        setStatusMessage(err.message);
      } else {
        setStatusMessage('Giriş yapılamadı.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyTtbs = async () => {
    setStatusMessage(null);
    try {
      const res = await verifyTtbsDocument(ttbsNo, agencyName);
      setTtbsVerification(res);
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'TTBS doğrulaması yapılamadı.',
      );
    }
  };

  const handleRegisterLogoChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null);

    if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
      setLogoError('Ofis logosu yalnızca PNG veya JPG formatında olabilir.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      const mb = (file.size / (1024 * 1024)).toFixed(2);
      setLogoError(`Logo boyutu en fazla 2 MB olabilir (Seçilen: ${mb} MB).`);
      return;
    }

    setLogoUploading(true);
    try {
      const res = await uploadAgencyLogo(file, true);
      setLogoUrl(res.url);
    } catch (err) {
      setLogoError(
        err instanceof Error ? err.message : 'Logo yüklenemedi.',
      );
    } finally {
      setLogoUploading(false);
    }
  };

  const handleRegister = async (role: 'CUSTOMER' | 'AGENT') => {
    setFieldErrors({});
    setStatusMessage(null);
    setInfoMessage(null);

    if (role === 'CUSTOMER') {
      const parsed = registerCustomerSchema.safeParse({
        first_name: firstName,
        last_name: lastName,
        email: regEmail,
        password: regPassword,
        phone: regPhone,
        kvkk_accepted: kvkkAccepted,
      });
      if (!parsed.success) {
        setFieldErrors(zodErrorsToMap(parsed.error));
        return;
      }
    } else {
      const parsed = registerAgentSchema.safeParse({
        first_name: firstName,
        last_name: lastName,
        email: regEmail,
        password: regPassword,
        phone: regPhone,
        kvkk_accepted: kvkkAccepted,
        ttbs_document_no: ttbsNo,
        agency_name: agencyName,
        office_phone: officePhone,
        city,
        district,
        neighborhood,
        address_detail: addressDetail,
      });
      if (!parsed.success) {
        setFieldErrors(zodErrorsToMap(parsed.error));
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await registerAccount({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        phone: regPhone.trim(),
        role,
        kvkk_accepted: kvkkAccepted,
        avatar_url: regAvatarUrl || undefined,
        ...(role === 'AGENT'
          ? {
              ttbs_document_no: ttbsNo.trim(),
              ttbs_service_unavailable: ttbsServiceDown,
              agency_name: agencyName.trim(),
              office_phone: officePhone.trim(),
              logo_url: logoUrl || undefined,
              city,
              district,
              neighborhood,
              address_detail: addressDetail.trim(),
            }
          : {}),
      });
      setPendingVerifyEmail(res.email);
      setVerifyCode('');
      setDevCodeHint(res.dev_code ?? null);
      setInfoMessage(res.message);
      setResendCooldown(60);
      setSubFlow('verify-email');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors);
        }
        setStatusMessage(err.message);
      } else {
        setStatusMessage('Kayıt işlemi başarısız.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmEmailCode = async () => {
    setFieldErrors({});
    setStatusMessage(null);
    const cleaned = verifyCode.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setFieldErrors({ code: '6 haneli sayısal doğrulama kodunu giriniz.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await verifyEmailCode(pendingVerifyEmail, cleaned);
      onLoginSuccess(res.user);
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        setStatusMessage(err.message);
      } else {
        setStatusMessage('Kod doğrulanamadı.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0 || !pendingVerifyEmail) return;
    setStatusMessage(null);
    setSubmitting(true);
    try {
      const res = await resendVerificationCode(pendingVerifyEmail);
      setInfoMessage(res.message);
      setDevCodeHint(res.dev_code ?? null);
      setResendCooldown(60);
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Yeni kod gönderilemedi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestForgotCode = async () => {
    setFieldErrors({});
    setStatusMessage(null);
    setInfoMessage(null);
    const parsed = forgotPasswordSchema.safeParse({ forgot_email: forgotEmail });
    if (!parsed.success) {
      setFieldErrors(zodErrorsToMap(parsed.error));
      return;
    }
    setSubmitting(true);
    try {
      const res = await forgotPassword(forgotEmail.trim());
      setInfoMessage(res.message);
      setDevCodeHint(res.dev_code ?? null);
      setResetCode('');
      setNewPassword('');
      setForgotStep('reset');
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        setStatusMessage(err.message);
      } else {
        setStatusMessage('Şifre sıfırlama kodu gönderilemedi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmResetPassword = async () => {
    setFieldErrors({});
    setStatusMessage(null);
    const parsed = resetPasswordSchema.safeParse({
      code: resetCode,
      new_password: newPassword,
    });
    if (!parsed.success) {
      setFieldErrors(zodErrorsToMap(parsed.error));
      return;
    }
    setSubmitting(true);
    try {
      const res = await resetPassword(
        forgotEmail.trim(),
        resetCode.trim(),
        newPassword,
      );
      setSubFlow('main');
      setActiveTab('login');
      setLoginEmail(forgotEmail.trim());
      setLoginPassword('');
      setDevCodeHint(null);
      setStatusMessage(null);
      setInfoMessage(res.message);
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        setStatusMessage(err.message);
      } else {
        setStatusMessage('Şifre sıfırlama tamamlanamadı.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isWideCorporate = subFlow === 'main' && activeTab === 'register-agent';

  const renderKvkkConsent = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <label
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '10px',
          padding: '10px 12px',
          borderRadius: '10px',
          backgroundColor: 'var(--color-bg-surface-alt)',
          border: fieldErrors.kvkk_accepted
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
          checked={kvkkAccepted}
          onChange={(e) => {
            setKvkkAccepted(e.target.checked);
            if (e.target.checked && fieldErrors.kvkk_accepted) {
              setFieldErrors((prev) => {
                const next = { ...prev };
                delete next.kvkk_accepted;
                return next;
              });
            }
          }}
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
              setKvkkModalOpen(true);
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
      {fieldErrors.kvkk_accepted && (
        <span
          style={{
            fontSize: '12px',
            color: 'var(--color-danger-text)',
            fontWeight: 600,
          }}
        >
          {fieldErrors.kvkk_accepted}
        </span>
      )}
    </div>
  );

  return (
    <PageContainer size={isWideCorporate ? 'medium' : 'narrow'}>
      <Card padding="lg" variant="elevated">
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
          }}
        >
          {subFlow === 'main' && (
            <>
              <div style={{ textAlign: 'center' }}>
                <h1 style={{ margin: '0 0 6px', fontSize: '23px', fontWeight: 800 }}>
                  {activeTab === 'login'
                    ? 'Üye Girişi'
                    : activeTab === 'register-customer'
                      ? 'Bireysel Üyelik Oluştur'
                      : 'Kurumsal Emlak Ofisi Üyeliği'}
                </h1>
                {authPromptMessage && (
                  <div
                    style={{
                      fontSize: '12.5px',
                      fontWeight: 600,
                      color: 'var(--color-primary)',
                      marginTop: '4px',
                    }}
                  >
                    {authPromptMessage}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <Tabs
                  variant="segmented"
                  value={activeTab}
                  onChange={(v) => {
                    setActiveTab(v as AuthTabKey);
                    setFieldErrors({});
                    setStatusMessage(null);
                    setInfoMessage(null);
                  }}
                  items={[
                    { value: 'login', label: 'Üye Girişi' },
                    { value: 'register-customer', label: 'Bireysel Üye Ol' },
                    { value: 'register-agent', label: 'Kurumsal Ofis' },
                  ]}
                />
              </div>
            </>
          )}

          {subFlow === 'verify-email' && (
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
          )}

          {subFlow === 'forgot-password' && (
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
          )}

          {infoMessage && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '10px',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                color: '#047857',
                fontSize: '12.5px',
                fontWeight: 600,
                textAlign: 'center',
              }}
            >
              {infoMessage}
            </div>
          )}

          {devCodeHint && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '10px',
                backgroundColor: 'var(--color-bg-surface-alt)',
                border: '1px dashed var(--color-primary)',
                color: 'var(--color-text-heading)',
                fontSize: '12.5px',
                textAlign: 'center',
              }}
            >
              SMTP yapılandırılmadığı için test doğrulama kodunuz:{' '}
              <strong style={{ fontSize: '15px', letterSpacing: '2px', color: 'var(--color-primary)' }}>
                {devCodeHint}
              </strong>
            </div>
          )}

          {statusMessage && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '10px',
                backgroundColor: 'var(--color-danger-bg)',
                color: 'var(--color-danger-text)',
                fontSize: '12.5px',
                fontWeight: 600,
                textAlign: 'center',
              }}
            >
              {statusMessage}
            </div>
          )}

          {subFlow === 'verify-email' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <Input
                label="6 Haneli Doğrulama Kodu"
                inputSize="lg"
                inputMode="numeric"
                value={verifyCode}
                onChange={(e) => setVerifyCode(formatDigitsOnly(e.target.value, 6))}
                placeholder="Örn: 482913"
                error={fieldErrors.code}
              />

              <Button
                variant="primary"
                size="lg"
                pill
                fullWidth
                disabled={submitting}
                onClick={() => void handleConfirmEmailCode()}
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
                  onClick={() => {
                    setSubFlow('main');
                    setActiveTab('login');
                    setDevCodeHint(null);
                    setStatusMessage(null);
                    setInfoMessage(null);
                  }}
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
                  onClick={() => void handleResendVerification()}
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
          )}

          {subFlow === 'forgot-password' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {forgotStep === 'request' ? (
                <>
                  <Input
                    label="Kayıtlı E-Posta Adresi"
                    type="email"
                    inputSize="lg"
                    icon={<Mail size={16} />}
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="ornek@eposta.com"
                    error={fieldErrors.forgot_email}
                  />
                  <Button
                    variant="primary"
                    size="lg"
                    pill
                    fullWidth
                    disabled={submitting}
                    onClick={() => void handleRequestForgotCode()}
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
                    onChange={(e) => setResetCode(formatDigitsOnly(e.target.value, 6))}
                    placeholder="Örn: 482913"
                    error={fieldErrors.code}
                  />
                  <Input
                    label="Yeni Şifre (En az 8 karakter, harf, rakam ve sembol)"
                    type="password"
                    inputSize="lg"
                    icon={<Lock size={16} />}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Yeni güçlü şifreniz"
                    error={fieldErrors.new_password}
                  />
                  <Button
                    variant="primary"
                    size="lg"
                    pill
                    fullWidth
                    disabled={submitting}
                    onClick={() => void handleConfirmResetPassword()}
                  >
                    {submitting ? 'Güncelleniyor...' : 'Şifremi Güncelle'}
                  </Button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setSubFlow('main');
                  setForgotStep('request');
                  setDevCodeHint(null);
                  setStatusMessage(null);
                  setInfoMessage(null);
                }}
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
          )}

          {subFlow === 'main' && activeTab === 'login' && (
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
                  onChange={(e) => setLoginEmail(e.target.value)}
                  icon={<Mail size={16} />}
                  placeholder="ornek@eposta.com"
                  error={fieldErrors.login_email}
                />

                <Input
                  label="Şifre"
                  type="password"
                  inputSize="lg"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  icon={<Lock size={16} />}
                  placeholder="••••••••"
                  error={fieldErrors.login_password}
                />

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-6px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(loginEmail);
                      setForgotStep('request');
                      setDevCodeHint(null);
                      setFieldErrors({});
                      setStatusMessage(null);
                      setInfoMessage(null);
                      setSubFlow('forgot-password');
                    }}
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
                  onClick={() => void handleLogin()}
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
                  onClick={() => setActiveTab('register-customer')}
                >
                  Üye Olun
                </button>
              </div>
            </>
          )}

          {subFlow === 'main' && activeTab === 'register-customer' && (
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
                  onChange={(e) =>
                    setFirstName(sanitizeNameInput(e.target.value))
                  }
                  error={fieldErrors.first_name}
                  placeholder="Ad"
                />
                <Input
                  label="Soyadınız"
                  value={lastName}
                  onChange={(e) =>
                    setLastName(sanitizeNameInput(e.target.value))
                  }
                  error={fieldErrors.last_name}
                  placeholder="Soyad"
                />
              </div>

              <Input
                label="E-Posta Adresi"
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                icon={<Mail size={15} />}
                error={fieldErrors.email}
                placeholder="eposta@ornek.com"
              />

              <Input
                label="Cep Telefonu"
                value={regPhone}
                onChange={(e) =>
                  setRegPhone(formatTurkishPhone(e.target.value))
                }
                icon={<Phone size={15} />}
                error={fieldErrors.phone}
                placeholder="0 (532) 123 45 67"
              />

              <Input
                label="Şifre (En az 8 karakter, harf, rakam ve sembol)"
                type="password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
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
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setAvatarError(null);
                    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
                      setAvatarError('Yalnızca PNG, JPG veya WEBP yüklenebilir.');
                      return;
                    }
                    if (file.size > 2 * 1024 * 1024) {
                      setAvatarError('Profil fotoğrafı en fazla 2 MB olabilir.');
                      return;
                    }
                    setAvatarUploading(true);
                    try {
                      const uploaded = await uploadRegisterAvatar(file);
                      setRegAvatarUrl(uploaded.url);
                    } catch (err) {
                      setAvatarError(err instanceof Error ? err.message : 'Fotoğraf yüklenemedi.');
                    } finally {
                      setAvatarUploading(false);
                      e.target.value = '';
                    }
                  }}
                />
                {regAvatarUrl && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => setRegAvatarUrl('')}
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

              {renderKvkkConsent()}

              <Button
                variant="primary"
                size="lg"
                pill
                fullWidth
                disabled={submitting}
                onClick={() => void handleRegister('CUSTOMER')}
              >
                {submitting ? 'Kaydediliyor...' : 'Bireysel Üyeliği Tamamla'}
              </Button>
            </div>
          )}

          {subFlow === 'main' && activeTab === 'register-agent' && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--color-bg-surface-alt)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: '200px' }}>
                  <Input
                    label="Taşınmaz Ticareti Yetki Belge No (7 Hane)"
                    value={ttbsNo}
                    onChange={(e) =>
                      setTtbsNo(formatDigitsOnly(e.target.value, 7))
                    }
                    icon={<ShieldCheck size={15} />}
                    error={fieldErrors.ttbs_document_no}
                    placeholder="Örn: 0609412"
                  />
                </div>
                <div style={{ alignSelf: 'flex-end' }}>
                  <Button
                    variant="outline-primary"
                    pill
                    onClick={() => void handleVerifyTtbs()}
                  >
                    Belgeyi Doğrula
                  </Button>
                </div>
              </div>

              {ttbsVerification && (
                <Badge
                  variant={ttbsVerification.is_valid ? 'success' : 'danger'}
                  icon={<CheckCircle2 size={13} />}
                >
                  {ttbsVerification.message}
                </Badge>
              )}

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12px',
                  color: 'var(--color-text-muted)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={ttbsServiceDown}
                  onChange={(e) => setTtbsServiceDown(e.target.checked)}
                  style={{ accentColor: 'var(--color-primary)' }}
                />
                <span>
                  Belge doğrulama servisine ulaşılamıyor (Hesabı
                  &quot;Onay Bekliyor&quot; olarak oluştur, yönetici manuel
                  onaylasın)
                </span>
              </label>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
                  gap: '12px',
                }}
              >
                <Input
                  label="Emlak İşletmesi Ünvanı"
                  value={agencyName}
                  maxLength={100}
                  showCharCount
                  onChange={(e) => setAgencyName(e.target.value)}
                  error={fieldErrors.agency_name}
                  placeholder="Örn: Başkent Vizyon Gayrimenkul"
                />
                <Input
                  label="Ofis Sabit Telefonu"
                  value={officePhone}
                  onChange={(e) =>
                    setOfficePhone(formatTurkishPhone(e.target.value))
                  }
                  error={fieldErrors.office_phone}
                  placeholder="0 (312) 419 88 99"
                />
                <Input
                  label="Yetkili Adı"
                  value={firstName}
                  maxLength={50}
                  onChange={(e) =>
                    setFirstName(sanitizeNameInput(e.target.value))
                  }
                  error={fieldErrors.first_name}
                />
                <Input
                  label="Yetkili Soyadı"
                  value={lastName}
                  maxLength={50}
                  onChange={(e) =>
                    setLastName(sanitizeNameInput(e.target.value))
                  }
                  error={fieldErrors.last_name}
                />
                <Input
                  label="Kurumsal E-Posta"
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  error={fieldErrors.email}
                />
                <Input
                  label="Yetkili Cep Telefonu"
                  value={regPhone}
                  onChange={(e) =>
                    setRegPhone(formatTurkishPhone(e.target.value))
                  }
                  error={fieldErrors.phone}
                />
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))',
                  gap: '10px',
                }}
              >
                <Select
                  label="İl"
                  value={city}
                  placeholder="İl seçiniz..."
                  error={fieldErrors.city}
                  onChange={(nextCity) => {
                    setCity(nextCity);
                    setDistrict('');
                    setNeighborhood('');
                    setDistricts([]);
                    setNeighborhoods([]);
                  }}
                  options={provinces.map((p) => ({
                    value: p.name,
                    label: p.name,
                  }))}
                />
                <Select
                  label="İlçe"
                  value={district}
                  placeholder="İlçe seçiniz..."
                  disabled={!city}
                  error={fieldErrors.district}
                  onChange={(nextDistrict) => {
                    setDistrict(nextDistrict);
                    setNeighborhood('');
                    setNeighborhoods([]);
                  }}
                  options={districts.map((d) => ({
                    value: d.name,
                    label: d.name,
                  }))}
                />
                <Select
                  label="Mahalle"
                  value={neighborhood}
                  placeholder="Mahalle seçiniz..."
                  disabled={!district}
                  error={fieldErrors.neighborhood}
                  onChange={setNeighborhood}
                  options={neighborhoods.map((n) => ({
                    value: n.name,
                    label: n.name,
                  }))}
                />
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))',
                  gap: '12px',
                }}
              >
                <Input
                  label="Açık Adres"
                  value={addressDetail}
                  maxLength={300}
                  showCharCount
                  onChange={(e) => setAddressDetail(e.target.value)}
                  error={fieldErrors.address_detail}
                  placeholder="Cadde, Sokak, Plaza No"
                />
                <Input
                  label="Şifre (En az 8 karakter, harf, rakam ve sembol)"
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  error={fieldErrors.password}
                  placeholder="En az 8 karakter"
                />
              </div>

              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--color-bg-surface-alt)',
                  border: logoError
                    ? '1px solid var(--color-danger-text)'
                    : '1px solid var(--color-border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt="Ofis Logosu"
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '10px',
                          objectFit: 'cover',
                          border: '1px solid var(--color-border-default)',
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--color-bg-surface)',
                          border: '1px dashed var(--color-border-default)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--color-text-muted)',
                          flexShrink: 0,
                        }}
                      >
                        <ImagePlus size={18} />
                      </div>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '12.5px', fontWeight: 700 }}>
                        Ofis Logosu (Opsiyonel)
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>
                        PNG veya JPG formatında, en fazla 2 MB
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <input
                      ref={logoFileRef}
                      type="file"
                      accept="image/png,image/jpeg"
                      style={{ display: 'none' }}
                      onChange={(e) => void handleRegisterLogoChange(e)}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      pill
                      disabled={logoUploading}
                      leftIcon={<ImagePlus size={14} />}
                      onClick={() => logoFileRef.current?.click()}
                    >
                      {logoUploading
                        ? 'Yükleniyor...'
                        : logoUrl
                          ? 'Logoyu Değiştir'
                          : 'Logo Seç'}
                    </Button>
                    {logoUrl && (
                      <Button
                        variant="ghost"
                        size="sm"
                        pill
                        leftIcon={<Trash2 size={13} />}
                        onClick={() => {
                          setLogoUrl('');
                          setLogoError(null);
                        }}
                      >
                        Kaldır
                      </Button>
                    )}
                  </div>
                </div>
                {logoError && (
                  <span style={{ fontSize: '12px', color: 'var(--color-danger-text)', fontWeight: 600 }}>
                    {logoError}
                  </span>
                )}
              </div>

              {renderKvkkConsent()}

              <Button
                variant="primary"
                size="lg"
                pill
                fullWidth
                disabled={submitting}
                onClick={() => void handleRegister('AGENT')}
              >
                {submitting
                  ? 'Kurumsal Hesap Açılıyor...'
                  : 'Kurumsal Emlak Ofisi Kaydını Tamamla'}
              </Button>
            </div>
          )}
        </div>
      </Card>

      <Modal
        isOpen={kvkkModalOpen}
        onClose={() => setKvkkModalOpen(false)}
        title="KVKK Aydınlatma Metni ve Açık Rıza"
        size="md"
        footer={
          <>
            <Button variant="outline" pill onClick={() => setKvkkModalOpen(false)}>
              Kapat
            </Button>
            <Button
              variant="primary"
              pill
              onClick={() => {
                setKvkkAccepted(true);
                setKvkkModalOpen(false);
              }}
            >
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
    </PageContainer>
  );
}

export default AuthPage;
