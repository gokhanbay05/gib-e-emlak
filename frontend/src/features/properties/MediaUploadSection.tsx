import React from 'react';
import { Plus } from 'lucide-react';
import { uploadPropertyImageFile } from '../../api/properties';

export interface MediaUploadSectionProps {
  imageUrl: string;
  extraImagesText: string;
  uploadError: string | null;
  imagesError?: string;
  onImageUrlChange: (v: string) => void;
  onExtraImagesTextChange: (v: string | ((prev: string) => string)) => void;
  onUploadErrorChange: (v: string | null) => void;
  onNotify: (msg: string) => void;
}

export function MediaUploadSection({
  imageUrl,
  extraImagesText,
  uploadError,
  imagesError,
  onImageUrlChange,
  onExtraImagesTextChange,
  onUploadErrorChange,
  onNotify,
}: MediaUploadSectionProps) {
  const allUrls = [
    imageUrl.trim(),
    ...extraImagesText.split('\n').map((s) => s.trim()),
  ].filter(Boolean);

  return (
    <div
      style={{
        padding: '14px',
        borderRadius: '12px',
        border: imagesError
          ? '1px solid var(--color-danger-text)'
          : '1px solid var(--color-border-default)',
        backgroundColor: 'var(--color-bg-surface-alt)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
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
        <div>
          <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
            İlan Fotoğrafları (En az 1, en fazla 20 adet — {allUrls.length}
            /20)
          </div>
          <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
            JPG/PNG, her biri en fazla 5 MB. İlk fotoğraf kapak görselidir.
          </div>
        </div>
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 14px',
            borderRadius: 'var(--radius-pill)',
            backgroundColor: 'var(--color-primary)',
            color: '#ffffff',
            fontSize: '12.5px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <Plus size={14} />
          <span>Galeriden Fotoğraf Seç</span>
          <input
            type="file"
            accept="image/jpeg,image/png"
            multiple
            style={{ display: 'none' }}
            onChange={async (e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length === 0) return;
              onUploadErrorChange(null);
              const remainingSlots = Math.max(0, 20 - allUrls.length);
              if (remainingSlots === 0) {
                const limitMsg = 'Bir ilana en fazla 20 fotoğraf yüklenebilir.';
                onUploadErrorChange(limitMsg);
                onNotify(limitMsg);
                e.target.value = '';
                return;
              }
              const uploadedUrls: string[] = [];
              const failedMessages: string[] = [];
              for (const file of files.slice(0, remainingSlots)) {
                try {
                  const res = await uploadPropertyImageFile(file);
                  uploadedUrls.push(res.url);
                } catch (err) {
                  const reason =
                    err instanceof Error
                      ? err.message
                      : 'Dosya yüklenemedi (yalnızca JPG/PNG ve maks. 5 MB desteklenir).';
                  failedMessages.push(`${file.name}: ${reason}`);
                }
              }
              if (uploadedUrls.length > 0) {
                if (!imageUrl.trim()) {
                  onImageUrlChange(uploadedUrls[0]);
                  const rest = uploadedUrls.slice(1);
                  if (rest.length > 0) {
                    onExtraImagesTextChange((prev) =>
                      [prev.trim(), ...rest].filter(Boolean).join('\n'),
                    );
                  }
                } else {
                  onExtraImagesTextChange((prev) =>
                    [prev.trim(), ...uploadedUrls].filter(Boolean).join('\n'),
                  );
                }
                onNotify(
                  `${uploadedUrls.length} fotoğraf başarıyla yüklendi.`,
                );
              }
              if (failedMessages.length > 0) {
                const errText = `Fotoğraf yükleme hatası: ${failedMessages.join(' | ')}`;
                onUploadErrorChange(errText);
                onNotify(errText);
              }
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {uploadError && (
        <span
          role="alert"
          style={{
            fontSize: '12px',
            color: 'var(--color-danger-text)',
            fontWeight: 600,
          }}
        >
          {uploadError}
        </span>
      )}
      {imagesError && (
        <span
          style={{
            fontSize: '12px',
            color: 'var(--color-danger-text)',
            fontWeight: 600,
          }}
        >
          {imagesError}
        </span>
      )}

      {(imageUrl.trim() || extraImagesText.trim()) && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {allUrls.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                width: '84px',
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: '84px',
                  height: '62px',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  border:
                    idx === 0
                      ? '2px solid var(--color-primary)'
                      : '1px solid var(--color-border-default)',
                }}
              >
                <img
                  src={url}
                  alt={`Foto ${idx + 1}`}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = [...allUrls];
                    next.splice(idx, 1);
                    onImageUrlChange(next[0] ?? '');
                    onExtraImagesTextChange(next.slice(1).join('\n'));
                  }}
                  style={{
                    position: 'absolute',
                    top: '2px',
                    right: '2px',
                    width: '18px',
                    height: '18px',
                    borderRadius: '50%',
                    border: 'none',
                    background: 'rgba(0,0,0,0.65)',
                    color: '#fff',
                    fontSize: '10px',
                    cursor: 'pointer',
                  }}
                  title="Görseli Kaldır"
                >
                  ✕
                </button>
              </div>
              {idx === 0 ? (
                <span
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    color: 'var(--color-primary)',
                    textAlign: 'center',
                  }}
                >
                  Kapak
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const next = [...allUrls];
                    const [selected] = next.splice(idx, 1);
                    if (selected) {
                      next.unshift(selected);
                      onImageUrlChange(next[0] ?? '');
                      onExtraImagesTextChange(next.slice(1).join('\n'));
                      onNotify(
                        'Seçilen fotoğraf kapak görseli olarak ayarlandı.',
                      );
                    }
                  }}
                  style={{
                    padding: '2px 6px',
                    borderRadius: '6px',
                    border: '1px solid var(--color-border-default)',
                    backgroundColor: 'var(--color-bg-surface)',
                    color: 'var(--color-text-body)',
                    fontSize: '10.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Kapak Yap
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
