import React from 'react';
import { Star } from 'lucide-react';
import { Card } from '../../components/core';
import type { AgencyReviewRecord } from '../../types';

export interface StorefrontReviewsSectionProps {
  reviews: AgencyReviewRecord[];
  reviewStats: { average: number; count: number };
}

export function StorefrontReviewsSection({
  reviews,
  reviewStats,
}: StorefrontReviewsSectionProps) {
  return (
    <Card padding="lg" style={{ marginTop: '22px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          marginBottom: '16px',
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>
            Müşteri Yorumları ve Değerlendirmeler
          </h3>
          <p
            style={{
              margin: '4px 0 0',
              fontSize: '12.5px',
              color: 'var(--color-text-muted)',
            }}
          >
            Yalnızca bu ofisle yerinde gösterim randevusu tamamlanan müşteriler yorum bırakabilir.
          </p>
        </div>

        {reviewStats.count > 0 && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--color-warning-bg, rgba(245,158,11,0.12))',
              fontWeight: 800,
              fontSize: '14px',
            }}
          >
            <Star size={16} fill="#f59e0b" color="#f59e0b" />
            <span>{reviewStats.average.toFixed(1)}</span>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-muted)' }}>
              ({reviewStats.count} yorum)
            </span>
          </div>
        )}
      </div>

      {reviews.length === 0 ? (
        <div
          style={{
            padding: '20px',
            borderRadius: '12px',
            backgroundColor: 'var(--color-bg-surface-alt)',
            color: 'var(--color-text-muted)',
            fontSize: '13px',
            textAlign: 'center',
          }}
        >
          Henüz doğrulanmış müşteri değerlendirmesi bulunmuyor.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {reviews.map((rev) => (
            <div
              key={rev.id}
              style={{
                padding: '14px 16px',
                borderRadius: '12px',
                border: '1px solid var(--color-border-default)',
                backgroundColor: 'var(--color-bg-surface-alt)',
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
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontWeight: 700, fontSize: '13.5px' }}>
                    {rev.reviewer_name}
                  </span>
                  {rev.advisor_name && (
                    <span
                      style={{
                        fontSize: '11.5px',
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      • Danışman: {rev.advisor_name}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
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
              {rev.comment && (
                <p
                  style={{
                    margin: 0,
                    fontSize: '13px',
                    lineHeight: 1.55,
                    color: 'var(--color-text-body)',
                  }}
                >
                  {rev.comment}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
