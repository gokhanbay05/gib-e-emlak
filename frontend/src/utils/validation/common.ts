import { z } from 'zod';

export const LETTER_REGEX = /[A-Za-zÇĞİÖŞÜçğıöşü]/;
export const DIGIT_REGEX = /\d/;
export const SYMBOL_REGEX = /[^A-Za-z0-9ÇĞİÖŞÜçğıöşü\s]/;
export const EMAIL_SIMPLE_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * BR-04: 11 haneli T.C. Kimlik Numarası doğrulayıcısı.
 * Kurallar: 11 rakam, 0 ile başlayamaz, çift rakamla biter, tüm haneler aynı olamaz.
 */
export function isValidTcIdentityNo(raw: string): boolean {
  const cleaned = raw.replace(/\s+/g, '');
  if (!/^\d{11}$/.test(cleaned)) return false;
  if (cleaned[0] === '0') return false;
  if (Number(cleaned[10]) % 2 !== 0) return false;
  if (new Set(cleaned.split('')).size <= 1) return false;
  return true;
}

export function zodErrorsToMap(error: z.ZodError): Record<string, string> {
  const map: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'general');
    if (!map[key]) {
      map[key] = issue.message;
    }
  }
  return map;
}
