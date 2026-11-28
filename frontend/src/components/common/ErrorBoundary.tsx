import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Paket 7: Beklenmedik JS hatalarında beyaz ekran yerine kurtarma arayüzü sunan global ErrorBoundary.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Beklenmedik bir arayüz hatası oluştu.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            backgroundColor: 'var(--color-bg-page, #f8fafc)',
            color: 'var(--color-text-dark, #0f172a)',
          }}
        >
          <div
            style={{
              maxWidth: '440px',
              width: '100%',
              padding: '28px',
              borderRadius: '16px',
              backgroundColor: 'var(--color-bg-surface, #ffffff)',
              border: '1px solid var(--color-border-default, #e2e8f0)',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>
              Bir Sorun Oluştu
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: '13.5px',
                color: 'var(--color-text-muted, #64748b)',
                lineHeight: 1.5,
              }}
            >
              Sayfa görüntülenirken beklenmedik bir hata meydana geldi. Verileriniz
              güvendedir; sayfayı yenileyerek devam edebilirsiniz.
            </p>
            <div
              style={{
                display: 'flex',
                gap: '10px',
                justifyContent: 'center',
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  padding: '10px 18px',
                  borderRadius: '999px',
                  border: 'none',
                  backgroundColor: 'var(--color-primary, #e11d48)',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '13.5px',
                  cursor: 'pointer',
                }}
              >
                Sayfayı Yenile
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.href = '/';
                }}
                style={{
                  padding: '10px 18px',
                  borderRadius: '999px',
                  border: '1px solid var(--color-border-default, #cbd5e1)',
                  backgroundColor: 'transparent',
                  color: 'inherit',
                  fontWeight: 700,
                  fontSize: '13.5px',
                  cursor: 'pointer',
                }}
              >
                Ana Sayfaya Dön
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
