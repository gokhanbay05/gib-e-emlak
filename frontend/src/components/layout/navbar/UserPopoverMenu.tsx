import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Calendar,
  FileText,
  Heart,
  LogOut,
  MessageCircle,
  Moon,
  Plus,
  ShieldCheck,
  Store,
  Sun,
  User,
} from 'lucide-react';
import type { NavDestination, UserSession } from '../../../types';
import type { AuthTabKey, ProfileTabKey } from '../../../lib/router';
import { Avatar } from '../../core';

export interface UserPopoverMenuProps {
  session: UserSession;
  colorScheme: 'light' | 'dark';
  onToggleColorScheme: () => void;
  onNavigate: (
    page: NavDestination,
    opts?: {
      profileTab?: ProfileTabKey;
      authTab?: AuthTabKey;
      listingType?: 'ALL' | 'SATILIK' | 'KIRALIK';
      agencyId?: number | null;
      searchQuery?: string;
    },
  ) => void;
  onLogout: () => void;
}

export function UserPopoverMenu({
  session,
  colorScheme,
  onToggleColorScheme,
  onNavigate,
  onLogout,
}: UserPopoverMenuProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const isVisitor = session.role === 'VISITOR';
  const isAgent = session.role === 'AGENT';

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const themeToggleButton = (
    <button
      type="button"
      className="user-popover-item"
      onClick={onToggleColorScheme}
    >
      {colorScheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
      <span>
        Tema:{' '}
        {colorScheme === 'dark'
          ? 'Açık Görünüme Geç'
          : 'Koyu Görünüme Geç'}
      </span>
    </button>
  );

  return (
    <div className="user-popover-anchor" ref={popoverRef}>
      <button
        type="button"
        className="user-trigger-pill"
        onClick={() => setPopoverOpen((v) => !v)}
        title={isVisitor ? 'Giriş Yap & Tema' : session.full_name}
      >
        {isVisitor ? (
          <User size={17} />
        ) : (
          <Avatar src={session.avatar_url} name={session.full_name} size="sm" />
        )}
        <span
          className="user-trigger-label"
          style={{ fontWeight: 700, fontSize: '13px' }}
        >
          {isVisitor ? 'Giriş / Üye Ol' : 'Profilim'}
        </span>
      </button>

      {popoverOpen && (
        <div className="user-popover-card">
          {!isAgent && (
            <button
              type="button"
              className="user-popover-cta-btn"
              onClick={() => {
                setPopoverOpen(false);
                if (isVisitor) {
                  onNavigate('auth', { authTab: 'login' });
                } else {
                  onNavigate('sell-request');
                }
              }}
            >
              <Plus size={15} />
              <span>Evini Sat / Kiraya Ver</span>
            </button>
          )}
          {isVisitor ? (
            <div className="user-popover-list">
              <button
                type="button"
                className="user-popover-item"
                onClick={() => {
                  setPopoverOpen(false);
                  onNavigate('auth', { authTab: 'login' });
                }}
              >
                <User size={15} />
                <span>Üye Girişi Yap</span>
              </button>
              <button
                type="button"
                className="user-popover-item"
                onClick={() => {
                  setPopoverOpen(false);
                  onNavigate('auth', { authTab: 'register-customer' });
                }}
              >
                <Plus size={15} />
                <span>Yeni Hesap Oluştur</span>
              </button>
              <div className="user-popover-divider" />
              {themeToggleButton}
            </div>
          ) : (
            <>
              <div className="user-popover-header">
                <div className="user-popover-name">{session.full_name}</div>
                <div className="user-popover-role">
                  {isAgent
                    ? session.agency?.name ?? 'Kurumsal Emlak Ofisi'
                    : 'Bireysel Üye'}
                </div>
              </div>

              <div className="user-popover-list">
                {isAgent ? (
                  <>
                    <button
                      type="button"
                      className="user-popover-item"
                      onClick={() => {
                        setPopoverOpen(false);
                        onNavigate('profile', { profileTab: 'messages' });
                      }}
                    >
                      <MessageCircle size={15} />
                      <span>Müşteri Mesajları</span>
                    </button>
                    <button
                      type="button"
                      className="user-popover-item"
                      onClick={() => {
                        setPopoverOpen(false);
                        onNavigate('profile', { profileTab: 'security' });
                      }}
                    >
                      <ShieldCheck size={15} />
                      <span>Hesap & Güvenlik Ayarları</span>
                    </button>
                    <button
                      type="button"
                      className="user-popover-item"
                      onClick={() => {
                        setPopoverOpen(false);
                        onNavigate('agency');
                      }}
                    >
                      <Store size={15} />
                      <span>Ofis & Danışman Yönetimi</span>
                    </button>
                    <button
                      type="button"
                      className="user-popover-item"
                      onClick={() => {
                        setPopoverOpen(false);
                        onNavigate('agency-storefront', {
                          agencyId: session.agency?.id ?? 1,
                        });
                      }}
                    >
                      <Building2 size={15} />
                      <span>Kurumsal Mağaza Vitrinim</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="user-popover-item"
                      onClick={() => {
                        setPopoverOpen(false);
                        onNavigate('profile', { profileTab: 'favorites' });
                      }}
                    >
                      <Heart size={15} />
                      <span>Favori İlanlarım</span>
                    </button>
                    <button
                      type="button"
                      className="user-popover-item"
                      onClick={() => {
                        setPopoverOpen(false);
                        onNavigate('profile', { profileTab: 'appointments' });
                      }}
                    >
                      <Calendar size={15} />
                      <span>Randevularım</span>
                    </button>
                    <button
                      type="button"
                      className="user-popover-item"
                      onClick={() => {
                        setPopoverOpen(false);
                        onNavigate('profile', { profileTab: 'messages' });
                      }}
                    >
                      <MessageCircle size={15} />
                      <span>Mesajlarım</span>
                    </button>
                    <button
                      type="button"
                      className="user-popover-item"
                      onClick={() => {
                        setPopoverOpen(false);
                        onNavigate('profile', { profileTab: 'sell-requests' });
                      }}
                    >
                      <FileText size={15} />
                      <span>Satış / Kiralama Başvurularım</span>
                    </button>
                    <button
                      type="button"
                      className="user-popover-item"
                      onClick={() => {
                        setPopoverOpen(false);
                        onNavigate('profile', { profileTab: 'security' });
                      }}
                    >
                      <User size={15} />
                      <span>Hesap Bilgilerim & Güvenlik</span>
                    </button>
                  </>
                )}

                <div className="user-popover-divider" />
                {themeToggleButton}
                <div className="user-popover-divider" />
                <button
                  type="button"
                  className="user-popover-item is-danger"
                  onClick={() => {
                    setPopoverOpen(false);
                    onLogout();
                  }}
                >
                  <LogOut size={15} />
                  <span>Çıkış Yap</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
