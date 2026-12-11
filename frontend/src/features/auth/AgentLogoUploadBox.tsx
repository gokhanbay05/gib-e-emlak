import React from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { Button } from '../../components/core';

export interface AgentLogoUploadBoxProps {
  logoUrl: string;
  logoUploading: boolean;
  logoError: string | null;
  logoFileRef: React.RefObject<HTMLInputElement | null>;
  onLogoChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearLogo: () => void;
}

export function AgentLogoUploadBox({
  logoUrl,
  logoUploading,
  logoError,
  logoFileRef,
  onLogoChange,
  onClearLogo,
}: AgentLogoUploadBoxProps) {
  return (
    <div
      style={{
        padding: '12px 14px',
        borderRadius: '12px',
        backgroundColor: 'var(--color-bg-surface-alt)',
        border: logoError
          ? '1px solid var(--color-danger-text)'
          : '1px solid var(--color-border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          {logoUrl ? (
            <img
              src={logoUrl}
              alt="Ofis Logosu"
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '10px',
                objectFit: 'cover',
                border: '1px solid var(--color-border-default)',
                flexShrink: 0,
              }}
            />
          ) : (
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '10px',
                backgroundColor: 'var(--color-bg-surface)',
                border: '1px dashed var(--color-border-default)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-text-muted)',
                flexShrink: 0,
              }}
            >
              <ImagePlus size={18} />
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '12.5px', fontWeight: 700 }}>
              Ofis Logosu (Opsiyonel)
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>
              PNG veya JPG formatında, en fazla 2 MB
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <input
            ref={logoFileRef}
            type="file"
            accept="image/png,image/jpeg"
            style={{ display: 'none' }}
            onChange={onLogoChange}
          />
          <Button
            variant="outline"
            size="sm"
            pill
            disabled={logoUploading}
            leftIcon={<ImagePlus size={14} />}
            onClick={() => logoFileRef.current?.click()}
          >
            {logoUploading
              ? 'Yükleniyor...'
              : logoUrl
                ? 'Logoyu Değiştir'
                : 'Logo Seç'}
          </Button>
          {logoUrl && (
            <Button
              variant="ghost"
              size="sm"
              pill
              leftIcon={<Trash2 size={13} />}
              onClick={onClearLogo}
            >
              Kaldır
            </Button>
          )}
        </div>
      </div>
      {logoError && (
        <span style={{ fontSize: '12px', color: 'var(--color-danger-text)', fontWeight: 600 }}>
          {logoError}
        </span>
      )}
    </div>
  );
}
