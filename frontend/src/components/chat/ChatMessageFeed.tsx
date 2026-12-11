import React from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { cn, toIstanbulTimeHHMM } from '../../lib/utils';
import type { ChatMessageRecord, ChatThreadRecord } from '../../types';
import { Avatar, Badge, Button, Input } from '../core';

export interface ChatMessageFeedProps {
  activeThread: ChatThreadRecord | null;
  messages: ChatMessageRecord[];
  isAgent: boolean;
  draft: string;
  sending: boolean;
  endRef: React.RefObject<HTMLDivElement | null>;
  onDraftChange: (value: string) => void;
  onSend: (e: React.FormEvent) => void;
  onMobileBack: () => void;
  onOpenProperty?: (propertyId: number) => void;
}

export function ChatMessageFeed({
  activeThread,
  messages,
  isAgent,
  draft,
  sending,
  endRef,
  onDraftChange,
  onSend,
  onMobileBack,
  onOpenProperty,
}: ChatMessageFeedProps) {
  return (
    <div className="gib-chat-main">
      {activeThread && (
        <>
          <div className="gib-chat-header">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                minWidth: 0,
              }}
            >
              <button
                type="button"
                className="gib-chat-mobile-back"
                onClick={onMobileBack}
                aria-label="Sohbet listesine dön"
              >
                <ArrowLeft size={16} />
              </button>
              <Avatar
                src={
                  isAgent ? activeThread.customer_avatar : activeThread.agency_logo
                }
                name={
                  isAgent
                    ? activeThread.customer_name
                    : activeThread.advisor_name || activeThread.agency_name
                }
                size="md"
              />
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: '14px',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {isAgent
                    ? activeThread.customer_name
                    : `${activeThread.agency_name} — ${activeThread.advisor_name || 'Danışman'}`}
                </div>
                {activeThread.property_id && onOpenProperty ? (
                  <button
                    type="button"
                    onClick={() => onOpenProperty(activeThread.property_id!)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: 0,
                      border: 'none',
                      background: 'none',
                      fontSize: '12px',
                      fontWeight: 600,
                      color: 'var(--color-primary)',
                      cursor: 'pointer',
                      textDecoration: 'underline',
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {activeThread.property_title || activeThread.subject}
                  </button>
                ) : (
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--color-text-muted)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {activeThread.property_title || activeThread.subject}
                  </div>
                )}
              </div>
            </div>

            <span className="gib-chat-badge-hide-mobile">
              <Badge variant="primary">Uygulama İçi Güvenli Hat</Badge>
            </span>
          </div>

          <div className="gib-chat-messages">
            {messages.map((msg) => {
              const isMine =
                (isAgent && msg.sender_role === 'AGENT') ||
                (!isAgent && msg.sender_role === 'CUSTOMER');
              return (
                <div
                  key={msg.id}
                  className={cn('gib-chat-msg-row', isMine && 'is-mine')}
                >
                  <Avatar
                    src={msg.sender_avatar}
                    name={msg.sender_name}
                    size="sm"
                  />
                  <div className="gib-chat-bubble">
                    <div>{msg.content}</div>
                    <div className="gib-chat-meta">
                      {msg.sender_name} • {toIstanbulTimeHHMM(msg.created_at)}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>

          <form className="gib-chat-composer" onSubmit={onSend}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Input
                value={draft}
                onChange={(e) => onDraftChange(e.target.value)}
                placeholder="Mesajınızı yazın..."
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              pill
              disabled={sending || !draft.trim()}
              leftIcon={<Send size={14} />}
              style={{ flexShrink: 0 }}
            >
              Gönder
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
