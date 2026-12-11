import { useEffect, useState } from 'react';
import {
  forgotPassword,
  loginAccount,
  registerAccount,
  resendVerificationCode,
  resetPassword,
  verifyEmailCode,
  verifyTtbsDocument,
} from '../../api/auth';
import { ApiError } from '../../api/client';
import type { AuthTabKey } from '../../lib/router';
import type { TTBSVerifyResult, UserSession } from '../../types';
import {
  forgotPasswordSchema,
  loginSchema,
  registerAgentSchema,
  registerCustomerSchema,
  resetPasswordSchema,
  zodErrorsToMap,
} from '../../utils/validation';
import { useAuthAssetsAndLocations } from './useAuthAssetsAndLocations';

export type AuthSubFlow = 'main' | 'verify-email' | 'forgot-password';

export function useAuthFlow(
  initialTab: AuthTabKey,
  onLoginSuccess: (user: UserSession) => void,
) {
  const [activeTab, setActiveTab] = useState<AuthTabKey>(initialTab);
  const [subFlow, setSubFlow] = useState<AuthSubFlow>('main');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [kvkkAccepted, setKvkkAccepted] = useState(false);
  const [kvkkModalOpen, setKvkkModalOpen] = useState(false);

  const [ttbsNo, setTtbsNo] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [officePhone, setOfficePhone] = useState('');
  const [addressDetail, setAddressDetail] = useState('');
  const [ttbsVerification, setTtbsVerification] =
    useState<TTBSVerifyResult | null>(null);

  const [pendingVerifyEmail, setPendingVerifyEmail] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStep, setForgotStep] = useState<'request' | 'reset'>('request');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const assets = useAuthAssetsAndLocations();

  useEffect(() => {
    setActiveTab(initialTab);
    setSubFlow('main');
  }, [initialTab]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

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

  const handleRegister = async (role: 'CUSTOMER' | 'AGENT') => {
    setFieldErrors({});
    setStatusMessage(null);
    setInfoMessage(null);

    const parsed =
      role === 'CUSTOMER'
        ? registerCustomerSchema.safeParse({
            first_name: firstName,
            last_name: lastName,
            email: regEmail,
            password: regPassword,
            phone: regPhone,
            kvkk_accepted: kvkkAccepted,
          })
        : registerAgentSchema.safeParse({
            first_name: firstName,
            last_name: lastName,
            email: regEmail,
            password: regPassword,
            phone: regPhone,
            kvkk_accepted: kvkkAccepted,
            ttbs_document_no: ttbsNo,
            agency_name: agencyName,
            office_phone: officePhone,
            city: assets.city,
            district: assets.district,
            neighborhood: assets.neighborhood,
            address_detail: addressDetail,
          });
    if (!parsed.success) {
      setFieldErrors(zodErrorsToMap(parsed.error));
      return;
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
        avatar_url: assets.regAvatarUrl || undefined,
        ...(role === 'AGENT'
          ? {
              ttbs_document_no: ttbsNo.trim(),
              agency_name: agencyName.trim(),
              office_phone: officePhone.trim(),
              logo_url: assets.logoUrl || undefined,
              city: assets.city,
              district: assets.district,
              neighborhood: assets.neighborhood,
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
      const res = await resetPassword(forgotEmail.trim(), resetCode.trim(), newPassword);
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

  const handleToggleKvkk = (checked: boolean) => {
    setKvkkAccepted(checked);
    if (checked && fieldErrors.kvkk_accepted) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.kvkk_accepted;
        return next;
      });
    }
  };

  return {
    activeTab, setActiveTab, subFlow, setSubFlow, submitting,
    statusMessage, setStatusMessage, infoMessage, setInfoMessage,
    fieldErrors, setFieldErrors, loginEmail, setLoginEmail,
    loginPassword, setLoginPassword, firstName, setFirstName,
    lastName, setLastName, regEmail, setRegEmail, regPassword, setRegPassword,
    regPhone, setRegPhone, kvkkAccepted, setKvkkAccepted,
    kvkkModalOpen, setKvkkModalOpen, ttbsNo, setTtbsNo,
    agencyName, setAgencyName, officePhone, setOfficePhone,
    addressDetail, setAddressDetail, ttbsVerification,
    pendingVerifyEmail, verifyCode, setVerifyCode, devCodeHint, setDevCodeHint,
    resendCooldown, forgotEmail, setForgotEmail, forgotStep, setForgotStep,
    resetCode, setResetCode, newPassword, setNewPassword,
    ...assets,
    handleLogin, handleVerifyTtbs, handleRegister,
    handleConfirmEmailCode, handleResendVerification,
    handleRequestForgotCode, handleConfirmResetPassword, handleToggleKvkk,
  };
}
