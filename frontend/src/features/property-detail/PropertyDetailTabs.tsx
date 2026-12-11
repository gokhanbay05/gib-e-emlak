import React from 'react';
import {
  BarChart3,
  CheckCircle2,
  ExternalLink,
  FileText,
  Info,
  ListChecks,
  MapPin,
} from 'lucide-react';
import { Card, SpecGrid, Tabs, type TabItem } from '../../components/core';
import PropertyMapView from '../../components/map/PropertyMapView';
import PropertyIndexChart from '../../components/property/PropertyIndexChart';
import type { AgencyAdvisor } from '../../lib/advisors';
import type { PropertyRecord } from '../../types';
import { buildPropertySpecItems } from './propertySpecItems';

export const DEFAULT_PROPERTY_FEATURES = [
  'Çelik Kapı',
  'Ankastre Mutfak',
  'Ebeveyn Banyosu',
  'Balkon',
  'Görüntülü Diafon',
  'Fiber İnternet',
  'Parke & Seramik Zemin',
  'Açık & Kapalı Otopark',
  'Asansör',
  '7/24 Güvenlik & Kamera',
  'Isı Yalıtımı (Mantolama)',
];

export function buildPropertySectionTabs(featureCount: number): TabItem[] {
  return [
    { value: 'specs', label: 'İlan Bilgileri', icon: <Info size={14} /> },
    {
      value: 'description',
      label: 'İlan Açıklaması',
      icon: <FileText size={14} />,
    },
    {
      value: 'features',
      label: `İç & Dış Özellikler (${featureCount})`,
      icon: <ListChecks size={14} />,
    },
    {
      value: 'location',
      label: 'Konum & Harita',
      icon: <MapPin size={14} />,
    },
    {
      value: 'index',
      label: 'Bölge Emlak Endeksi',
      icon: <BarChart3 size={14} />,
    },
  ];
}

export interface PropertyDetailTabsProps {
  property: PropertyRecord;
  allProperties: PropertyRecord[];
  advisor: AgencyAdvisor;
  propertyFeatures: string[];
  sectionTabs: TabItem[];
  activeTab: string;
  onChangeTab: (tab: string) => void;
  isFavorited: boolean;
  isAgent: boolean;
  onToggleFavorite: () => void;
}

export function PropertyDetailTabs({
  property,
  allProperties,
  advisor,
  propertyFeatures,
  sectionTabs,
  activeTab,
  onChangeTab,
  isFavorited,
  isAgent,
  onToggleFavorite,
}: PropertyDetailTabsProps) {
  const specItems = buildPropertySpecItems(property, advisor);

  return (
    <>
      <Tabs
        variant="pills"
        items={sectionTabs}
        value={activeTab}
        onChange={onChangeTab}
      />

      {activeTab === 'specs' && (
        <Card>
          <h3 style={{ margin: '0 0 16px', fontSize: '17px', fontWeight: 700 }}>
            İlan Bilgileri
          </h3>
          <SpecGrid items={specItems} />
        </Card>
      )}

      {activeTab === 'description' && (
        <Card>
          <h3 style={{ margin: '0 0 12px', fontSize: '17px', fontWeight: 700 }}>
            İlan Açıklaması
          </h3>
          <div
            style={{
              fontSize: '14px',
              lineHeight: 1.7,
              color: 'var(--color-text-body)',
              whiteSpace: 'pre-line',
            }}
          >
            {property.agent_description}
          </div>
        </Card>
      )}

      {activeTab === 'features' && (
        <Card>
          <h3 style={{ margin: '0 0 14px', fontSize: '17px', fontWeight: 700 }}>
            Seçili İç ve Dış Özellikler
          </h3>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
              gap: '10px',
            }}
          >
            {propertyFeatures.map((feat) => (
              <div
                key={feat}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--color-bg-surface-alt)',
                  fontSize: '13px',
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 size={15} color="var(--color-whatsapp)" />
                <span>{feat}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {activeTab === 'location' && (
        <Card>
          <h3 style={{ margin: '0 0 10px', fontSize: '17px', fontWeight: 700 }}>
            Konum ve Harita Görünümü
          </h3>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '13.5px',
              color: 'var(--color-text-body)',
              marginBottom: '14px',
            }}
          >
            <MapPin size={16} color="var(--color-primary)" style={{ flexShrink: 0 }} />
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                property.latitude && property.longitude
                  ? `${property.latitude},${property.longitude}`
                  : `${property.address_detail}, ${property.neighborhood}, ${property.district}, ${property.city}`,
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                color: 'var(--color-primary)',
                textDecoration: 'none',
                fontWeight: 600,
              }}
              title="Google Haritalar'da aç"
            >
              <span>
                {property.neighborhood}, {property.address_detail} —{' '}
                <strong>
                  {property.district} / {property.city}
                </strong>
              </span>
              <ExternalLink size={14} style={{ flexShrink: 0 }} />
            </a>
          </div>
          <div
            style={{
              height: '380px',
              borderRadius: '14px',
              overflow: 'hidden',
              border: '1px solid var(--color-border-default)',
            }}
          >
            <PropertyMapView
              properties={[property]}
              favoriteIds={isFavorited ? new Set([property.id]) : new Set()}
              hideCustomerActions={isAgent}
              initialFocusSingle
              onSelectProperty={() => {}}
              onToggleFavorite={onToggleFavorite}
            />
          </div>
        </Card>
      )}

      {activeTab === 'index' && (
        <Card>
          <PropertyIndexChart
            property={property}
            allProperties={allProperties}
          />
        </Card>
      )}
    </>
  );
}
