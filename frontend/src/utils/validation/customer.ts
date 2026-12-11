import { z } from 'zod';
import { extractDigits } from '../formatters';
import {
  DIGIT_REGEX,
  EMAIL_SIMPLE_REGEX,
  isValidTcIdentityNo,
} from './common';

export const customerSchema = z
  .object({
    first_name: z
      .string()
      .trim()
      .min(2, 'Ad alanı en az 2 karakter olmalıdır.')
      .max(50, 'Ad alanı en fazla 50 karakter olabilir.')
      .refine((v) => !DIGIT_REGEX.test(v), 'Ad alanı rakam içeremez.'),
    last_name: z
      .string()
      .trim()
      .min(2, 'Soyad alanı en az 2 karakter olmalıdır.')
      .max(50, 'Soyad alanı en fazla 50 karakter olabilir.')
      .refine((v) => !DIGIT_REGEX.test(v), 'Soyad alanı rakam içeremez.'),
    mobile_phone: z.string().refine((v) => {
      const d = extractDigits(v);
      return d.length === 11 && d.startsWith('05');
    }, 'Geçerli bir cep telefonu giriniz (Örn: 0 (532) 123 45 67).'),
    home_phone: z
      .string()
      .optional()
      .refine(
        (v) => {
          if (!v || !v.trim()) return true;
          const d = extractDigits(v);
          return d.length === 11 && d.startsWith('0');
        },
        'Geçerli bir ev telefonu giriniz (Örn: 0 (312) 426 11 22).',
      ),
    email: z
      .string()
      .optional()
      .refine(
        (v) => {
          if (!v || !v.trim()) return true;
          return EMAIL_SIMPLE_REGEX.test(v.trim());
        },
        'Lütfen geçerli bir e-posta adresi giriniz.',
      ),
    tc_identity_no: z
      .string()
      .optional()
      .refine(
        (v) => {
          if (!v || !v.trim()) return true;
          return isValidTcIdentityNo(v);
        },
        'Geçerli bir 11 haneli T.C. Kimlik Numarası giriniz.',
      ),
    customer_type: z
      .string()
      .trim()
      .refine(
        (v) => ['ALICI', 'SATICI', 'KIRALAYAN', 'KIRACI'].includes(v),
        'Lütfen müşteri tipini seçiniz.',
      ),
    customer_types: z
      .array(z.enum(['ALICI', 'SATICI', 'KIRALAYAN', 'KIRACI']))
      .min(1, 'En az bir müşteri tipi seçilmelidir.')
      .optional(),
    notes: z
      .string()
      .max(500, 'Danışman notu en fazla 500 karakter olabilir.')
      .optional(),
  })
  .superRefine((data, ctx) => {
    const types =
      data.customer_types && data.customer_types.length > 0
        ? data.customer_types
        : [data.customer_type];
    const needsTc = types.some((t) => t === 'SATICI' || t === 'KIRALAYAN');
    if (needsTc && (!data.tc_identity_no || !data.tc_identity_no.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['tc_identity_no'],
        message:
          'Satıcı ve Kiralık Mülk Sahibi için 11 haneli T.C. Kimlik Numarası zorunludur.',
      });
    }
  });

export const quickCustomerSchema = z.object({
  first_name: z
    .string()
    .trim()
    .min(2, 'Ad alanı en az 2 karakter olmalıdır.')
    .refine((v) => !DIGIT_REGEX.test(v), 'Ad alanı rakam içeremez.'),
  last_name: z
    .string()
    .trim()
    .min(2, 'Soyad alanı en az 2 karakter olmalıdır.')
    .refine((v) => !DIGIT_REGEX.test(v), 'Soyad alanı rakam içeremez.'),
  mobile_phone: z.string().refine((v) => {
    const d = extractDigits(v);
    return d.length === 11 && d.startsWith('05');
  }, 'Geçerli bir cep telefonu giriniz (Örn: 0 (532) 123 45 67).'),
  home_phone: z
    .string()
    .optional()
    .refine(
      (v) => {
        if (!v || !v.trim()) return true;
        const d = extractDigits(v);
        return d.length === 11 && d.startsWith('0');
      },
      'Ev telefonu 11 haneli olmalıdır (Örn: 0 (312) 426 11 22).',
    ),
  email: z
    .string()
    .optional()
    .refine(
      (v) => {
        if (!v || !v.trim()) return true;
        return EMAIL_SIMPLE_REGEX.test(v.trim());
      },
      'Lütfen geçerli bir e-posta adresi giriniz.',
    ),
  tc_identity_no: z
    .string()
    .refine(
      isValidTcIdentityNo,
      'Geçerli bir 11 haneli T.C. Kimlik Numarası giriniz.',
    ),
  customer_type: z.enum(['ALICI', 'SATICI', 'KIRALAYAN', 'KIRACI'], {
    message: 'Lütfen müşteri tipini seçiniz.',
  }),
  notes: z.string().optional(),
});
