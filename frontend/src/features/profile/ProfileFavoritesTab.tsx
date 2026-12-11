import React from 'react';
import { Badge, Card } from '../../components/core';
import PropertyHorizontalCard from '../../components/property/PropertyHorizontalCard';
import type { FavoriteItemRecord, PropertyRecord } from '../../types';
import { formatPropertyStatusLabel } from '../../utils/formatters';

export interface ProfileFavoritesTabProps {
  favorites: FavoriteItemRecord[];
  onSelectProperty: (property: PropertyRecord) => void;
  onRemoveFavorite: (propertyId: number) => void;
}

export function ProfileFavoritesTab({
  favorites,
  onSelectProperty,
  onRemoveFavorite,
}: ProfileFavoritesTabProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {favorites.length === 0 ? (
        <Card padding="lg">
          <div
            style={{
              textAlign: 'center',
              color: 'var(--color-text-muted)',
              padding: '20px 0',
            }}
          >
            Henüz favorilerinize eklediğiniz bir gayrimenkul ilanı bulunmuyor.
          </div>
        </Card>
      ) : (
        favorites.map((fav) => {
          if (!fav.property) return null;
          const isUnavailable = fav.property.status !== 'AKTIF';
          return (
            <div
              key={fav.id}
              style={{
                position: 'relative',
                opacity: isUnavailable ? 0.62 : 1,
                filter: isUnavailable ? 'grayscale(45%)' : 'none',
              }}
            >
              {isUnavailable && (
                <div
                  style={{
                    marginBottom: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <Badge variant="danger">
                    Artık Yayında Değil (
                    {formatPropertyStatusLabel(fav.property.status)})
                  </Badge>
                </div>
              )}
              <PropertyHorizontalCard
                property={fav.property}
                isFavorited
                onSelect={onSelectProperty}
                onToggleFavorite={onRemoveFavorite}
              />
            </div>
          );
        })
      )}
    </div>
  );
}
