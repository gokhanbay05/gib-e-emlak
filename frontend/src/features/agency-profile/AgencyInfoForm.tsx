import React, { useRef } from 'react';
import { ImagePlus, Save } from 'lucide-react';
import { Button, Card, Input, Select } from '../../components/core';
import type { AgencyRecord } from '../../types';
import {
  formatDigitsOnly,
  formatTurkishPhone,
  sanitizeNameInput,
} from '../../utils/formatters';

export interface LocationSelectOption {
  value: string;
  label: string;
}

export interface AgencyInfoFormProps {
  agency: AgencyRecord | null;
  hasOfficeManagePermission: boolean;
  name: string;
  onChangeName: (val: string) => void;
  authPerson: string;
  onChangeAuthPerson: (val: string) => void;
  phone: string;
  onChangePhone: (val: string) => void;
  mobilePhone: string;
  onChangeMobilePhone: (val: string) => void;
  taxOffice: string;
  onChangeTaxOffice: (val: string) => void;
  taxNumber: string;
  onChangeTaxNumber: (val: string) => void;
  city: string;
  onChangeCity: (val: string) => void;
  district: string;
  onChangeDistrict: (val: string) => void;
  neighborhood: string;
  onChangeNeighborhood: (val: string) => void;
  provinceOptions: LocationSelectOption[];
  districtOptions: LocationSelectOption[];
  neighborhoodOptions: LocationSelectOption[];
  address: string;
  onChangeAddress: (val: string) => void;
  description: string;
  onChangeDescription: (val: string) => void;
  logoUploading: boolean;
  onLogoFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  fieldErrors: Record<string, string>;
  saving: boolean;
  onSave: () => void;
}

export function AgencyInfoForm({
  agency,
  hasOfficeManagePermission,
  name,
  onChangeName,
  authPerson,
  onChangeAuthPerson,
  phone,
  onChangePhone,
  mobilePhone,
  onChangeMobilePhone,
  taxOffice,
  onChangeTaxOffice,
  taxNumber,
  onChangeTaxNumber,
  city,
  onChangeCity,
  district,
  onChangeDistrict,
  neighborhood,
  onChangeNeighborhood,
  provinceOptions,
  districtOptions,
  neighborhoodOptions,
  address,
  onChangeAddress,
  description,
  onChangeDescription,
  logoUploading,
  onLogoFileChange,
  fieldErrors,
  saving,
  onSave,
}: AgencyInfoFormProps) {
  const logoFileRef = useRef<HTMLInputElement | null>(null);

  return (
    <Card padding="lg">
      <h3
        style={{
          margin: '0 0 16px',
          fontSize: '17px',
          fontWeight: 700,
        }}
      >
        İşletme ve İletişim Bilgileri
      </h3>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
          gap: '14px',
        }}
      >
        <Input
          label="İşletme Resmi Ünvanı"
          value={name}
          maxLength={100}
          showCharCount
          disabled={!hasOfficeManagePermission}
          error={fieldErrors.name}
          onChange={(e) => onChangeName(e.target.value)}
        />
        <Input
          label="Sorumlu Yetkili Kişi"
          value={authPerson}
          maxLength={100}
          showCharCount
          disabled={!hasOfficeManagePermission}
          error={fieldErrors.authorized_person}
          onChange={(e) =>
            onChangeAuthPerson(sanitizeNameInput(e.target.value))
          }
        />
        <Input
          label="Ofis Sabit Telefonu"
          value={phone}
          disabled={!hasOfficeManagePermission}
          error={fieldErrors.phone}
          onChange={(e) => onChangePhone(formatTurkishPhone(e.target.value))}
        />
        <Input
          label="Kurumsal Cep Telefonu"
          value={mobilePhone}
          disabled={!hasOfficeManagePermission}
          error={fieldErrors.mobile_phone}
          onChange={(e) =>
            onChangeMobilePhone(formatTurkishPhone(e.target.value))
          }
        />
        <Input
          label="Vergi Dairesi (Kayıtlı)"
          value={taxOffice}
          disabled
          onChange={(e) => onChangeTaxOffice(e.target.value)}
        />
        <Input
          label="Vergi Kimlik Numarası (Kayıtlı)"
          value={taxNumber}
          disabled
          onChange={(e) =>
            onChangeTaxNumber(formatDigitsOnly(e.target.value, 11))
          }
        />
        <Input
          label="TTBS Yetki Belge No"
          value={agency?.ttbs_document_no ?? ''}
          disabled
          onChange={() => {}}
        />
        <Select
          label="İl"
          value={city}
          disabled={!hasOfficeManagePermission}
          placeholder="İl seçiniz..."
          error={fieldErrors.city}
          options={provinceOptions}
          onChange={onChangeCity}
        />
        <Select
          label="İlçe"
          value={district}
          disabled={!hasOfficeManagePermission || !city}
          placeholder="İlçe seçiniz..."
          error={fieldErrors.district}
          options={districtOptions}
          onChange={onChangeDistrict}
        />
        <Select
          label="Mahalle"
          value={neighborhood}
          disabled={!hasOfficeManagePermission || !district}
          placeholder="Mahalle seçiniz..."
          error={fieldErrors.neighborhood}
          options={neighborhoodOptions}
          onChange={onChangeNeighborhood}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <span
            style={{
              fontSize: '12.5px',
              fontWeight: 600,
              color: 'var(--color-text-body)',
            }}
          >
            Ofis Logosu (PNG/JPG, maks 2 MB)
          </span>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            <input
              ref={logoFileRef}
              type="file"
              accept="image/png,image/jpeg"
              style={{ display: 'none' }}
              onChange={onLogoFileChange}
            />
            <Button
              variant="outline"
              size="sm"
              pill
              disabled={!hasOfficeManagePermission || logoUploading}
              leftIcon={<ImagePlus size={14} />}
              onClick={() => logoFileRef.current?.click()}
            >
              {logoUploading ? 'Yükleniyor...' : 'Dosyadan Logo Yükle'}
            </Button>
          </div>
        </div>
      </div>

      <div style={{ marginTop: '14px' }}>
        <Input
          label="Açık Adres"
          value={address}
          maxLength={300}
          showCharCount
          disabled={!hasOfficeManagePermission}
          error={fieldErrors.address}
          onChange={(e) => onChangeAddress(e.target.value)}
        />
      </div>

      <div style={{ marginTop: '14px' }}>
        <Input
          label="Kurumsal Tanıtım Metni"
          multiline
          rows={2}
          value={description}
          maxLength={500}
          showCharCount
          disabled={!hasOfficeManagePermission}
          error={fieldErrors.description}
          onChange={(e) => onChangeDescription(e.target.value)}
        />
      </div>

      <div
        style={{
          marginTop: '18px',
          display: 'flex',
          justifyContent: 'flex-end',
        }}
      >
        <Button
          variant="primary"
          pill
          leftIcon={<Save size={15} />}
          disabled={saving || !hasOfficeManagePermission}
          onClick={onSave}
        >
          {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
        </Button>
      </div>
    </Card>
  );
}
