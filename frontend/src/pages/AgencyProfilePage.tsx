import React, { useState } from 'react';
import { ExternalLink, Lock } from 'lucide-react';
import { Button, Card, Select } from '../components/core';
import { DetailSplitLayout, PageContainer } from '../components/layout';
import { AddAdvisorModal } from '../features/agency-profile/AddAdvisorModal';
import { AgencyAdvisorsPanel } from '../features/agency-profile/AgencyAdvisorsPanel';
import { AgencyInfoForm } from '../features/agency-profile/AgencyInfoForm';
import { PrintLetterheadPreview } from '../features/agency-profile/PrintLetterheadPreview';
import { useAgencyProfile } from '../features/agency-profile/useAgencyProfile';
import type { UserSession } from '../types';

export interface AgencyProfilePageProps {
  session: UserSession;
  onPreviewStorefront: (agencyId: number) => void;
  onNotify: (msg: string) => void;
}

/**
 * Madde 10: Kurumsal Ofis Bilgileri, Danışman Kadrosu ve Atanabilir Ofis Yönetim Yetkisi.
 * - Sadece "Şirket Yetkilisi" veya kendisine "Ofis Yönetim Yetkisi" atanmış danışmanlar
 *   ofis ayarlarını güncelleyebilir veya yeni danışman ekleyebilir.
 * - Şirket Yetkilisi diğer danışmanlara tek tıkla bu yetkiyi paylaşabilir veya geri alabilir.
 */
export function AgencyProfilePage({
  session,
  onPreviewStorefront,
  onNotify,
}: AgencyProfilePageProps) {
  const [advisorModalOpen, setAdvisorModalOpen] = useState(false);
  const p = useAgencyProfile(session, onNotify);

  return (
    <PageContainer
      size="wide"
      title="Ofis, Danışmanlar ve Yetki Yönetimi"
      actions={
        <>
          <Select
            selectSize="sm"
            pill
            inline
            value={String(p.actingAdvisorId)}
            onChange={(v) => p.setActingAdvisorId(Number(v))}
            options={p.advisors.map((a) => ({
              value: String(a.id),
              label: `Aktif Rol: ${a.full_name} (${a.can_manage_office ? 'Yönetim Yetkili' : 'Standart Danışman'})`,
            }))}
          />
          <Button
            variant="outline"
            pill
            leftIcon={<ExternalLink size={15} />}
            onClick={() => onPreviewStorefront(p.agencyId)}
          >
            Mağaza Vitrinini Görüntüle
          </Button>
        </>
      }
    >
      {!p.hasOfficeManagePermission && (
        <Card
          padding="sm"
          style={{
            marginBottom: '16px',
            backgroundColor: 'var(--color-warning-bg)',
            borderColor: 'var(--color-warning-border)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              color: 'var(--color-warning-text)',
              fontWeight: 600,
              fontSize: '13px',
            }}
          >
            <Lock size={16} />
            <span>
              Şu anda <strong>{p.actingAdvisor?.full_name}</strong> (Standart
              Danışman) rolüyle görüntülüyorsunuz. Ofis bilgilerini düzenlemek
              veya çalışan eklemek için Şirket Yetkilisi tarafından size{' '}
              <strong>"Ofis Yönetim Yetkisi"</strong> atanmalıdır.
            </span>
          </div>
        </Card>
      )}

      <DetailSplitLayout
        main={
          <>
            <AgencyAdvisorsPanel
              advisors={p.advisors}
              hasOfficeManagePermission={p.hasOfficeManagePermission}
              confirmDeleteAdvisorId={p.confirmDeleteAdvisorId}
              deletingAdvisorId={p.deletingAdvisorId}
              onOpenAddModal={() => setAdvisorModalOpen(true)}
              onTogglePermission={p.handleTogglePermission}
              onRequestDelete={p.setConfirmDeleteAdvisorId}
              onConfirmDelete={(adv) => void p.handleDeleteAdvisor(adv)}
            />

            <AgencyInfoForm
              agency={p.agency}
              hasOfficeManagePermission={p.hasOfficeManagePermission}
              name={p.name}
              onChangeName={p.setName}
              authPerson={p.authPerson}
              onChangeAuthPerson={p.setAuthPerson}
              phone={p.phone}
              onChangePhone={p.setPhone}
              mobilePhone={p.mobilePhone}
              onChangeMobilePhone={p.setMobilePhone}
              taxOffice={p.taxOffice}
              onChangeTaxOffice={p.setTaxOffice}
              taxNumber={p.taxNumber}
              onChangeTaxNumber={p.setTaxNumber}
              city={p.city}
              onChangeCity={p.handleCityChange}
              district={p.district}
              onChangeDistrict={p.handleDistrictChange}
              neighborhood={p.neighborhood}
              onChangeNeighborhood={p.setNeighborhood}
              provinceOptions={p.provinceOptions}
              districtOptions={p.districtOptions}
              neighborhoodOptions={p.neighborhoodOptions}
              address={p.address}
              onChangeAddress={p.setAddress}
              description={p.description}
              onChangeDescription={p.setDescription}
              logoUploading={p.logoUploading}
              onLogoFileChange={(e) => void p.handleLogoFileChange(e)}
              fieldErrors={p.fieldErrors}
              saving={p.saving}
              onSave={() => void p.handleSaveAgency()}
            />
          </>
        }
        sidebar={
          <PrintLetterheadPreview
            logoUrl={p.logoUrl}
            name={p.name}
            authPerson={p.authPerson}
            ttbsDocumentNo={p.agency?.ttbs_document_no}
            neighborhood={p.neighborhood}
            address={p.address}
            district={p.district}
            city={p.city}
            phone={p.phone}
            mobilePhone={p.mobilePhone}
            taxOffice={p.taxOffice}
            taxNumber={p.taxNumber}
          />
        }
      />

      <AddAdvisorModal
        isOpen={advisorModalOpen}
        onClose={() => setAdvisorModalOpen(false)}
        onSubmit={(values, onSuccess) =>
          void p.handleAddAdvisor(values, onSuccess)
        }
      />
    </PageContainer>
  );
}

export default AgencyProfilePage;
