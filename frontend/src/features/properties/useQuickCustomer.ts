import { useState, type Dispatch, type SetStateAction } from 'react';
import { ApiError } from '../../api/client';
import { createCustomer } from '../../api/customers';
import type { CustomerRecord, ListingType } from '../../types';
import { quickCustomerSchema, zodErrorsToMap } from '../../utils/validation';

export function useQuickCustomer(
  agencyId: number,
  listingType: ListingType,
  setCustomers: Dispatch<SetStateAction<CustomerRecord[]>>,
  onCreatedOwner: (ownerId: number, ownerTc: string) => void,
  onNotify: (msg: string) => void,
) {
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [qcFirstName, setQcFirstName] = useState('');
  const [qcLastName, setQcLastName] = useState('');
  const [qcPhone, setQcPhone] = useState('');
  const [qcTc, setQcTc] = useState('');
  const [qcEmail, setQcEmail] = useState('');
  const [qcErrors, setQcErrors] = useState<Record<string, string>>({});
  const [qcSaving, setQcSaving] = useState(false);

  const openQuickCustomer = () => {
    setQcErrors({});
    setQuickCustOpen(true);
  };

  const handleQuickCreateCustomer = async () => {
    setQcErrors({});
    const customerType = listingType === 'KIRALIK' ? 'KIRALAYAN' : 'SATICI';
    const payload = {
      agency_id: agencyId,
      first_name: qcFirstName.trim(),
      last_name: qcLastName.trim(),
      mobile_phone: qcPhone.trim(),
      email: qcEmail.trim(),
      tc_identity_no: qcTc.trim(),
      customer_type: customerType as 'SATICI' | 'KIRALAYAN',
      customer_types: [customerType as 'SATICI' | 'KIRALAYAN'],
    };
    const parsed = quickCustomerSchema.safeParse(payload);
    if (!parsed.success) {
      setQcErrors(zodErrorsToMap(parsed.error));
      return;
    }
    setQcSaving(true);
    try {
      const res = await createCustomer(payload);
      setCustomers((prev) => [res.customer, ...prev]);
      onCreatedOwner(res.customer.id, res.customer.tc_identity_no || qcTc.trim());
      setQuickCustOpen(false);
      setQcFirstName('');
      setQcLastName('');
      setQcPhone('');
      setQcTc('');
      setQcEmail('');
      onNotify(
        `Mülk sahibi '${res.customer.full_name}' eklendi ve otomatik seçildi.`,
      );
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        setQcErrors(err.fieldErrors);
      }
      onNotify(
        err instanceof Error ? err.message : 'Hızlı müşteri eklenemedi.',
      );
    } finally {
      setQcSaving(false);
    }
  };

  return {
    quickCustOpen,
    setQuickCustOpen,
    qcFirstName,
    setQcFirstName,
    qcLastName,
    setQcLastName,
    qcPhone,
    setQcPhone,
    qcTc,
    setQcTc,
    qcEmail,
    setQcEmail,
    qcErrors,
    qcSaving,
    openQuickCustomer,
    handleQuickCreateCustomer,
  };
}
