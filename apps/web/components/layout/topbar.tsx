'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { ROLE_LABELS } from '@/lib/nav';
import { ThemeToggle } from '@/components/theme-toggle';
import { GlobalSearch } from './global-search';
import { MenuIcon, LogoutIcon, ChevronDownIcon } from '@/components/ui/icons';
import { initials } from '@/lib/utils';
import { Role } from '@mechtools/shared';

export function Topbar({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-surface/80 px-4 backdrop-blur-md sm:px-6">
      <button
        className="text-muted-foreground hover:text-foreground lg:hidden"
        onClick={onOpenMobileMenu}
        aria-label="Open menu"
      >
        <MenuIcon />
      </button>
      <div className="hidden flex-1 sm:block">
        <GlobalSearch />
      </div>
      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        <div className="relative" ref={ref}>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface-hover"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
              {initials(user?.name)}
            </div>
            <span className="hidden text-left sm:block">
              <span className="block text-sm font-medium leading-tight">{user?.name}</span>
              <span className="block text-xs leading-tight text-muted-foreground">
                {user ? ROLE_LABELS[user.role as Role] : ''}
              </span>
            </span>
            <ChevronDownIcon className="h-4 w-4 text-muted-foreground" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full mt-2 w-48 animate-fade-in rounded-md border border-border bg-surface py-1 shadow-lg">
              <Link
                href="/dashboard/settings"
                className="block px-3 py-2 text-sm hover:bg-surface-hover"
                onClick={() => setMenuOpen(false)}
              >
                Profile &amp; settings
              </Link>
              <button
                onClick={() => logout()}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-destructive hover:bg-surface-hover"
              >
                <LogoutIcon className="h-4 w-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
