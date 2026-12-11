import React from 'react';
import type { PropertyRecord } from '../../types';
import { buildPropertyDistrictIndex } from '../../lib/advisors';
import { formatPriceTL, getPropertyGallery } from '../../lib/utils';
import { SingleTrendChart } from './SingleTrendChart';
import '../../css/property/PropertyIndexChart.css';

/**
 * Madde 8: Doğrudan PostgreSQL veritabanındaki mevcut ilanlardan beslenen
 * "Bölge Emlak Endeksi" bileşeni.
 */
export function PropertyIndexChart({
  property,
  allProperties = [],
}: {
  property: PropertyRecord;
  allProperties?: PropertyRecord[];
}) {
  const indexData = buildPropertyDistrictIndex(property, allProperties);
  const gallery = getPropertyGallery(property);
  const isSale = property.listing_type === 'SATILIK';

  return (
    <div className="emlak-index-section">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div>
          <h3 style={{ margin: '0 0 4px', fontSize: '17px', fontWeight: 700 }}>
            Bölge Emlak Endeksi (Canlı Veritabanı Analizi)
          </h3>
          <p
            style={{
              margin: 0,
              fontSize: '13px',
              color: 'var(--color-text-muted)',
            }}
          >
            Bu ilanın <strong>{property.district}, {property.city}</strong>{' '}
            bölgesindeki kayıtlı ilanlara göre m² fiyat analizi
          </p>
        </div>
        <span
          style={{
            padding: '5px 12px',
            borderRadius: '999px',
            backgroundColor: 'var(--color-primary-soft)',
            color: 'var(--color-primary)',
            fontSize: '12px',
            fontWeight: 700,
          }}
        >
          Veritabanı Kaynağı: {property.district} ({indexData.districtPropertyCount} İlan) /{' '}
          {property.city} ({indexData.cityPropertyCount} İlan)
        </span>
      </div>

      {/* Üst Karşılaştırma Kutusu (Bu İlan vs İlçe Ortalamaları) */}
      <div className="emlak-index-compare-box">
        <div className="emlak-index-this-card">
          <img
            src={gallery[0]}
            alt={property.title}
            className="emlak-index-thumb"
          />
          <div>
            <div style={{ fontWeight: 700, fontSize: '13.5px' }}>Bu İlan</div>
            <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
              {property.room_count} • {property.gross_sqm} m² • {property.floor_number}. Kat
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', marginTop: '6px' }}>
              {isSale ? 'Satış Fiyatı' : 'Kira Fiyatı'}
            </div>
            <div style={{ fontWeight: 800, fontSize: '15px' }}>
              {formatPriceTL(property.price)}
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
              m² Fiyatı
            </div>
            <div style={{ fontWeight: 800, fontSize: '14px', color: 'var(--color-primary)' }}>
              {indexData.propertySqmPrice.toLocaleString('tr-TR')} TL
            </div>
          </div>
        </div>

        <div>
          <h4 style={{ margin: '0 0 12px', fontSize: '14.5px', fontWeight: 700 }}>
            {property.district} İlçesi Emlak Ortalamaları
          </h4>
          <div className="emlak-index-district-grid">
            <div>
              <div className="emlak-index-metric-label">Ortalama Satış Fiyatı</div>
              <div className="emlak-index-metric-val">
                {formatPriceTL(indexData.districtAvgSalePrice)}
              </div>
            </div>
            <div>
              <div className="emlak-index-metric-label">Ortalama Kira Fiyatı</div>
              <div className="emlak-index-metric-val">
                {formatPriceTL(indexData.districtAvgRentPrice)}
              </div>
            </div>
            <div>
              <div className="emlak-index-metric-label">Ortalama m² Fiyatı</div>
              <div className="emlak-index-metric-val">
                {indexData.districtAvgSaleSqm.toLocaleString('tr-TR')} TL
              </div>
            </div>
            <div>
              <div className="emlak-index-metric-label">Kira Geri Dönüş Süresi</div>
              <div className="emlak-index-metric-val">
                {indexData.amortizationYears} Yıl
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Satış Fiyatı / m² Grafiği */}
      <SingleTrendChart
        title="Satış Fiyatı / m²"
        unitLabel="TL"
        series={indexData.saleSeries}
        cityName={property.city}
        districtName={property.district}
        currentPropertySqmPrice={isSale ? indexData.propertySqmPrice : undefined}
      />

      {/* Kiralık Fiyatı / m² Grafiği */}
      <SingleTrendChart
        title="Kiralık Fiyatı / m²"
        unitLabel="TL"
        series={indexData.rentSeries}
        cityName={property.city}
        districtName={property.district}
        currentPropertySqmPrice={!isSale ? indexData.propertySqmPrice : undefined}
      />
    </div>
  );
}

export default PropertyIndexChart;
