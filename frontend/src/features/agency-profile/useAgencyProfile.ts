import type React from 'react';
import { useEffect, useState } from 'react';
import {
  createAgencyAdvisorAccount,
  deleteAgencyAdvisor,
  fetchAgencyById,
  updateAgencyById,
  uploadAgencyLogo,
} from '../../api/agencies';
import { ApiError } from '../../api/client';
import {
  getAdvisorsForAgency,
  removeCustomAdvisor,
  toggleAdvisorOfficePermission,
  type AgencyAdvisor,
} from '../../lib/advisors';
import type { AgencyRecord, UserSession } from '../../types';
import { agencyProfileSchema, zodErrorsToMap } from '../../utils/validation';
import { useLocationCascade } from './useLocationCascade';

export interface AddAdvisorFormValues {
  name: string;
  title: string;
  phone: string;
  email: string;
  password: string;
  specialty: string;
  canManage: boolean;
}

export function useAgencyProfile(
  session: UserSession,
  onNotify: (msg: string) => void,
) {
  const agencyId = session.agency?.id ?? 1;
  const [agency, setAgency] = useState<AgencyRecord | null>(null);
  const [advisors, setAdvisors] = useState<AgencyAdvisor[]>(() =>
    getAdvisorsForAgency(agencyId, session.agency),
  );
  const [actingAdvisorId, setActingAdvisorId] = useState<number>(
    () => getAdvisorsForAgency(agencyId, session.agency)[0]?.id ?? 101,
  );
  const [confirmDeleteAdvisorId, setConfirmDeleteAdvisorId] = useState<
    number | null
  >(null);
  const [deletingAdvisorId, setDeletingAdvisorId] = useState<number | null>(
    null,
  );

  // Ofis alanları
  const [name, setName] = useState('');
  const [authPerson, setAuthPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [mobilePhone, setMobilePhone] = useState('');
  const [fax, setFax] = useState('');
  const [taxOffice, setTaxOffice] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [address, setAddress] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoUploading, setLogoUploading] = useState(false);
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const loc = useLocationCascade();
  const { setCity, setDistrict, setNeighborhood } = loc;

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
  }, [agencyId, setCity, setDistrict, setNeighborhood]);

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
      city: loc.city,
      district: loc.district,
      neighborhood: loc.neighborhood,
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
      onNotify(
        Object.values(errs)[0] || 'Lütfen form alanlarını kontrol ediniz.',
      );
      return;
    }

    setSaving(true);
    try {
      const res = await updateAgencyById(agencyId, {
        name: name.trim(),
        authorized_person: authPerson.trim(),
        city: loc.city,
        district: loc.district,
        neighborhood: loc.neighborhood,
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

  const handleAddAdvisor = async (
    values: AddAdvisorFormValues,
    onSuccess: () => void,
  ) => {
    if (!hasOfficeManagePermission) return;
    if (
      !values.name.trim() ||
      !values.phone.trim() ||
      !values.email.trim() ||
      !values.password.trim()
    ) {
      onNotify(
        'Lütfen danışman adı, telefonu, e-posta ve şifre alanlarını doldurun.',
      );
      return;
    }
    try {
      await createAgencyAdvisorAccount(agencyId, {
        full_name: values.name.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      const refreshed = await fetchAgencyById(agencyId);
      setAgency(refreshed.agency);
      const nextList = getAdvisorsForAgency(agencyId, refreshed.agency);
      if (values.canManage) {
        const createdAdv = nextList.find(
          (a) =>
            a.full_name.toLocaleLowerCase('tr-TR') ===
            values.name.trim().toLocaleLowerCase('tr-TR'),
        );
        if (createdAdv) {
          toggleAdvisorOfficePermission(createdAdv.id, true);
        }
      }
      setAdvisors(getAdvisorsForAgency(agencyId, refreshed.agency));
      onSuccess();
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

  return {
    agencyId,
    agency,
    advisors,
    actingAdvisorId,
    setActingAdvisorId,
    actingAdvisor,
    hasOfficeManagePermission,
    confirmDeleteAdvisorId,
    setConfirmDeleteAdvisorId,
    deletingAdvisorId,
    name,
    setName,
    authPerson,
    setAuthPerson,
    phone,
    setPhone,
    mobilePhone,
    setMobilePhone,
    taxOffice,
    setTaxOffice,
    taxNumber,
    setTaxNumber,
    ...loc,
    address,
    setAddress,
    logoUrl,
    logoUploading,
    description,
    setDescription,
    fieldErrors,
    saving,
    handleTogglePermission,
    handleLogoFileChange,
    handleSaveAgency,
    handleAddAdvisor,
    handleDeleteAdvisor,
  };
}
