import React from 'react';
import { Heart, Maximize2, X } from 'lucide-react';
import type { PropertyRecord } from '../../types';
import { formatPriceTL, getPropertyGallery } from '../../lib/utils';
import {
  formatListingTypeLabel,
  formatPropertyTypeLabel,
} from '../../utils/formatters';
import { Button } from '../core';

export interface MapPreviewCardProps {
  property: PropertyRecord;
  isFavorited: boolean;
  hideCustomerActions: boolean;
  onSelect: (property: PropertyRecord) => void;
  onToggleFavorite: (propertyId: number) => void;
  onClose: () => void;
}

export function MapPreviewCard({
  property,
  isFavorited,
  hideCustomerActions,
  onSelect,
  onToggleFavorite,
  onClose,
}: MapPreviewCardProps) {
  return (
    <div
      className="slippy-preview-card"
      onClick={() => onSelect(property)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(property);
        }
      }}
    >
      <div style={{ position: 'relative', height: '165px' }}>
        <img
          src={getPropertyGallery(property)[0]}
          alt={property.title}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        {!hideCustomerActions && (
          <button
            type="button"
            className="prop-fav-overlay-btn"
            style={{ right: '46px' }}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(property.id);
            }}
          >
            <Heart
              size={15}
              fill={isFavorited ? 'currentColor' : 'none'}
            />
          </button>
        )}
        <button
          type="button"
          className="prop-fav-overlay-btn"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="Kapat"
        >
          <X size={16} />
        </button>
        <span className="prop-photo-count-pill">
          {formatListingTypeLabel(property.listing_type)} •{' '}
          {formatPropertyTypeLabel(property.property_type)}
        </span>
      </div>

      <div
        style={{
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div
          style={{
            fontSize: '18px',
            fontWeight: 800,
            color: 'var(--color-primary)',
          }}
        >
          {formatPriceTL(property.price)}
        </div>
        <div
          style={{
            fontSize: '13.5px',
            fontWeight: 700,
            lineHeight: 1.35,
          }}
        >
          {property.title}
        </div>
        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
          {property.room_count} • {property.gross_sqm} m² •{' '}
          {property.district} / {property.city}
        </div>
        <Button
          variant="primary"
          size="sm"
          pill
          fullWidth
          rightIcon={<Maximize2 size={13} />}
          onClick={() => onSelect(property)}
        >
          İlan Detayına Git
        </Button>
      </div>
    </div>
  );
}
