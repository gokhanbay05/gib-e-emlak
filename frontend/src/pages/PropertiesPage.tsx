import React from 'react';
import { Plus, Printer } from 'lucide-react';
import { buildBulkPropertyPrintSheetUrl } from '../api/properties';
import { Button } from '../components/core';
import { PageContainer } from '../components/layout';
import { PortfolioFiltersCard } from '../features/properties/PortfolioFiltersCard';
import { PropertyFormModal } from '../features/properties/PropertyFormModal';
import { PropertyPortfolioList } from '../features/properties/PropertyPortfolioList';
import { QuickCustomerModal } from '../features/properties/QuickCustomerModal';
import { SellRequestsList } from '../features/properties/SellRequestsList';
import { StatusChangeConfirmModal } from '../features/properties/StatusChangeConfirmModal';
import { useLocationOptions } from '../features/properties/useLocationOptions';
import { usePropertiesPortfolio } from '../features/properties/usePropertiesPortfolio';
import { usePropertyForm } from '../features/properties/usePropertyForm';
import { useQuickCustomer } from '../features/properties/useQuickCustomer';
import type { PropertyRecord, UserSession } from '../types';

export interface PropertiesPageProps {
  session: UserSession;
  globalSearchQuery: string;
  onSelectProperty: (property: PropertyRecord) => void;
  onNotify: (msg: string) => void;
}

/**
 * Madde 8: İlan detay sayfasında yer alan tüm alanların (Bina Yaşı, Banyo Sayısı,
 * Krediye Uygunluk, Eşya Durumu, Tapu Durumu, Kullanım Durumu, Sorumlu Danışman,
 * Çoklu Fotoğraf ve İç/Dış Özellikler) gerçek veritabanına kaydedilip düzenlenebildiği
 * Kurumsal Portföy Yönetimi sayfası.
 */
export function PropertiesPage({
  session,
  globalSearchQuery,
  onSelectProperty,
  onNotify,
}: PropertiesPageProps) {
  const portfolio = usePropertiesPortfolio(session, globalSearchQuery, onNotify);

  const form = usePropertyForm({
    agencyId: portfolio.agencyId,
    session,
    advisors: portfolio.advisors,
    isPortfolioManager: portfolio.isPortfolioManager,
    customers: portfolio.customers,
    eligibleOwners: portfolio.eligibleOwners,
    setStatusConfirm: portfolio.setStatusConfirm,
    onSaved: async () => {
      await portfolio.loadPortfolio();
      await portfolio.loadSellRequests();
    },
    onNotify,
  });

  const locations = useLocationOptions(form.city, form.district);

  const quickCustomer = useQuickCustomer(
    portfolio.agencyId,
    form.listingType,
    portfolio.setCustomers,
    (newOwnerId, newOwnerTc) => {
      form.setOwnerId(newOwnerId);
      form.setOwnerTc(newOwnerTc);
    },
    onNotify,
  );

  const pendingSellRequestsCount = portfolio.sellRequests.filter(
    (s) => !s.property_id && (s.status || 'PENDING') !== 'REJECTED',
  ).length;

  return (
    <PageContainer
      size="wide"
      title="Portföy Yönetimi"
      actions={
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {portfolio.selectedBrochureIds.length > 0 && (
            <Button
              variant="outline-primary"
              pill
              leftIcon={<Printer size={15} />}
              onClick={() =>
                void portfolio.handleOpenPrintSheet(
                  buildBulkPropertyPrintSheetUrl(
                    portfolio.selectedBrochureIds,
                    true,
                  ),
                )
              }
            >
              Toplu Broşür ({portfolio.selectedBrochureIds.length})
            </Button>
          )}
          <Button
            variant="primary"
            pill
            leftIcon={<Plus size={16} />}
            onClick={form.openCreateModal}
          >
            Yeni İlan Ekle
          </Button>
        </div>
      }
    >
      <PortfolioFiltersCard
        statusFilter={portfolio.statusFilter}
        counts={portfolio.counts}
        sellRequestsPendingCount={pendingSellRequestsCount}
        localSearch={portfolio.localSearch}
        listingTypeFilter={portfolio.listingTypeFilter}
        propertyTypeFilter={portfolio.propertyTypeFilter}
        sortBy={portfolio.sortBy}
        onStatusFilterChange={portfolio.setStatusFilter}
        onLocalSearchChange={portfolio.setLocalSearch}
        onListingTypeFilterChange={portfolio.setListingTypeFilter}
        onPropertyTypeFilterChange={portfolio.setPropertyTypeFilter}
        onSortByChange={portfolio.setSortBy}
      />

      {portfolio.statusFilter === 'SELL_REQUESTS' ? (
        <SellRequestsList
          sellRequests={portfolio.sellRequests}
          busyCustomerId={portfolio.sellRequestBusyId}
          onApprove={(id) => void portfolio.handleApproveSellRequest(id)}
          onReject={(id) => void portfolio.handleRejectSellRequest(id)}
          onCreateFromRequest={form.openCreateFromSellRequest}
        />
      ) : (
        <PropertyPortfolioList
          properties={portfolio.filteredList}
          totalCount={portfolio.counts.ALL}
          hasActiveFilters={portfolio.hasActiveFilters}
          selectedBrochureIds={portfolio.selectedBrochureIds}
          onResetFilters={portfolio.resetPortfolioFilters}
          onOpenCreate={form.openCreateModal}
          onSelectProperty={onSelectProperty}
          onEditProperty={form.openEditModal}
          onQuickStatusChange={portfolio.handleQuickStatusChange}
          onToggleBrochureId={portfolio.toggleBrochureId}
          onOpenPrintSheet={(url) => void portfolio.handleOpenPrintSheet(url)}
        />
      )}

      <PropertyFormModal
        isOpen={form.modalOpen}
        editingId={form.editingId}
        saving={form.saving}
        ownerId={form.ownerId}
        ownerTc={form.ownerTc}
        title={form.title}
        advisorName={form.advisorName}
        isPortfolioManager={portfolio.isPortfolioManager}
        sessionFullName={session.full_name}
        advisors={portfolio.advisors}
        customers={portfolio.customers}
        eligibleOwnersCount={portfolio.eligibleOwners.length}
        ownerOptions={form.ownerOptions}
        listingType={form.listingType}
        propertyType={form.propertyType}
        roomCount={form.roomCount}
        price={form.price}
        status={form.status}
        grossSqm={form.grossSqm}
        netSqm={form.netSqm}
        floorNumber={form.floorNumber}
        buildingFloors={form.buildingFloors}
        buildingAge={form.buildingAge}
        bathroomCount={form.bathroomCount}
        isCreditEligible={form.isCreditEligible}
        isFurnished={form.isFurnished}
        deedStatus={form.deedStatus}
        usageStatus={form.usageStatus}
        heatingType={form.heatingType}
        city={form.city}
        district={form.district}
        neighborhood={form.neighborhood}
        provinces={locations.provinces}
        districts={locations.districts}
        neighborhoods={locations.neighborhoods}
        selectedFeatures={form.selectedFeatures}
        addressDetail={form.addressDetail}
        latitude={form.latitude}
        longitude={form.longitude}
        description={form.description}
        imageUrl={form.imageUrl}
        extraImagesText={form.extraImagesText}
        uploadError={form.uploadError}
        errors={form.errors}
        onClose={() => form.setModalOpen(false)}
        onSaveDraft={() => void form.handleSaveProperty('TASLAK')}
        onSavePublish={() =>
          void form.handleSaveProperty(
            form.status === 'TASLAK' ? 'AKTIF' : form.status,
          )
        }
        onOwnerChange={(cid, tc) => {
          form.setOwnerId(cid);
          form.setOwnerTc(tc);
        }}
        onOwnerTcChange={form.setOwnerTc}
        onAdvisorNameChange={form.setAdvisorName}
        onTitleChange={form.setTitle}
        onOpenQuickCustomer={quickCustomer.openQuickCustomer}
        onListingTypeChange={form.setListingType}
        onPropertyTypeChange={form.setPropertyType}
        onRoomCountChange={form.setRoomCount}
        onPriceChange={form.setPrice}
        onStatusChange={form.setStatus}
        onGrossSqmChange={form.setGrossSqm}
        onNetSqmChange={form.setNetSqm}
        onFloorNumberChange={form.setFloorNumber}
        onBuildingFloorsChange={form.setBuildingFloors}
        onBuildingAgeChange={form.setBuildingAge}
        onBathroomCountChange={form.setBathroomCount}
        onIsCreditEligibleChange={form.setIsCreditEligible}
        onIsFurnishedChange={form.setIsFurnished}
        onDeedStatusChange={form.setDeedStatus}
        onUsageStatusChange={form.setUsageStatus}
        onClearFeaturesForLand={() => form.setSelectedFeatures([])}
        onHeatingTypeChange={form.setHeatingType}
        onCityChange={(val) => {
          form.setCity(val);
          form.setDistrict('');
          form.setNeighborhood('');
          locations.setNeighborhoods([]);
        }}
        onDistrictChange={(val) => {
          form.setDistrict(val);
          form.setNeighborhood('');
        }}
        onNeighborhoodChange={form.setNeighborhood}
        onToggleFeature={form.toggleFeature}
        onAddressDetailChange={form.setAddressDetail}
        onLatitudeChange={form.setLatitude}
        onLongitudeChange={form.setLongitude}
        onDescriptionChange={form.setDescription}
        onImageUrlChange={form.setImageUrl}
        onExtraImagesTextChange={form.setExtraImagesText}
        onUploadErrorChange={form.setUploadError}
        onNotify={onNotify}
      />

      <QuickCustomerModal
        isOpen={quickCustomer.quickCustOpen}
        firstName={quickCustomer.qcFirstName}
        lastName={quickCustomer.qcLastName}
        phone={quickCustomer.qcPhone}
        tc={quickCustomer.qcTc}
        email={quickCustomer.qcEmail}
        errors={quickCustomer.qcErrors}
        saving={quickCustomer.qcSaving}
        onClose={() => quickCustomer.setQuickCustOpen(false)}
        onFirstNameChange={quickCustomer.setQcFirstName}
        onLastNameChange={quickCustomer.setQcLastName}
        onPhoneChange={quickCustomer.setQcPhone}
        onTcChange={quickCustomer.setQcTc}
        onEmailChange={quickCustomer.setQcEmail}
        onSubmit={() => void quickCustomer.handleQuickCreateCustomer()}
      />

      <StatusChangeConfirmModal
        statusConfirm={portfolio.statusConfirm}
        onClose={() => portfolio.setStatusConfirm(null)}
        onConfirm={(current) => {
          if (current.mode === 'quick' && current.propertyId) {
            void portfolio.executeQuickStatusChange(
              current.propertyId,
              current.nextStatus,
            );
          } else {
            void form.executeSaveProperty(current.nextStatus);
          }
        }}
      />
    </PageContainer>
  );
}

export default PropertiesPage;
