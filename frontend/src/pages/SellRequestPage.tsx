import React from 'react';
import { ArrowLeft, ArrowRight, UserCheck } from 'lucide-react';
import { Button, Card } from '../components/core';
import { PageContainer } from '../components/layout';
import { InspectAgencyModal } from '../features/sell-request/InspectAgencyModal';
import { StepAgencyPicker } from '../features/sell-request/StepAgencyPicker';
import { StepLocationPrice } from '../features/sell-request/StepLocationPrice';
import { StepOwnerVerification } from '../features/sell-request/StepOwnerVerification';
import { StepPropertyType } from '../features/sell-request/StepPropertyType';
import {
  SELL_REQUEST_STEPS,
  useSellRequestWizard,
} from '../features/sell-request/useSellRequestWizard';
import type { UserSession } from '../types';

export interface SellRequestPageProps {
  session: UserSession;
  onInspectAgency?: (agencyId: number) => void;
  onSuccess: (msg: string) => void;
}

/**
 * Madde 1 + T.C. Kimlik Doğrulaması:
 * - Adım 1'de emlak ofisi arama, il/ilçe filtreleme ve "Ofisi İncele" detay modalı bulunur.
 * - Adım 4'te mülk sahibinden 11 haneli T.C. Kimlik Numarası zorunlu alınır ve NVİ ile doğrulanır.
 */
export function SellRequestPage({
  session,
  onInspectAgency,
  onSuccess,
}: SellRequestPageProps) {
  const w = useSellRequestWizard(session, onSuccess);

  return (
    <PageContainer size="medium" title="Evini Sat veya Kiraya Ver">
      {/* 4 Adımlı İlerleme Çubuğu */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 120px), 1fr))',
          gap: '8px',
          marginBottom: '20px',
        }}
      >
        {SELL_REQUEST_STEPS.map((s) => {
          const active = s.step === w.step;
          const done = s.step < w.step;
          return (
            <button
              key={s.step}
              type="button"
              onClick={() => {
                if (s.step <= w.step) w.setStep(s.step);
              }}
              style={{
                padding: '10px 12px',
                borderRadius: '12px',
                border: active
                  ? '1.5px solid var(--color-primary)'
                  : '1px solid var(--color-border-default)',
                backgroundColor: active
                  ? 'var(--color-primary-soft)'
                  : done
                    ? 'var(--color-success-bg)'
                    : 'var(--color-bg-surface)',
                color: active
                  ? 'var(--color-primary)'
                  : done
                    ? 'var(--color-success-text)'
                    : 'var(--color-text-muted)',
                fontWeight: 700,
                fontSize: '12px',
                cursor: s.step <= w.step ? 'pointer' : 'default',
                textAlign: 'left',
              }}
            >
              {s.title}
            </button>
          );
        })}
      </div>

      <Card padding="lg">
        {w.step === 1 && (
          <StepAgencyPicker
            agencies={w.filteredAgencies}
            selectedAgencyId={w.selectedAgencyId}
            agencySearch={w.agencySearch}
            agencyCityFilter={w.agencyCityFilter}
            agencySortBy={w.agencySortBy}
            provinces={w.provinces}
            onSearchChange={w.setAgencySearch}
            onCityFilterChange={w.setAgencyCityFilter}
            onSortByChange={w.setAgencySortBy}
            onSelectAgency={w.setSelectedAgencyId}
            onInspectAgencyModal={w.setInspectAgencyModal}
          />
        )}

        {w.step === 2 && (
          <StepPropertyType
            listingType={w.listingType}
            propertyType={w.propertyType}
            roomCount={w.roomCount}
            onListingTypeChange={w.setListingType}
            onPropertyTypeChange={w.setPropertyType}
            onRoomCountChange={w.setRoomCount}
          />
        )}

        {w.step === 3 && (
          <StepLocationPrice
            listingType={w.listingType}
            city={w.city}
            district={w.district}
            neighborhood={w.neighborhood}
            grossSqm={w.grossSqm}
            expectedPrice={w.expectedPrice}
            addressDetail={w.addressDetail}
            provinces={w.provinces}
            districts={w.districts}
            neighborhoods={w.neighborhoods}
            onCityChange={w.setCity}
            onDistrictChange={w.setDistrict}
            onNeighborhoodChange={w.setNeighborhood}
            onGrossSqmChange={w.setGrossSqm}
            onExpectedPriceChange={w.setExpectedPrice}
            onAddressDetailChange={w.setAddressDetail}
          />
        )}

        {w.step === 4 && (
          <StepOwnerVerification
            listingType={w.listingType}
            propertyType={w.propertyType}
            roomCount={w.roomCount}
            grossSqm={w.grossSqm}
            expectedPrice={w.expectedPrice}
            neighborhood={w.neighborhood}
            district={w.district}
            city={w.city}
            selectedAgency={w.selectedAgency}
            tcIdentityNo={w.tcIdentityNo}
            tcVerifyMsg={w.tcVerifyMsg}
            tcVerified={w.tcVerified}
            firstName={w.firstName}
            lastName={w.lastName}
            phone={w.phone}
            email={w.email}
            notes={w.notes}
            error={w.error}
            onTcChange={(val) => {
              w.setTcIdentityNo(val);
              w.setTcVerified(false);
              w.setTcVerifyMsg(null);
            }}
            onVerifyTc={() => void w.handleVerifyTc()}
            onFirstNameChange={w.setFirstName}
            onLastNameChange={w.setLastName}
            onPhoneChange={w.setPhone}
            onEmailChange={w.setEmail}
            onNotesChange={w.setNotes}
          />
        )}

        {/* Alt Gezinme Butonları */}
        <div
          className="sell-step-footer"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: '24px',
            paddingTop: '16px',
            borderTop: '1px solid var(--color-border-default)',
          }}
        >
          {w.step > 1 ? (
            <Button
              variant="outline"
              pill
              leftIcon={<ArrowLeft size={15} />}
              onClick={() => w.setStep((s) => s - 1)}
            >
              Önceki Adım
            </Button>
          ) : (
            <div />
          )}

          {w.step < 4 ? (
            <Button
              variant="primary"
              pill
              rightIcon={<ArrowRight size={15} />}
              onClick={() => w.setStep((s) => s + 1)}
            >
              Devam Et
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              pill
              leftIcon={<UserCheck size={16} />}
              disabled={w.submitting}
              onClick={() => void w.handleSubmit()}
            >
              {w.submitting
                ? 'Gönderiliyor...'
                : 'Satış / Kiralama Başvurusunu Gönder'}
            </Button>
          )}
        </div>
      </Card>

      <InspectAgencyModal
        agency={w.inspectAgencyModal}
        onClose={() => w.setInspectAgencyModal(null)}
        onInspectAgency={onInspectAgency}
        onSelectAgency={w.setSelectedAgencyId}
      />
    </PageContainer>
  );
}

export default SellRequestPage;
