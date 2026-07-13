'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api-client';
import { useDebouncedValue } from '@/lib/use-paginated';
import { SearchIcon } from '@/components/ui/icons';
import { Spinner } from '@/components/ui/spinner';

interface SearchResults {
  customers: { id: string; name: string; companyName?: string | null; customerCode: string }[];
  products: { id: string; name: string; sku: string }[];
  orders: { id: string; orderNumber: string; status: string; customer?: { name: string } }[];
  salesExecutives: { id: string; name: string; email: string }[];
}

export function GlobalSearch() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults | null>(null);
  const debounced = useDebouncedValue(query, 300);
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    if (debounced.trim().length < 2) {
      setResults(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api
      .get<SearchResults>('/search', { q: debounced.trim() })
      .then((res) => {
        if (!cancelled) setResults(res);
      })
      .catch(() => {
        if (!cancelled) setResults(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const hasResults =
    results &&
    (results.customers.length + results.products.length + results.orders.length + results.salesExecutives.length) > 0;

  function go(href: string) {
    setOpen(false);
    setQuery('');
    router.push(href);
  }

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search customers, orders, products..."
          className="h-9 w-full rounded-md border border-input bg-surface pl-9 pr-3 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      {open && debounced.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-96 overflow-y-auto rounded-lg border border-border bg-surface shadow-xl animate-fade-in">
          {loading && (
            <div className="flex items-center justify-center py-6">
              <Spinner className="h-5 w-5" />
            </div>
          )}
          {!loading && !hasResults && (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">No results for "{debounced}"</p>
          )}
          {!loading && results && (
            <div className="divide-y divide-border">
              {results.customers.length > 0 && (
                <SearchGroup title="Customers">
                  {results.customers.map((c) => (
                    <SearchRow
                      key={c.id}
                      primary={c.name}
                      secondary={c.companyName ?? c.customerCode}
                      onClick={() => go(`/dashboard/customers/${c.id}`)}
                    />
                  ))}
                </SearchGroup>
              )}
              {results.orders.length > 0 && (
                <SearchGroup title="Orders">
                  {results.orders.map((o) => (
                    <SearchRow
                      key={o.id}
                      primary={o.orderNumber}
                      secondary={`${o.customer?.name ?? ''} · ${o.status.replace(/_/g, ' ')}`}
                      onClick={() => go(`/dashboard/orders/${o.id}`)}
                    />
                  ))}
                </SearchGroup>
              )}
              {results.products.length > 0 && (
                <SearchGroup title="Products">
                  {results.products.map((p) => (
                    <SearchRow
                      key={p.id}
                      primary={p.name}
                      secondary={p.sku}
                      onClick={() => go(`/dashboard/inventory?product=${p.id}`)}
                    />
                  ))}
                </SearchGroup>
              )}
              {results.salesExecutives.length > 0 && (
                <SearchGroup title="Sales Executives">
                  {results.salesExecutives.map((s) => (
                    <SearchRow key={s.id} primary={s.name} secondary={s.email} onClick={() => go('/dashboard/users')} />
                  ))}
                </SearchGroup>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SearchGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="py-1.5">
      <p className="px-4 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}

function SearchRow({ primary, secondary, onClick }: { primary: string; secondary?: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex w-full flex-col items-start px-4 py-2 text-left text-sm hover:bg-surface-hover"
    >
      <span className="font-medium text-foreground">{primary}</span>
      {secondary && <span className="text-xs text-muted-foreground">{secondary}</span>}
    </button>
  );
}
