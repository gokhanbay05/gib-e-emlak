import React from 'react';
import { ExternalLink, Phone, ShieldCheck } from 'lucide-react';
import { Avatar, Badge, Button, Modal } from '../../components/core';
import { getAdvisorsForAgency } from '../../lib/advisors';
import type { AgencyRecord } from '../../types';

export interface InspectAgencyModalProps {
  agency: AgencyRecord | null;
  onClose: () => void;
  onInspectAgency?: (agencyId: number) => void;
  onSelectAgency: (agencyId: number) => void;
}

export function InspectAgencyModal({
  agency,
  onClose,
  onInspectAgency,
  onSelectAgency,
}: InspectAgencyModalProps) {
  return (
    <Modal
      isOpen={Boolean(agency)}
      onClose={onClose}
      title={agency?.name ?? 'Emlak Ofisi Detayı'}
      size="md"
      footer={
        <>
          <Button variant="outline" pill onClick={onClose}>
            Kapat
          </Button>
          {agency && onInspectAgency && (
            <Button
              variant="outline-primary"
              pill
              rightIcon={<ExternalLink size={14} />}
              onClick={() => {
                const id = agency.id;
                onClose();
                onInspectAgency(id);
              }}
            >
              Tüm İlanlarını Gör
            </Button>
          )}
          {agency && (
            <Button
              variant="primary"
              pill
              onClick={() => {
                onSelectAgency(agency.id);
                onClose();
              }}
            >
              Bu Ofisi Seç
            </Button>
          )}
        </>
      }
    >
      {agency && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
            <Avatar
              src={agency.logo_url}
              name={agency.name}
              size="lg"
              shape="rounded"
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: '16px' }}>
                {agency.name}
              </div>
              <div
                style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}
              >
                Yetkili: {agency.authorized_person} • {agency.district} /{' '}
                {agency.city}
              </div>
            </div>
          </div>

          <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.55 }}>
            {agency.description}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
              gap: '10px',
              fontSize: '13px',
            }}
          >
            <div className="ttbs-gray-box">
              <span className="ttbs-gray-label">
                <Phone size={13} /> Sabit Telefon
              </span>
              <span className="ttbs-gray-value">{agency.phone}</span>
            </div>
            <div className="ttbs-gray-box">
              <span className="ttbs-gray-label">
                <ShieldCheck size={13} /> TTBS Belge No
              </span>
              <span className="ttbs-gray-value">{agency.ttbs_document_no}</span>
            </div>
          </div>

          <div>
            <div
              style={{
                fontWeight: 700,
                fontSize: '13px',
                marginBottom: '8px',
              }}
            >
              Ofis Danışmanları (
              {getAdvisorsForAgency(agency.id, agency).length})
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {getAdvisorsForAgency(agency.id, agency).map((adv) => (
                <Badge key={adv.id} variant="neutral">
                  {adv.full_name}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
