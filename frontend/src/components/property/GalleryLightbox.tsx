import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface GalleryLightboxProps {
  images: string[];
  title: string;
  safeIndex: number;
  zoomScale: number;
  pan: { x: number; y: number };
  dragOffset: number;
  isDragging: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchMove: (e: React.TouchEvent) => void;
  onTouchEnd: (e: React.TouchEvent) => void;
  onDoubleClick: () => void;
}

export function GalleryLightbox({
  images,
  title,
  safeIndex,
  zoomScale,
  pan,
  dragOffset,
  isDragging,
  onClose,
  onPrev,
  onNext,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onDoubleClick,
}: GalleryLightboxProps) {
  return (
    <div className="prop-lightbox-backdrop" onClick={onClose}>
      <div
        className="prop-lightbox-topbar"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ fontSize: '14px', fontWeight: 700 }}>
          <span className="prop-lightbox-title">{title} • </span>
          <span>
            {safeIndex + 1} / {images.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Kapat"
          style={{
            padding: '6px',
            border: 'none',
            background: 'transparent',
            color: '#ffffff',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontSize: '22px',
            lineHeight: 1,
            fontWeight: 500,
          }}
        >
          ✕
        </button>
      </div>

      <div
        className="prop-lightbox-stage"
        style={{ touchAction: 'none', overflow: 'hidden' }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onDoubleClick={onDoubleClick}
      >
        {images.length > 1 && (
          <button
            type="button"
            className="prop-lightbox-arrow is-left"
            onClick={onPrev}
            aria-label="Önceki Fotoğraf"
          >
            <ChevronLeft size={22} />
          </button>
        )}
        <div
          className="prop-carousel-track"
          style={{
            transform: `translate3d(calc(-${safeIndex * 100}% + ${zoomScale > 1.05 ? 0 : dragOffset}px), 0, 0)`,
            transition: isDragging
              ? 'none'
              : 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {images.map((url, idx) => (
            <div key={`lb-${url}-${idx}`} className="prop-carousel-slide">
              <img
                src={url}
                alt={`${title} - ${idx + 1}`}
                className="prop-lightbox-img"
                draggable={false}
                style={
                  idx === safeIndex
                    ? {
                        transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomScale})`,
                        transition: isDragging
                          ? 'none'
                          : 'transform 0.18s ease-out',
                      }
                    : undefined
                }
              />
            </div>
          ))}
        </div>
        {images.length > 1 && (
          <button
            type="button"
            className="prop-lightbox-arrow is-right"
            onClick={onNext}
            aria-label="Sonraki Fotoğraf"
          >
            <ChevronRight size={22} />
          </button>
        )}
      </div>
    </div>
  );
}
