import React from 'react';
import { KeyRound, Plus, Trash2, Users } from 'lucide-react';
import { Avatar, Badge, Button, Card } from '../../components/core';
import type { AgencyAdvisor } from '../../lib/advisors';

export interface AgencyAdvisorsPanelProps {
  advisors: AgencyAdvisor[];
  hasOfficeManagePermission: boolean;
  confirmDeleteAdvisorId: number | null;
  deletingAdvisorId: number | null;
  onOpenAddModal: () => void;
  onTogglePermission: (advisor: AgencyAdvisor) => void;
  onRequestDelete: (advisorId: number | null) => void;
  onConfirmDelete: (advisor: AgencyAdvisor) => void;
}

export function AgencyAdvisorsPanel({
  advisors,
  hasOfficeManagePermission,
  confirmDeleteAdvisorId,
  deletingAdvisorId,
  onOpenAddModal,
  onTogglePermission,
  onRequestDelete,
  onConfirmDelete,
}: AgencyAdvisorsPanelProps) {
  return (
    <Card padding="lg">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '16px',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Users size={18} color="var(--color-primary)" />
          <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>
            Danışmanlarımız ve Yetki Paylaşımı ({advisors.length})
          </h3>
        </div>
        <Button
          variant="outline-primary"
          size="sm"
          pill
          disabled={!hasOfficeManagePermission}
          leftIcon={<Plus size={14} />}
          onClick={onOpenAddModal}
        >
          Yeni Danışman Ekle
        </Button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {advisors.map((adv) => (
          <div key={adv.id} className="advisor-manage-card">
            <div className="advisor-manage-identity">
              <Avatar
                src={adv.avatar_url}
                name={adv.full_name}
                size="lg"
                shape="rounded"
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '14.5px' }}>
                    {adv.full_name}
                  </span>
                  <Badge
                    variant={
                      adv.is_founder
                        ? 'primary'
                        : adv.can_manage_office
                          ? 'verified'
                          : 'neutral'
                    }
                  >
                    {adv.is_founder
                      ? 'Şirket Kurucu Yetkilisi'
                      : adv.can_manage_office
                        ? 'Ofis Yönetim Yetkili'
                        : 'Gayrimenkul Danışmanı'}
                  </Badge>
                </div>
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--color-text-muted)',
                    marginTop: '4px',
                    lineHeight: 1.45,
                  }}
                >
                  {adv.title} • {adv.phone}
                </div>
                {adv.specialty && (
                  <div
                    style={{
                      fontSize: '11.5px',
                      color: 'var(--color-text-muted)',
                      marginTop: '2px',
                    }}
                  >
                    Uzmanlık: {adv.specialty}
                  </div>
                )}
              </div>
            </div>

            {!adv.is_founder && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                }}
              >
                <Button
                  variant={
                    adv.can_manage_office ? 'outline-primary' : 'outline'
                  }
                  size="xs"
                  pill
                  disabled={!hasOfficeManagePermission}
                  leftIcon={<KeyRound size={13} />}
                  onClick={() => onTogglePermission(adv)}
                >
                  {adv.can_manage_office
                    ? 'Yönetim Yetkisini Kaldır'
                    : 'Ofis Yönetim Yetkisi Ver'}
                </Button>
                {confirmDeleteAdvisorId === adv.id ? (
                  <>
                    <Button
                      variant="primary"
                      size="xs"
                      pill
                      disabled={
                        !hasOfficeManagePermission ||
                        deletingAdvisorId === adv.id
                      }
                      leftIcon={<Trash2 size={13} />}
                      onClick={() => onConfirmDelete(adv)}
                    >
                      {deletingAdvisorId === adv.id
                        ? 'Siliniyor...'
                        : 'Silmeyi Onayla'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      pill
                      onClick={() => onRequestDelete(null)}
                    >
                      Vazgeç
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    size="xs"
                    pill
                    disabled={!hasOfficeManagePermission}
                    leftIcon={<Trash2 size={13} />}
                    onClick={() => onRequestDelete(adv.id)}
                  >
                    Danışmanı Sil
                  </Button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
