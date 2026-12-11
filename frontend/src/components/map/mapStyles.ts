import type { StyleSpecification } from 'maplibre-gl';
import type { PropertyRecord } from '../../types';

export type MapStyleMode = 'streets' | 'hybrid';

export const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Ankara: { lat: 39.9208, lng: 32.8541 },
  İstanbul: { lat: 41.0082, lng: 28.9784 },
  İzmir: { lat: 38.4237, lng: 27.1428 },
  Antalya: { lat: 36.8841, lng: 30.7056 },
};

export function getPropertyCoords(p: PropertyRecord): { lat: number; lng: number } {
  if (
    typeof p.latitude === 'number' &&
    typeof p.longitude === 'number' &&
    !Number.isNaN(p.latitude) &&
    !Number.isNaN(p.longitude)
  ) {
    return { lat: p.latitude, lng: p.longitude };
  }
  const base = CITY_COORDS[p.city] ?? CITY_COORDS.Ankara;
  const offsetLat = (((p.id * 17) % 100) - 50) * 0.0018;
  const offsetLng = (((p.id * 31) % 100) - 50) * 0.0022;
  return { lat: base.lat + offsetLat, lng: base.lng + offsetLng };
}

// API Key varsa GeoSocial'daki gibi MapTiler vektör stili kullanılır; yoksa anahtarsız OpenStreetMap raster stili yüklenir
export const MAPTILER_KEY = (
  import.meta as unknown as { env?: Record<string, string | undefined> }
).env?.VITE_MAPTILER_KEY?.trim();

export const FALLBACK_RASTER_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    'osm-standard': {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-standard-layer',
      type: 'raster',
      source: 'osm-standard',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

export const FALLBACK_SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    'esri-satellite': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: '© Esri, Maxar, Earthstar Geographics',
    },
  },
  layers: [
    {
      id: 'esri-satellite-layer',
      type: 'raster',
      source: 'esri-satellite',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

export function getMapStyleSpec(
  mapStyleMode: MapStyleMode,
  isDarkTheme: boolean,
): string | StyleSpecification {
  if (MAPTILER_KEY) {
    if (mapStyleMode === 'hybrid') {
      return `https://api.maptiler.com/maps/hybrid/style.json?key=${MAPTILER_KEY}`;
    }
    return isDarkTheme
      ? `https://api.maptiler.com/maps/streets-v2-dark/style.json?key=${MAPTILER_KEY}`
      : `https://api.maptiler.com/maps/streets-v2/style.json?key=${MAPTILER_KEY}`;
  }
  return mapStyleMode === 'hybrid'
    ? FALLBACK_SATELLITE_STYLE
    : FALLBACK_RASTER_STYLE;
}
