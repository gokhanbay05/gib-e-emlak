import React from 'react';
import { Plus, Search } from 'lucide-react';
import { Button, Card, Input, Select, Tabs } from '../components/core';
import { PageContainer } from '../components/layout';
import { CustomerDetailModal } from '../features/customers/CustomerDetailModal';
import { CustomerFormModal } from '../features/customers/CustomerFormModal';
import { CustomerMatchesModal } from '../features/customers/CustomerMatchesModal';
import { CustomerTable } from '../features/customers/CustomerTable';
import { useCustomerForm } from '../features/customers/useCustomerForm';
import { useCustomers } from '../features/customers/useCustomers';
import type { PropertyRecord, UserSession } from '../types';

export interface CustomersPageProps {
  session: UserSession;
  globalSearchQuery: string;
  onSelectProperty?: (property: PropertyRecord) => void;
  onNotify: (msg: string) => void;
}

/**
 * Ortalanmış Modal kullanan Müşteri Yönetimi sayfası.
 * Çoklu müşteri tipi (BR-2.2), telefon tekilliği (BR-2.3), bağlı mülk korumalı silme (BR-2.4),
 * Satıcı/Kiralayan zorunlu T.C. (BR-2.5), AI Müşteri-Ev Eşleştirme (FR-2.10) ve 20'li sayfalama (NFR-2.5).
 */
export function CustomersPage({
  session,
  globalSearchQuery,
  onSelectProperty,
  onNotify,
}: CustomersPageProps) {
  const agencyId = session.agency?.id ?? 1;
  const list = useCustomers(agencyId, globalSearchQuery);
  const form = useCustomerForm(agencyId, onNotify, list.loadCustomers);

  const hasFilterOrSearch = Boolean(
    list.localSearch.trim() ||
      globalSearchQuery.trim() ||
      list.typeFilter !== 'ALL',
  );

  return (
    <PageContainer
      size="wide"
      title="Müşteri Yönetimi"
      actions={
        <Button
          variant="primary"
          pill
          leftIcon={<Plus size={16} />}
          onClick={form.openNewCustomer}
        >
          Yeni Müşteri Ekle
        </Button>
      }
    >
      <Card style={{ marginBottom: '16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <Tabs
            variant="pills"
            value={list.typeFilter}
            onChange={list.setTypeFilter}
            items={[
              { value: 'ALL', label: 'Tüm Müşteriler', count: list.counts.ALL },
              { value: 'ALICI', label: 'Alıcı', count: list.counts.ALICI },
              { value: 'SATICI', label: 'Satıcı', count: list.counts.SATICI },
              {
                value: 'KIRALAYAN',
                label: 'Kiraya Veren',
                count: list.counts.KIRALAYAN,
              },
              { value: 'KIRACI', label: 'Kiracı', count: list.counts.KIRACI },
            ]}
          />

          <div style={{ flex: '1 1 200px', minWidth: '160px' }}>
            <Input
              inputSize="sm"
              pill
              icon={<Search size={14} />}
              placeholder="Ad, telefon veya T.C. ile ara..."
              value={list.localSearch}
              onChange={(e) => list.setLocalSearch(e.target.value)}
            />
          </div>

          <Select
            selectSize="sm"
            pill
            inline
            value={list.sortKey}
            onChange={list.setSortKey}
            options={[
              { value: 'created_at:desc', label: 'Sırala: En Yeni' },
              { value: 'name:asc', label: 'Ad Soyad (A-Z)' },
              { value: 'customer_type:asc', label: 'Müşteri Tipi' },
              { value: 'property_count:desc', label: 'Mülk Sayısı' },
            ]}
          />
        </div>
      </Card>

      <CustomerTable
        filteredCount={list.filteredList.length}
        paginatedList={list.paginatedList}
        page={list.page}
        totalPages={list.totalPages}
        hasFilterOrSearch={hasFilterOrSearch}
        localSearch={list.localSearch}
        typeFilter={list.typeFilter}
        revealedTcIds={list.revealedTcIds}
        onPageChange={list.setPage}
        onResetFilters={() => {
          list.setLocalSearch('');
          list.setTypeFilter('ALL');
        }}
        onOpenNewCustomer={form.openNewCustomer}
        onToggleRevealTc={list.toggleRevealTc}
        onOpenDetail={(c) => void list.openCustomerDetail(c)}
        onOpenEdit={form.openEditCustomer}
        onOpenMatches={(c) => void list.openAiMatches(c)}
      />

      <CustomerFormModal
        isOpen={form.modalOpen}
        editingCustomer={form.editingCustomer}
        customers={list.customers}
        firstName={form.firstName}
        lastName={form.lastName}
        mobilePhone={form.mobilePhone}
        email={form.email}
        tcNo={form.tcNo}
        selectedTypes={form.selectedTypes}
        notes={form.notes}
        demandPropType={form.demandPropType}
        demandRoomCount={form.demandRoomCount}
        demandMinBudget={form.demandMinBudget}
        demandMaxBudget={form.demandMaxBudget}
        demandCity={form.demandCity}
        demandDistrict={form.demandDistrict}
        demandExtraNotes={form.demandExtraNotes}
        errors={form.errors}
        duplicateTarget={form.duplicateTarget}
        confirmDelete={form.confirmDelete}
        saving={form.saving}
        deleting={form.deleting}
        isSeekerSelected={form.isSeekerSelected}
        isOwnerSelected={form.isOwnerSelected}
        onClose={() => form.setModalOpen(false)}
        onFirstNameChange={form.setFirstName}
        onLastNameChange={form.setLastName}
        onMobilePhoneChange={form.setMobilePhone}
        onEmailChange={form.setEmail}
        onTcNoChange={form.setTcNo}
        onToggleType={form.toggleType}
        onNotesChange={form.setNotes}
        onDemandPropTypeChange={form.setDemandPropType}
        onDemandRoomCountChange={form.setDemandRoomCount}
        onDemandMinBudgetChange={form.setDemandMinBudget}
        onDemandMaxBudgetChange={form.setDemandMaxBudget}
        onDemandCityChange={form.setDemandCity}
        onDemandDistrictChange={form.setDemandDistrict}
        onDemandExtraNotesChange={form.setDemandExtraNotes}
        onOpenExistingDuplicate={form.openEditCustomer}
        onSave={() => void form.handleSaveCustomer()}
        onDelete={() => void form.handleDeleteCustomer()}
      />

      <CustomerMatchesModal
        customer={list.matchModalCustomer}
        loading={list.matchLoading}
        items={list.matchItems}
        hasDemand={list.matchHasDemand}
        error={list.matchError}
        onClose={() => list.setMatchModalCustomer(null)}
        onCompleteDemand={form.openEditCustomer}
        onSelectProperty={onSelectProperty}
      />

      <CustomerDetailModal
        isOpen={list.detailModalOpen}
        customer={list.detailCustomer}
        loading={list.detailLoading}
        error={list.detailError}
        agencyId={agencyId}
        onClose={() => list.setDetailModalOpen(false)}
        onSelectProperty={onSelectProperty}
      />
    </PageContainer>
  );
}

export default CustomersPage;
