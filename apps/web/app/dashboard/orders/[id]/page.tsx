'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { OrderStatus, Role } from '@mechtools/shared';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { OrderStatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageSpinner } from '@/components/ui/spinner';
import { ErrorState } from '@/components/ui/state';
import { useResource } from '@/lib/use-paginated';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import { OrderRow } from '@/lib/types';
import { api, absoluteFileUrl } from '@/lib/api-client';
import { errorMessage, formatCurrency, formatDate, formatDateTime } from '@/lib/utils';
import { StatusTimeline } from '@/components/orders/status-timeline';
import { ReasonDialog, DispatchDialog } from '@/components/orders/action-dialogs';
import { FileUploadButton } from '@/components/shared/file-upload-button';
import type { DocumentRow } from '@/lib/types';

type DialogKind = 'approve' | 'reject' | 'cancel' | 'delay' | 'dispatch' | null;

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: order, loading, error, reload } = useResource<OrderRow>(`/orders/${params.id}`);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [busy, setBusy] = useState<string | null>(null);

  if (loading) return <PageSpinner />;
  if (error || !order) return <ErrorState message={error ?? 'Order not found'} onRetry={reload} />;

  const role = user?.role as Role;
  const isAdmin = role === Role.SUPER_ADMIN || role === Role.ADMIN;
  const isStoreManager = role === Role.STORE_MANAGER;
  const isSalesExec = role === Role.SALES_EXECUTIVE;
  const status = order.status;

  async function runAction(name: string, fn: () => Promise<unknown>, successMsg: string) {
    setBusy(name);
    try {
      await fn();
      toast({ title: successMsg, variant: 'success' });
      reload();
    } catch (err) {
      toast({ title: 'Action failed', description: errorMessage(err), variant: 'error' });
    } finally {
      setBusy(null);
    }
  }

  async function generateDocument(type: 'challan' | 'packing-slip', label: string) {
    setBusy(type);
    try {
      const doc = await api.post<{ url: string }>(`/orders/${order!.id}/dispatch/documents/${type}`);
      toast({ title: `${label} generated`, variant: 'success' });
      const url = absoluteFileUrl(doc.url);
      if (url) window.open(url, '_blank');
      reload();
    } catch (err) {
      toast({ title: 'Failed to generate document', description: errorMessage(err), variant: 'error' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <PageHeader
        title={order.orderNumber}
        description={`Placed ${formatDateTime(order.createdAt)} via ${order.source === 'CUSTOMER' ? 'customer portal' : 'sales executive'}`}
        actions={<OrderStatusBadge status={status} />}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {isAdmin && status === OrderStatus.PENDING_APPROVAL && (
          <Button size="sm" variant="success" onClick={() => setDialog('approve')}>
            Approve
          </Button>
        )}
        {isAdmin && status === OrderStatus.PENDING_APPROVAL && (
          <Button size="sm" variant="destructive" onClick={() => setDialog('reject')}>
            Reject
          </Button>
        )}
        {isAdmin && ![OrderStatus.DISPATCHED, OrderStatus.DELIVERED, OrderStatus.CANCELLED].includes(status) && (
          <Button size="sm" variant="outline" onClick={() => setDialog('cancel')}>
            Cancel
          </Button>
        )}
        {(isAdmin || isStoreManager) &&
          [OrderStatus.APPROVED, OrderStatus.PACKING, OrderStatus.READY_FOR_DISPATCH].includes(status) && (
            <Button size="sm" variant="outline" onClick={() => setDialog('delay')}>
              Delay
            </Button>
          )}
        {(isAdmin || isStoreManager) && status === OrderStatus.APPROVED && (
          <Button
            size="sm"
            loading={busy === 'packing'}
            onClick={() => runAction('packing', () => api.post(`/orders/${order.id}/dispatch/packing`), 'Packing started')}
          >
            Start Packing
          </Button>
        )}
        {(isAdmin || isStoreManager) && status === OrderStatus.PACKING && (
          <Button
            size="sm"
            loading={busy === 'ready'}
            onClick={() => runAction('ready', () => api.patch(`/orders/${order.id}/dispatch/ready`), 'Marked ready for dispatch')}
          >
            Mark Ready For Dispatch
          </Button>
        )}
        {(isAdmin || isStoreManager) && status === OrderStatus.READY_FOR_DISPATCH && (
          <Button size="sm" onClick={() => setDialog('dispatch')}>
            Dispatch order
          </Button>
        )}
        {(isAdmin || isStoreManager) && status === OrderStatus.DISPATCHED && (
          <Button
            size="sm"
            variant="success"
            loading={busy === 'delivered'}
            onClick={() => runAction('delivered', () => api.patch(`/orders/${order.id}/dispatch/delivered`), 'Marked delivered')}
          >
            Mark Delivered
          </Button>
        )}
        {(isAdmin || isStoreManager) && (
          <>
            <Button size="sm" variant="outline" loading={busy === 'challan'} onClick={() => generateDocument('challan', 'Delivery challan')}>
              Generate Delivery Challan
            </Button>
            <Button size="sm" variant="outline" loading={busy === 'packing-slip'} onClick={() => generateDocument('packing-slip', 'Packing slip')}>
              Generate Packing Slip
            </Button>
          </>
        )}
        {(isAdmin || isStoreManager) &&
          ![OrderStatus.PENDING_APPROVAL, OrderStatus.CANCELLED].includes(status) && (
            <FileUploadButton
              label="Add Dispatch Photo"
              type="DISPATCH_PHOTO"
              orderId={order.id}
              accept="image/*"
              onUploaded={async (doc) => {
                await api.post(`/orders/${order.id}/dispatch/photo`, { photoUrl: doc.url });
                reload();
              }}
            />
          )}
        {(isAdmin || isSalesExec) && (
          <FileUploadButton
            label="Upload Customer PO"
            type="CUSTOMER_PO"
            orderId={order.id}
            onUploaded={() => reload()}
          />
        )}
        {isSalesExec && (
          <Button
            size="sm"
            variant="outline"
            loading={busy === 'repeat'}
            onClick={() =>
              runAction(
                'repeat',
                async () => {
                  const newOrder = await api.post<{ id: string }>(`/orders/${order.id}/repeat`);
                  router.push(`/dashboard/orders/${newOrder.id}`);
                },
                'Order repeated',
              )
            }
          >
            Repeat this order
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
            </CardHeader>
            <Table>
              <THead>
                <TR>
                  <TH>Product</TH>
                  <TH>SKU</TH>
                  <TH className="text-right">Qty</TH>
                  <TH className="text-right">Unit price</TH>
                  <TH className="text-right">Total</TH>
                </TR>
              </THead>
              <TBody>
                {order.items.map((item) => (
                  <TR key={item.id}>
                    <TD className="font-medium">{item.product?.name ?? item.productId}</TD>
                    <TD className="text-muted-foreground">{item.product?.sku ?? '-'}</TD>
                    <TD className="text-right">{item.quantity}</TD>
                    <TD className="text-right">{formatCurrency(item.unitPrice)}</TD>
                    <TD className="text-right font-medium">{formatCurrency(item.total)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <CardContent className="flex justify-end border-t border-border">
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Subtotal</p>
                <p className="text-lg font-semibold">{formatCurrency(order.subtotal)}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Status history</CardTitle>
            </CardHeader>
            <StatusTimeline history={order.statusHistory ?? []} />
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <Link href={`/dashboard/customers/${order.customerId}`} className="font-medium text-primary hover:underline">
                {order.customer?.name}
              </Link>
              {order.customer?.companyName && <p className="text-muted-foreground">{order.customer.companyName}</p>}
              <p className="text-muted-foreground">{order.customer?.phone}</p>
              <div className="mt-3 border-t border-border pt-3">
                <p className="text-xs text-muted-foreground">Sales executive</p>
                <p>{order.salesExecutive?.name ?? '-'}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Dispatch info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Expected dispatch" value={formatDate(order.expectedDispatchDate)} />
              {order.delayReason && <Row label="Delay reason" value={order.delayReason} />}
              {order.rejectedReason && <Row label="Rejection reason" value={order.rejectedReason} />}
              {isAdmin && ![OrderStatus.DELIVERED, OrderStatus.CANCELLED].includes(status) ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Dispatch priority</span>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 w-6 p-0"
                      loading={busy === 'priority-down'}
                      onClick={() =>
                        runAction(
                          'priority-down',
                          () => api.patch(`/orders/${order.id}/priority`, { priority: Math.max(0, order.dispatchPriority - 1) }),
                          'Priority updated',
                        )
                      }
                    >
                      -
                    </Button>
                    <span className="w-6 text-center font-medium">{order.dispatchPriority}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 w-6 p-0"
                      loading={busy === 'priority-up'}
                      onClick={() =>
                        runAction(
                          'priority-up',
                          () => api.patch(`/orders/${order.id}/priority`, { priority: order.dispatchPriority + 1 }),
                          'Priority updated',
                        )
                      }
                    >
                      +
                    </Button>
                  </div>
                </div>
              ) : (
                <Row label="Priority" value={String(order.dispatchPriority)} />
              )}
              {order.dispatch && (
                <>
                  <Row label="Challan #" value={order.dispatch.challanNumber ?? '-'} />
                  <Row label="Transport" value={order.dispatch.transportName ?? '-'} />
                  <Row label="Vehicle" value={order.dispatch.vehicleNumber ?? '-'} />
                  <Row label="Driver" value={order.dispatch.driverName ?? '-'} />
                  <Row label="Tracking #" value={order.dispatch.trackingNumber ?? '-'} />
                  <Row label="Dispatched on" value={formatDate(order.dispatch.dispatchDate)} />
                  <Row label="Delivered on" value={formatDate(order.dispatch.deliveredAt)} />
                  {order.dispatch.dispatchPhotos.length > 0 && (
                    <div className="border-t border-border pt-2">
                      <p className="mb-1.5 text-xs text-muted-foreground">Dispatch photos</p>
                      <div className="flex flex-wrap gap-2">
                        {order.dispatch.dispatchPhotos.map((photo, i) => {
                          const url = absoluteFileUrl(photo);
                          return (
                            <a key={i} href={url ?? '#'} target="_blank" rel="noreferrer">
                              <img
                                src={url ?? ''}
                                alt={`Dispatch photo ${i + 1}`}
                                className="h-14 w-14 rounded-md border border-border object-cover"
                              />
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
              {order.remarks && <Row label="Remarks" value={order.remarks} />}
            </CardContent>
          </Card>

          {order.documents && order.documents.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Documents</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {order.documents.map((doc) => {
                  const url = absoluteFileUrl(doc.url);
                  return (
                    <a
                      key={doc.id}
                      href={url ?? '#'}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm hover:bg-surface-hover"
                    >
                      <span>{doc.fileName ?? doc.type}</span>
                      <span className="text-xs text-primary">Download</span>
                    </a>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <ReasonDialog
        open={dialog === 'approve'}
        onClose={() => setDialog(null)}
        title="Approve order"
        reasonLabel="Expected dispatch date is optional"
        showDate
        dateLabel="Expected dispatch date (optional)"
        confirmLabel="Approve"
        onConfirm={async (_reason, date) => {
          await api.patch(`/orders/${order.id}/approve`, { expectedDispatchDate: date });
          toast({ title: 'Order approved', variant: 'success' });
          setDialog(null);
          reload();
        }}
      />
      <ReasonDialog
        open={dialog === 'reject'}
        onClose={() => setDialog(null)}
        title="Reject order"
        reasonLabel="Reason"
        reasonRequired
        confirmLabel="Reject order"
        variant="destructive"
        onConfirm={async (reason) => {
          await api.patch(`/orders/${order.id}/reject`, { reason });
          toast({ title: 'Order rejected', variant: 'success' });
          setDialog(null);
          reload();
        }}
      />
      <ReasonDialog
        open={dialog === 'cancel'}
        onClose={() => setDialog(null)}
        title="Cancel order"
        reasonLabel="Reason (optional)"
        confirmLabel="Cancel order"
        variant="destructive"
        onConfirm={async (reason) => {
          await api.patch(`/orders/${order.id}/cancel`, { reason: reason || undefined });
          toast({ title: 'Order cancelled', variant: 'success' });
          setDialog(null);
          reload();
        }}
      />
      <ReasonDialog
        open={dialog === 'delay'}
        onClose={() => setDialog(null)}
        title="Delay order"
        reasonLabel="Delay reason"
        reasonRequired
        showDate
        dateLabel="New expected dispatch date (optional)"
        confirmLabel="Confirm delay"
        onConfirm={async (reason, date) => {
          await api.patch(`/orders/${order.id}/delay`, { delayReason: reason, newExpectedDispatchDate: date });
          toast({ title: 'Order marked as delayed', variant: 'success' });
          setDialog(null);
          reload();
        }}
      />
      <DispatchDialog
        open={dialog === 'dispatch'}
        onClose={() => setDialog(null)}
        onConfirm={async (values) => {
          await api.patch(`/orders/${order.id}/dispatch/dispatch`, {
            courier: values.courier || undefined,
            transportName: values.transportName,
            lrNumber: values.lrNumber || undefined,
            vehicleNumber: values.vehicleNumber,
            driverName: values.driverName,
            trackingNumber: values.trackingNumber || undefined,
          });
          toast({ title: 'Order dispatched', variant: 'success' });
          setDialog(null);
          reload();
        }}
      />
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
