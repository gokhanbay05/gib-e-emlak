import React from 'react';
import {
  Building2,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { Avatar, Button, Card } from '../../components/core';
import type { AgencyRecord } from '../../types';

export interface StorefrontHeaderCardProps {
  currentAgency: AgencyRecord | undefined;
  activeListingsCount: number;
  reviewStats: { average: number; count: number };
  commentCount: number;
  showOfficePhone: boolean;
  onToggleOfficePhone: () => void;
  onOpenReviewsModal: () => void;
}

export function StorefrontHeaderCard({
  currentAgency,
  activeListingsCount,
  reviewStats,
  commentCount,
  showOfficePhone,
  onToggleOfficePhone,
  onOpenReviewsModal,
}: StorefrontHeaderCardProps) {
  return (
    <Card padding="lg" style={{ marginBottom: '22px' }}>
      <div className="agency-hero-card-grid">
        <div className="agency-hero-identity">
          <Avatar
            src={currentAgency?.logo_url}
            name={currentAgency?.name ?? 'Ofis'}
            size="xl"
            shape="rounded"
          />
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              minWidth: 0,
            }}
          >
            <h1 style={{ margin: 0, fontSize: '21px', fontWeight: 800 }}>
              {currentAgency?.name ?? 'Başkent Vizyon Gayrimenkul A.Ş.'}
            </h1>

            <div
              style={{
                fontSize: '13px',
                color: 'var(--color-text-body)',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <MapPin size={14} color="var(--color-primary)" />
                <strong>
                  {currentAgency?.district ?? 'Çankaya'} /{' '}
                  {currentAgency?.city ?? 'Ankara'}
                </strong>
              </span>
              <span>•</span>
              <span>
                Yetkili:{' '}
                <strong>
                  {currentAgency?.authorized_person ?? 'Selim Karahan'}
                </strong>
              </span>
              <span>•</span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <Building2 size={14} color="var(--color-primary)" />
                <strong>{activeListingsCount} Aktif İlan</strong>
              </span>
              <button
                type="button"
                onClick={onOpenReviewsModal}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 10px',
                  borderRadius: 'var(--radius-pill)',
                  border: '1px solid var(--color-border-default)',
                  backgroundColor: 'var(--color-bg-surface-alt)',
                  color: 'var(--color-text-primary)',
                  fontWeight: 700,
                  fontSize: '12.5px',
                  cursor: 'pointer',
                }}
                title="Tüm değerlendirme ve yorumları aç"
              >
                <Star size={14} fill="#f59e0b" color="#f59e0b" />
                <span>
                  {reviewStats.average.toFixed(1)} • {reviewStats.count}{' '}
                  Değerlendirme • {commentCount} Yorum
                </span>
              </button>
            </div>

            <p
              style={{
                margin: '4px 0 0',
                fontSize: '13.5px',
                color: 'var(--color-text-muted)',
              }}
            >
              {currentAgency?.description ||
                'Ticaret Bakanlığı Taşınmaz Ticareti Yetki Belgeli kurumsal gayrimenkul danışmanlığı.'}
            </p>
          </div>
        </div>

        <div className="agency-hero-ttbs-col">
          <div className="ttbs-gray-box" style={{ textAlign: 'center' }}>
            <span
              className="ttbs-gray-label"
              style={{ justifyContent: 'center' }}
            >
              <ShieldCheck size={15} color="var(--color-whatsapp)" />
              <span>Taşınmaz Ticareti Yetki Belgesi</span>
            </span>
            <span
              className="ttbs-gray-value"
              style={{ fontSize: '14px', fontWeight: 700 }}
            >
              {currentAgency?.ttbs_document_no ?? '0600482'}
            </span>
          </div>

          <Button
            variant="primary"
            size="lg"
            pill
            fullWidth
            leftIcon={<Phone size={16} />}
            onClick={onToggleOfficePhone}
          >
            {showOfficePhone
              ? currentAgency?.phone ?? '0 (312) 468 10 20'
              : 'Telefonu Göster'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
