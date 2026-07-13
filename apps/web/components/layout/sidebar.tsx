'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Role } from '@mechtools/shared';
import { NAV_ITEMS } from '@/lib/nav';
import { NAV_ICON_MAP, CloseIcon } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

export function Sidebar({
  role,
  mobileOpen,
  onCloseMobile,
}: {
  role: Role;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((item) => item.roles.includes(role));

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-border px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-bold text-primary-foreground">
          M
        </div>
        <span className="text-base font-semibold">MECHTOOLS</span>
        <button
          className="ml-auto text-muted-foreground hover:text-foreground lg:hidden"
          onClick={onCloseMobile}
          aria-label="Close menu"
        >
          <CloseIcon />
        </button>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {items.map((item) => {
          const Icon = NAV_ICON_MAP[item.icon];
          const active = item.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-surface-hover hover:text-foreground',
              )}
            >
              <Icon className="h-[18px] w-[18px]" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border px-5 py-4 text-xs text-muted-foreground">
        MECHFORCE &middot; {new Date().getFullYear()}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-border bg-surface lg:block">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={onCloseMobile} />
          <aside className="absolute left-0 top-0 h-full w-64 animate-slide-up bg-surface shadow-xl">{content}</aside>
        </div>
      )}
    </>
  );
}
