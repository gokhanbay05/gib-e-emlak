import { z } from 'zod';
import { isValidTcIdentityNo } from './common';

export const propertySchema = z
  .object({
    owner_customer_id: z
      .number()
      .int()
      .positive(
        'Sahipsiz gayrimenkul kaydedilemez. Lütfen geçerli bir mülk sahibi seçiniz.',
      ),
    owner_tc_identity_no: z.string().optional().default(''),
    title: z
      .string()
      .trim()
      .min(5, 'İlan başlığı en az 5 karakter olmalıdır.')
      .max(100, 'İlan başlığı en fazla 100 karakter olabilir.'),
    listing_type: z.enum(['SATILIK', 'KIRALIK'], {
      message: 'Lütfen işlem türü seçiniz.',
    }),
    property_type: z.enum(['DAIRE', 'MUSTAKIL', 'VILLA', 'ISYERI', 'ARSA'], {
      message: 'Lütfen emlak türü seçiniz.',
    }),
    price: z
      .number()
      .positive("İlan fiyatı 0 TL'den büyük olmalıdır."),
    gross_sqm: z
      .number()
      .int()
      .positive("Brüt m² 0'dan büyük olmalıdır."),
    net_sqm: z
      .number()
      .int()
      .positive("Net m² 0'dan büyük olmalıdır."),
    room_count: z.enum(['1+0', '1+1', '2+1', '3+1', '4+1', '5+1'], {
      message: 'Lütfen oda sayısı seçiniz.',
    }),
    floor_number: z.number().int('Bulunduğu kat tam sayı olmalıdır.'),
    building_floors: z
      .number()
      .int('Bina toplam kat sayısı tam sayı olmalıdır.')
      .min(0, 'Bina toplam kat sayısı negatif olamaz.'),
    heating_type: z.enum(
      ['DOGALGAZ_KOMBI', 'MERKEZI', 'YERDEN_ISITMA', 'KLIMA', 'SOBA'],
      { message: 'Lütfen ısınma türü seçiniz.' },
    ),
    city: z.string().trim().min(1, 'Lütfen il seçiniz.'),
    district: z.string().trim().min(1, 'Lütfen ilçe seçiniz.'),
    neighborhood: z.string().trim().min(1, 'Lütfen mahalle seçiniz.'),
    address_detail: z
      .string()
      .trim()
      .min(5, 'Açık adres detayı en az 5 karakter olmalıdır.')
      .max(300, 'Açık adres detayı en fazla 300 karakter olabilir.'),
    agent_description: z
      .string()
      .trim()
      .min(10, 'Emlakçı özel tasviri en az 10 karakter olmalıdır.')
      .max(2000, 'Emlakçı özel tasviri en fazla 2000 karakter olabilir.'),
    status: z.enum(['TASLAK', 'AKTIF', 'SATILDI', 'KIRALANDI', 'PASIF']),
    images: z.array(z.string()).optional(),
  })
  .superRefine((data, ctx) => {
    const isDraft = data.status === 'TASLAK';
    if (!isDraft && !isValidTcIdentityNo(data.owner_tc_identity_no || '')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['owner_tc_identity_no'],
        message:
          'Mülk sahibinin geçerli 11 haneli T.C. Kimlik Numarası doğrulanmadan ilan yayına alınamaz (Taslak olarak kaydedebilirsiniz).',
      });
    }
    if (!isDraft && data.title.trim().length < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['title'],
        message: 'Yayındaki ilan başlığı en az 10 karakter olmalıdır.',
      });
    }
    if (!isDraft && data.agent_description.trim().length < 50) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['agent_description'],
        message: 'Emlakçı özel tasviri en az 50 karakter olmalıdır.',
      });
    }
    const imgCount = data.images?.length ?? 0;
    if (!isDraft && imgCount < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['images'],
        message: 'İlanı yayına almak için en az 1 fotoğraf yüklenmelidir.',
      });
    }
    if (imgCount > 20) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['images'],
        message: 'Bir ilana en fazla 20 fotoğraf yüklenebilir.',
      });
    }
    if (data.listing_type === 'SATILIK' && data.status === 'KIRALANDI') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['status'],
        message: "Satılık ilan 'Kiralandı' durumuna alınamaz.",
      });
    }
    if (data.listing_type === 'KIRALIK' && data.status === 'SATILDI') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['status'],
        message: "Kiralık ilan 'Satıldı' durumuna alınamaz.",
      });
    }
    if (data.net_sqm > data.gross_sqm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['net_sqm'],
        message: 'Net m² değeri brüt m² değerinden büyük olamaz.',
      });
    }
    if (data.property_type !== 'ARSA' && data.building_floors < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['building_floors'],
        message: 'Bina toplam kat sayısı en az 1 olmalıdır.',
      });
    }
    if (data.property_type === 'ARSA' && data.floor_number < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['floor_number'],
        message: 'Arsa için kat bilgisi 0 olmalıdır.',
      });
    }
    if (data.floor_number > data.building_floors) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['floor_number'],
        message: 'Bulunduğu kat bina toplam kat sayısından büyük olamaz.',
      });
    }
  });
