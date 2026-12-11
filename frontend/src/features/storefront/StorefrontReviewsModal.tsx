import React from 'react';
import { Star } from 'lucide-react';
import { Button, Modal } from '../../components/core';
import type { AgencyReviewRecord } from '../../types';

export interface StorefrontReviewsModalProps {
  isOpen: boolean;
  onClose: () => void;
  agencyName: string;
  reviews: AgencyReviewRecord[];
  reviewStats: { average: number; count: number };
  commentCount: number;
}

export function StorefrontReviewsModal({
  isOpen,
  onClose,
  agencyName,
  reviews,
  reviewStats,
  commentCount,
}: StorefrontReviewsModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${agencyName} — Müşteri Değerlendirmeleri (${reviewStats.count})`}
      size="md"
      footer={
        <Button variant="primary" pill onClick={onClose}>
          Kapat
        </Button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 14px',
            borderRadius: '12px',
            backgroundColor: 'var(--color-bg-surface-alt)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '15px' }}>
            <Star size={18} fill="#f59e0b" color="#f59e0b" />
            <span>Ortalama Puan: {reviewStats.average.toFixed(1)} / 5.0</span>
          </div>
          <div style={{ fontSize: '12.5px', color: 'var(--color-text-muted)', fontWeight: 600 }}>
            {reviewStats.count} Değerlendirme • {commentCount} Yorum
          </div>
        </div>

        {reviews.map((rev) => (
          <div
            key={`modal-rev-${rev.id}`}
            style={{
              padding: '14px 16px',
              borderRadius: '12px',
              border: '1px solid var(--color-border-default)',
              backgroundColor: 'var(--color-bg-surface)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                marginBottom: '6px',
              }}
            >
              <div>
                <span style={{ fontWeight: 700, fontSize: '13.5px' }}>
                  {rev.reviewer_name}
                </span>
                {rev.advisor_name && (
                  <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginLeft: '6px' }}>
                    • Danışman: {rev.advisor_name}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={13}
                    fill={star <= rev.rating ? '#f59e0b' : 'transparent'}
                    color={star <= rev.rating ? '#f59e0b' : 'var(--color-text-muted)'}
                  />
                ))}
              </div>
            </div>
            <p
              style={{
                margin: 0,
                fontSize: '13px',
                lineHeight: 1.55,
                color: rev.comment ? 'var(--color-text-body)' : 'var(--color-text-muted)',
                fontStyle: rev.comment ? 'normal' : 'italic',
              }}
            >
              {rev.comment || 'Yalnızca yıldız puanı bırakıldı.'}
            </p>
          </div>
        ))}
      </div>
    </Modal>
  );
}
