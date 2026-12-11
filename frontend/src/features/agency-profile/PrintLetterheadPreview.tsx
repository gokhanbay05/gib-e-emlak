import React from 'react';
import { Printer, ShieldCheck } from 'lucide-react';
import { Avatar, Badge, Card } from '../../components/core';

export interface PrintLetterheadPreviewProps {
  logoUrl: string;
  name: string;
  authPerson: string;
  ttbsDocumentNo?: string | null;
  neighborhood: string;
  address: string;
  district: string;
  city: string;
  phone: string;
  mobilePhone: string;
  taxOffice: string;
  taxNumber: string;
}

export function PrintLetterheadPreview({
  logoUrl,
  name,
  authPerson,
  ttbsDocumentNo,
  neighborhood,
  address,
  district,
  city,
  phone,
  mobilePhone,
  taxOffice,
  taxNumber,
}: PrintLetterheadPreviewProps) {
  return (
    <Card padding="lg">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '12px',
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontWeight: 700,
            fontSize: '14px',
          }}
        >
          <Printer size={15} color="var(--color-primary)" />
          <span>A4 Yazıcı Antet Önizlemesi</span>
        </span>
        <Badge variant="verified" icon={<ShieldCheck size={12} />}>
          Resmi Antet
        </Badge>
      </div>

      <div
        style={{
          padding: '18px',
          borderRadius: '12px',
          backgroundColor: '#ffffff',
          color: '#0f172a',
          border: '1px solid #cbd5e1',
          boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.05)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            paddingBottom: '12px',
            borderBottom: '2px solid #0f172a',
          }}
        >
          <Avatar
            src={logoUrl}
            name={name || 'Ofis'}
            size="lg"
            shape="rounded"
          />
          <div>
            <div style={{ fontWeight: 800, fontSize: '15px' }}>{name}</div>
            <div style={{ fontSize: '12px', color: '#475569' }}>
              Yetkili: {authPerson}
            </div>
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#e11d48',
                marginTop: '2px',
              }}
            >
              TTBS Yetki Belge No: {ttbsDocumentNo ?? '0600482'}
            </div>
          </div>
        </div>

        <div
          style={{
            fontSize: '12px',
            color: '#334155',
            lineHeight: 1.5,
          }}
        >
          <div>
            <strong>Adres:</strong> {neighborhood} {address} ({district} /{' '}
            {city})
          </div>
          <div>
            <strong>Tel:</strong> {phone} • <strong>Cep:</strong>{' '}
            {mobilePhone}
          </div>
          <div>
            <strong>Vergi Dairesi:</strong> {taxOffice} • <strong>VKN:</strong>{' '}
            {taxNumber}
          </div>
        </div>
      </div>
    </Card>
  );
}
