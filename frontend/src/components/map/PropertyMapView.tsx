import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Map, {
  Marker,
  NavigationControl,
  type MapRef,
} from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import useSupercluster from 'use-supercluster';
import type { PropertyRecord } from '../../types';
import { cn, formatCompactPriceTRY } from '../../lib/utils';
import {
  getMapStyleSpec,
  getPropertyCoords,
  type MapStyleMode,
} from './mapStyles';
import {
  clearSavedViewport,
  readSavedMapStyle,
  readSavedViewport,
  saveMapStyle,
  saveViewport,
} from './mapViewportStorage';
import { MapPreviewCard } from './MapPreviewCard';
import { MapStyleControls } from './MapStyleControls';
import '../../css/map/Map.css';

export interface PropertyMapViewProps {
  properties: PropertyRecord[];
  favoriteIds: Set<number>;
  hideCustomerActions?: boolean;
  initialFocusSingle?: boolean;
  onSelectProperty: (property: PropertyRecord) => void;
  onToggleFavorite: (propertyId: number) => void;
  onOpenMobileFilter?: () => void;
  onExitMap?: () => void;
}

/**
 * Madde 6: GeoSocial projesindeki MapLibre GL + react-map-gl + use-supercluster
 * mimarisiyle birebir kurulan 60 FPS WebGL akıcı harita (Zoom/konum korumalı + Sokak/Uydu geçişli).
 */
export function PropertyMapView({
  properties,
  favoriteIds,
  hideCustomerActions = false,
  initialFocusSingle = false,
  onSelectProperty,
  onToggleFavorite,
  onOpenMobileFilter,
  onExitMap,
}: PropertyMapViewProps) {
  const mapRef = useRef<MapRef>(null);
  const savedViewport = useMemo(
    () => (initialFocusSingle ? null : readSavedViewport()),
    [initialFocusSingle],
  );
  const [bounds, setBounds] = useState<[number, number, number, number] | null>(
    null,
  );
  const [zoom, setZoom] = useState(
    initialFocusSingle ? 15 : savedViewport?.zoom ?? 5.6,
  );
  const [activeProperty, setActiveProperty] = useState<PropertyRecord | null>(
    null,
  );
  const [mapStyleMode, setMapStyleMode] = useState<MapStyleMode>(() =>
    readSavedMapStyle(),
  );
  const [isDarkTheme, setIsDarkTheme] = useState(() =>
    document.documentElement.classList.contains('dark'),
  );

  useEffect(() => {
    saveMapStyle(mapStyleMode);
  }, [mapStyleMode]);

  useEffect(() => {
    const syncTheme = () =>
      setIsDarkTheme(document.documentElement.classList.contains('dark'));
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  const singleCoords =
    initialFocusSingle && properties[0]
      ? getPropertyCoords(properties[0])
      : null;

  const initialView = useMemo(
    () => ({
      longitude: singleCoords
        ? singleCoords.lng
        : savedViewport?.longitude ?? 31.8,
      latitude: singleCoords
        ? singleCoords.lat
        : savedViewport?.latitude ?? 39.2,
      zoom: initialFocusSingle ? 15 : savedViewport?.zoom ?? 5.6,
    }),
    [initialFocusSingle, singleCoords?.lat, singleCoords?.lng, savedViewport],
  );

  const points = useMemo(
    () =>
      properties.map((p) => {
        const coords = getPropertyCoords(p);
        return {
          type: 'Feature' as const,
          properties: {
            cluster: false,
            propertyId: p.id,
            property: p,
          },
          geometry: {
            type: 'Point' as const,
            coordinates: [coords.lng, coords.lat],
          },
        };
      }),
    [properties],
  );

  const updateMapViewport = useCallback(
    (persist = false) => {
      const map = mapRef.current?.getMap();
      if (!map) return;
      const b = map.getBounds();
      setBounds([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
      const currentZoom = map.getZoom();
      setZoom(currentZoom);
      if (persist && !initialFocusSingle) {
        const center = map.getCenter();
        saveViewport({
          longitude: center.lng,
          latitude: center.lat,
          zoom: currentZoom,
        });
      }
    },
    [initialFocusSingle],
  );

  useEffect(() => {
    const timer = setTimeout(() => updateMapViewport(false), 120);
    return () => clearTimeout(timer);
  }, [properties.length, updateMapViewport]);

  const { clusters, supercluster } = useSupercluster({
    points,
    bounds: bounds ?? undefined,
    zoom,
    options: { radius: 64, maxZoom: 17 },
  });

  // Görünür alandaki ilan sayısını hesapla
  const visibleCount = useMemo(() => {
    if (!bounds) return properties.length;
    const [w, s, e, n] = bounds;
    return properties.filter((p) => {
      const c = getPropertyCoords(p);
      return c.lng >= w && c.lng <= e && c.lat >= s && c.lat <= n;
    }).length;
  }, [properties, bounds]);

  const handleResetView = () => {
    clearSavedViewport();
    mapRef.current?.flyTo({
      center: [31.8, 39.2],
      zoom: 5.6,
      duration: 700,
    });
    setActiveProperty(null);
  };

  const mapStyleSpec = getMapStyleSpec(mapStyleMode, isDarkTheme);

  return (
    <div className="geosocial-map-container">
      <Map
        ref={mapRef}
        initialViewState={initialView}
        style={{ width: '100%', height: '100%' }}
        mapStyle={mapStyleSpec}
        onLoad={() => updateMapViewport(false)}
        onMove={() => updateMapViewport(false)}
        onMoveEnd={() => updateMapViewport(true)}
        onClick={() => setActiveProperty(null)}
      >
        <NavigationControl position="top-right" showCompass={false} />

        {clusters.map((cluster) => {
          const [longitude, latitude] = cluster.geometry.coordinates;
          const props = cluster.properties as {
            cluster: boolean;
            point_count?: number;
            propertyId?: number;
            property?: PropertyRecord;
          };

          if (props.cluster) {
            const count = props.point_count ?? 2;
            const sizePx = count >= 15 ? 52 : count >= 5 ? 44 : 38;
            return (
              <Marker
                key={`cluster-${cluster.id}`}
                longitude={longitude}
                latitude={latitude}
                anchor="center"
              >
                <button
                  type="button"
                  className="hepsi-cluster-marker"
                  style={{
                    width: `${sizePx}px`,
                    height: `${sizePx}px`,
                    fontSize: count >= 15 ? '14px' : '13px',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    const expansionZoom = Math.min(
                      supercluster?.getClusterExpansionZoom(
                        Number(cluster.id),
                      ) ?? zoom + 2.5,
                      16,
                    );
                    mapRef.current?.flyTo({
                      center: [longitude, latitude],
                      zoom: expansionZoom,
                      duration: 500,
                    });
                  }}
                  title={`${count} İlan — Yakınlaştırmak için tıklayın`}
                >
                  {count}
                </button>
              </Marker>
            );
          }

          const prop = props.property;
          if (!prop) return null;
          const isSelected = activeProperty?.id === prop.id;

          return (
            <Marker
              key={`prop-${prop.id}`}
              longitude={longitude}
              latitude={latitude}
              anchor="bottom"
            >
              <button
                type="button"
                className={cn('hepsi-price-pin', isSelected && 'is-active')}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveProperty(prop);
                  mapRef.current?.flyTo({
                    center: [longitude, latitude],
                    zoom: Math.max(zoom, 12.5),
                    duration: 450,
                  });
                }}
              >
                {formatCompactPriceTRY(prop.price)}
              </button>
            </Marker>
          );
        })}
      </Map>

      <MapStyleControls
        mapStyleMode={mapStyleMode}
        onChangeStyleMode={setMapStyleMode}
        initialFocusSingle={initialFocusSingle}
        visibleCount={visibleCount}
        onResetView={handleResetView}
        onOpenMobileFilter={onOpenMobileFilter}
        onExitMap={onExitMap}
      />

      {/* Seçili İlan Önizleme Kartı (Tamamı Tıklanabilir) */}
      {activeProperty && !initialFocusSingle && (
        <MapPreviewCard
          property={activeProperty}
          isFavorited={favoriteIds.has(activeProperty.id)}
          hideCustomerActions={hideCustomerActions}
          onSelect={onSelectProperty}
          onToggleFavorite={onToggleFavorite}
          onClose={() => setActiveProperty(null)}
        />
      )}
    </div>
  );
}

export default PropertyMapView;
