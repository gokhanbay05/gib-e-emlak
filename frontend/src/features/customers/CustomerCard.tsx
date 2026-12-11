import React from 'react';
import {
  Building2,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Avatar, Badge, Button, Card } from '../../components/core';
import type { CustomerRecord } from '../../types';
import { formatCustomerTypeLabel } from '../../utils/formatters';
import { getCustomerTypeBadgeVariant } from './customerHelpers';

export interface CustomerCardProps {
  customer: CustomerRecord;
  isTcRevealed: boolean;
  onToggleRevealTc: (customerId: number) => void;
  onOpenDetail: (customer: CustomerRecord) => void;
  onOpenEdit: (customer: CustomerRecord) => void;
  onOpenMatches: (customer: CustomerRecord) => void;
}

export function CustomerCard({
  customer: c,
  isTcRevealed,
  onToggleRevealTc,
  onOpenDetail,
  onOpenEdit,
  onOpenMatches,
}: CustomerCardProps) {
  const types =
    c.customer_types && c.customer_types.length > 0
      ? c.customer_types
      : [c.customer_type];
  const canMatch = types.some((t) => t === 'ALICI' || t === 'KIRACI');

  return (
    <Card>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            display: 'flex',
            gap: '12px',
            alignItems: 'center',
            minWidth: 0,
            flex: '1 1 160px',
          }}
        >
          <Avatar name={c.full_name} size="md" />
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontWeight: 800,
                fontSize: '15px',
                wordBreak: 'break-word',
              }}
            >
              {c.full_name}
            </div>
            <div
              style={{
                marginTop: '4px',
                display: 'flex',
                gap: '5px',
                flexWrap: 'wrap',
              }}
            >
              {types.map((t) => (
                <Badge key={t} variant={getCustomerTypeBadgeVariant(t)}>
                  {formatCustomerTypeLabel(t)}
                </Badge>
              ))}
              {c.property_count > 0 && (
                <Badge variant="neutral" icon={<Building2 size={11} />}>
                  {c.property_count} Mülk
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            flexWrap: 'wrap',
          }}
        >
          <Button
            variant="outline-primary"
            size="sm"
            pill
            leftIcon={<FileText size={13} />}
            onClick={() => onOpenDetail(c)}
          >
            Detay
          </Button>
          <Button
            variant="outline"
            size="sm"
            pill
            leftIcon={<Edit3 size={13} />}
            onClick={() => onOpenEdit(c)}
          >
            Düzenle
          </Button>
        </div>
      </div>

      <div
        style={{
          marginTop: '12px',
          paddingTop: '12px',
          borderTop: '1px solid var(--color-border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          fontSize: '12.5px',
          color: 'var(--color-text-body)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Phone size={13} color="var(--color-primary)" />
          <span>{c.mobile_phone}</span>
        </div>
        {c.email && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Mail size={13} color="var(--color-text-muted)" />
            <span style={{ wordBreak: 'break-all' }}>{c.email}</span>
          </div>
        )}
        {c.tc_identity_no && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={13} color="var(--color-whatsapp)" />
              <span>
                T.C. Kimlik:{' '}
                {isTcRevealed
                  ? c.tc_identity_no
                  : c.tc_identity_masked ||
                    (c.tc_identity_no.length === 11
                      ? `${c.tc_identity_no.slice(0, 3)}******${c.tc_identity_no.slice(-2)}`
                      : c.tc_identity_no)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onToggleRevealTc(c.id)}
              aria-label={
                isTcRevealed
                  ? 'T.C. Kimlik numarasını gizle'
                  : 'T.C. Kimlik numarasını göster'
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                border: 'none',
                background: 'transparent',
                padding: '2px 4px',
                cursor: 'pointer',
                color: 'var(--color-text-muted)',
                fontSize: '11.5px',
                fontWeight: 600,
              }}
            >
              {isTcRevealed ? <EyeOff size={13} /> : <Eye size={13} />}
            </button>
          </div>
        )}
        {c.notes && (
          <div
            style={{
              fontSize: '12px',
              color: 'var(--color-text-muted)',
              marginTop: '2px',
            }}
          >
            Not: {c.notes}
          </div>
        )}

        {canMatch && (
          <div style={{ marginTop: '6px' }}>
            <button
              type="button"
              onClick={() => onOpenMatches(c)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '999px',
                border: '1px solid rgba(124, 58, 237, 0.35)',
                backgroundColor: 'rgba(124, 58, 237, 0.08)',
                color: 'var(--color-ai-accent, #7c3aed)',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Sparkles size={13} />
              <span>AI Uygun Mülkleri Bul</span>
            </button>
          </div>
        )}
      </div>
    </Card>
  );
}
