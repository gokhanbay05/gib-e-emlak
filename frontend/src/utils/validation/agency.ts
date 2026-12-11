import { z } from 'zod';
import { extractDigits } from '../formatters';

export const agencyProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'İşletme adı en az 3 karakter olmalıdır.')
    .max(100, 'İşletme adı en fazla 100 karakter olabilir.'),
  authorized_person: z
    .string()
    .trim()
    .min(3, 'Yetkili kişi adı soyadı en az 3 karakter olmalıdır.')
    .max(100, 'Yetkili kişi adı soyadı en fazla 100 karakter olabilir.'),
  city: z.string().trim().min(1, 'Lütfen il seçiniz.'),
  district: z.string().trim().min(1, 'Lütfen ilçe seçiniz.'),
  neighborhood: z.string().trim().min(1, 'Lütfen mahalle seçiniz.'),
  address: z
    .string()
    .trim()
    .min(5, 'Açık adres detayı en az 5 karakter olmalıdır.')
    .max(300, 'Açık adres detayı en fazla 300 karakter olabilir.'),
  description: z
    .string()
    .trim()
    .max(500, 'Kurumsal tanıtım metni en fazla 500 karakter olabilir.')
    .optional(),
  phone: z.string().refine((v) => {
    const d = extractDigits(v);
    return d.length === 11 && d.startsWith('0');
  }, 'Geçerli bir ofis sabit telefonu giriniz (Örn: 0 (312) 468 10 20).'),
  mobile_phone: z
    .string()
    .optional()
    .refine(
      (v) => {
        if (!v || !v.trim()) return true;
        const d = extractDigits(v);
        return d.length === 11 && d.startsWith('05');
      },
      'Geçerli bir cep telefonu giriniz (Örn: 0 (532) 411 22 33).',
    ),
  fax: z
    .string()
    .optional()
    .refine(
      (v) => {
        if (!v || !v.trim()) return true;
        const d = extractDigits(v);
        return d.length === 11 && d.startsWith('0');
      },
      'Fax numarası 11 haneli olmalıdır (Örn: 0 (312) 468 10 21).',
    ),
  tax_number: z
    .string()
    .optional()
    .refine(
      (v) => {
        if (!v || !v.trim()) return true;
        const d = extractDigits(v);
        return d.length === 10 || d.length === 11;
      },
      'Vergi Kimlik Numarası 10 haneli (şahıs işletmesi için 11 haneli) olmalıdır.',
    ),
});
