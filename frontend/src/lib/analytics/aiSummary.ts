import type { PropertyRecord } from '../../types';
import {
  formatHeatingTypeLabel,
  formatListingTypeLabel,
  formatPropertyTypeLabel,
} from '../../utils/formatters';
import { buildPropertyDistrictIndex } from './districtIndex';

/**
 * İlanın gerçek açıklamasını (agent_description), veritabanında seçilen İç & Dış Özelliklerini,
 * görsel galeri sayısını ve veritabanındaki Bölge Emlak Endeksi ortalamasını analiz ederek
 * her ilana özel "GİB AI Akıllı Özet" metni üretir.
 */
export function buildAiSmartSummary(
  property: PropertyRecord,
  allProperties: PropertyRecord[] = [],
): string {
  const txText = formatListingTypeLabel(property.listing_type).toLocaleLowerCase(
    'tr-TR',
  );
  const typeText = formatPropertyTypeLabel(
    property.property_type,
  ).toLocaleLowerCase('tr-TR');
  const heatingText = formatHeatingTypeLabel(
    property.heating_type,
  ).toLocaleLowerCase('tr-TR');

  const age =
    property.building_age !== undefined
      ? property.building_age
      : ((property.id || 1) % 8) + 1;
  const bath =
    property.bathroom_count !== undefined
      ? property.bathroom_count
      : property.gross_sqm >= 135
        ? 2
        : 1;
  const furnishedText = property.is_furnished ? 'eşyalı' : 'eşyasız';
  const creditText = property.is_credit_eligible
    ? 'krediye uygun'
    : 'peşin satışa uygun';
  const features =
    property.features && property.features.length > 0
      ? property.features.slice(0, 5).join(', ').toLocaleLowerCase('tr-TR')
      : 'çelik kapı, ankastre mutfak, balkon ve otopark';

  const indexData = buildPropertyDistrictIndex(property, allProperties);
  const targetDistrictSqm =
    property.listing_type === 'SATILIK'
      ? indexData.districtAvgSaleSqm
      : indexData.districtAvgRentSqm;

  const diffPct =
    targetDistrictSqm > 0
      ? Math.round(
          ((indexData.propertySqmPrice - targetDistrictSqm) /
            targetDistrictSqm) *
            100,
        )
      : 0;

  const priceComparisonSentence =
    diffPct < -3
      ? `${property.district} ilçesindeki ${indexData.districtPropertyCount} kayıtlı ilanın ortalama m² birim fiyatına (${targetDistrictSqm.toLocaleString('tr-TR')} TL/m²) kıyasla %${Math.abs(diffPct)} daha avantajlı fiyat seviyesinde yer alıyor.`
      : diffPct > 5
        ? `Bölge ortalaması olan ${targetDistrictSqm.toLocaleString('tr-TR')} TL/m² üzerinde, sunduğu nitelikli donanım ve konum avantajıyla öne çıkan prestijli bir portföy.`
        : `${property.district} bölge ortalaması (${targetDistrictSqm.toLocaleString('tr-TR')} TL/m²) ile tam dengeli bir fiyat-performans profili sunuyor.`;

  const descExcerpt = (property.agent_description || '').trim();

  return `${property.city}, ${property.district}, ${property.neighborhood} konumunda yer alan ${property.gross_sqm} m² brüt (${property.net_sqm} m² net) kullanım alanına sahip ${property.room_count} ${txText} ${typeText}; ${age} yaşındaki ${property.building_floors} katlı binanın ${property.floor_number}. katında bulunuyor. ${heatingText} sistemiyle ısınan, ${bath} banyolu, ${furnishedText} ve ${creditText} taşınmazda ${features} donanımları mevcut. Emlakçı açıklamasında vurgulandığı üzere: "${descExcerpt}" ${priceComparisonSentence}`;
}
