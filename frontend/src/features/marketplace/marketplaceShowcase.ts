import type { PropertyRecord } from '../../types';
import { normalizeTurkish } from '../../utils/formatters';
import type { HomeShowcaseSummary } from './MarketplaceDiscoveryFeed';

const CITY_CENTERS: Array<{ city: string; lat: number; lng: number }> = [
  { city: 'İstanbul', lat: 41.0082, lng: 28.9784 },
  { city: 'Ankara', lat: 39.9208, lng: 32.8541 },
  { city: 'İzmir', lat: 38.4237, lng: 27.1428 },
  { city: 'Antalya', lat: 36.8841, lng: 30.7056 },
];

export function findNearestCity(lat: number, lng: number): string {
  let best = 'İstanbul';
  let minDist = Number.POSITIVE_INFINITY;
  for (const c of CITY_CENTERS) {
    const d = (c.lat - lat) ** 2 + (c.lng - lng) ** 2;
    if (d < minDist) {
      minDist = d;
      best = c.city;
    }
  }
  return best;
}

export function buildHomeShowcaseSummary(
  properties: PropertyRecord[],
  detectedCity: string,
): HomeShowcaseSummary {
  const cityMatches = properties.filter(
    (p) => normalizeTurkish(p.city) === normalizeTurkish(detectedCity),
  );
  const activeCity = cityMatches.length > 0 ? detectedCity : 'İstanbul';
  const basePool =
    cityMatches.length > 0
      ? cityMatches
      : properties.filter(
          (p) => normalizeTurkish(p.city) === normalizeTurkish('İstanbul'),
        );
  const recentFour = (basePool.length > 0 ? basePool : properties).slice(0, 4);

  const satilikPool = (basePool.length > 0 ? basePool : properties).filter(
    (p) => p.listing_type === 'SATILIK' && p.gross_sqm > 0,
  );
  const kiralikPool = (basePool.length > 0 ? basePool : properties).filter(
    (p) => p.listing_type === 'KIRALIK' && p.gross_sqm > 0,
  );

  const avgSqmPrice = (arr: PropertyRecord[]) =>
    arr.length > 0
      ? Math.round(
          arr.reduce((sum, x) => sum + x.price / x.gross_sqm, 0) / arr.length,
        )
      : 0;

  return {
    cityLabel: activeCity,
    recentListings: recentFour,
    satilikAvgSqm: avgSqmPrice(satilikPool),
    kiralikAvgSqm: avgSqmPrice(kiralikPool),
    totalSatilik: properties.filter((p) => p.listing_type === 'SATILIK').length,
    totalKiralik: properties.filter((p) => p.listing_type === 'KIRALIK').length,
    cityCount: basePool.length,
  };
}
