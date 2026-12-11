import React from 'react';
import {
  Globe,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import type { MapStyleMode } from './mapStyles';

export interface MapStyleControlsProps {
  mapStyleMode: MapStyleMode;
  onChangeStyleMode: (mode: MapStyleMode) => void;
  initialFocusSingle: boolean;
  visibleCount: number;
  onResetView: () => void;
  onOpenMobileFilter?: () => void;
  onExitMap?: () => void;
}

export function MapStyleControls({
  mapStyleMode,
  onChangeStyleMode,
  initialFocusSingle,
  visibleCount,
  onResetView,
  onOpenMobileFilter,
  onExitMap,
}: MapStyleControlsProps) {
  return (
    <>
      {/* Sağ Üst Harita / Uydu Görünüm Anahtarı */}
      <div
        className="map-style-switcher"
        role="group"
        aria-label="Harita görünüm stili"
      >
        <button
          type="button"
          className={cn(
            'map-style-switch-btn',
            mapStyleMode === 'streets' && 'is-active',
          )}
          onClick={() => onChangeStyleMode('streets')}
          title="Detaylı Sokak & Çevre Haritası"
        >
          <MapIcon size={13} />
          <span>Harita</span>
        </button>
        <button
          type="button"
          className={cn(
            'map-style-switch-btn',
            mapStyleMode === 'hybrid' && 'is-active',
          )}
          onClick={() => onChangeStyleMode('hybrid')}
          title="Gerçek Uydu & Karma Görünüm"
        >
          <Globe size={13} />
          <span>Uydu</span>
        </button>
      </div>

      {/* Sol Üst Görünür Bölge Bilgi Hapı */}
      {!initialFocusSingle && (
        <div className="slippy-bounds-pill">
          <MapPin size={15} color="var(--color-primary)" />
          <span>
            Harita alanında <strong>{visibleCount}</strong> gayrimenkul
            görüntüleniyor
          </span>
          <button
            type="button"
            onClick={onResetView}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--color-primary)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontWeight: 700,
              fontSize: '12px',
              padding: '2px 6px',
            }}
            title="Tüm Türkiye Görünümüne Dön"
          >
            <RotateCcw size={13} />
            <span>Sıfırla</span>
          </button>
        </div>
      )}

      {/* Mobilde Alt Orta Hızlı Kontrol Hapı (Detay haritasında da Harita/Uydu anahtarı görünür) */}
      <div
        className="map-mobile-bottom-bar"
        role="group"
        aria-label="Mobil harita kontrolleri"
      >
        <button
          type="button"
          className={cn(
            'map-style-switch-btn',
            mapStyleMode === 'streets' && 'is-active',
          )}
          onClick={() => onChangeStyleMode('streets')}
        >
          <MapIcon size={13} />
          <span>Harita</span>
        </button>
        <button
          type="button"
          className={cn(
            'map-style-switch-btn',
            mapStyleMode === 'hybrid' && 'is-active',
          )}
          onClick={() => onChangeStyleMode('hybrid')}
        >
          <Globe size={13} />
          <span>Uydu</span>
        </button>
        {!initialFocusSingle && onOpenMobileFilter && (
          <button
            type="button"
            className="map-style-switch-btn"
            onClick={onOpenMobileFilter}
          >
            <SlidersHorizontal size={13} />
            <span>Filtre</span>
          </button>
        )}
        {!initialFocusSingle && onExitMap && (
          <button
            type="button"
            className="map-style-switch-btn"
            onClick={onExitMap}
          >
            <LayoutGrid size={13} />
            <span>Liste</span>
          </button>
        )}
      </div>
    </>
  );
}
