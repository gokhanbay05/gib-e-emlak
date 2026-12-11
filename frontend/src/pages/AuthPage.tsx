import React from 'react';
import { Card, Tabs } from '../components/core';
import { PageContainer } from '../components/layout';
import { ForgotPasswordFlow } from '../features/auth/ForgotPasswordFlow';
import { KvkkConsentModal } from '../features/auth/KvkkConsentModal';
import { LoginForm } from '../features/auth/LoginForm';
import { RegisterAgentForm } from '../features/auth/RegisterAgentForm';
import { RegisterCustomerForm } from '../features/auth/RegisterCustomerForm';
import { useAuthFlow } from '../features/auth/useAuthFlow';
import { VerifyEmailFlow } from '../features/auth/VerifyEmailFlow';
import type { AuthTabKey } from '../lib/router';
import type { UserSession } from '../types';

export interface AuthPageProps {
  initialTab?: AuthTabKey;
  authPromptMessage?: string | null;
  onLoginSuccess: (user: UserSession) => void;
}

/**
 * Üye Girişi / Kayıt / E-Posta Doğrulama / Şifremi Unuttum / KVKK Onay Ekranı.
 */
export function AuthPage({
  initialTab = 'login',
  authPromptMessage,
  onLoginSuccess,
}: AuthPageProps) {
  const flow = useAuthFlow(initialTab, onLoginSuccess);
  const isWideCorporate =
    flow.subFlow === 'main' && flow.activeTab === 'register-agent';

  const statusBanners = (
    <>
      {flow.infoMessage && (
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
          {flow.infoMessage}
        </div>
      )}

      {flow.devCodeHint && (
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
            {flow.devCodeHint}
          </strong>
        </div>
      )}

      {flow.statusMessage && (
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
          {flow.statusMessage}
        </div>
      )}
    </>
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
          {flow.subFlow === 'main' && (
            <>
              <div style={{ textAlign: 'center' }}>
                <h1 style={{ margin: '0 0 6px', fontSize: '23px', fontWeight: 800 }}>
                  {flow.activeTab === 'login'
                    ? 'Üye Girişi'
                    : flow.activeTab === 'register-customer'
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
                  value={flow.activeTab}
                  onChange={(v) => {
                    flow.setActiveTab(v as AuthTabKey);
                    flow.setFieldErrors({});
                    flow.setStatusMessage(null);
                    flow.setInfoMessage(null);
                  }}
                  items={[
                    { value: 'login', label: 'Üye Girişi' },
                    { value: 'register-customer', label: 'Bireysel Üye Ol' },
                    { value: 'register-agent', label: 'Kurumsal Ofis' },
                  ]}
                />
              </div>

              {statusBanners}
            </>
          )}

          {flow.subFlow === 'verify-email' && (
            <VerifyEmailFlow
              pendingVerifyEmail={flow.pendingVerifyEmail}
              verifyCode={flow.verifyCode}
              codeError={flow.fieldErrors.code}
              submitting={flow.submitting}
              resendCooldown={flow.resendCooldown}
              banners={statusBanners}
              onChangeVerifyCode={flow.setVerifyCode}
              onConfirmCode={() => void flow.handleConfirmEmailCode()}
              onResendCode={() => void flow.handleResendVerification()}
              onBackToLogin={() => {
                flow.setSubFlow('main');
                flow.setActiveTab('login');
                flow.setDevCodeHint(null);
                flow.setStatusMessage(null);
                flow.setInfoMessage(null);
              }}
            />
          )}

          {flow.subFlow === 'forgot-password' && (
            <ForgotPasswordFlow
              forgotStep={flow.forgotStep}
              forgotEmail={flow.forgotEmail}
              resetCode={flow.resetCode}
              newPassword={flow.newPassword}
              fieldErrors={flow.fieldErrors}
              submitting={flow.submitting}
              banners={statusBanners}
              onChangeForgotEmail={flow.setForgotEmail}
              onChangeResetCode={flow.setResetCode}
              onChangeNewPassword={flow.setNewPassword}
              onRequestCode={() => void flow.handleRequestForgotCode()}
              onConfirmReset={() => void flow.handleConfirmResetPassword()}
              onBackToLogin={() => {
                flow.setSubFlow('main');
                flow.setForgotStep('request');
                flow.setDevCodeHint(null);
                flow.setStatusMessage(null);
                flow.setInfoMessage(null);
              }}
            />
          )}

          {flow.subFlow === 'main' && flow.activeTab === 'login' && (
            <LoginForm
              loginEmail={flow.loginEmail}
              loginPassword={flow.loginPassword}
              fieldErrors={flow.fieldErrors}
              submitting={flow.submitting}
              onChangeEmail={flow.setLoginEmail}
              onChangePassword={flow.setLoginPassword}
              onOpenForgotPassword={() => {
                flow.setForgotEmail(flow.loginEmail);
                flow.setForgotStep('request');
                flow.setDevCodeHint(null);
                flow.setFieldErrors({});
                flow.setStatusMessage(null);
                flow.setInfoMessage(null);
                flow.setSubFlow('forgot-password');
              }}
              onSubmit={() => void flow.handleLogin()}
              onSwitchToRegister={() => flow.setActiveTab('register-customer')}
            />
          )}

          {flow.subFlow === 'main' && flow.activeTab === 'register-customer' && (
            <RegisterCustomerForm
              firstName={flow.firstName}
              lastName={flow.lastName}
              regEmail={flow.regEmail}
              regPhone={flow.regPhone}
              regPassword={flow.regPassword}
              regAvatarUrl={flow.regAvatarUrl}
              avatarUploading={flow.avatarUploading}
              avatarError={flow.avatarError}
              avatarFileRef={flow.avatarFileRef}
              kvkkAccepted={flow.kvkkAccepted}
              fieldErrors={flow.fieldErrors}
              submitting={flow.submitting}
              onChangeFirstName={flow.setFirstName}
              onChangeLastName={flow.setLastName}
              onChangeRegEmail={flow.setRegEmail}
              onChangeRegPhone={flow.setRegPhone}
              onChangeRegPassword={flow.setRegPassword}
              onAvatarChange={(e) => void flow.handleRegisterAvatarChange(e)}
              onClearAvatar={() => flow.setRegAvatarUrl('')}
              onToggleKvkk={flow.handleToggleKvkk}
              onOpenKvkkModal={() => flow.setKvkkModalOpen(true)}
              onSubmit={() => void flow.handleRegister('CUSTOMER')}
            />
          )}

          {flow.subFlow === 'main' && flow.activeTab === 'register-agent' && (
            <RegisterAgentForm
              ttbsNo={flow.ttbsNo}
              ttbsVerification={flow.ttbsVerification}
              agencyName={flow.agencyName}
              officePhone={flow.officePhone}
              firstName={flow.firstName}
              lastName={flow.lastName}
              regEmail={flow.regEmail}
              regPhone={flow.regPhone}
              city={flow.city}
              district={flow.district}
              neighborhood={flow.neighborhood}
              addressDetail={flow.addressDetail}
              regPassword={flow.regPassword}
              logoUrl={flow.logoUrl}
              logoUploading={flow.logoUploading}
              logoError={flow.logoError}
              logoFileRef={flow.logoFileRef}
              provinces={flow.provinces}
              districts={flow.districts}
              neighborhoods={flow.neighborhoods}
              kvkkAccepted={flow.kvkkAccepted}
              fieldErrors={flow.fieldErrors}
              submitting={flow.submitting}
              onChangeTtbsNo={flow.setTtbsNo}
              onVerifyTtbs={() => void flow.handleVerifyTtbs()}
              onChangeAgencyName={flow.setAgencyName}
              onChangeOfficePhone={flow.setOfficePhone}
              onChangeFirstName={flow.setFirstName}
              onChangeLastName={flow.setLastName}
              onChangeRegEmail={flow.setRegEmail}
              onChangeRegPhone={flow.setRegPhone}
              onSelectCity={(nextCity) => {
                flow.setCity(nextCity);
                flow.setDistrict('');
                flow.setNeighborhood('');
                flow.setDistricts([]);
                flow.setNeighborhoods([]);
              }}
              onSelectDistrict={(nextDistrict) => {
                flow.setDistrict(nextDistrict);
                flow.setNeighborhood('');
                flow.setNeighborhoods([]);
              }}
              onSelectNeighborhood={flow.setNeighborhood}
              onChangeAddressDetail={flow.setAddressDetail}
              onChangeRegPassword={flow.setRegPassword}
              onLogoChange={(e) => void flow.handleRegisterLogoChange(e)}
              onClearLogo={() => {
                flow.setLogoUrl('');
                flow.setLogoError(null);
              }}
              onToggleKvkk={flow.handleToggleKvkk}
              onOpenKvkkModal={() => flow.setKvkkModalOpen(true)}
              onSubmit={() => void flow.handleRegister('AGENT')}
            />
          )}
        </div>
      </Card>

      <KvkkConsentModal
        isOpen={flow.kvkkModalOpen}
        onClose={() => flow.setKvkkModalOpen(false)}
        onAccept={() => {
          flow.setKvkkAccepted(true);
          flow.setKvkkModalOpen(false);
        }}
      />
    </PageContainer>
  );
}

export default AuthPage;
