import React from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Phone } from 'lucide-react';
import { Button, Tabs, type TabItem } from '../../components/core';
import { formatPriceTL } from '../../lib/utils';
import type { PropertyRecord } from '../../types';
import { formatPropertyTypeLabel } from '../../utils/formatters';

export interface StickyPropertyBarProps {
  visible: boolean;
  property: PropertyRecord;
  sectionTabs: TabItem[];
  activeTab: string;
  onChangeTab: (tab: string) => void;
  showPhone: boolean;
  phoneDisplay: string;
  onTogglePhone: () => void;
  isAgent: boolean;
  isListingInactive: boolean;
  onOpenAppointment: () => void;
}

export function StickyPropertyBar({
  visible,
  property,
  sectionTabs,
  activeTab,
  onChangeTab,
  showPhone,
  phoneDisplay,
  onTogglePhone,
  isAgent,
  isListingInactive,
  onOpenAppointment,
}: StickyPropertyBarProps) {
  if (!visible) return null;

  return createPortal(
    <div className="detail-sticky-scroll-bar">
      <div className="detail-sticky-scroll-inner">
        <div>
          <div style={{ fontWeight: 800, fontSize: '15px' }}>
            {property.title}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
            {formatPropertyTypeLabel(property.property_type)} •{' '}
            {property.room_count} • {property.gross_sqm} m² •{' '}
            {property.floor_number}. Kat
          </div>
        </div>

        <Tabs
          variant="underline"
          items={sectionTabs}
          value={activeTab}
          onChange={onChangeTab}
          className="sticky-tabs-inline"
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span
            style={{
              fontSize: '19px',
              fontWeight: 800,
              color: 'var(--color-primary)',
            }}
          >
            {formatPriceTL(property.price)}
          </span>
          <Button
            variant="primary"
            size="sm"
            pill
            leftIcon={<Phone size={14} />}
            onClick={onTogglePhone}
          >
            {showPhone ? phoneDisplay : 'Telefonu Göster'}
          </Button>
          {!isAgent && (
            <Button
              variant="outline"
              size="sm"
              pill
              disabled={isListingInactive}
              title={
                isListingInactive ? 'Bu ilan artık yayında değil' : undefined
              }
              leftIcon={<Calendar size={14} />}
              onClick={onOpenAppointment}
            >
              Randevu Al
            </Button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
