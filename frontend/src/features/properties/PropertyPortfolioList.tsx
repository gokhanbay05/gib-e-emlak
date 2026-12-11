import React from 'react';
import {
  Edit3,
  ExternalLink,
  MapPin,
  Plus,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { buildPropertyPrintSheetUrl } from '../../api/properties';
import { Button, Card, Select } from '../../components/core';
import { getPropertyAdvisor } from '../../lib/advisors';
import { formatPriceTL, getPropertyGallery } from '../../lib/utils';
import type { PropertyRecord, PropertyStatus } from '../../types';
import {
  formatListingTypeLabel,
  formatPropertyTypeLabel,
} from '../../utils/formatters';
import {
  getAllowedStatusOptions,
  maskTcIdentity,
} from './propertyFormConstants';

export interface PropertyPortfolioListProps {
  properties: PropertyRecord[];
  totalCount: number;
  hasActiveFilters: boolean;
  selectedBrochureIds: number[];
  onResetFilters: () => void;
  onOpenCreate: () => void;
  onSelectProperty: (property: PropertyRecord) => void;
  onEditProperty: (property: PropertyRecord) => void;
  onQuickStatusChange: (
    property: PropertyRecord,
    nextStatus: PropertyStatus,
  ) => void;
  onToggleBrochureId: (propertyId: number) => void;
  onOpenPrintSheet: (url: string) => void;
}

export function PropertyPortfolioList({
  properties,
  totalCount,
  hasActiveFilters,
  selectedBrochureIds,
  onResetFilters,
  onOpenCreate,
  onSelectProperty,
  onEditProperty,
  onQuickStatusChange,
  onToggleBrochureId,
  onOpenPrintSheet,
}: PropertyPortfolioListProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {properties.length === 0 ? (
        <Card padding="lg">
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: '10px',
              padding: '24px 12px',
            }}
          >
            <div style={{ fontSize: '16px', fontWeight: 700 }}>
              {totalCount === 0 && !hasActiveFilters
                ? 'Henüz portföyünüzde kayıtlı ilan bulunmuyor'
                : 'Arama veya filtre kriterlerinize uygun ilan bulunamadı'}
            </div>
            <div
              style={{
                fontSize: '13px',
                color: 'var(--color-text-muted)',
                maxWidth: '460px',
              }}
            >
              {totalCount === 0 && !hasActiveFilters
                ? 'İlk gayrimenkul ilanınızı ekleyerek portföy yönetimine başlayabilirsiniz.'
                : 'Filtreleri sıfırlayarak tüm portföy ilanlarınızı yeniden görüntüleyebilirsiniz.'}
            </div>
            <div
              style={{
                display: 'flex',
                gap: '8px',
                flexWrap: 'wrap',
                marginTop: '4px',
              }}
            >
              {hasActiveFilters && (
                <Button
                  variant="outline-primary"
                  pill
                  onClick={onResetFilters}
                >
                  Filtreleri Temizle
                </Button>
              )}
              {totalCount === 0 && !hasActiveFilters && (
                <Button
                  variant="primary"
                  pill
                  leftIcon={<Plus size={15} />}
                  onClick={onOpenCreate}
                >
                  Yeni İlan Ekle
                </Button>
              )}
            </div>
          </div>
        </Card>
      ) : (
        properties.map((p) => {
          const thumb = getPropertyGallery(p)[0];
          const adv = getPropertyAdvisor(p);
          return (
            <Card key={p.id} padding="sm">
              <div className="portfolio-row-grid">
                <img
                  src={thumb}
                  alt={p.title}
                  onClick={() => onSelectProperty(p)}
                  className="portfolio-row-thumb"
                />

                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '17px',
                        fontWeight: 800,
                        color: 'var(--color-primary)',
                      }}
                    >
                      {formatPriceTL(p.price)}
                    </span>
                    <span
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      {formatListingTypeLabel(p.listing_type)}{' '}
                      {formatPropertyTypeLabel(p.property_type)} •{' '}
                      {p.room_count} • {p.gross_sqm} m² (Net {p.net_sqm} m²) •
                      Kat {p.floor_number}/{p.building_floors}
                    </span>
                  </div>

                  <div
                    onClick={() => onSelectProperty(p)}
                    style={{
                      fontSize: '15px',
                      fontWeight: 700,
                      marginTop: '3px',
                      cursor: 'pointer',
                    }}
                  >
                    {p.title}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                      marginTop: '5px',
                      fontSize: '12.5px',
                      color: 'var(--color-text-muted)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <MapPin size={13} color="var(--color-primary)" />
                      {p.district} / {p.city} ({p.neighborhood})
                    </span>
                    <span>
                      Danışman: <strong>{adv.full_name}</strong>
                    </span>
                    {p.owner && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <ShieldCheck size={13} color="var(--color-whatsapp)" />
                        Mülk Sahibi: <strong>{p.owner.full_name}</strong> (T.C.{' '}
                        {maskTcIdentity(
                          p.owner.tc_identity_no,
                          p.owner.tc_identity_masked,
                        )}
                        )
                      </span>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <Select
                    selectSize="sm"
                    pill
                    inline
                    value={p.status}
                    onChange={(val) =>
                      onQuickStatusChange(p, val as PropertyStatus)
                    }
                    options={getAllowedStatusOptions(p.listing_type)}
                  />

                  <Button
                    variant="outline"
                    size="sm"
                    pill
                    leftIcon={<Edit3 size={13} />}
                    onClick={() => onEditProperty(p)}
                  >
                    Düzenle
                  </Button>

                  <Button
                    variant={
                      selectedBrochureIds.includes(p.id) ? 'primary' : 'outline'
                    }
                    size="xs"
                    pill
                    onClick={() => onToggleBrochureId(p.id)}
                    title="Toplu Portföy Broşürüne Ekle/Çıkar"
                  >
                    {selectedBrochureIds.includes(p.id)
                      ? 'Broşürde ✓'
                      : 'Broşüre Ekle'}
                  </Button>

                  <Button
                    variant="outline"
                    size="icon-sm"
                    pill
                    onClick={() =>
                      onOpenPrintSheet(
                        buildPropertyPrintSheetUrl(p.id, null, true),
                      )
                    }
                    title="A4 Bilgi Fişi Yazdır"
                  >
                    <Printer size={14} />
                  </Button>

                  <Button
                    variant="ghost"
                    size="icon-sm"
                    pill
                    onClick={() => onSelectProperty(p)}
                    title="İlan Detayına Git"
                  >
                    <ExternalLink size={14} />
                  </Button>
                </div>
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}
