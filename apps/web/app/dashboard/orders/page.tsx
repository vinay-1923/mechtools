'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { OrderStatus, Role } from '@mechtools/shared';
import { PageHeader } from '@/components/shared/page-header';
import { SearchInput } from '@/components/shared/search-input';
import { Card } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { OrderStatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state';
import { usePaginatedList, useDebouncedValue } from '@/lib/use-paginated';
import { useAuth } from '@/lib/auth-context';
import { OrderRow } from '@/lib/types';
import { cn, formatCurrency, formatDate } from '@/lib/utils';

const STATUS_FILTERS: { label: string; value: OrderStatus | 'ALL' }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Pending Approval', value: OrderStatus.PENDING_APPROVAL },
  { label: 'Approved', value: OrderStatus.APPROVED },
  { label: 'Packing', value: OrderStatus.PACKING },
  { label: 'Ready For Dispatch', value: OrderStatus.READY_FOR_DISPATCH },
  { label: 'Dispatched', value: OrderStatus.DISPATCHED },
  { label: 'Delivered', value: OrderStatus.DELIVERED },
  { label: 'Delayed', value: OrderStatus.DELAYED },
  { label: 'Cancelled', value: OrderStatus.CANCELLED },
];

export default function OrdersPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [status, setStatus] = useState<OrderStatus | 'ALL'>('ALL');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);

  useEffect(() => {
    setPage(1);
  }, [status, debouncedSearch]);

  const { data, loading, error, reload } = usePaginatedList<OrderRow>('/orders', {
    page,
    limit: 20,
    search: debouncedSearch || undefined,
    status: status === 'ALL' ? undefined : status,
  });

  const canCreate = user?.role === Role.SALES_EXECUTIVE;

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Track orders across the full lifecycle, from approval to delivery."
        actions={canCreate ? <Button onClick={() => router.push('/dashboard/orders/new')}>+ New order</Button> : undefined}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setStatus(f.value)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
              status === f.value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface text-muted-foreground hover:bg-surface-hover',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <Card>
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search order # or tracking number..." />
        </div>

        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No orders found" description="Try a different filter or search term." />
        ) : (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Order #</TH>
                  <TH>Customer</TH>
                  <TH>Sales Exec</TH>
                  <TH>Status</TH>
                  <TH>Subtotal</TH>
                  <TH>Expected dispatch</TH>
                  <TH>Placed on</TH>
                </TR>
              </THead>
              <TBody>
                {data?.items.map((o) => (
                  <TR key={o.id}>
                    <TD>
                      <Link href={`/dashboard/orders/${o.id}`} className="font-medium text-primary hover:underline">
                        {o.orderNumber}
                      </Link>
                    </TD>
                    <TD>{o.customer?.name ?? '-'}</TD>
                    <TD>{o.salesExecutive?.name ?? '-'}</TD>
                    <TD>
                      <OrderStatusBadge status={o.status} />
                    </TD>
                    <TD>{formatCurrency(o.subtotal)}</TD>
                    <TD>{formatDate(o.expectedDispatchDate)}</TD>
                    <TD>{formatDate(o.createdAt)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            {data && (
              <Pagination
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                total={data.meta.total}
                limit={data.meta.limit}
                onChange={setPage}
              />
            )}
          </>
        )}
      </Card>
    </div>
  );
}
