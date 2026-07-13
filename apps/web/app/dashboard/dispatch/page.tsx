'use client';

import { useState } from 'react';
import Link from 'next/link';
import { OrderStatus } from '@mechtools/shared';
import { PageHeader } from '@/components/shared/page-header';
import { Card } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { OrderStatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state';
import { usePaginatedList } from '@/lib/use-paginated';
import { api } from '@/lib/api-client';
import { useToast } from '@/lib/toast-context';
import { OrderRow } from '@/lib/types';
import { errorMessage, formatDate } from '@/lib/utils';
import { DispatchDialog } from '@/components/orders/action-dialogs';

const QUEUE_TABS = [
  { label: 'Approved (ready to pack)', value: OrderStatus.APPROVED },
  { label: 'Packing', value: OrderStatus.PACKING },
  { label: 'Ready For Dispatch', value: OrderStatus.READY_FOR_DISPATCH },
  { label: 'Dispatched', value: OrderStatus.DISPATCHED },
];

export default function DispatchQueuePage() {
  const [status, setStatus] = useState<OrderStatus>(OrderStatus.APPROVED);
  const [page, setPage] = useState(1);
  const [dispatchTarget, setDispatchTarget] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { toast } = useToast();

  const { data, loading, error, reload } = usePaginatedList<OrderRow>('/orders', { page, limit: 20, status });

  async function quickAction(orderId: string, path: string, method: 'post' | 'patch', label: string) {
    setBusyId(orderId);
    try {
      await (method === 'post' ? api.post(path) : api.patch(path));
      toast({ title: label, variant: 'success' });
      reload();
    } catch (err) {
      toast({ title: 'Action failed', description: errorMessage(err), variant: 'error' });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeader title="Dispatch Queue" description="Approved, packing and ready-for-dispatch orders that need action." />
      <Tabs
        tabs={QUEUE_TABS}
        active={status}
        onChange={(v) => {
          setStatus(v as OrderStatus);
          setPage(1);
        }}
      />

      <Card>
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="Nothing here" description="No orders currently in this stage." />
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Order #</TH>
                <TH>Customer</TH>
                <TH>Status</TH>
                <TH>Expected dispatch</TH>
                <TH></TH>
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
                  <TD>
                    <OrderStatusBadge status={o.status} />
                  </TD>
                  <TD>{formatDate(o.expectedDispatchDate)}</TD>
                  <TD>
                    {o.status === OrderStatus.APPROVED && (
                      <Button
                        size="sm"
                        loading={busyId === o.id}
                        onClick={() => quickAction(o.id, `/orders/${o.id}/dispatch/packing`, 'post', 'Packing started')}
                      >
                        Start Packing
                      </Button>
                    )}
                    {o.status === OrderStatus.PACKING && (
                      <Button
                        size="sm"
                        loading={busyId === o.id}
                        onClick={() => quickAction(o.id, `/orders/${o.id}/dispatch/ready`, 'patch', 'Marked ready')}
                      >
                        Mark Ready
                      </Button>
                    )}
                    {o.status === OrderStatus.READY_FOR_DISPATCH && (
                      <Button size="sm" onClick={() => setDispatchTarget(o.id)}>
                        Dispatch
                      </Button>
                    )}
                    {o.status === OrderStatus.DISPATCHED && (
                      <Button
                        size="sm"
                        variant="success"
                        loading={busyId === o.id}
                        onClick={() => quickAction(o.id, `/orders/${o.id}/dispatch/delivered`, 'patch', 'Marked delivered')}
                      >
                        Mark Delivered
                      </Button>
                    )}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <DispatchDialog
        open={!!dispatchTarget}
        onClose={() => setDispatchTarget(null)}
        onConfirm={async (values) => {
          await api.patch(`/orders/${dispatchTarget}/dispatch/dispatch`, {
            courier: values.courier || undefined,
            transportName: values.transportName,
            lrNumber: values.lrNumber || undefined,
            vehicleNumber: values.vehicleNumber,
            driverName: values.driverName,
            trackingNumber: values.trackingNumber || undefined,
          });
          toast({ title: 'Order dispatched', variant: 'success' });
          setDispatchTarget(null);
          reload();
        }}
      />
    </div>
  );
}
