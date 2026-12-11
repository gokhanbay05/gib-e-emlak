import React from 'react';
import { Calendar, ExternalLink, MessageSquare, Phone } from 'lucide-react';
import { Avatar, Badge, Button, Card } from '../../components/core';
import type { AgencyAdvisor } from '../../lib/advisors';
import { formatPriceTL, getPropertyGallery } from '../../lib/utils';
import type { PropertyRecord } from '../../types';

export interface AgencyAdvisorSidebarCardProps {
  property: PropertyRecord;
  advisor: AgencyAdvisor;
  agencyName: string;
  phoneDisplay: string;
  showPhone: boolean;
  isAgent: boolean;
  isListingInactive: boolean;
  hasChatAccess: boolean;
  agencyOtherListings: PropertyRecord[];
  onTogglePhone: () => void;
  onOpenAppointment: () => void;
  onOpenChat: () => void;
  onSelectAgency: (agencyId: number, advisorId?: number) => void;
  onSelectProperty: (property: PropertyRecord) => void;
}

export function AgencyAdvisorSidebarCard({
  property,
  advisor,
  agencyName,
  phoneDisplay,
  showPhone,
  isAgent,
  isListingInactive,
  hasChatAccess,
  agencyOtherListings,
  onTogglePhone,
  onOpenAppointment,
  onOpenChat,
  onSelectAgency,
  onSelectProperty,
}: AgencyAdvisorSidebarCardProps) {
  return (
    <>
      {/* Sağ Emlak Ofisi & Danışman Kartı (Sadeleştirilmiş: Mavi tik, WhatsApp, TTBS ve İşletme Ünvanı kaldırıldı) */}
      <Card>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div
            className="agency-side-header"
            onClick={() => onSelectAgency(property.agency_id || 1)}
          >
            <Avatar
              src={property.agency?.logo_url}
              name={agencyName}
              size="lg"
              shape="rounded"
            />
            <div>
              <div className="agency-side-title">
                <span>{agencyName}</span>
              </div>
              <div
                style={{
                  fontSize: '12px',
                  color: 'var(--color-text-muted)',
                  marginTop: '2px',
                }}
              >
                {property.agency?.district ?? property.district} /{' '}
                {property.agency?.city ?? property.city}
              </div>
            </div>
          </div>

          {/* Sorumlu Danışman Satırı */}
          <div className="advisor-side-row">
            <div>
              <div style={{ fontWeight: 700, fontSize: '14px' }}>
                {advisor.full_name}
              </div>
              <button
                type="button"
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  marginTop: '3px',
                  color: 'var(--color-primary)',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
                onClick={() =>
                  onSelectAgency(property.agency_id || 1, advisor.id)
                }
              >
                <span>Danışmanın Diğer İlanları</span>
                <ExternalLink size={12} />
              </button>
            </div>
            <Avatar
              src={advisor.avatar_url}
              name={advisor.full_name}
              size="md"
              shape="rounded"
            />
          </div>

          {/* İletişim ve Randevu Butonları (WhatsApp kaldırıldı) */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '9px',
            }}
          >
            <Button
              variant="primary"
              size="lg"
              pill
              fullWidth
              leftIcon={<Phone size={16} />}
              onClick={onTogglePhone}
            >
              {showPhone ? phoneDisplay : 'Telefonu Göster'}
            </Button>

            {!isAgent && (
              <>
                <Button
                  variant="outline"
                  size="lg"
                  pill
                  fullWidth
                  disabled={isListingInactive}
                  title={
                    isListingInactive
                      ? 'Bu ilan artık yayında değil'
                      : undefined
                  }
                  leftIcon={<Calendar size={16} />}
                  onClick={onOpenAppointment}
                >
                  Yerinde Gösterim Randevusu Al
                </Button>

                {isListingInactive && (
                  <div
                    role="alert"
                    style={{
                      padding: '8px 12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--color-warning-bg)',
                      border: '1px solid var(--color-warning-border)',
                      color: 'var(--color-warning-text)',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      textAlign: 'center',
                    }}
                  >
                    Bu ilan artık yayında değil
                  </div>
                )}

                {hasChatAccess && (
                  <Button
                    variant="outline-primary"
                    size="lg"
                    pill
                    fullWidth
                    leftIcon={<MessageSquare size={16} />}
                    onClick={onOpenChat}
                  >
                    Danışmana Mesaj Gönder
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </Card>

      {/* Güvenlik Hatırlatmaları Kartı */}
      <Card>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            marginBottom: '8px',
          }}
        >
          <Badge variant="primary">i</Badge>
          <span style={{ fontWeight: 700, fontSize: '13.5px' }}>
            Güvenlik Hatırlatmaları
          </span>
        </div>
        <p
          style={{
            margin: 0,
            fontSize: '12.5px',
            color: 'var(--color-text-muted)',
            lineHeight: 1.5,
          }}
        >
          Kiralama veya satın alma sürecinde, taşınmazı yerinde görmeden
          ve resmi sözleşme imzalamadan kapora ya da ön ödeme
          göndermeyiniz.
        </p>
      </Card>

      {/* Firmanın Diğer İlanları Kartı */}
      {agencyOtherListings.length > 0 && (
        <Card>
          <h4
            style={{
              margin: '0 0 12px',
              fontSize: '14px',
              fontWeight: 700,
            }}
          >
            Firmanın Diğer İlanları
          </h4>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            {agencyOtherListings.map((other) => (
              <div
                key={other.id}
                className="other-listing-mini-item"
                onClick={() => onSelectProperty(other)}
              >
                <img
                  src={getPropertyGallery(other)[0]}
                  alt={other.title}
                  className="other-listing-mini-img"
                />
                <div>
                  <div
                    style={{
                      fontSize: '12px',
                      fontWeight: 600,
                      lineHeight: 1.3,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {other.title}
                  </div>
                  <div
                    style={{
                      fontSize: '13.5px',
                      fontWeight: 800,
                      marginTop: '3px',
                    }}
                  >
                    {formatPriceTL(other.price)}
                  </div>
                  <div
                    style={{
                      fontSize: '11px',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    {other.district}, {other.neighborhood}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
