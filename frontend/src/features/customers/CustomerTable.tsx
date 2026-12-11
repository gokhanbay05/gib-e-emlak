import React from 'react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { Button, Card } from '../../components/core';
import type { CustomerRecord } from '../../types';
import { CustomerCard } from './CustomerCard';

export interface CustomerTableProps {
  filteredCount: number;
  paginatedList: CustomerRecord[];
  page: number;
  totalPages: number;
  hasFilterOrSearch: boolean;
  localSearch: string;
  typeFilter: string;
  revealedTcIds: Record<number, boolean>;
  onPageChange: (page: number) => void;
  onResetFilters: () => void;
  onOpenNewCustomer: () => void;
  onToggleRevealTc: (customerId: number) => void;
  onOpenDetail: (customer: CustomerRecord) => void;
  onOpenEdit: (customer: CustomerRecord) => void;
  onOpenMatches: (customer: CustomerRecord) => void;
}

export function CustomerTable({
  filteredCount,
  paginatedList,
  page,
  totalPages,
  hasFilterOrSearch,
  localSearch,
  typeFilter,
  revealedTcIds,
  onPageChange,
  onResetFilters,
  onOpenNewCustomer,
  onToggleRevealTc,
  onOpenDetail,
  onOpenEdit,
  onOpenMatches,
}: CustomerTableProps) {
  return (
    <>
      {filteredCount === 0 ? (
        <Card padding="lg">
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: '10px',
              padding: '24px 12px',
            }}
          >
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                backgroundColor: 'var(--color-bg-surface-alt)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-text-muted)',
              }}
            >
              <Search size={20} />
            </div>
            <div style={{ fontWeight: 800, fontSize: '15.5px' }}>
              Müşteri kaydı bulunamadı
            </div>
            <div
              style={{
                fontSize: '13px',
                color: 'var(--color-text-muted)',
                maxWidth: '420px',
              }}
            >
              {hasFilterOrSearch
                ? 'Seçili kategori veya arama kriterleriyle eşleşen müşteri bulunamadı. Filtreleri temizleyebilir veya yeni müşteri ekleyebilirsiniz.'
                : 'Henüz kayıtlı bir müşteri bulunmuyor. İlk müşterinizi ekleyerek CRM ve AI eşleştirme sürecini başlatabilirsiniz.'}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                flexWrap: 'wrap',
                marginTop: '4px',
              }}
            >
              {(localSearch.trim() || typeFilter !== 'ALL') && (
                <Button
                  variant="outline"
                  size="sm"
                  pill
                  onClick={onResetFilters}
                >
                  Filtreleri Temizle
                </Button>
              )}
              <Button
                variant="primary"
                size="sm"
                pill
                leftIcon={<Plus size={14} />}
                onClick={onOpenNewCustomer}
              >
                Yeni Müşteri Ekle
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fill, minmax(min(100%, 310px), 1fr))',
            gap: '14px',
          }}
        >
          {paginatedList.map((c) => (
            <CustomerCard
              key={c.id}
              customer={c}
              isTcRevealed={Boolean(revealedTcIds[c.id])}
              onToggleRevealTc={onToggleRevealTc}
              onOpenDetail={onOpenDetail}
              onOpenEdit={onOpenEdit}
              onOpenMatches={onOpenMatches}
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div
          style={{
            marginTop: '18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <Button
            variant="outline"
            size="sm"
            pill
            disabled={page <= 1}
            leftIcon={<ChevronLeft size={14} />}
            onClick={() => onPageChange(Math.max(1, page - 1))}
          >
            Önceki
          </Button>
          <span
            style={{
              fontSize: '13px',
              fontWeight: 700,
              color: 'var(--color-text-body)',
            }}
          >
            Sayfa {page} / {totalPages} ({filteredCount} kayıt)
          </span>
          <Button
            variant="outline"
            size="sm"
            pill
            disabled={page >= totalPages}
            rightIcon={<ChevronRight size={14} />}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          >
            Sonraki
          </Button>
        </div>
      )}
    </>
  );
}
