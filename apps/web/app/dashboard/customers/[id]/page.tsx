'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Role } from '@mechtools/shared';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { OrderStatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input, Label, Select, Textarea, FieldError } from '@/components/ui/input';
import { PageSpinner } from '@/components/ui/spinner';
import { EmptyState, ErrorState } from '@/components/ui/state';
import { useResource } from '@/lib/use-paginated';
import { useAuth } from '@/lib/auth-context';
import { CustomerForm, CustomerFormValues } from '@/components/customers/customer-form';
import { FileUploadButton } from '@/components/shared/file-upload-button';
import { CustomerRow, CustomerTransfer, DocumentRow, OrderRow, UserRef } from '@/lib/types';
import { api, absoluteFileUrl } from '@/lib/api-client';
import { useToast } from '@/lib/toast-context';
import { errorMessage, formatCurrency, formatDate, formatDateTime } from '@/lib/utils';

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: customer, loading, error, reload } = useResource<CustomerRow>(`/customers/${params.id}`);
  const [editOpen, setEditOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [salesExecutives, setSalesExecutives] = useState<UserRef[]>([]);
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [transfers, setTransfers] = useState<CustomerTransfer[] | null>(null);

  const canEdit = user?.role !== Role.STORE_MANAGER;
  const canTransfer = user?.role === Role.SUPER_ADMIN || user?.role === Role.ADMIN;

  useEffect(() => {
    api
      .get<{ items: OrderRow[] }>('/orders', { customerId: params.id, limit: 50 })
      .then((res) => setOrders(res.items))
      .catch(() => setOrders([]));
    api
      .get<CustomerTransfer[]>(`/customers/${params.id}/transfer-history`)
      .then(setTransfers)
      .catch(() => setTransfers([]));
  }, [params.id]);

  useEffect(() => {
    if (transferOpen && salesExecutives.length === 0) {
      api.get<UserRef[]>('/users/sales-executives').then(setSalesExecutives).catch(() => {});
    }
  }, [transferOpen, salesExecutives.length]);

  if (loading) return <PageSpinner />;
  if (error || !customer) return <ErrorState message={error ?? 'Customer not found'} onRetry={reload} />;

  async function handleEdit(values: CustomerFormValues) {
    await api.patch(`/customers/${params.id}`, {
      name: values.name,
      companyName: values.companyName || undefined,
      phone: values.phone,
      email: values.email || undefined,
      billingAddress: values.billingAddress || undefined,
      shippingAddress: values.shippingAddress || undefined,
      city: values.city || undefined,
      state: values.state || undefined,
      pincode: values.pincode || undefined,
      gstNumber: values.gstNumber || undefined,
    });
    toast({ title: 'Customer updated', variant: 'success' });
    setEditOpen(false);
    reload();
  }

  return (
    <div>
      <PageHeader
        title={customer.name}
        description={customer.customerCode}
        actions={
          <div className="flex flex-wrap gap-2">
            <FileUploadButton
              label="Upload PO"
              type="CUSTOMER_PO"
              customerId={customer.id}
              onUploaded={() => reload()}
            />
            {canTransfer && (
              <Button variant="outline" onClick={() => setTransferOpen(true)}>
                Transfer ownership
              </Button>
            )}
            {canEdit && <Button onClick={() => setEditOpen(true)}>Edit customer</Button>}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Details</CardTitle>
            <Badge tone={customer.isActive ? 'success' : 'muted'}>{customer.isActive ? 'Active' : 'Inactive'}</Badge>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Company" value={customer.companyName} />
            <Field label="Phone" value={customer.phone} />
            <Field label="Email" value={customer.email} />
            <Field label="Sales Executive" value={customer.salesExecutive?.name} />
            <Field label="City" value={customer.city} />
            <Field label="State" value={customer.state} />
            <Field label="Pincode" value={customer.pincode} />
            <Field label="GST number" value={customer.gstNumber} />
            <Field label="Billing address" value={customer.billingAddress} className="sm:col-span-2" />
            <Field label="Shipping address" value={customer.shippingAddress} className="sm:col-span-2" />
            {canEdit && <Field label="Internal remarks (staff only)" value={customer.internalRemarks} className="sm:col-span-2" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total orders</span>
              <span className="font-medium">{customer._count?.orders ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total visits</span>
              <span className="font-medium">{customer._count?.visits ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Created by</span>
              <span className="font-medium">{customer.createdBy?.name ?? '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Created on</span>
              <span className="font-medium">{formatDate(customer.createdAt)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Order history</CardTitle>
        </CardHeader>
        {orders === null ? (
          <div className="p-5 text-sm text-muted-foreground">Loading...</div>
        ) : orders.length === 0 ? (
          <EmptyState title="No orders yet" description="This customer hasn't placed any orders." />
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Order #</TH>
                <TH>Status</TH>
                <TH>Subtotal</TH>
                <TH>Placed on</TH>
              </TR>
            </THead>
            <TBody>
              {orders.map((o) => (
                <TR key={o.id}>
                  <TD>
                    <Link href={`/dashboard/orders/${o.id}`} className="font-medium text-primary hover:underline">
                      {o.orderNumber}
                    </Link>
                  </TD>
                  <TD>
                    <OrderStatusBadge status={o.status} />
                  </TD>
                  <TD>{formatCurrency(o.subtotal)}</TD>
                  <TD>{formatDate(o.createdAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Transfer history</CardTitle>
        </CardHeader>
        {transfers === null ? (
          <div className="p-5 text-sm text-muted-foreground">Loading...</div>
        ) : transfers.length === 0 ? (
          <EmptyState title="No transfers" description="Ownership of this customer has never changed hands." />
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>From</TH>
                <TH>To</TH>
                <TH>Initiated by</TH>
                <TH>Reason</TH>
                <TH>Date</TH>
              </TR>
            </THead>
            <TBody>
              {transfers.map((t) => (
                <TR key={t.id}>
                  <TD>{t.fromUser?.name}</TD>
                  <TD>{t.toUser?.name}</TD>
                  <TD>{t.initiatedBy?.name}</TD>
                  <TD>{t.reason || '-'}</TD>
                  <TD>{formatDateTime(t.createdAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Documents</CardTitle>
        </CardHeader>
        {!customer.documents || customer.documents.length === 0 ? (
          <EmptyState title="No documents" description="Purchase orders uploaded for this customer will appear here." />
        ) : (
          <CardContent className="space-y-2">
            {customer.documents.map((doc: DocumentRow) => {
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
        )}
      </Card>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} title="Edit customer">
        <CustomerForm
          initial={{
            name: customer.name,
            companyName: customer.companyName ?? '',
            phone: customer.phone,
            email: customer.email ?? '',
            billingAddress: customer.billingAddress ?? '',
            shippingAddress: customer.shippingAddress ?? '',
            city: customer.city ?? '',
            state: customer.state ?? '',
            pincode: customer.pincode ?? '',
            gstNumber: customer.gstNumber ?? '',
          }}
          submitLabel="Save changes"
          onSubmit={handleEdit}
          onCancel={() => setEditOpen(false)}
        />
      </Dialog>

      <TransferDialog
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        salesExecutives={salesExecutives.filter((s) => s.id !== customer.salesExecutiveId)}
        onSubmit={async (toUserId, reason) => {
          await api.patch(`/customers/${params.id}/transfer`, { toUserId, reason: reason || undefined });
          toast({ title: 'Customer transferred', variant: 'success' });
          setTransferOpen(false);
          reload();
          api.get<CustomerTransfer[]>(`/customers/${params.id}/transfer-history`).then(setTransfers).catch(() => {});
        }}
      />
    </div>
  );
}

function Field({ label, value, className }: { label: string; value?: string | null; className?: string }) {
  return (
    <div className={className}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm">{value || '-'}</p>
    </div>
  );
}

function TransferDialog({
  open,
  onClose,
  salesExecutives,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  salesExecutives: UserRef[];
  onSubmit: (toUserId: string, reason: string) => Promise<void>;
}) {
  const [toUserId, setToUserId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setToUserId('');
      setReason('');
      setError(null);
    }
  }, [open]);

  async function submit() {
    if (!toUserId) {
      setError('Select a sales executive');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(toUserId, reason);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Transfer ownership" description="Reassign this customer to another sales executive.">
      <div className="space-y-4">
        <div>
          <Label htmlFor="toUserId">New sales executive</Label>
          <Select id="toUserId" value={toUserId} onChange={(e) => setToUserId(e.target.value)}>
            <option value="">Select...</option>
            {salesExecutives.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <FieldError>{error}</FieldError>
        </div>
        <div>
          <Label htmlFor="reason">Reason (optional)</Label>
          <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={submitting}>
            Transfer
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
