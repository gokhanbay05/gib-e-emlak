/**
 * Merkezi HTTP istemcisi ve global API hata sınıfı.
 * Tüm servisler aynı hata ayrıştırma ve JWT Bearer yetkilendirme yapısını kullanır.
 */

export const AUTH_TOKEN_STORAGE_KEY = 'gib_emlak_token_v3';

export function getStoredAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null | undefined): void {
  try {
    if (token && token.trim()) {
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token.trim());
    } else {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function clearStoredAuthToken(): void {
  try {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export class ApiError extends Error {
  public readonly fieldErrors: Record<string, string>;
  public readonly status: number;
  public readonly rawDetail?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    fieldErrors: Record<string, string> = {},
    rawDetail?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.rawDetail = rawDetail;
  }
}

const REQUEST_TIMEOUT_MS = 15000;

export async function apiRequest<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const token = getStoredAuthToken();
  const headers = new Headers(options?.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      signal: options?.signal ?? controller.signal,
    });
  } catch (err) {
    window.clearTimeout(timeoutId);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(
        'Sunucu yanıt vermedi (15 sn zaman aşımı). Lütfen bağlantınızı kontrol edip tekrar deneyin.',
        408,
      );
    }
    throw new ApiError(
      'Sunucuya bağlanılamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.',
      0,
    );
  } finally {
    window.clearTimeout(timeoutId);
  }

  const payload = (await response.json().catch(() => null)) as unknown;

  if (!response.ok) {
    let message = 'İşlem sırasında beklenmeyen bir sunucu hatası oluştu.';
    let fieldErrors: Record<string, string> = {};
    let rawDetail: Record<string, unknown> | undefined;

    if (payload && typeof payload === 'object' && 'detail' in payload) {
      const detail = (payload as { detail: unknown }).detail;
      if (typeof detail === 'string') {
        message = detail;
      } else if (detail && typeof detail === 'object') {
        const obj = detail as Record<string, unknown> & {
          message?: string;
          field_errors?: Record<string, string>;
        };
        rawDetail = obj;
        if (obj.message) message = String(obj.message);
        if (obj.field_errors) fieldErrors = obj.field_errors;
      }
    }

    if (response.status === 401 && token && !url.includes('/api/auth/login')) {
      clearStoredAuthToken();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('gib-auth-expired'));
      }
    }

    throw new ApiError(message, response.status, fieldErrors, rawDetail);
  }

  return payload as T;
}
