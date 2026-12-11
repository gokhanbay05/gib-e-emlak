import { useState } from 'react';
import { ApiError } from '../../api/client';
import {
  createCustomer,
  deleteCustomer,
  updateCustomer,
} from '../../api/customers';
import type {
  CustomerDemand,
  CustomerRecord,
  CustomerType,
} from '../../types';
import { customerSchema, zodErrorsToMap } from '../../utils/validation';

export function useCustomerForm(
  agencyId: number,
  onNotify: (msg: string) => void,
  loadCustomers: () => Promise<void>,
) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] =
    useState<CustomerRecord | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [mobilePhone, setMobilePhone] = useState('');
  const [email, setEmail] = useState('');
  const [tcNo, setTcNo] = useState('');
  const [selectedTypes, setSelectedTypes] = useState<CustomerType[]>(['ALICI']);
  const [notes, setNotes] = useState('');

  // Alıcı / Kiracı Talep Bilgileri (Modül 2 AI Eşleştirme)
  const [demandPropType, setDemandPropType] = useState('');
  const [demandMinBudget, setDemandMinBudget] = useState('');
  const [demandMaxBudget, setDemandMaxBudget] = useState('');
  const [demandCity, setDemandCity] = useState('');
  const [demandDistrict, setDemandDistrict] = useState('');
  const [demandRoomCount, setDemandRoomCount] = useState('');
  const [demandExtraNotes, setDemandExtraNotes] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [duplicateTarget, setDuplicateTarget] = useState<{
    id: number;
    name: string;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const toggleType = (t: CustomerType) => {
    setSelectedTypes((prev) => {
      if (prev.includes(t)) {
        if (prev.length === 1) return prev; // En az 1 tip zorunlu
        return prev.filter((item) => item !== t);
      }
      return [...prev, t];
    });
  };

  const resetDemand = (d?: CustomerDemand | null) => {
    setDemandPropType(d?.property_type || '');
    setDemandMinBudget(d?.min_budget ? String(d.min_budget) : '');
    setDemandMaxBudget(d?.max_budget ? String(d.max_budget) : '');
    setDemandCity(d?.city || '');
    setDemandDistrict(d?.district || '');
    setDemandRoomCount(d?.room_count || '');
    setDemandExtraNotes(d?.extra_notes || '');
  };

  const openNewCustomer = () => {
    setEditingCustomer(null);
    setFirstName('');
    setLastName('');
    setMobilePhone('');
    setEmail('');
    setTcNo('');
    setSelectedTypes(['ALICI']);
    setNotes('');
    resetDemand(null);
    setErrors({});
    setDuplicateTarget(null);
    setConfirmDelete(false);
    setModalOpen(true);
  };

  const openEditCustomer = (c: CustomerRecord) => {
    setEditingCustomer(c);
    setFirstName(c.first_name);
    setLastName(c.last_name);
    setMobilePhone(c.mobile_phone);
    setEmail(c.email || '');
    setTcNo(c.tc_identity_no || '');
    const types =
      c.customer_types && c.customer_types.length > 0
        ? c.customer_types
        : [c.customer_type];
    setSelectedTypes(types);
    setNotes(c.notes || '');
    resetDemand(c.demand);
    setErrors({});
    setDuplicateTarget(null);
    setConfirmDelete(false);
    setModalOpen(true);
  };

  const isSeekerSelected = selectedTypes.some(
    (t) => t === 'ALICI' || t === 'KIRACI',
  );
  const isOwnerSelected = selectedTypes.some(
    (t) => t === 'SATICI' || t === 'KIRALAYAN',
  );

  const handleSaveCustomer = async () => {
    setErrors({});
    setDuplicateTarget(null);

    const demandPayload: CustomerDemand | null = isSeekerSelected
      ? {
          property_type: demandPropType || null,
          min_budget: demandMinBudget ? Number(demandMinBudget) : null,
          max_budget: demandMaxBudget ? Number(demandMaxBudget) : null,
          city: demandCity.trim() || null,
          district: demandDistrict.trim() || null,
          room_count: demandRoomCount || null,
          extra_notes: demandExtraNotes.trim() || null,
        }
      : null;

    if (
      demandPayload?.min_budget &&
      demandPayload?.max_budget &&
      demandPayload.min_budget > demandPayload.max_budget
    ) {
      setErrors({
        demand_budget: 'Minimum bütçe maksimum bütçeden büyük olamaz.',
      });
      return;
    }

    const payload = {
      agency_id: agencyId,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      mobile_phone: mobilePhone.trim(),
      email: email.trim(),
      tc_identity_no: tcNo.trim(),
      customer_type: selectedTypes[0] ?? 'ALICI',
      customer_types: selectedTypes,
      demand: demandPayload,
      notes: notes.trim(),
    };

    const parsed = customerSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(zodErrorsToMap(parsed.error));
      return;
    }

    setSaving(true);
    try {
      if (editingCustomer) {
        const res = await updateCustomer(editingCustomer.id, payload);
        onNotify(res.message);
      } else {
        const res = await createCustomer(payload);
        onNotify(res.message);
      }
      setModalOpen(false);
      await loadCustomers();
    } catch (err) {
      if (err instanceof ApiError) {
        if (Object.keys(err.fieldErrors).length > 0) {
          setErrors(err.fieldErrors);
        }
        const raw = err.rawDetail;
        if (raw?.existing_customer_id) {
          setDuplicateTarget({
            id: Number(raw.existing_customer_id),
            name: String(raw.existing_customer_name || 'Mevcut Müşteri'),
          });
        }
        onNotify(err.message);
      } else {
        onNotify(
          err instanceof Error ? err.message : 'Müşteri kaydedilemedi.',
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustomer = async () => {
    if (!editingCustomer) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    try {
      const res = await deleteCustomer(editingCustomer.id);
      onNotify(res.message);
      setModalOpen(false);
      await loadCustomers();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Müşteri kaydı silinemedi.',
      );
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return {
    modalOpen,
    setModalOpen,
    editingCustomer,
    firstName,
    setFirstName,
    lastName,
    setLastName,
    mobilePhone,
    setMobilePhone,
    email,
    setEmail,
    tcNo,
    setTcNo,
    selectedTypes,
    toggleType,
    notes,
    setNotes,
    demandPropType,
    setDemandPropType,
    demandMinBudget,
    setDemandMinBudget,
    demandMaxBudget,
    setDemandMaxBudget,
    demandCity,
    setDemandCity,
    demandDistrict,
    setDemandDistrict,
    demandRoomCount,
    setDemandRoomCount,
    demandExtraNotes,
    setDemandExtraNotes,
    errors,
    duplicateTarget,
    confirmDelete,
    saving,
    deleting,
    isSeekerSelected,
    isOwnerSelected,
    openNewCustomer,
    openEditCustomer,
    handleSaveCustomer,
    handleDeleteCustomer,
  };
}
