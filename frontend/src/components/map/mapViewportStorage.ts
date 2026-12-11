import type { MapStyleMode } from './mapStyles';

export const MAP_VIEWPORT_STORAGE_KEY = 'gib_emlak_map_viewport_v1';
export const MAP_STYLE_STORAGE_KEY = 'gib_emlak_map_style_v1';

export interface SavedMapViewport {
  longitude: number;
  latitude: number;
  zoom: number;
}

export function readSavedViewport(): SavedMapViewport | null {
  try {
    const raw = sessionStorage.getItem(MAP_VIEWPORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedMapViewport;
    if (
      typeof parsed.longitude === 'number' &&
      typeof parsed.latitude === 'number' &&
      typeof parsed.zoom === 'number'
    ) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveViewport(viewport: SavedMapViewport): void {
  try {
    sessionStorage.setItem(MAP_VIEWPORT_STORAGE_KEY, JSON.stringify(viewport));
  } catch {
    // ignore
  }
}

export function clearSavedViewport(): void {
  try {
    sessionStorage.removeItem(MAP_VIEWPORT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function readSavedMapStyle(): MapStyleMode {
  const saved = localStorage.getItem(MAP_STYLE_STORAGE_KEY);
  return saved === 'hybrid' ? 'hybrid' : 'streets';
}

export function saveMapStyle(mode: MapStyleMode): void {
  localStorage.setItem(MAP_STYLE_STORAGE_KEY, mode);
}
