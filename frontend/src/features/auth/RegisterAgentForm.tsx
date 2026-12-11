import React from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { Badge, Button, Input, Select } from '../../components/core';
import type { LocationOption, TTBSVerifyResult } from '../../types';
import {
  formatDigitsOnly,
  formatTurkishPhone,
  sanitizeNameInput,
} from '../../utils/formatters';
import { AgentLogoUploadBox } from './AgentLogoUploadBox';
import { KvkkConsentCheckbox } from './KvkkConsentModal';

export interface RegisterAgentFormProps {
  ttbsNo: string;
  ttbsVerification: TTBSVerifyResult | null;
  agencyName: string;
  officePhone: string;
  firstName: string;
  lastName: string;
  regEmail: string;
  regPhone: string;
  city: string;
  district: string;
  neighborhood: string;
  addressDetail: string;
  regPassword: string;
  logoUrl: string;
  logoUploading: boolean;
  logoError: string | null;
  logoFileRef: React.RefObject<HTMLInputElement | null>;
  provinces: LocationOption[];
  districts: LocationOption[];
  neighborhoods: LocationOption[];
  kvkkAccepted: boolean;
  fieldErrors: Record<string, string>;
  submitting: boolean;
  onChangeTtbsNo: (val: string) => void;
  onVerifyTtbs: () => void;
  onChangeAgencyName: (val: string) => void;
  onChangeOfficePhone: (val: string) => void;
  onChangeFirstName: (val: string) => void;
  onChangeLastName: (val: string) => void;
  onChangeRegEmail: (val: string) => void;
  onChangeRegPhone: (val: string) => void;
  onSelectCity: (val: string) => void;
  onSelectDistrict: (val: string) => void;
  onSelectNeighborhood: (val: string) => void;
  onChangeAddressDetail: (val: string) => void;
  onChangeRegPassword: (val: string) => void;
  onLogoChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearLogo: () => void;
  onToggleKvkk: (checked: boolean) => void;
  onOpenKvkkModal: () => void;
  onSubmit: () => void;
}

export function RegisterAgentForm({
  ttbsNo,
  ttbsVerification,
  agencyName,
  officePhone,
  firstName,
  lastName,
  regEmail,
  regPhone,
  city,
  district,
  neighborhood,
  addressDetail,
  regPassword,
  logoUrl,
  logoUploading,
  logoError,
  logoFileRef,
  provinces,
  districts,
  neighborhoods,
  kvkkAccepted,
  fieldErrors,
  submitting,
  onChangeTtbsNo,
  onVerifyTtbs,
  onChangeAgencyName,
  onChangeOfficePhone,
  onChangeFirstName,
  onChangeLastName,
  onChangeRegEmail,
  onChangeRegPhone,
  onSelectCity,
  onSelectDistrict,
  onSelectNeighborhood,
  onChangeAddressDetail,
  onChangeRegPassword,
  onLogoChange,
  onClearLogo,
  onToggleKvkk,
  onOpenKvkkModal,
  onSubmit,
}: RegisterAgentFormProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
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
            onChange={(e) => onChangeTtbsNo(formatDigitsOnly(e.target.value, 7))}
            icon={<ShieldCheck size={15} />}
            error={fieldErrors.ttbs_document_no}
            placeholder="Örn: 0609412"
          />
        </div>
        <div style={{ alignSelf: 'flex-end' }}>
          <Button variant="outline-primary" pill onClick={onVerifyTtbs}>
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
          onChange={(e) => onChangeAgencyName(e.target.value)}
          error={fieldErrors.agency_name}
          placeholder="Örn: Başkent Vizyon Gayrimenkul"
        />
        <Input
          label="Ofis Sabit Telefonu"
          value={officePhone}
          onChange={(e) => onChangeOfficePhone(formatTurkishPhone(e.target.value))}
          error={fieldErrors.office_phone}
          placeholder="0 (312) 419 88 99"
        />
        <Input
          label="Yetkili Adı"
          value={firstName}
          maxLength={50}
          onChange={(e) => onChangeFirstName(sanitizeNameInput(e.target.value))}
          error={fieldErrors.first_name}
        />
        <Input
          label="Yetkili Soyadı"
          value={lastName}
          maxLength={50}
          onChange={(e) => onChangeLastName(sanitizeNameInput(e.target.value))}
          error={fieldErrors.last_name}
        />
        <Input
          label="Kurumsal E-Posta"
          type="email"
          value={regEmail}
          onChange={(e) => onChangeRegEmail(e.target.value)}
          error={fieldErrors.email}
        />
        <Input
          label="Yetkili Cep Telefonu"
          value={regPhone}
          onChange={(e) => onChangeRegPhone(formatTurkishPhone(e.target.value))}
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
          onChange={onSelectCity}
          options={provinces.map((p) => ({ value: p.name, label: p.name }))}
        />
        <Select
          label="İlçe"
          value={district}
          placeholder="İlçe seçiniz..."
          disabled={!city}
          error={fieldErrors.district}
          onChange={onSelectDistrict}
          options={districts.map((d) => ({ value: d.name, label: d.name }))}
        />
        <Select
          label="Mahalle"
          value={neighborhood}
          placeholder="Mahalle seçiniz..."
          disabled={!district}
          error={fieldErrors.neighborhood}
          onChange={onSelectNeighborhood}
          options={neighborhoods.map((n) => ({ value: n.name, label: n.name }))}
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
          onChange={(e) => onChangeAddressDetail(e.target.value)}
          error={fieldErrors.address_detail}
          placeholder="Cadde, Sokak, Plaza No"
        />
        <Input
          label="Şifre (En az 8 karakter, harf, rakam ve sembol)"
          type="password"
          value={regPassword}
          onChange={(e) => onChangeRegPassword(e.target.value)}
          error={fieldErrors.password}
          placeholder="En az 8 karakter"
        />
      </div>

      <AgentLogoUploadBox
        logoUrl={logoUrl}
        logoUploading={logoUploading}
        logoError={logoError}
        logoFileRef={logoFileRef}
        onLogoChange={onLogoChange}
        onClearLogo={onClearLogo}
      />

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
        {submitting
          ? 'Kurumsal Hesap Açılıyor...'
          : 'Kurumsal Emlak Ofisi Kaydını Tamamla'}
      </Button>
    </div>
  );
}
