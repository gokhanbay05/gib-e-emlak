import { getStoredAuthToken } from '../api/client';

export function buildPropertyPrintSheetUrl(
  propertyId: number,
  customerId?: number | null,
  autoPrint = true,
): string {
  const qs = new URLSearchParams();
  if (customerId !== undefined && customerId !== null) {
    qs.set('customer_id', String(customerId));
  }
  qs.set('auto_print', autoPrint ? '1' : '0');
  return `/api/properties/${propertyId}/print-sheet?${qs.toString()}`;
}

export function buildBulkPropertyPrintSheetUrl(
  propertyIds: number[],
  autoPrint = true,
): string {
  const qs = new URLSearchParams();
  qs.set('ids', propertyIds.join(','));
  qs.set('auto_print', autoPrint ? '1' : '0');
  return `/api/properties/bulk-print-sheet?${qs.toString()}`;
}

export async function openAuthenticatedPrintSheet(url: string): Promise<void> {
  const win = window.open('', '_blank');
  if (!win) {
    throw new Error(
      'Yazdırma penceresi açılamadı. Lütfen tarayıcı popup engelleyicisini kapatıp tekrar deneyin.',
    );
  }

  const token = getStoredAuthToken();
  let res: Response;
  try {
    res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    win.close();
    throw new Error(
      'Bilgi fişi yüklenirken sunucuya bağlanılamadı. Lütfen tekrar deneyin.',
    );
  }

  if (!res.ok) {
    win.close();
    let detailMsg = 'Bilgi fişi oluşturulamadı.';
    try {
      const payload = (await res.json()) as {
        detail?: string | { message?: string };
      };
      if (typeof payload?.detail === 'string') {
        detailMsg = payload.detail;
      } else if (
        payload?.detail &&
        typeof payload.detail === 'object' &&
        payload.detail.message
      ) {
        detailMsg = String(payload.detail.message);
      }
    } catch {
      // ignore json parse errors
    }
    throw new Error(detailMsg);
  }

  const html = await res.text();
  win.document.open();
  win.document.write(html);
  win.document.close();
}
