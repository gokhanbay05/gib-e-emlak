import { CheckCircle2, Phone, ShieldCheck, User } from 'lucide-react';
import type { AppointmentPurpose, AppointmentType } from '../../types';
import { formatDigitsOnly, formatTurkishPhone } from '../../utils/formatters';
import { Button, Input, Select } from '../core';

interface AppointmentVisitorFieldsProps {
  appointmentType: AppointmentType;
  purpose: AppointmentPurpose;
  customerName: string;
  customerPhone: string;
  tcIdentityNo: string;
  tcVerified: boolean;
  tcChecking: boolean;
  notes: string;
  onAppointmentTypeChange: (value: AppointmentType) => void;
  onPurposeChange: (value: AppointmentPurpose) => void;
  onCustomerNameChange: (value: string) => void;
  onCustomerPhoneChange: (value: string) => void;
  onTcIdentityChange: (value: string) => void;
  onVerifyTc: () => void;
  onNotesChange: (value: string) => void;
}

/** Randevu talep formundaki görüşme türü, iletişim, T.C. Kimlik doğrulama ve not alanları. */
export function AppointmentVisitorFields({
  appointmentType,
  purpose,
  customerName,
  customerPhone,
  tcIdentityNo,
  tcVerified,
  tcChecking,
  notes,
  onAppointmentTypeChange,
  onPurposeChange,
  onCustomerNameChange,
  onCustomerPhoneChange,
  onTcIdentityChange,
  onVerifyTc,
  onNotesChange,
}: AppointmentVisitorFieldsProps) {
  return (
    <>
      <Select
        label="Görüşme Şekli"
        value={appointmentType}
        onChange={(v) => onAppointmentTypeChange(v as AppointmentType)}
        options={[
          { value: 'FIZIKI', label: 'Yerinde Fiziki Konut Gösterimi' },
          { value: 'TELEFON', label: 'Telefon / Online Ön Bilgilendirme' },
        ]}
      />

      <Select
        label="Randevu Amacı"
        value={purpose}
        onChange={(v) => onPurposeChange(v as AppointmentPurpose)}
        options={[
          { value: 'ILAN_GOSTERIMI', label: 'Mülk Görme / Yerinde İnceleme' },
          { value: 'MULK_SATIS_YETKISI', label: 'Mülkümü Listelemek İstiyorum' },
          { value: 'GENEL_DANISMANLIK', label: 'Genel Danışmanlık' },
        ]}
      />

      <Input
        label="Adınız Soyadınız"
        value={customerName}
        onChange={(e) => onCustomerNameChange(e.target.value)}
        icon={<User size={15} />}
        placeholder="Ad Soyad"
      />

      <Input
        label="Cep Telefonunuz"
        value={customerPhone}
        onChange={(e) => onCustomerPhoneChange(formatTurkishPhone(e.target.value))}
        icon={<Phone size={15} />}
        placeholder="0 (5XX) XXX XX XX"
      />

      <div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
          <div style={{ flex: 1 }}>
            <Input
              label="T.C. Kimlik Numaranız"
              value={tcIdentityNo}
              maxLength={11}
              onChange={(e) => onTcIdentityChange(formatDigitsOnly(e.target.value, 11))}
              icon={<ShieldCheck size={15} />}
              placeholder="11 haneli T.C. Kimlik No"
            />
          </div>
          <Button
            variant={tcVerified ? 'secondary' : 'outline'}
            size="sm"
            pill
            disabled={tcChecking || tcIdentityNo.length !== 11}
            style={{ flexShrink: 0, height: '40px' }}
            onClick={onVerifyTc}
          >
            {tcVerified ? (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: '#ffffff',
                }}
              >
                <CheckCircle2 size={14} /> Doğrulandı
              </span>
            ) : tcChecking ? (
              'Sorgulanıyor...'
            ) : (
              'NVİ Doğrula'
            )}
          </Button>
        </div>
        <div
          style={{
            fontSize: '11.5px',
            color: 'var(--color-text-muted)',
            marginTop: '4px',
          }}
        >
          Yer gösterimi güvenliği ve sahtecilik önleme için T.C. Kimlik doğrulaması zorunludur.
        </div>
      </div>

      <Input
        label="Danışmana Notunuz (Opsiyonel)"
        multiline
        rows={2}
        maxLength={250}
        showCharCount
        value={notes}
        onChange={(e) => onNotesChange(e.target.value)}
        placeholder="Örn: Hafta sonu ailemle görmek istiyorum..."
      />
    </>
  );
}
