import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  KeyRound,
  Lock,
  Plus,
  Printer,
  Save,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  approveAgencyTtbs,
  createAgencyAdvisorAccount,
  deleteAgencyAdvisor,
  fetchAgencyById,
  fetchPendingTtbsAgencies,
  updateAgencyById,
  uploadAgencyLogo,
} from '../api/agencies';
import { ApiError } from '../api/client';
import {
  fetchDistricts,
  fetchNeighborhoods,
  fetchProvinces,
} from '../api/locations';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
} from '../components/core';
import { DetailSplitLayout, PageContainer } from '../components/layout';
import {
  getAdvisorsForAgency,
  removeCustomAdvisor,
  toggleAdvisorOfficePermission,
  type AgencyAdvisor,
} from '../lib/advisors';
import type { AgencyRecord, LocationOption, UserSession } from '../types';
import {
  formatDigitsOnly,
  formatTurkishPhone,
  sanitizeNameInput,
} from '../utils/formatters';
import { agencyProfileSchema, zodErrorsToMap } from '../utils/validation';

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
  const agencyId = session.agency?.id ?? 1;
  const [agency, setAgency] = useState<AgencyRecord | null>(null);
  const [advisors, setAdvisors] = useState<AgencyAdvisor[]>(() =>
    getAdvisorsForAgency(agencyId, session.agency),
  );
  // Aktif görüntüleyen danışman simülasyonu (Yetki paylaşımını test edebilmek için)
  const [actingAdvisorId, setActingAdvisorId] = useState<number>(
    () => getAdvisorsForAgency(agencyId, session.agency)[0]?.id ?? 101,
  );
  const [confirmDeleteAdvisorId, setConfirmDeleteAdvisorId] = useState<number | null>(null);
  const [deletingAdvisorId, setDeletingAdvisorId] = useState<number | null>(null);

  // Ofis alanları
  const [name, setName] = useState('');
  const [authPerson, setAuthPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [mobilePhone, setMobilePhone] = useState('');
  const [fax, setFax] = useState('');
  const [taxOffice, setTaxOffice] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [city, setCity] = useState('Ankara');
  const [district, setDistrict] = useState('Çankaya');
  const [neighborhood, setNeighborhood] = useState('Kızılırmak Mah.');
  const [provinces, setProvinces] = useState<LocationOption[]>([]);
  const [districts, setDistricts] = useState<LocationOption[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<LocationOption[]>([]);
  const [address, setAddress] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoUploading, setLogoUploading] = useState(false);
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const logoFileRef = useRef<HTMLInputElement | null>(null);
  const [pendingAgencies, setPendingAgencies] = useState<AgencyRecord[]>([]);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const isSystemAdmin = agencyId === 1;

  // Yeni Danışman Ekleme Modalı
  const [advisorModalOpen, setAdvisorModalOpen] = useState(false);
  const [advName, setAdvName] = useState('');
  const [advTitle, setAdvTitle] = useState('Gayrimenkul Danışmanı');
  const [advPhone, setAdvPhone] = useState('');
  const [advEmail, setAdvEmail] = useState('');
  const [advPassword, setAdvPassword] = useState('');
  const [advSpecialty, setAdvSpecialty] = useState('Konut & Yatırım Uzmanı');
  const [advCanManage, setAdvCanManage] = useState(false);

  useEffect(() => {
    void fetchAgencyById(agencyId)
      .then((res) => {
        const a = res.agency;
        setAgency(a);
        setName(a.name);
        setAuthPerson(a.authorized_person);
        setPhone(a.phone);
        setMobilePhone(a.mobile_phone || '');
        setFax(a.fax || '');
        setTaxOffice(a.tax_office || '');
        setTaxNumber(a.tax_number || '');
        setCity(a.city || 'Ankara');
        setDistrict(a.district || 'Çankaya');
        setNeighborhood(a.neighborhood || '');
        setAddress(a.address || '');
        setLogoUrl(a.logo_url || '');
        setDescription(a.description || '');
        const realList = getAdvisorsForAgency(agencyId, a);
        setAdvisors(realList);
        if (realList[0]) setActingAdvisorId(realList[0].id);
      })
      .catch(() => {});
    if (agencyId === 1) {
      void fetchPendingTtbsAgencies()
        .then((res) => setPendingAgencies(res.agencies))
        .catch(() => {});
    }
  }, [agencyId]);

  useEffect(() => {
    void fetchProvinces()
      .then((res) => setProvinces(res.provinces))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!city || provinces.length === 0) {
      setDistricts([]);
      return;
    }
    const matched = provinces.find(
      (p) =>
        p.name.toLocaleLowerCase('tr-TR') === city.toLocaleLowerCase('tr-TR'),
    );
    if (!matched) {
      setDistricts([]);
      return;
    }
    let active = true;
    void fetchDistricts(matched.id)
      .then((res) => {
        if (active) setDistricts(res.districts);
      })
      .catch(() => {
        if (active) setDistricts([]);
      });
    return () => {
      active = false;
    };
  }, [provinces, city]);

  useEffect(() => {
    if (!district || districts.length === 0) {
      setNeighborhoods([]);
      return;
    }
    const matched = districts.find(
      (d) =>
        d.name.toLocaleLowerCase('tr-TR') ===
        district.toLocaleLowerCase('tr-TR'),
    );
    if (!matched) {
      setNeighborhoods([]);
      return;
    }
    let active = true;
    void fetchNeighborhoods(matched.id)
      .then((res) => {
        if (active) setNeighborhoods(res.neighborhoods);
      })
      .catch(() => {
        if (active) setNeighborhoods([]);
      });
    return () => {
      active = false;
    };
  }, [districts, district]);

  const provinceOptions = provinces.map((p) => ({
    value: p.name,
    label: p.name,
  }));
  if (city && !provinceOptions.some((o) => o.value === city)) {
    provinceOptions.unshift({ value: city, label: city });
  }
  const districtOptions = districts.map((d) => ({
    value: d.name,
    label: d.name,
  }));
  if (district && !districtOptions.some((o) => o.value === district)) {
    districtOptions.unshift({ value: district, label: district });
  }
  const neighborhoodOptions = neighborhoods.map((n) => ({
    value: n.name,
    label: n.name,
  }));
  if (
    neighborhood &&
    !neighborhoodOptions.some((o) => o.value === neighborhood)
  ) {
    neighborhoodOptions.unshift({ value: neighborhood, label: neighborhood });
  }

  const handleApprovePendingAgency = async (targetId: number) => {
    setApprovingId(targetId);
    try {
      const res = await approveAgencyTtbs(targetId);
      setPendingAgencies((prev) => prev.filter((a) => a.id !== targetId));
      onNotify(res.message);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Ofis manuel olarak onaylanamadı.',
      );
    } finally {
      setApprovingId(null);
    }
  };

  const actingAdvisor =
    advisors.find((a) => a.id === actingAdvisorId) ?? advisors[0];
  const hasOfficeManagePermission = Boolean(actingAdvisor?.can_manage_office);

  const handleTogglePermission = (target: AgencyAdvisor) => {
    if (!hasOfficeManagePermission) {
      onNotify('Yetki ataması yapmak için Ofis Yönetim Yetkiniz olmalıdır.');
      return;
    }
    if (target.is_founder) {
      onNotify('Şirket kurucu yetkilisinin yönetim yetkisi kaldırılamaz.');
      return;
    }
    const nextVal = !target.can_manage_office;
    toggleAdvisorOfficePermission(target.id, nextVal);
    setAdvisors(getAdvisorsForAgency(agencyId, agency));
    onNotify(
      nextVal
        ? `${target.full_name} danışmanına Ofis Yönetim Yetkisi tanımlandı.`
        : `${target.full_name} danışmanının Ofis Yönetim Yetkisi geri alındı.`,
    );
  };

  const handleLogoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !hasOfficeManagePermission) return;

    if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
      onNotify('Ofis logosu yalnızca PNG veya JPG formatında olabilir.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      const mb = (file.size / (1024 * 1024)).toFixed(2);
      onNotify(`Ofis logosu en fazla 2 MB olabilir (Seçilen: ${mb} MB).`);
      return;
    }

    setLogoUploading(true);
    try {
      const res = await uploadAgencyLogo(file, false);
      setLogoUrl(res.url);
      onNotify('Yeni ofis logosu yüklendi. Kaydet butonuna basarak uygulayın.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Logo yüklenemedi.');
    } finally {
      setLogoUploading(false);
    }
  };

  const handleSaveAgency = async () => {
    if (!hasOfficeManagePermission) {
      onNotify('Bu işlem için Ofis Yönetim Yetkisine sahip olmalısınız.');
      return;
    }
    setFieldErrors({});
    const parsed = agencyProfileSchema.safeParse({
      name,
      authorized_person: authPerson,
      city,
      district,
      neighborhood,
      address,
      phone,
      mobile_phone: mobilePhone,
      fax,
      tax_number: taxNumber,
      description,
    });
    if (!parsed.success) {
      const errs = zodErrorsToMap(parsed.error);
      setFieldErrors(errs);
      onNotify(Object.values(errs)[0] || 'Lütfen form alanlarını kontrol ediniz.');
      return;
    }

    setSaving(true);
    try {
      const res = await updateAgencyById(agencyId, {
        name: name.trim(),
        authorized_person: authPerson.trim(),
        city,
        district,
        neighborhood,
        address: address.trim(),
        phone: phone.trim(),
        mobile_phone: mobilePhone.trim(),
        fax: fax.trim(),
        tax_office: taxOffice.trim(),
        tax_number: taxNumber.trim(),
        logo_url: logoUrl.trim(),
        description: description.trim(),
      });
      setAgency(res.agency);
      onNotify('Emlak ofisi ve yazıcı antet bilgileri güncellendi.');
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
      }
      onNotify(
        err instanceof Error ? err.message : 'Ofis bilgileri kaydedilemedi.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddAdvisor = async () => {
    if (!hasOfficeManagePermission) return;
    if (!advName.trim() || !advPhone.trim() || !advEmail.trim() || !advPassword.trim()) {
      onNotify('Lütfen danışman adı, telefonu, e-posta ve şifre alanlarını doldurun.');
      return;
    }
    try {
      await createAgencyAdvisorAccount(agencyId, {
        full_name: advName.trim(),
        phone: advPhone.trim(),
        email: advEmail.trim(),
        password: advPassword,
      });
      const refreshed = await fetchAgencyById(agencyId);
      setAgency(refreshed.agency);
      const nextList = getAdvisorsForAgency(agencyId, refreshed.agency);
      if (advCanManage) {
        const createdAdv = nextList.find(
          (a) =>
            a.full_name.toLocaleLowerCase('tr-TR') ===
            advName.trim().toLocaleLowerCase('tr-TR'),
        );
        if (createdAdv) {
          toggleAdvisorOfficePermission(createdAdv.id, true);
        }
      }
      setAdvisors(getAdvisorsForAgency(agencyId, refreshed.agency));
      setAdvisorModalOpen(false);
      setAdvName('');
      setAdvPhone('');
      setAdvEmail('');
      setAdvPassword('');
      setAdvCanManage(false);
      onNotify('Yeni danışman eklendi ve giriş hesabı oluşturuldu.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Danışman hesabı oluşturulamadı.',
      );
    }
  };

  const handleDeleteAdvisor = async (adv: AgencyAdvisor) => {
    if (!hasOfficeManagePermission || adv.is_founder) return;
    setDeletingAdvisorId(adv.id);
    try {
      const res = await deleteAgencyAdvisor(agencyId, adv.id);
      removeCustomAdvisor(agencyId, adv.full_name);
      const refreshed = await fetchAgencyById(agencyId);
      setAgency(refreshed.agency);
      setAdvisors(getAdvisorsForAgency(agencyId, refreshed.agency));
      setConfirmDeleteAdvisorId(null);
      onNotify(res.message);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Danışman silinemedi.',
      );
    } finally {
      setDeletingAdvisorId(null);
    }
  };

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
            value={String(actingAdvisorId)}
            onChange={(v) => setActingAdvisorId(Number(v))}
            options={advisors.map((a) => ({
              value: String(a.id),
              label: `Aktif Rol: ${a.full_name} (${a.can_manage_office ? 'Yönetim Yetkili' : 'Standart Danışman'})`,
            }))}
          />
          <Button
            variant="outline"
            pill
            leftIcon={<ExternalLink size={15} />}
            onClick={() => onPreviewStorefront(agencyId)}
          >
            Mağaza Vitrinini Görüntüle
          </Button>
        </>
      }
    >
      {(agency?.ttbs_status === 'PENDING_APPROVAL' ||
        agency?.is_ttbs_verified === false) && (
        <Card
          padding="sm"
          style={{
            marginBottom: '16px',
            backgroundColor: 'var(--color-warning-bg)',
            borderColor: 'var(--color-warning-border)',
            color: 'var(--color-warning-text)',
            fontSize: '13px',
            fontWeight: 600,
          }}
        >
          Yetki belgeniz <strong>Onay Bekliyor</strong> durumundadır.
          Sistem yöneticisi manuel onay verdikten sonra ilan yayınlayabilirsiniz.
        </Card>
      )}

      {isSystemAdmin && pendingAgencies.length > 0 && (
        <Card
          padding="md"
          style={{
            marginBottom: '16px',
            borderColor: 'var(--color-warning-border)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              marginBottom: '10px',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontWeight: 800, fontSize: '15px' }}>
              Yönetici Manuel TTBS Onayı Bekleyen Ofisler
            </span>
            <Badge variant="warning">{pendingAgencies.length} Bekleyen</Badge>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {pendingAgencies.map((pa) => (
              <div
                key={pa.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--color-bg-surface-alt)',
                }}
              >
                <div style={{ fontSize: '13px' }}>
                  <strong>{pa.name}</strong> · Yetkili: {pa.authorized_person} ·
                  TTBS: <strong>{pa.ttbs_document_no}</strong> ({pa.district}/
                  {pa.city})
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  pill
                  disabled={approvingId === pa.id}
                  leftIcon={<CheckCircle2 size={14} />}
                  onClick={() => void handleApprovePendingAgency(pa.id)}
                >
                  {approvingId === pa.id
                    ? 'Onaylanıyor...'
                    : 'Belgeyi Manuel Onayla'}
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {!hasOfficeManagePermission && (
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
              Şu anda <strong>{actingAdvisor?.full_name}</strong> (Standart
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
            {/* 1. Ofis Çalışanları & Atanabilir Yönetim Yetkisi (Madde 10) */}
            <Card padding="lg">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '16px',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <Users size={18} color="var(--color-primary)" />
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>
                    Danışmanlarımız ve Yetki Paylaşımı ({advisors.length})
                  </h3>
                </div>
                <Button
                  variant="outline-primary"
                  size="sm"
                  pill
                  disabled={!hasOfficeManagePermission}
                  leftIcon={<Plus size={14} />}
                  onClick={() => setAdvisorModalOpen(true)}
                >
                  Yeni Danışman Ekle
                </Button>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                {advisors.map((adv) => (
                  <div key={adv.id} className="advisor-manage-card">
                    <div className="advisor-manage-identity">
                      <Avatar
                        src={adv.avatar_url}
                        name={adv.full_name}
                        size="lg"
                        shape="rounded"
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span style={{ fontWeight: 700, fontSize: '14.5px' }}>
                            {adv.full_name}
                          </span>
                          <Badge
                            variant={
                              adv.is_founder
                                ? 'primary'
                                : adv.can_manage_office
                                  ? 'verified'
                                  : 'neutral'
                            }
                          >
                            {adv.is_founder
                              ? 'Şirket Kurucu Yetkilisi'
                              : adv.can_manage_office
                                ? 'Ofis Yönetim Yetkili'
                                : 'Gayrimenkul Danışmanı'}
                          </Badge>
                        </div>
                        <div
                          style={{
                            fontSize: '12px',
                            color: 'var(--color-text-muted)',
                            marginTop: '4px',
                            lineHeight: 1.45,
                          }}
                        >
                          {adv.title} • {adv.phone}
                        </div>
                        {adv.specialty && (
                          <div
                            style={{
                              fontSize: '11.5px',
                              color: 'var(--color-text-muted)',
                              marginTop: '2px',
                            }}
                          >
                            Uzmanlık: {adv.specialty}
                          </div>
                        )}
                      </div>
                    </div>

                    {!adv.is_founder && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <Button
                          variant={
                            adv.can_manage_office ? 'outline-primary' : 'outline'
                          }
                          size="xs"
                          pill
                          disabled={!hasOfficeManagePermission}
                          leftIcon={<KeyRound size={13} />}
                          onClick={() => handleTogglePermission(adv)}
                        >
                          {adv.can_manage_office
                            ? 'Yönetim Yetkisini Kaldır'
                            : 'Ofis Yönetim Yetkisi Ver'}
                        </Button>
                        {confirmDeleteAdvisorId === adv.id ? (
                          <>
                            <Button
                              variant="primary"
                              size="xs"
                              pill
                              disabled={!hasOfficeManagePermission || deletingAdvisorId === adv.id}
                              leftIcon={<Trash2 size={13} />}
                              onClick={() => void handleDeleteAdvisor(adv)}
                            >
                              {deletingAdvisorId === adv.id ? 'Siliniyor...' : 'Silmeyi Onayla'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="xs"
                              pill
                              onClick={() => setConfirmDeleteAdvisorId(null)}
                            >
                              Vazgeç
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="outline"
                            size="xs"
                            pill
                            disabled={!hasOfficeManagePermission}
                            leftIcon={<Trash2 size={13} />}
                            onClick={() => setConfirmDeleteAdvisorId(adv.id)}
                          >
                            Danışmanı Sil
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>

            {/* 2. Kurumsal İşletme Bilgileri */}
            <Card padding="lg">
              <h3
                style={{
                  margin: '0 0 16px',
                  fontSize: '17px',
                  fontWeight: 700,
                }}
              >
                İşletme ve İletişim Bilgileri
              </h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
                  gap: '14px',
                }}
              >
                <Input
                  label="İşletme Resmi Ünvanı"
                  value={name}
                  maxLength={100}
                  showCharCount
                  disabled={!hasOfficeManagePermission}
                  error={fieldErrors.name}
                  onChange={(e) => setName(e.target.value)}
                />
                <Input
                  label="Sorumlu Yetkili Kişi"
                  value={authPerson}
                  maxLength={100}
                  showCharCount
                  disabled={!hasOfficeManagePermission}
                  error={fieldErrors.authorized_person}
                  onChange={(e) =>
                    setAuthPerson(sanitizeNameInput(e.target.value))
                  }
                />
                <Input
                  label="Ofis Sabit Telefonu"
                  value={phone}
                  disabled={!hasOfficeManagePermission}
                  error={fieldErrors.phone}
                  onChange={(e) => setPhone(formatTurkishPhone(e.target.value))}
                />
                <Input
                  label="Kurumsal Cep Telefonu"
                  value={mobilePhone}
                  disabled={!hasOfficeManagePermission}
                  error={fieldErrors.mobile_phone}
                  onChange={(e) =>
                    setMobilePhone(formatTurkishPhone(e.target.value))
                  }
                />
                <Input
                  label="Vergi Dairesi (Kayıtlı)"
                  value={taxOffice}
                  disabled
                  onChange={(e) => setTaxOffice(e.target.value)}
                />
                <Input
                  label="Vergi Kimlik Numarası (Kayıtlı)"
                  value={taxNumber}
                  disabled
                  onChange={(e) =>
                    setTaxNumber(formatDigitsOnly(e.target.value, 11))
                  }
                />
                <Input
                  label="TTBS Yetki Belge No"
                  value={agency?.ttbs_document_no ?? ''}
                  disabled
                  onChange={() => {}}
                />
                <Select
                  label="İl"
                  value={city}
                  disabled={!hasOfficeManagePermission}
                  placeholder="İl seçiniz..."
                  error={fieldErrors.city}
                  options={provinceOptions}
                  onChange={(nextCity) => {
                    setCity(nextCity);
                    setDistrict('');
                    setNeighborhood('');
                    setDistricts([]);
                    setNeighborhoods([]);
                  }}
                />
                <Select
                  label="İlçe"
                  value={district}
                  disabled={!hasOfficeManagePermission || !city}
                  placeholder="İlçe seçiniz..."
                  error={fieldErrors.district}
                  options={districtOptions}
                  onChange={(nextDistrict) => {
                    setDistrict(nextDistrict);
                    setNeighborhood('');
                    setNeighborhoods([]);
                  }}
                />
                <Select
                  label="Mahalle"
                  value={neighborhood}
                  disabled={!hasOfficeManagePermission || !district}
                  placeholder="Mahalle seçiniz..."
                  error={fieldErrors.neighborhood}
                  options={neighborhoodOptions}
                  onChange={setNeighborhood}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--color-text-body)' }}>
                    Ofis Logosu (PNG/JPG, maks 2 MB)
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <input
                      ref={logoFileRef}
                      type="file"
                      accept="image/png,image/jpeg"
                      style={{ display: 'none' }}
                      onChange={(e) => void handleLogoFileChange(e)}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      pill
                      disabled={!hasOfficeManagePermission || logoUploading}
                      leftIcon={<ImagePlus size={14} />}
                      onClick={() => logoFileRef.current?.click()}
                    >
                      {logoUploading ? 'Yükleniyor...' : 'Dosyadan Logo Yükle'}
                    </Button>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '14px' }}>
                <Input
                  label="Açık Adres"
                  value={address}
                  maxLength={300}
                  showCharCount
                  disabled={!hasOfficeManagePermission}
                  error={fieldErrors.address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div style={{ marginTop: '14px' }}>
                <Input
                  label="Kurumsal Tanıtım Metni"
                  multiline
                  rows={2}
                  value={description}
                  maxLength={500}
                  showCharCount
                  disabled={!hasOfficeManagePermission}
                  error={fieldErrors.description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div
                style={{
                  marginTop: '18px',
                  display: 'flex',
                  justifyContent: 'flex-end',
                }}
              >
                <Button
                  variant="primary"
                  pill
                  leftIcon={<Save size={15} />}
                  disabled={saving || !hasOfficeManagePermission}
                  onClick={() => void handleSaveAgency()}
                >
                  {saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
                </Button>
              </div>
            </Card>
          </>
        }
        sidebar={
          <>
            {/* Sağ A4 Yazıcı Çıktısı Antet Önizlemesi */}
            <Card padding="lg">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '12px',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: 700,
                    fontSize: '14px',
                  }}
                >
                  <Printer size={15} color="var(--color-primary)" />
                  <span>A4 Yazıcı Antet Önizlemesi</span>
                </span>
                <Badge variant="verified" icon={<ShieldCheck size={12} />}>
                  Resmi Antet
                </Badge>
              </div>

              <div
                style={{
                  padding: '18px',
                  borderRadius: '12px',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.05)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    paddingBottom: '12px',
                    borderBottom: '2px solid #0f172a',
                  }}
                >
                  <Avatar
                    src={logoUrl}
                    name={name || 'Ofis'}
                    size="lg"
                    shape="rounded"
                  />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '15px' }}>
                      {name}
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569' }}>
                      Yetkili: {authPerson}
                    </div>
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        color: '#e11d48',
                        marginTop: '2px',
                      }}
                    >
                      TTBS Yetki Belge No:{' '}
                      {agency?.ttbs_document_no ?? '0600482'}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    fontSize: '12px',
                    color: '#334155',
                    lineHeight: 1.5,
                  }}
                >
                  <div>
                    <strong>Adres:</strong> {neighborhood} {address} ({district}{' '}
                    / {city})
                  </div>
                  <div>
                    <strong>Tel:</strong> {phone} • <strong>Cep:</strong>{' '}
                    {mobilePhone}
                  </div>
                  <div>
                    <strong>Vergi Dairesi:</strong> {taxOffice} •{' '}
                    <strong>VKN:</strong> {taxNumber}
                  </div>
                </div>
              </div>
            </Card>
          </>
        }
      />

      <Modal
        isOpen={advisorModalOpen}
        onClose={() => setAdvisorModalOpen(false)}
        title="Ofis Kadrosuna Yeni Danışman Ekle"
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              pill
              onClick={() => setAdvisorModalOpen(false)}
            >
              Vazgeç
            </Button>
            <Button
              variant="primary"
              pill
              leftIcon={<CheckCircle2 size={14} />}
              onClick={() => void handleAddAdvisor()}
            >
              Danışmanı Ekle
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Input
            label="Danışman Adı Soyadı"
            value={advName}
            onChange={(e) => setAdvName(sanitizeNameInput(e.target.value))}
            placeholder="Örn: Ali Sarı"
          />
          <Input
            label="Unvanı"
            value={advTitle}
            onChange={(e) => setAdvTitle(e.target.value)}
            placeholder="Örn: Kıdemli Gayrimenkul Danışmanı"
          />
          <Input
            label="Cep Telefonu"
            value={advPhone}
            onChange={(e) => setAdvPhone(formatTurkishPhone(e.target.value))}
            placeholder="0 (532) 123 45 67"
          />
          <Input
            label="Giriş E-Posta Adresi"
            type="email"
            value={advEmail}
            onChange={(e) => setAdvEmail(e.target.value)}
            placeholder="ornek@ofisiniz.com.tr"
          />
          <Input
            label="Sisteme Giriş Şifresi"
            type="password"
            value={advPassword}
            onChange={(e) => setAdvPassword(e.target.value)}
            placeholder="En az 8 karakter (harf, rakam, sembol)"
          />
          <Input
            label="Uzmanlık Bölgesi"
            value={advSpecialty}
            onChange={(e) => setAdvSpecialty(e.target.value)}
          />
          <Select
            label="Ofis Yönetim Yetkisi"
            value={advCanManage ? 'true' : 'false'}
            onChange={(v) => setAdvCanManage(v === 'true')}
            options={[
              {
                value: 'false',
                label: 'Standart Danışman (Sadece İlan & Randevu)',
              },
              {
                value: 'true',
                label: 'Yönetim Yetkili (Ofis & Çalışan Yönetebilir)',
              },
            ]}
          />
        </div>
      </Modal>
    </PageContainer>
  );
}

export default AgencyProfilePage;
