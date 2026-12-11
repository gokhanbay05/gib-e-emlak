import type maplibregl from 'maplibre-gl';
import type { ListingType } from '../../types';

export const ALL_SELECTABLE_FEATURES = [
  'Çelik Kapı',
  'Ankastre Mutfak',
  'Ebeveyn Banyosu',
  'Balkon',
  'Görüntülü Diafon',
  'Fiber İnternet',
  'Parke & Seramik Zemin',
  'Vestiyer',
  'Açık & Kapalı Otopark',
  '7/24 Güvenlik & Kamera',
  'Asansör',
  'Isı Yalıtımı (Mantolama)',
  'Çocuk Oyun Alanı',
  'Jeneratör & Hidrofor',
  'Açık / Kapalı Yüzme Havuzu',
  'Akıllı Ev Sistemi',
];

export function maskTcIdentity(
  tc?: string | null,
  masked?: string | null,
): string {
  if (masked && masked.trim()) return masked;
  const cleaned = (tc || '').replace(/\D/g, '');
  if (cleaned.length >= 6) {
    return `${cleaned.slice(0, 3)}*****${cleaned.slice(-3)}`;
  }
  return cleaned ? '***' : '-';
}

export const CITY_DEFAULT_COORDS: Record<string, { lat: number; lng: number }> = {
  Ankara: { lat: 39.9208, lng: 32.8541 },
  İstanbul: { lat: 41.0082, lng: 28.9784 },
  İzmir: { lat: 38.4237, lng: 27.1428 },
  Antalya: { lat: 36.8841, lng: 30.7056 },
  Bursa: { lat: 40.1885, lng: 29.061 },
};

export const LOCATION_MAP_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    'osm-tiles': {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles-layer',
      type: 'raster',
      source: 'osm-tiles',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

export function getAllowedStatusOptions(lt: ListingType) {
  return [
    { value: 'TASLAK', label: 'Taslak' },
    { value: 'AKTIF', label: 'Aktif (Yayında)' },
    ...(lt === 'SATILIK'
      ? [{ value: 'SATILDI', label: 'Satıldı' }]
      : [{ value: 'KIRALANDI', label: 'Kiralandı' }]),
    { value: 'PASIF', label: 'Pasif' },
  ];
}
