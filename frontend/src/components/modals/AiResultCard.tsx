import React from 'react';
import { MapPin } from 'lucide-react';
import type { AiRecommendationItem } from '../../api/aiSearch';
import type { PropertyRecord } from '../../types';
import { formatPriceTL, getPropertyGallery } from '../../lib/utils';
import { Badge, Card } from '../core';

export interface AiResultCardProps {
  item: AiRecommendationItem;
  onSelect: (property: PropertyRecord) => void;
}

export function AiResultCard({ item, onSelect }: AiResultCardProps) {
  const p = item.property;
  const img = getPropertyGallery(p)[0];

  return (
    <Card
      variant="interactive"
      padding="sm"
      onClick={() => onSelect(p)}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '130px minmax(0, 1fr)',
          gap: '14px',
          alignItems: 'center',
        }}
      >
        <img
          src={img}
          alt={p.title}
          style={{
            width: '130px',
            height: '92px',
            objectFit: 'cover',
            borderRadius: '10px',
          }}
        />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span
              style={{
                fontSize: '16px',
                fontWeight: 800,
                color: 'var(--color-primary)',
              }}
            >
              {formatPriceTL(p.price)}
            </span>
            <Badge variant="ai">%{item.score} Uyum</Badge>
          </div>
          <div style={{ fontWeight: 700, fontSize: '14px' }}>{p.title}</div>
          <div
            style={{
              fontSize: '12px',
              color: 'var(--color-text-muted)',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <MapPin size={12} />
            <span>
              {p.district} / {p.city} • {p.room_count} • {p.gross_sqm} m²
            </span>
          </div>
          <div
            style={{
              fontSize: '12px',
              color: 'var(--color-ai-accent)',
            }}
          >
            {item.explanation}
          </div>
        </div>
      </div>
    </Card>
  );
}
