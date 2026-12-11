import { z } from 'zod';
import { extractDigits } from '../formatters';
import { DIGIT_REGEX, LETTER_REGEX, SYMBOL_REGEX } from './common';

const commonRegisterFields = {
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
  email: z
    .string()
    .trim()
    .min(1, 'E-posta adresi zorunludur.')
    .email('Lütfen geçerli bir e-posta adresi giriniz.'),
  password: z
    .string()
    .min(8, 'Şifre en az 8 karakter uzunluğunda olmalıdır.')
    .refine((v) => LETTER_REGEX.test(v), 'Şifre en az bir harf içermelidir.')
    .refine((v) => DIGIT_REGEX.test(v), 'Şifre en az bir rakam (0-9) içermelidir.')
    .refine(
      (v) => SYMBOL_REGEX.test(v),
      'Şifre en az bir sembol (!@#$%^&*._- vb.) içermelidir.',
    ),
  phone: z.string().refine((v) => {
    const d = extractDigits(v);
    return d.length === 11 && d.startsWith('05');
  }, 'Geçerli bir cep telefonu giriniz (Örn: 0 (532) 123 45 67).'),
  kvkk_accepted: z
    .boolean()
    .refine(
      (v) => v === true,
      'KVKK Aydınlatma Metni ve Açık Rıza onaylanmalıdır.',
    ),
};

export const registerCustomerSchema = z.object(commonRegisterFields);

export const registerAgentSchema = z.object({
  ...commonRegisterFields,
  ttbs_document_no: z
    .string()
    .trim()
    .refine(
      (v) => /^\d{7}$/.test(v),
      'Yetki Belgesi numarası 7 haneli sayısal olmalıdır (Örn: 0609412).',
    )
    .refine((v) => {
      const code = Number(v.slice(0, 2));
      return code >= 1 && code <= 81;
    }, 'İlk 2 hane geçerli bir Türkiye il plaka kodu (01-81) olmalıdır.'),
  agency_name: z
    .string()
    .trim()
    .min(3, 'Emlak ofisi ismi en az 3 karakter olmalıdır.')
    .max(100, 'Emlak ofisi ismi en fazla 100 karakter olabilir.'),
  office_phone: z.string().refine((v) => {
    const d = extractDigits(v);
    return d.length === 11 && d.startsWith('0');
  }, 'Geçerli bir ofis telefonu giriniz (Örn: 0 (312) 419 88 99).'),
  city: z.string().trim().min(1, 'Lütfen il seçiniz.'),
  district: z.string().trim().min(1, 'Lütfen ilçe seçiniz.'),
  neighborhood: z.string().trim().min(1, 'Lütfen mahalle seçiniz.'),
  address_detail: z
    .string()
    .trim()
    .min(5, 'Açık adres detayı en az 5 karakter olmalıdır.')
    .max(300, 'Açık adres detayı en fazla 300 karakter olabilir.'),
});

export const loginSchema = z.object({
  login_email: z
    .string()
    .trim()
    .min(1, 'E-posta adresi zorunludur.')
    .email('Lütfen geçerli bir e-posta adresi giriniz.'),
  login_password: z.string().min(1, 'Şifre alanı zorunludur.'),
});

export const forgotPasswordSchema = z.object({
  forgot_email: z
    .string()
    .trim()
    .min(1, 'E-posta adresi zorunludur.')
    .email('Lütfen geçerli bir e-posta adresi giriniz.'),
});

export const resetPasswordSchema = z.object({
  code: z
    .string()
    .trim()
    .refine((v) => /^\d{6}$/.test(v), '6 haneli doğrulama kodunu giriniz.'),
  new_password: commonRegisterFields.password,
});
