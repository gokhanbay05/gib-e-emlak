import React from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Search,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { Avatar, Badge, Button, Input, Select } from '../../components/core';
import type { AgencyRecord, LocationOption } from '../../types';

export interface StepAgencyPickerProps {
  agencies: AgencyRecord[];
  selectedAgencyId: number;
  agencySearch: string;
  agencyCityFilter: string;
  agencySortBy: 'default' | 'rating_desc';
  provinces: LocationOption[];
  onSearchChange: (v: string) => void;
  onCityFilterChange: (v: string) => void;
  onSortByChange: (v: 'default' | 'rating_desc') => void;
  onSelectAgency: (id: number) => void;
  onInspectAgencyModal: (ag: AgencyRecord) => void;
}

export function StepAgencyPicker({
  agencies,
  selectedAgencyId,
  agencySearch,
  agencyCityFilter,
  agencySortBy,
  provinces,
  onSearchChange,
  onCityFilterChange,
  onSortByChange,
  onSelectAgency,
  onInspectAgencyModal,
}: StepAgencyPickerProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>
        Gayrimenkulünüz İçin Yetki Vereceğiniz Emlak Ofisini Seçin
      </h3>

      {/* Ofis Arama & İl Filtresi */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
          gap: '10px',
        }}
      >
        <Input
          inputSize="sm"
          pill
          icon={<Search size={14} />}
          placeholder="Ofis adı, yetkili veya TTBS belge no ile arayın..."
          value={agencySearch}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        <Select
          selectSize="sm"
          pill
          value={agencyCityFilter}
          onChange={onCityFilterChange}
          placeholder="Tüm İller"
          options={provinces.map((p) => ({
            value: p.name,
            label: p.name,
          }))}
        />
        <Select
          selectSize="sm"
          pill
          value={agencySortBy}
          onChange={(v) => onSortByChange(v as 'default' | 'rating_desc')}
          options={[
            { value: 'default', label: 'Sırala: Önerilen' },
            { value: 'rating_desc', label: 'Puana Göre (Yüksek)' },
          ]}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {agencies.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '20px',
              color: 'var(--color-text-muted)',
            }}
          >
            Aramanıza uygun emlak ofisi bulunamadı.
          </div>
        ) : (
          agencies.map((ag) => {
            const isSelected = ag.id === selectedAgencyId;
            return (
              <div
                key={ag.id}
                className="sell-agency-card"
                onClick={() => onSelectAgency(ag.id)}
                style={{
                  border: isSelected
                    ? '2px solid var(--color-primary)'
                    : '1px solid var(--color-border-default)',
                  backgroundColor: isSelected
                    ? 'var(--color-primary-soft)'
                    : 'var(--color-bg-surface)',
                }}
              >
                <div className="sell-agency-identity">
                  <Avatar
                    src={ag.logo_url}
                    name={ag.name}
                    size="lg"
                    shape="rounded"
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: '15px' }}>
                      {ag.name}
                    </div>
                    <div
                      style={{
                        fontSize: '12.5px',
                        color: 'var(--color-text-muted)',
                        marginTop: '2px',
                      }}
                    >
                      {ag.district} / {ag.city} • Yetkili:{' '}
                      {ag.authorized_person}
                    </div>
                    <div
                      style={{
                        marginTop: '6px',
                        display: 'flex',
                        gap: '6px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <Badge
                        variant="warning"
                        icon={<Star size={12} fill="#f59e0b" color="#f59e0b" />}
                      >
                        {(ag.review_stats?.average ?? 0).toFixed(1)} (
                        {ag.review_stats?.count ?? 0})
                      </Badge>
                      <Badge
                        variant="verified"
                        icon={<ShieldCheck size={12} />}
                      >
                        TTBS: {ag.ttbs_document_no}
                      </Badge>
                      <Badge variant="neutral">
                        {ag.stats.active_property_count} İlan
                      </Badge>
                    </div>
                  </div>
                </div>

                <div
                  className="sell-agency-actions"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <Button
                    variant="outline"
                    size="xs"
                    pill
                    rightIcon={<ExternalLink size={12} />}
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectAgencyModal(ag);
                    }}
                  >
                    Ofisi İncele
                  </Button>
                  {isSelected && (
                    <CheckCircle2 size={22} color="var(--color-primary)" />
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
