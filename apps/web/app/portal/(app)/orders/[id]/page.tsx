'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { OrderStatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageSpinner } from '@/components/ui/spinner';
import { ErrorState } from '@/components/ui/state';
import { useResource } from '@/lib/use-paginated';
import { useToast } from '@/lib/toast-context';
import { OrderRow } from '@/lib/types';
import { api, absoluteFileUrl } from '@/lib/api-client';
import { errorMessage, formatCurrency, formatDate, formatDateTime } from '@/lib/utils';
import { StatusTimeline } from '@/components/orders/status-timeline';

export default function PortalOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const { data: order, loading, error, reload } = useResource<OrderRow>(`/orders/${params.id}`);
  const [repeating, setRepeating] = useState(false);

  if (loading) return <PageSpinner />;
  if (error || !order) return <ErrorState message={error ?? 'Order not found'} onRetry={reload} />;

  const challan = order.documents?.find((d) => d.type === 'DELIVERY_CHALLAN');

  async function repeatOrder() {
    setRepeating(true);
    try {
      const newOrder = await api.post<{ id: string }>(`/orders/${order!.id}/repeat`);
      toast({ title: 'Order placed again', variant: 'success' });
      router.push(`/portal/orders/${newOrder.id}`);
    } catch (err) {
      toast({ title: 'Could not repeat order', description: errorMessage(err), variant: 'error' });
    } finally {
      setRepeating(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={order.orderNumber}
        description={`Placed ${formatDate(order.createdAt)}`}
        actions={<OrderStatusBadge status={order.status} />}
      />

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Delivery details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Expected dispatch date" value={formatDate(order.expectedDispatchDate)} />
            {order.delayReason && <Row label="Delay reason" value={order.delayReason} />}
            <Row label="Tracking number" value={order.dispatch?.trackingNumber ?? '-'} />
            <Row label="Transport" value={order.dispatch?.transportName ?? '-'} />
            <Row label="Dispatched on" value={formatDate(order.dispatch?.dispatchDate)} />
            <Row label="Delivered on" value={formatDate(order.dispatch?.deliveredAt)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Items</CardTitle>
          </CardHeader>
          <Table>
            <THead>
              <TR>
                <TH>Product</TH>
                <TH className="text-right">Qty</TH>
                <TH className="text-right">Unit price</TH>
                <TH className="text-right">Total</TH>
              </TR>
            </THead>
            <TBody>
              {order.items.map((item) => (
                <TR key={item.id}>
                  <TD className="font-medium">{item.product?.name ?? item.productId}</TD>
                  <TD className="text-right">{item.quantity}</TD>
                  <TD className="text-right">{formatCurrency(item.unitPrice)}</TD>
                  <TD className="text-right font-medium">{formatCurrency(item.total)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <CardContent className="flex justify-end border-t border-border">
            <p className="text-lg font-semibold">{formatCurrency(order.subtotal)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status history</CardTitle>
          </CardHeader>
          <StatusTimeline history={order.statusHistory ?? []} />
        </Card>

        <div className="flex flex-wrap gap-2">
          {challan && (
            <a href={absoluteFileUrl(challan.url) ?? '#'} target="_blank" rel="noreferrer">
              <Button variant="outline">Download Delivery Challan</Button>
            </a>
          )}
          <Button loading={repeating} onClick={repeatOrder}>
            Repeat this order
          </Button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
