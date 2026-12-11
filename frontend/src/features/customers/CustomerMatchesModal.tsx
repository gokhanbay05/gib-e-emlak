import React from 'react';
import { Edit3, ExternalLink, MapPin, Sparkles } from 'lucide-react';
import { Badge, Button, Card, Modal } from '../../components/core';
import { formatPriceTL, getPropertyGallery } from '../../lib/utils';
import type {
  CustomerMatchItem,
  CustomerRecord,
  PropertyRecord,
} from '../../types';
import {
  formatListingTypeLabel,
  formatPropertyTypeLabel,
} from '../../utils/formatters';

export interface CustomerMatchesModalProps {
  customer: CustomerRecord | null;
  loading: boolean;
  items: CustomerMatchItem[];
  hasDemand: boolean;
  error: string | null;
  onClose: () => void;
  onCompleteDemand: (customer: CustomerRecord) => void;
  onSelectProperty?: (property: PropertyRecord) => void;
}

export function CustomerMatchesModal({
  customer,
  loading,
  items,
  hasDemand,
  error,
  onClose,
  onCompleteDemand,
  onSelectProperty,
}: CustomerMatchesModalProps) {
  return (
    <Modal
      isOpen={Boolean(customer)}
      onClose={onClose}
      title={
        customer
          ? `AI Uygun Mülk Önerileri — ${customer.full_name}`
          : 'AI Uygun Mülk Önerileri'
      }
      size="lg"
      footer={
        <Button variant="outline" pill onClick={onClose}>
          Kapat
        </Button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {loading && (
          <div
            style={{
              padding: '24px',
              textAlign: 'center',
              color: 'var(--color-text-muted)',
              fontSize: '13.5px',
            }}
          >
            Ofis portföyünüz yapay zekâ ile analiz ediliyor...
          </div>
        )}

        {error && (
          <div
            style={{
              padding: '12px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-danger-bg)',
              color: 'var(--color-danger-text)',
              fontSize: '13px',
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        {!loading && !error && !hasDemand && customer && (
          <div
            style={{
              padding: '14px',
              borderRadius: '12px',
              backgroundColor: 'var(--color-warning-bg)',
              border: '1px solid var(--color-warning-border)',
              color: 'var(--color-warning-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: '13.5px' }}>
                Arama Talebi Bilgileri Eksik
              </div>
              <div
                style={{ fontSize: '12.5px', marginTop: '3px', lineHeight: 1.45 }}
              >
                Bu müşteri için bütçe, konum, mülk türü veya oda sayısı gibi
                talep kriterleri tanımlanmamış. Daha isabetli yapay zekâ
                eşleştirmesi için talep bilgilerini tamamlayınız.
              </div>
            </div>
            <Button
              variant="primary"
              size="sm"
              pill
              leftIcon={<Edit3 size={14} />}
              onClick={() => {
                onClose();
                onCompleteDemand(customer);
              }}
            >
              Talep Bilgilerini Tamamla
            </Button>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div
            style={{
              padding: '20px',
              textAlign: 'center',
              color: 'var(--color-text-muted)',
              fontSize: '13.5px',
            }}
          >
            Ofis portföyünüzde bu müşterinin kriterlerine uygun aktif ilan
            bulunamadı.
          </div>
        )}

        {!loading &&
          items.map((m) => {
            const p = m.property;
            const thumb = getPropertyGallery(p)[0];
            return (
              <Card
                key={p.id}
                padding="sm"
                style={{ cursor: onSelectProperty ? 'pointer' : 'default' }}
                onClick={() => {
                  if (onSelectProperty) {
                    onClose();
                    onSelectProperty(p);
                  }
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    gap: '12px',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                  }}
                >
                  <img
                    src={thumb}
                    alt={p.title}
                    style={{
                      width: '92px',
                      height: '72px',
                      borderRadius: '10px',
                      objectFit: 'cover',
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          fontWeight: 800,
                          fontSize: '15px',
                          color: 'var(--color-primary)',
                        }}
                      >
                        {formatPriceTL(p.price)}
                      </span>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 9px',
                          borderRadius: '999px',
                          backgroundColor: 'rgba(124, 58, 237, 0.12)',
                          color: 'var(--color-ai-accent, #7c3aed)',
                          fontSize: '11.5px',
                          fontWeight: 800,
                        }}
                      >
                        <Sparkles size={11} />%{m.score} Uyum
                      </span>
                    </div>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: '13.5px',
                        marginTop: '3px',
                      }}
                    >
                      {p.title}
                    </div>
                    <div
                      style={{
                        fontSize: '12px',
                        color: 'var(--color-text-muted)',
                        marginTop: '3px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        <MapPin size={12} color="var(--color-primary)" />
                        {p.district} / {p.city}
                      </span>
                      <span>
                        {formatListingTypeLabel(p.listing_type)}{' '}
                        {formatPropertyTypeLabel(p.property_type)} •{' '}
                        {p.room_count} • {p.gross_sqm} m²
                      </span>
                    </div>
                    {m.reasons.length > 0 && (
                      <div
                        style={{
                          display: 'flex',
                          gap: '5px',
                          flexWrap: 'wrap',
                          marginTop: '6px',
                        }}
                      >
                        {m.reasons.map((r) => (
                          <Badge key={r} variant="neutral">
                            {r}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  {onSelectProperty && (
                    <ExternalLink
                      size={16}
                      color="var(--color-text-muted)"
                    />
                  )}
                </div>
              </Card>
            );
          })}
      </div>
    </Modal>
  );
}
