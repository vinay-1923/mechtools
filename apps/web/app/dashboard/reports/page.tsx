'use client';

import { useState } from 'react';
import { Role, OrderStatus } from '@mechtools/shared';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Select, Label, Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState } from '@/components/ui/state';
import { PageSpinner } from '@/components/ui/spinner';
import { api, downloadFile } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/lib/toast-context';
import { errorMessage, formatCurrency, formatDate, formatDateTime } from '@/lib/utils';

type ReportKind = 'dispatch' | 'sales-executives' | 'customers' | 'inventory' | 'daily' | 'monthly';

const ADMIN_REPORTS: { label: string; value: ReportKind }[] = [
  { label: 'Dispatch report', value: 'dispatch' },
  { label: 'Sales executive report', value: 'sales-executives' },
  { label: 'Customer report', value: 'customers' },
  { label: 'Inventory report', value: 'inventory' },
  { label: 'Daily report', value: 'daily' },
  { label: 'Monthly report', value: 'monthly' },
];

export default function ReportsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === Role.SUPER_ADMIN || user?.role === Role.ADMIN;

  const [kind, setKind] = useState<ReportKind>('dispatch');
  const [date, setDate] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [exportStatus, setExportStatus] = useState('');
  const [exporting, setExporting] = useState(false);

  const [rows, setRows] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runReport() {
    setLoading(true);
    setError(null);
    setRows(null);
    try {
      let path = `/reports/${kind}`;
      let params: Record<string, string> = {};
      if (kind === 'daily') params = { date: date || undefined } as any;
      if (kind === 'monthly') params = { year, month } as any;
      const result = await api.get(path, params);
      setRows(result);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function exportExcel() {
    setExporting(true);
    try {
      await downloadFile('/reports/export/orders.xlsx', 'orders.xlsx', exportStatus ? { status: exportStatus } : undefined);
    } catch (err) {
      toast({ title: 'Export failed', description: errorMessage(err), variant: 'error' });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Generate operational reports and export order data."
        actions={
          <div className="flex items-center gap-2">
            <Select value={exportStatus} onChange={(e) => setExportStatus(e.target.value)} className="w-48">
              <option value="">All statuses</option>
              {Object.values(OrderStatus).map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </Select>
            <Button variant="outline" loading={exporting} onClick={exportExcel}>
              Export Excel
            </Button>
          </div>
        }
      />

      {isAdmin && (
        <Card className="mb-4">
          <CardContent className="flex flex-wrap items-end gap-4">
            <div>
              <Label htmlFor="report-kind">Report</Label>
              <Select id="report-kind" value={kind} onChange={(e) => setKind(e.target.value as ReportKind)} className="w-56">
                {ADMIN_REPORTS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </Select>
            </div>
            {kind === 'daily' && (
              <div>
                <Label htmlFor="report-date">Date</Label>
                <Input id="report-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
            )}
            {kind === 'monthly' && (
              <>
                <div>
                  <Label htmlFor="report-year">Year</Label>
                  <Input id="report-year" type="number" value={year} onChange={(e) => setYear(e.target.value)} className="w-28" />
                </div>
                <div>
                  <Label htmlFor="report-month">Month</Label>
                  <Input id="report-month" type="number" min={1} max={12} value={month} onChange={(e) => setMonth(e.target.value)} className="w-20" />
                </div>
              </>
            )}
            <Button onClick={runReport} loading={loading}>
              Run report
            </Button>
          </CardContent>
        </Card>
      )}

      {!isAdmin && (
        <EmptyState
          title="Limited report access"
          description="Only Super Admin and Admin can run detailed reports. Use Export Excel above to download your scoped orders."
        />
      )}

      {isAdmin && (
        <Card>
          {error ? (
            <ErrorState message={error} onRetry={runReport} />
          ) : loading ? (
            <PageSpinner />
          ) : rows === null ? (
            <EmptyState title="No report run yet" description="Choose a report type and click Run report." />
          ) : (
            <ReportTable kind={kind} rows={rows} />
          )}
        </Card>
      )}
    </div>
  );
}

function ReportTable({ kind, rows }: { kind: ReportKind; rows: any }) {
  if (kind === 'dispatch') {
    const items = rows as any[];
    if (items.length === 0) return <EmptyState title="No dispatches found" />;
    return (
      <Table>
        <THead>
          <TR>
            <TH>Order #</TH>
            <TH>Customer</TH>
            <TH>Packed by</TH>
            <TH>Transport</TH>
            <TH>Tracking #</TH>
            <TH>Dispatched</TH>
          </TR>
        </THead>
        <TBody>
          {items.map((d) => (
            <TR key={d.id}>
              <TD>{d.order?.orderNumber}</TD>
              <TD>{d.order?.customer?.name}</TD>
              <TD>{d.packedBy?.name ?? '-'}</TD>
              <TD>{d.transportName ?? '-'}</TD>
              <TD>{d.trackingNumber ?? '-'}</TD>
              <TD>{formatDate(d.dispatchDate)}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    );
  }

  if (kind === 'sales-executives') {
    const items = rows as any[];
    if (items.length === 0) return <EmptyState title="No data for this period" />;
    return (
      <Table>
        <THead>
          <TR>
            <TH>Sales Executive</TH>
            <TH className="text-right">Order count</TH>
            <TH className="text-right">Total value</TH>
          </TR>
        </THead>
        <TBody>
          {items.map((r, idx) => (
            <TR key={idx}>
              <TD className="font-medium">{r.salesExecutive?.name ?? '-'}</TD>
              <TD className="text-right">{r.orderCount}</TD>
              <TD className="text-right">{formatCurrency(r.totalValue)}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    );
  }

  if (kind === 'customers') {
    const items = rows as any[];
    if (items.length === 0) return <EmptyState title="No customers found" />;
    return (
      <Table>
        <THead>
          <TR>
            <TH>Customer</TH>
            <TH className="text-right">Total orders</TH>
            <TH className="text-right">Total visits</TH>
            <TH className="text-right">Total order value</TH>
          </TR>
        </THead>
        <TBody>
          {items.map((c) => (
            <TR key={c.id}>
              <TD className="font-medium">{c.name}</TD>
              <TD className="text-right">{c.totalOrders}</TD>
              <TD className="text-right">{c.totalVisits}</TD>
              <TD className="text-right">{formatCurrency(c.totalOrderValue)}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    );
  }

  if (kind === 'inventory') {
    const items = rows as any[];
    if (items.length === 0) return <EmptyState title="No stock records found" />;
    return (
      <Table>
        <THead>
          <TR>
            <TH>Product</TH>
            <TH>SKU</TH>
            <TH>Warehouse</TH>
            <TH className="text-right">Available</TH>
            <TH>Status</TH>
          </TR>
        </THead>
        <TBody>
          {items.map((r, idx) => (
            <TR key={idx}>
              <TD className="font-medium">{r.product}</TD>
              <TD className="text-muted-foreground">{r.sku}</TD>
              <TD>{r.warehouse}</TD>
              <TD className="text-right">{r.availableStock}</TD>
              <TD>{r.lowStock ? <Badge tone="destructive">Low stock</Badge> : <Badge tone="success">OK</Badge>}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    );
  }

  // daily / monthly
  const r = rows as { from: string; to: string; ordersCreated: number; ordersDelivered: number; totalOrderValue: string | number };
  return (
    <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      <Metric label="Period start" value={formatDateTime(r.from)} />
      <Metric label="Period end" value={formatDateTime(r.to)} />
      <Metric label="Orders created" value={String(r.ordersCreated)} />
      <Metric label="Orders delivered" value={String(r.ordersDelivered)} />
      <Metric label="Total order value" value={formatCurrency(r.totalOrderValue)} />
    </CardContent>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}
