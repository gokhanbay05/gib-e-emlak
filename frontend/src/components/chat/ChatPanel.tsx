import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import {
  fetchChatMessages,
  fetchChatThreads,
  sendChatMessage,
} from '../../api/engagement';
import { cn } from '../../lib/utils';
import type { ChatMessageRecord, ChatThreadRecord, UserSession } from '../../types';
import { ChatMessageFeed } from './ChatMessageFeed';
import { ChatThreadList } from './ChatThreadList';
import '../../css/pages/Chat.css';

export interface ChatPanelProps {
  session: UserSession;
  initialThreadId?: number | null;
  onOpenProperty?: (propertyId: number) => void;
  onNotify?: (msg: string) => void;
}

/**
 * Alıcı ↔ Emlak Danışmanı (randevu sonrası) ve Satıcı/Kiralayan ↔ Emlak Ofisi
 * arasında doğrudan uygulama içi mesajlaşma paneli.
 */
export function ChatPanel({
  session,
  initialThreadId,
  onOpenProperty,
  onNotify,
}: ChatPanelProps) {
  const isAgent = session.role === 'AGENT';
  const [threads, setThreads] = useState<ChatThreadRecord[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<number | null>(
    initialThreadId ?? null,
  );
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [mobileShowThread, setMobileShowThread] = useState<boolean>(
    Boolean(initialThreadId),
  );
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialThreadId) {
      setActiveThreadId(initialThreadId);
      setMobileShowThread(true);
    }
  }, [initialThreadId]);

  const loadThreads = async () => {
    if (session.role === 'VISITOR') return;
    try {
      const res = await fetchChatThreads({
        role: isAgent ? 'AGENT' : 'CUSTOMER',
        agency_id: isAgent ? session.agency?.id ?? 1 : undefined,
        customer_id: !isAgent ? session.customer?.id : undefined,
      });
      setThreads(res.threads);
      if (res.threads.length > 0 && !activeThreadId) {
        setActiveThreadId(res.threads[0].id);
      }
    } catch {
      // ignore
    }
  };

  const loadMessages = async (tid: number) => {
    try {
      const res = await fetchChatMessages(tid);
      setMessages(res.messages);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadThreads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, session.role, session.agency?.id, session.customer?.id]);

  useEffect(() => {
    if (!activeThreadId) return;
    void loadMessages(activeThreadId);
    const timer = window.setInterval(() => {
      void loadMessages(activeThreadId);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [activeThreadId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || !activeThreadId) return;
    setSending(true);
    try {
      const res = await sendChatMessage(activeThreadId, {
        sender_role: isAgent ? 'AGENT' : 'CUSTOMER',
        sender_name: session.full_name,
        sender_avatar: session.avatar_url || '',
        content,
      });
      setMessages((prev) => [...prev, res.message_item]);
      setDraft('');
      await loadThreads();
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Mesaj gönderilemedi.',
      );
    } finally {
      setSending(false);
    }
  };

  if (threads.length === 0) {
    return (
      <div
        style={{
          padding: '44px 24px',
          borderRadius: '16px',
          border: '1px dashed var(--color-border-strong)',
          textAlign: 'center',
          backgroundColor: 'var(--color-bg-surface)',
        }}
      >
        <MessageSquare
          size={32}
          color="var(--color-text-muted)"
          style={{ marginBottom: '10px' }}
        />
        <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 700 }}>
          Henüz Aktif Mesajlaşmanız Bulunmuyor
        </h3>
        <p
          style={{
            margin: 0,
            fontSize: '13.5px',
            color: 'var(--color-text-muted)',
            maxWidth: '460px',
            marginInline: 'auto',
          }}
        >
          {isAgent
            ? 'Müşteriler randevu aldığında veya evini satma başvurusu gönderdiğinde sohbet kanalları otomatik olarak burada açılır.'
            : 'Alıcıysanız bir ilan üzerinden randevu oluşturduğunuzda, satıcıysanız Evini Sat başvurusu yaptığınızda danışmanınızla sohbet kanalı otomatik açılır.'}
        </p>
      </div>
    );
  }

  return (
    <div className={cn('gib-chat-shell', mobileShowThread && 'is-mobile-thread')}>
      <ChatThreadList
        threads={threads}
        activeThreadId={activeThreadId}
        isAgent={isAgent}
        onSelectThread={(threadId) => {
          setActiveThreadId(threadId);
          setMobileShowThread(true);
        }}
        onRefresh={() => void loadThreads()}
      />

      <ChatMessageFeed
        activeThread={activeThread}
        messages={messages}
        isAgent={isAgent}
        draft={draft}
        sending={sending}
        endRef={endRef}
        onDraftChange={setDraft}
        onSend={(e) => void handleSend(e)}
        onMobileBack={() => setMobileShowThread(false)}
        onOpenProperty={onOpenProperty}
      />
    </div>
  );
}

export default ChatPanel;
