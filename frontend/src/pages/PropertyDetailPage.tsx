import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Breadcrumb, Button, Skeleton } from '../components/core';
import { DetailSplitLayout, PageContainer } from '../components/layout';
import AppointmentModal from '../components/modals/AppointmentModal';
import PropertyGallery from '../components/property/PropertyGallery';
import { AgencyAdvisorSidebarCard } from '../features/property-detail/AgencyAdvisorSidebarCard';
import { AiSmartSummaryBox } from '../features/property-detail/AiSmartSummaryBox';
import {
  buildPropertySectionTabs,
  DEFAULT_PROPERTY_FEATURES,
  PropertyDetailTabs,
} from '../features/property-detail/PropertyDetailTabs';
import { PropertyHeroSummaryCard } from '../features/property-detail/PropertyHeroSummaryCard';
import { StickyPropertyBar } from '../features/property-detail/StickyPropertyBar';
import { usePropertyDetail } from '../features/property-detail/usePropertyDetail';
import { buildAiSmartSummary, getPropertyAdvisor } from '../lib/advisors';
import { getPropertyGallery } from '../lib/utils';
import type { PropertyRecord, UserSession } from '../types';
import { formatListingTypeLabel } from '../utils/formatters';
import '../css/pages/PropertyDetailPage.css';

export interface PropertyDetailPageProps {
  propertyId: number | null;
  initialProperty: PropertyRecord | null;
  session: UserSession;
  onSelectProperty: (property: PropertyRecord) => void;
  onSelectAgency: (agencyId: number, advisorId?: number) => void;
  onBackToMarketplace: (filters?: {
    listingType?: 'ALL' | 'SATILIK' | 'KIRALIK';
    city?: string;
    district?: string;
    neighborhood?: string;
  }) => void;
  onOpenMessages?: () => void;
  onRequireAuth: (reason: string) => void;
  onNotify: (msg: string) => void;
}

export function PropertyDetailPage({
  propertyId,
  initialProperty,
  session,
  onSelectProperty,
  onSelectAgency,
  onBackToMarketplace,
  onOpenMessages,
  onRequireAuth,
  onNotify,
}: PropertyDetailPageProps) {
  const detail = usePropertyDetail({
    propertyId,
    initialProperty,
    session,
    onOpenMessages,
    onRequireAuth,
    onNotify,
  });

  if (!detail.property) {
    return (
      <PageContainer size="wide">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <Skeleton width="35%" height="22px" />
          <Skeleton height="380px" borderRadius="16px" />
          <div className="detail-split-layout">
            <Skeleton height="220px" borderRadius="16px" />
            <Skeleton height="220px" borderRadius="16px" />
          </div>
        </div>
      </PageContainer>
    );
  }

  const property = detail.property;
  const gallery = getPropertyGallery(property);
  const advisor = getPropertyAdvisor(property);
  const aiSummaryText = buildAiSmartSummary(property, detail.allProperties);
  const agencyName =
    property.agency?.name ?? 'Başkent Vizyon Gayrimenkul A.Ş.';
  const phoneDisplay =
    property.agency?.phone || advisor.phone || '0 (312) 468 10 20';

  const currentIdx = detail.allProperties.findIndex((p) => p.id === property.id);
  const nextProperty =
    detail.allProperties.length > 1
      ? detail.allProperties[(currentIdx + 1) % detail.allProperties.length]
      : null;

  const agencyOtherListings = detail.allProperties
    .filter((p) => p.agency_id === property.agency_id && p.id !== property.id)
    .slice(0, 3);

  const isListingInactive = property.status !== 'AKTIF';
  const propertyFeatures =
    property.features && property.features.length > 0
      ? property.features
      : DEFAULT_PROPERTY_FEATURES;
  const sectionTabs = buildPropertySectionTabs(propertyFeatures.length);

  return (
    <PageContainer size="wide">
      <StickyPropertyBar
        visible={detail.showStickyBar}
        property={property}
        sectionTabs={sectionTabs}
        activeTab={detail.activeTab}
        onChangeTab={detail.setActiveTab}
        showPhone={detail.showPhone}
        phoneDisplay={phoneDisplay}
        onTogglePhone={() => detail.setShowPhone((v) => !v)}
        isAgent={detail.isAgent}
        isListingInactive={isListingInactive}
        onOpenAppointment={detail.handleOpenAppointment}
      />

      <div className="detail-breadcrumb-hide-mobile">
        <Breadcrumb
          items={[
            {
              label: 'Ana Sayfa',
              onClick: () =>
                onBackToMarketplace({ listingType: 'ALL', city: '', district: '', neighborhood: '' }),
            },
            {
              label: formatListingTypeLabel(property.listing_type),
              onClick: () =>
                onBackToMarketplace({ listingType: property.listing_type, city: '', district: '', neighborhood: '' }),
            },
            {
              label: `${property.city} ${formatListingTypeLabel(property.listing_type)}`,
              onClick: () =>
                onBackToMarketplace({ listingType: property.listing_type, city: property.city, district: '', neighborhood: '' }),
            },
            {
              label: property.district,
              onClick: () =>
                onBackToMarketplace({ listingType: property.listing_type, city: property.city, district: property.district, neighborhood: '' }),
            },
            {
              label: property.neighborhood,
              onClick: () =>
                onBackToMarketplace({ listingType: property.listing_type, city: property.city, district: property.district, neighborhood: property.neighborhood }),
            },
            { label: `${150000 + property.id}-${property.agency_id}` },
          ]}
          rightAction={
            nextProperty && (
              <Button
                variant="outline"
                size="sm"
                pill
                rightIcon={<ChevronRight size={14} />}
                onClick={() => onSelectProperty(nextProperty)}
              >
                Sonraki İlan
              </Button>
            )
          }
        />
      </div>

      <DetailSplitLayout
        main={
          <>
            <PropertyGallery
              images={gallery}
              title={property.title}
              propertyId={property.id}
              isFavorited={detail.isFavorited}
              hideFavorite={detail.isAgent}
              onToggleFavorite={() => void detail.handleToggleFavorite()}
            />

            <PropertyHeroSummaryCard
              property={property}
              isAgent={detail.isAgent}
              isFavorited={detail.isFavorited}
              showPhone={detail.showPhone}
              phoneDisplay={phoneDisplay}
              isListingInactive={isListingInactive}
              onToggleFavorite={() => void detail.handleToggleFavorite()}
              onOpenPrintSheet={detail.handleOpenPrintSheet}
              onShareLink={() => {
                void navigator.clipboard?.writeText(window.location.href);
                onNotify('İlan bağlantısı panoya kopyalandı.');
              }}
              onTogglePhone={() => detail.setShowPhone((v) => !v)}
              onOpenAppointment={detail.handleOpenAppointment}
            />

            <AiSmartSummaryBox
              aiSummaryText={aiSummaryText}
              onNotify={onNotify}
            />

            <PropertyDetailTabs
              property={property}
              allProperties={detail.allProperties}
              advisor={advisor}
              propertyFeatures={propertyFeatures}
              sectionTabs={sectionTabs}
              activeTab={detail.activeTab}
              onChangeTab={detail.setActiveTab}
              isFavorited={detail.isFavorited}
              isAgent={detail.isAgent}
              onToggleFavorite={() => void detail.handleToggleFavorite()}
            />
          </>
        }
        sidebar={
          <AgencyAdvisorSidebarCard
            property={property}
            advisor={advisor}
            agencyName={agencyName}
            phoneDisplay={phoneDisplay}
            showPhone={detail.showPhone}
            isAgent={detail.isAgent}
            isListingInactive={isListingInactive}
            hasChatAccess={detail.hasChatAccess}
            agencyOtherListings={agencyOtherListings}
            onTogglePhone={() => detail.setShowPhone((v) => !v)}
            onOpenAppointment={detail.handleOpenAppointment}
            onOpenChat={() => void detail.handleOpenChat()}
            onSelectAgency={onSelectAgency}
            onSelectProperty={onSelectProperty}
          />
        }
      />

      <AppointmentModal
        property={detail.appointmentModalOpen ? property : null}
        session={session}
        onClose={() => detail.setAppointmentModalOpen(false)}
        onBooked={(msg) => {
          detail.setHasChatAccess(true);
          onNotify(msg);
        }}
        onRequireAuth={() =>
          onRequireAuth('Randevu oluşturmak için lütfen giriş yapınız.')
        }
      />
    </PageContainer>
  );
}

export default PropertyDetailPage;
