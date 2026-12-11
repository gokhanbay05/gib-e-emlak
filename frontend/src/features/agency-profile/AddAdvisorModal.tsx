import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button, Input, Modal, Select } from '../../components/core';
import { formatTurkishPhone, sanitizeNameInput } from '../../utils/formatters';
import type { AddAdvisorFormValues } from './useAgencyProfile';

export interface AddAdvisorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (values: AddAdvisorFormValues, onSuccess: () => void) => void;
}

export function AddAdvisorModal({
  isOpen,
  onClose,
  onSubmit,
}: AddAdvisorModalProps) {
  const [advName, setAdvName] = useState('');
  const [advTitle, setAdvTitle] = useState('Gayrimenkul Danışmanı');
  const [advPhone, setAdvPhone] = useState('');
  const [advEmail, setAdvEmail] = useState('');
  const [advPassword, setAdvPassword] = useState('');
  const [advSpecialty, setAdvSpecialty] = useState('Konut & Yatırım Uzmanı');
  const [advCanManage, setAdvCanManage] = useState(false);

  const resetAndClose = () => {
    setAdvName('');
    setAdvPhone('');
    setAdvEmail('');
    setAdvPassword('');
    setAdvCanManage(false);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Ofis Kadrosuna Yeni Danışman Ekle"
      size="sm"
      footer={
        <>
          <Button variant="outline" pill onClick={onClose}>
            Vazgeç
          </Button>
          <Button
            variant="primary"
            pill
            leftIcon={<CheckCircle2 size={14} />}
            onClick={() =>
              onSubmit(
                {
                  name: advName,
                  title: advTitle,
                  phone: advPhone,
                  email: advEmail,
                  password: advPassword,
                  specialty: advSpecialty,
                  canManage: advCanManage,
                },
                resetAndClose,
              )
            }
          >
            Danışmanı Ekle
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <Input
          label="Danışman Adı Soyadı"
          value={advName}
          onChange={(e) => setAdvName(sanitizeNameInput(e.target.value))}
          placeholder="Örn: Ali Sarı"
        />
        <Input
          label="Unvanı"
          value={advTitle}
          onChange={(e) => setAdvTitle(e.target.value)}
          placeholder="Örn: Kıdemli Gayrimenkul Danışmanı"
        />
        <Input
          label="Cep Telefonu"
          value={advPhone}
          onChange={(e) => setAdvPhone(formatTurkishPhone(e.target.value))}
          placeholder="0 (532) 123 45 67"
        />
        <Input
          label="Giriş E-Posta Adresi"
          type="email"
          value={advEmail}
          onChange={(e) => setAdvEmail(e.target.value)}
          placeholder="ornek@ofisiniz.com.tr"
        />
        <Input
          label="Sisteme Giriş Şifresi"
          type="password"
          value={advPassword}
          onChange={(e) => setAdvPassword(e.target.value)}
          placeholder="En az 8 karakter (harf, rakam, sembol)"
        />
        <Input
          label="Uzmanlık Bölgesi"
          value={advSpecialty}
          onChange={(e) => setAdvSpecialty(e.target.value)}
        />
        <Select
          label="Ofis Yönetim Yetkisi"
          value={advCanManage ? 'true' : 'false'}
          onChange={(v) => setAdvCanManage(v === 'true')}
          options={[
            {
              value: 'false',
              label: 'Standart Danışman (Sadece İlan & Randevu)',
            },
            {
              value: 'true',
              label: 'Yönetim Yetkili (Ofis & Çalışan Yönetebilir)',
            },
          ]}
        />
      </div>
    </Modal>
  );
}
