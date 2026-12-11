import React, { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  CITY_DEFAULT_COORDS,
  LOCATION_MAP_STYLE,
} from './propertyFormConstants';

export interface LocationPinMapProps {
  latitude: string;
  longitude: string;
  city: string;
  onPick: (lat: number, lng: number) => void;
}

export function LocationPinMap({
  latitude,
  longitude,
  city,
  onPick,
}: LocationPinMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  const parsedLat = latitude.trim() ? Number(latitude) : Number.NaN;
  const parsedLng = longitude.trim() ? Number(longitude) : Number.NaN;
  const hasValidCoords =
    !Number.isNaN(parsedLat) &&
    !Number.isNaN(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  useEffect(() => {
    if (!containerRef.current) return;
    const fallback = CITY_DEFAULT_COORDS[city] ?? CITY_DEFAULT_COORDS.Ankara;
    const initialCenter: [number, number] = hasValidCoords
      ? [parsedLng, parsedLat]
      : [fallback.lng, fallback.lat];

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: LOCATION_MAP_STYLE,
      center: initialCenter,
      zoom: hasValidCoords ? 14 : 11,
      attributionControl: false,
    });
    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      'top-right',
    );
    mapRef.current = map;

    if (hasValidCoords) {
      markerRef.current = new maplibregl.Marker({ color: '#991b1b' })
        .setLngLat([parsedLng, parsedLat])
        .addTo(map);
    }

    map.on('click', (ev) => {
      const { lat, lng } = ev.lngLat;
      if (!markerRef.current) {
        markerRef.current = new maplibregl.Marker({ color: '#991b1b' })
          .setLngLat([lng, lat])
          .addTo(map);
      } else {
        markerRef.current.setLngLat([lng, lat]);
      }
      onPickRef.current(lat, lng);
    });

    const resizeTimer = window.setTimeout(() => {
      map.resize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // Mount once per modal open; coordinate & city updates are synced below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (hasValidCoords) {
      if (!markerRef.current) {
        markerRef.current = new maplibregl.Marker({ color: '#991b1b' })
          .setLngLat([parsedLng, parsedLat])
          .addTo(map);
      } else {
        markerRef.current.setLngLat([parsedLng, parsedLat]);
      }
      map.easeTo({
        center: [parsedLng, parsedLat],
        zoom: Math.max(map.getZoom(), 14),
        duration: 280,
      });
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [hasValidCoords, parsedLat, parsedLng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || hasValidCoords) return;
    const target = CITY_DEFAULT_COORDS[city];
    if (target) {
      map.easeTo({ center: [target.lng, target.lat], zoom: 11, duration: 280 });
    }
  }, [city, hasValidCoords]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '220px',
          borderRadius: '12px',
          overflow: 'hidden',
          border: '1px solid var(--color-border-default)',
        }}
      />
      <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>
        Harita üzerine tıklayarak mülkün konumunu pinleyebilir veya yukarıdaki
        enlem/boylam alanlarını elle güncelleyebilirsiniz.
      </div>
    </div>
  );
}
