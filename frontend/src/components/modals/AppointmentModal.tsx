import { useEffect, useMemo, useState } from 'react';
import {
  createAppointment,
  fetchCalendarOverview,
} from '../../api/appointments';
import { verifyTcIdentity } from '../../api/engagement';
import { getPropertyAdvisor } from '../../lib/advisors';
import { getIstanbulWeekdayShort, toIstanbulDateKey } from '../../lib/utils';
import type {
  AppointmentPurpose,
  AppointmentType,
  BlockedSlotRecord,
  CalendarAppointmentRecord,
  PropertyRecord,
  UserSession,
} from '../../types';
import { isValidTcIdentityNo } from '../../utils/validation';
import { Button, Modal } from '../core';
import { AppointmentVisitorFields } from './AppointmentVisitorFields';
import { SlotPickerGrid } from './SlotPickerGrid';
import {
  computeOccupiedHours,
  computePastHours,
  generateTimeSlots,
  type WorkingHoursConfig,
} from './slotAvailability';

export interface AppointmentModalProps {
  property: PropertyRecord | null;
  session: UserSession;
  onClose: () => void;
  onBooked: (msg: string) => void;
  onRequireAuth: () => void;
}

/**
 * Madde 8 & 9: Seçilen ilanın sorumlu danışmanının o günkü aktif randevularını,
 * kapalı saatlerini ve ofis çalışma günlerini +03:00 (Europe/Istanbul) olarak sorgulayan Randevu Modalı.
 */
export function AppointmentModal({
  property,
  session,
  onClose,
  onBooked,
  onRequireAuth,
}: AppointmentModalProps) {
  const todayIso = toIstanbulDateKey(new Date().toISOString());
  const tomorrowIso = toIstanbulDateKey(
    new Date(Date.now() + 86400000).toISOString(),
  );

  const [date, setDate] = useState(tomorrowIso);
  const [slot, setSlot] = useState('10:00');
  const [appointmentType, setAppointmentType] =
    useState<AppointmentType>('FIZIKI');
  const [purpose, setPurpose] = useState<AppointmentPurpose>('ILAN_GOSTERIMI');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [tcIdentityNo, setTcIdentityNo] = useState('');
  const [tcVerified, setTcVerified] = useState(false);
  const [tcChecking, setTcChecking] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [existingAppts, setExistingAppts] = useState<
    CalendarAppointmentRecord[]
  >([]);
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlotRecord[]>([]);
  const [workingHours, setWorkingHours] = useState<WorkingHoursConfig>({
    start_hour: 9,
    end_hour: 18,
    working_days: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'],
  });

  const advisor = useMemo(
    () => (property ? getPropertyAdvisor(property) : null),
    [property],
  );

  useEffect(() => {
    if (session.role !== 'VISITOR') {
      setCustomerName(session.full_name || '');
      setCustomerPhone(session.phone || '');
    }
  }, [session, property]);

  useEffect(() => {
    if (!property) return;
    setError(null);
    void fetchCalendarOverview({
      agency_id: property.agency_id || 1,
      advisor_name: advisor?.full_name,
    })
      .then((res) => {
        setExistingAppts(res.appointments);
        setBlockedSlots(res.blocked_slots);
        if (res.working_hours) {
          setWorkingHours({
            start_hour: res.working_hours.start_hour,
            end_hour: res.working_hours.end_hour,
            working_days: res.working_hours.working_days ?? [
              'Pzt',
              'Sal',
              'Çar',
              'Per',
              'Cum',
              'Cmt',
            ],
          });
        }
      })
      .catch(() => {});
  }, [property, advisor?.full_name]);

  const timeSlots = useMemo(
    () => generateTimeSlots(workingHours.start_hour, workingHours.end_hour),
    [workingHours.start_hour, workingHours.end_hour],
  );

  const selectedWeekday = useMemo(() => getIstanbulWeekdayShort(date), [date]);
  const isWorkingDay = workingHours.working_days.includes(selectedWeekday);

  const occupiedHours = useMemo(
    () =>
      computeOccupiedHours(date, existingAppts, blockedSlots, workingHours),
    [existingAppts, blockedSlots, date, workingHours],
  );

  const pastHours = useMemo(
    () => computePastHours(date, todayIso, timeSlots),
    [date, todayIso, timeSlots],
  );

  const disabledHours = useMemo(() => {
    const merged = new Set<string>(occupiedHours);
    for (const s of pastHours) merged.add(s);
    return merged;
  }, [occupiedHours, pastHours]);

  // Seçili saat dolu, geçmiş veya aralık dışındaysa ilk müsait saati otomatik seç
  useEffect(() => {
    if (!timeSlots.includes(slot) || disabledHours.has(slot)) {
      const firstFree = timeSlots.find((s) => !disabledHours.has(s));
      if (firstFree) setSlot(firstFree);
    }
  }, [disabledHours, slot, timeSlots]);

  if (!property) return null;

  const handleSubmit = async () => {
    if (session.role === 'VISITOR') {
      onClose();
      onRequireAuth();
      return;
    }
    if (!isWorkingDay) {
      setError(
        `Seçili gün (${selectedWeekday}) ofisin çalışma günleri dışındadır.`,
      );
      return;
    }
    const nameClean = (customerName || session.full_name).trim();
    const phoneClean = (customerPhone || session.phone).trim();
    if (!nameClean || !phoneClean) {
      setError('Lütfen ad soyad ve telefon numarası giriniz.');
      return;
    }
    if (!isValidTcIdentityNo(tcIdentityNo)) {
      setError(
        'Güvenlik ve sahtecilik önleme gereği geçerli 11 haneli T.C. Kimlik Numarası girmeniz zorunludur.',
      );
      return;
    }
    if (pastHours.has(slot)) {
      setError(
        'Seçtiğiniz saat dilimi geçmiştedir. Lütfen ileri bir saat seçiniz.',
      );
      return;
    }
    if (occupiedHours.has(slot)) {
      setError('Seçtiğiniz saat dilimi dolu. Lütfen müsait bir saat seçiniz.');
      return;
    }

    const startHour = Number(slot.split(':')[0]);
    const endSlot = `${String(startHour + 1).padStart(2, '0')}:00`;
    const startIso = `${date}T${slot}:00+03:00`;
    const endIso = `${date}T${endSlot}:00+03:00`;

    setSubmitting(true);
    setError(null);
    try {
      const res = await createAppointment({
        agency_id: property.agency_id || 1,
        property_id: property.id,
        user_id: session.id,
        advisor_name: advisor?.full_name,
        customer_name: nameClean,
        customer_phone: phoneClean,
        tc_identity_no: tcIdentityNo.trim(),
        appointment_type: appointmentType,
        purpose,
        start_time: startIso,
        end_time: endIso,
        meeting_notes:
          notes.trim() || `${property.title} için yerinde gösterim talebi.`,
      });
      onBooked(res.message);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Randevu oluşturulamadı.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(property)}
      onClose={onClose}
      title="Yerinde Gösterim Randevusu Oluştur"
      size="sm"
      footer={
        <>
          <Button variant="outline" pill onClick={onClose}>
            Vazgeç
          </Button>
          <Button
            variant="primary"
            pill
            disabled={submitting}
            onClick={() => void handleSubmit()}
          >
            {submitting ? 'Gönderiliyor...' : 'Randevu Talebi Gönder'}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '12px',
            backgroundColor: 'var(--color-bg-surface-alt)',
            fontSize: '13px',
          }}
        >
          <div style={{ fontWeight: 700 }}>{property.title}</div>
          <div style={{ color: 'var(--color-text-muted)', marginTop: '2px' }}>
            {property.district} / {property.city} •{' '}
            {property.agency?.name ?? 'Başkent Vizyon Gayrimenkul'}
            {advisor ? ` • Danışman: ${advisor.full_name}` : ''}
          </div>
        </div>

        <SlotPickerGrid
          date={date}
          todayIso={todayIso}
          slot={slot}
          timeSlots={timeSlots}
          pastHours={pastHours}
          occupiedHours={occupiedHours}
          isWorkingDay={isWorkingDay}
          selectedWeekday={selectedWeekday}
          workingDays={workingHours.working_days}
          onDateChange={setDate}
          onSlotChange={setSlot}
        />

        <AppointmentVisitorFields
          appointmentType={appointmentType}
          purpose={purpose}
          customerName={customerName}
          customerPhone={customerPhone}
          tcIdentityNo={tcIdentityNo}
          tcVerified={tcVerified}
          tcChecking={tcChecking}
          notes={notes}
          onAppointmentTypeChange={setAppointmentType}
          onPurposeChange={setPurpose}
          onCustomerNameChange={setCustomerName}
          onCustomerPhoneChange={setCustomerPhone}
          onTcIdentityChange={(val) => {
            setTcIdentityNo(val);
            setTcVerified(false);
          }}
          onVerifyTc={async () => {
            setTcChecking(true);
            setError(null);
            try {
              const res = await verifyTcIdentity(tcIdentityNo);
              if (res.is_valid) setTcVerified(true);
              else setError(res.message);
            } catch {
              setError('Kimlik doğrulanamadı.');
            } finally {
              setTcChecking(false);
            }
          }}
          onNotesChange={setNotes}
        />

        {error && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              backgroundColor: 'var(--color-danger-bg)',
              color: 'var(--color-danger-text)',
              fontSize: '12.5px',
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}

export default AppointmentModal;
