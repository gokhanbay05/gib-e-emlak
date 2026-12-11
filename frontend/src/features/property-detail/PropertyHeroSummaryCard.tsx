import React from 'react';
import {
  BedDouble,
  Calendar,
  Heart,
  Layers,
  MapPin,
  Maximize2,
  Phone,
  Printer,
  Share2,
} from 'lucide-react';
import { Button, Card } from '../../components/core';
import { formatPriceTL } from '../../lib/utils';
import type { PropertyRecord } from '../../types';
import { formatPropertyTypeLabel } from '../../utils/formatters';

export interface PropertyHeroSummaryCardProps {
  property: PropertyRecord;
  isAgent: boolean;
  isFavorited: boolean;
  showPhone: boolean;
  phoneDisplay: string;
  isListingInactive: boolean;
  onToggleFavorite: () => void;
  onOpenPrintSheet: () => void;
  onShareLink: () => void;
  onTogglePhone: () => void;
  onOpenAppointment: () => void;
}

export function PropertyHeroSummaryCard({
  property,
  isAgent,
  isFavorited,
  showPhone,
  phoneDisplay,
  isListingInactive,
  onToggleFavorite,
  onOpenPrintSheet,
  onShareLink,
  onTogglePhone,
  onOpenAppointment,
}: PropertyHeroSummaryCardProps) {
  return (
    <Card className="detail-title-card">
      <div className="detail-title-row">
        <div>
          <h1 className="detail-main-heading">{property.title}</h1>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              marginTop: '6px',
              color: 'var(--color-text-muted)',
              fontSize: '13.5px',
            }}
          >
            <MapPin size={15} color="var(--color-primary)" />
            <span>
              {property.city} / {property.district} / {property.neighborhood}
            </span>
          </div>
        </div>
        <div className="detail-main-price">
          {formatPriceTL(property.price)}
        </div>
      </div>

      <div className="detail-quick-bar">
        <div className="detail-quick-specs">
          <span>{formatPropertyTypeLabel(property.property_type)}</span>
          <span className="detail-quick-spec-item">
            <BedDouble size={16} color="var(--color-text-muted)" />
            <span>{property.room_count}</span>
          </span>
          <span className="detail-quick-spec-item">
            <Maximize2 size={15} color="var(--color-text-muted)" />
            <span>{property.gross_sqm} m²</span>
          </span>
          {property.property_type !== 'ARSA' && (
            <span className="detail-quick-spec-item">
              <Layers size={16} color="var(--color-text-muted)" />
              <span>{property.floor_number}. Kat</span>
            </span>
          )}
        </div>

        <div className="detail-quick-actions">
          {!isAgent && (
            <Button
              variant={isFavorited ? 'outline-primary' : 'outline'}
              size="sm"
              pill
              leftIcon={
                <Heart
                  size={14}
                  fill={isFavorited ? 'currentColor' : 'none'}
                />
              }
              onClick={onToggleFavorite}
            >
              {isFavorited ? 'Favorilerimde' : 'Favoriye Ekle'}
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            pill
            leftIcon={<Printer size={14} />}
            onClick={onOpenPrintSheet}
          >
            A4 Bilgi Fişi
          </Button>

          <Button
            variant="outline"
            size="sm"
            pill
            leftIcon={<Share2 size={14} />}
            onClick={onShareLink}
          >
            Paylaş
          </Button>
        </div>

        {/* Yalnızca Mobilde Üst Kartta Görünen Hızlı İletişim & Randevu Butonları */}
        <div className="detail-mobile-contact-row">
          <Button
            variant="primary"
            size="sm"
            pill
            fullWidth
            leftIcon={<Phone size={14} />}
            onClick={onTogglePhone}
          >
            {showPhone ? phoneDisplay : 'Telefonu Göster'}
          </Button>
          {!isAgent && (
            <Button
              variant="outline-primary"
              size="sm"
              pill
              fullWidth
              disabled={isListingInactive}
              title={
                isListingInactive
                  ? 'Bu ilan artık yayında değil'
                  : undefined
              }
              leftIcon={<Calendar size={14} />}
              onClick={onOpenAppointment}
            >
              Randevu Al
            </Button>
          )}
        </div>

        {isListingInactive && (
          <div
            role="alert"
            style={{
              marginTop: '12px',
              padding: '10px 14px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-warning-bg)',
              border: '1px solid var(--color-warning-border)',
              color: 'var(--color-warning-text)',
              fontSize: '13px',
              fontWeight: 700,
            }}
          >
            Bu ilan artık yayında değil. Aktif olmayan ilanlar için yeni
            randevu oluşturulamaz.
          </div>
        )}
      </div>
    </Card>
  );
}
