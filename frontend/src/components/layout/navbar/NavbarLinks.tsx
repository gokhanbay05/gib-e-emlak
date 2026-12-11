import React from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import {
  BarChart3,
  Building2,
  Calendar,
  Home,
  KeyRound,
  Store,
  Users,
} from 'lucide-react';
import type { NavDestination } from '../../../types';
import type { AuthTabKey, ProfileTabKey } from '../../../lib/router';
import { cn } from '../../../lib/utils';

export interface NavLinkDef {
  id: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
}

export interface NavbarLinksProps {
  activePage: NavDestination;
  listingType: 'ALL' | 'SATILIK' | 'KIRALIK';
  searchQuery: string;
  isAgent: boolean;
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
}

export function NavbarLinks({
  activePage,
  listingType,
  searchQuery,
  isAgent,
  onNavigate,
}: NavbarLinksProps) {
  const navItems: NavLinkDef[] = isAgent
    ? [
        {
          id: 'agent-vitrin',
          label: 'Vitrin',
          icon: <Home size={16} />,
          active: activePage === 'marketplace',
          onClick: () =>
            onNavigate('marketplace', {
              listingType: 'ALL',
              searchQuery: '',
            }),
        },
        {
          id: 'agent-props',
          label: 'Portföy Yönetimi',
          icon: <Building2 size={16} />,
          active: activePage === 'properties',
          onClick: () => onNavigate('properties', { searchQuery: '' }),
        },
        {
          id: 'agent-cal',
          label: 'Randevu Takvimi',
          icon: <Calendar size={16} />,
          active: activePage === 'calendar',
          onClick: () => onNavigate('calendar', { searchQuery: '' }),
        },
        {
          id: 'agent-cust',
          label: 'Müşteriler',
          icon: <Users size={16} />,
          active: activePage === 'customers',
          onClick: () => onNavigate('customers', { searchQuery: '' }),
        },
        {
          id: 'agent-reports',
          label: 'Analitik',
          icon: <BarChart3 size={16} />,
          active: activePage === 'reports',
          onClick: () => onNavigate('reports', { searchQuery: '' }),
        },
      ]
    : [
        {
          id: 'pub-home',
          label: 'Ana Sayfa',
          icon: <Home size={16} />,
          active:
            activePage === 'marketplace' &&
            listingType === 'ALL' &&
            !searchQuery,
          onClick: () =>
            onNavigate('marketplace', {
              listingType: 'ALL',
              searchQuery: '',
            }),
        },
        {
          id: 'pub-sale',
          label: 'Satılık',
          icon: <Building2 size={16} />,
          active: activePage === 'marketplace' && listingType === 'SATILIK',
          onClick: () =>
            onNavigate('marketplace', {
              listingType: 'SATILIK',
              searchQuery: '',
            }),
        },
        {
          id: 'pub-rent',
          label: 'Kiralık',
          icon: <KeyRound size={16} />,
          active: activePage === 'marketplace' && listingType === 'KIRALIK',
          onClick: () =>
            onNavigate('marketplace', {
              listingType: 'KIRALIK',
              searchQuery: '',
            }),
        },
        {
          id: 'pub-agencies',
          label: 'Emlak Ofisleri',
          icon: <Store size={16} />,
          active:
            activePage === 'agencies-directory' ||
            activePage === 'agency-storefront',
          onClick: () => onNavigate('agencies-directory', { searchQuery: '' }),
        },
      ];

  return (
    <LayoutGroup id="navbar-active-tabs">
      <nav className="navbar-links" aria-label="Ana menü">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cn('navbar-link-item', item.active && 'is-active')}
            onClick={item.onClick}
            title={item.label}
            aria-label={item.label}
          >
            {item.active && (
              <motion.span
                layoutId="navbar-active-pill"
                className="navbar-active-pill-bg"
                transition={{
                  type: 'spring',
                  stiffness: 340,
                  damping: 28,
                  mass: 0.85,
                }}
              />
            )}
            <span className="navbar-link-content">
              {item.icon}
              <span className="navbar-link-label">{item.label}</span>
            </span>
          </button>
        ))}
      </nav>
    </LayoutGroup>
  );
}
