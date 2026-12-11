import React from 'react';
import { RefreshCw } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { ChatThreadRecord } from '../../types';
import { Avatar, Badge, Button } from '../core';

export interface ChatThreadListProps {
  threads: ChatThreadRecord[];
  activeThreadId: number | null;
  isAgent: boolean;
  onSelectThread: (threadId: number) => void;
  onRefresh: () => void;
}

export function ChatThreadList({
  threads,
  activeThreadId,
  isAgent,
  onSelectThread,
  onRefresh,
}: ChatThreadListProps) {
  return (
    <div className="gib-chat-sidebar">
      <div className="gib-chat-sidebar-header">
        <span>Sohbetler ({threads.length})</span>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onRefresh}
          title="Sohbetleri Yenile"
        >
          <RefreshCw size={14} />
        </Button>
      </div>

      <div className="gib-chat-thread-list">
        {threads.map((th) => {
          const peerName = isAgent
            ? th.customer_name
            : th.advisor_name || th.agency_name;
          const peerAvatar = isAgent ? th.customer_avatar : th.agency_logo;

          return (
            <button
              key={th.id}
              type="button"
              className={cn(
                'gib-chat-thread-item',
                th.id === activeThreadId && 'is-active',
              )}
              onClick={() => onSelectThread(th.id)}
            >
              <Avatar src={peerAvatar} name={peerName} size="md" />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                  }}
                >
                  <span
                    style={{
                      fontWeight: 700,
                      fontSize: '13px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {peerName}
                  </span>
                  <Badge
                    variant={
                      th.thread_type === 'SELL_INQUIRY' ? 'warning' : 'neutral'
                    }
                  >
                    {th.thread_type === 'SELL_INQUIRY' ? 'Satıcı' : 'Randevu'}
                  </Badge>
                </div>
                <div
                  style={{
                    fontSize: '11.5px',
                    color: 'var(--color-primary)',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    marginTop: '2px',
                  }}
                >
                  {th.property_title || th.subject}
                </div>
                {th.last_message && (
                  <div
                    style={{
                      fontSize: '11.5px',
                      color: 'var(--color-text-muted)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      marginTop: '2px',
                    }}
                  >
                    {th.last_message}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
