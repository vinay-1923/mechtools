'use client';

import Link from 'next/link';
import { useResource } from '@/lib/use-paginated';
import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/shared/stat-card';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { CardSkeleton, TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state';
import { OrdersIcon, ReportsIcon, DispatchIcon } from '@/components/ui/icons';

interface DashboardData {
  counts: { pendingApproval: number; delayed: number; readyForDispatch: number };
  pendingByCustomer: { id: string; count: number; entity?: { name: string; companyName?: string | null } }[];
  pendingBySalesExecutive: { id: string; count: number; entity?: { name: string } }[];
  pendingByProduct: { product?: { id: string; name: string; sku: string }; pendingQuantity: number }[];
}

export default function DashboardPage() {
  const { data, loading, error, reload } = useResource<DashboardData>('/reports/dashboard');

  return (
    <div>
      <PageHeader
        title="Pending Orders"
        description="A live snapshot of orders that need attention, scoped to your role."
      />

      {error && <ErrorState message={error} onRetry={reload} />}

      {!error && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {loading || !data ? (
              <>
                <CardSkeleton />
                <CardSkeleton />
                <CardSkeleton />
              </>
            ) : (
              <>
                <StatCard
                  label="Pending Approval"
                  value={data.counts.pendingApproval}
                  tone="warning"
                  icon={<OrdersIcon className="h-4 w-4" />}
                />
                <StatCard
                  label="Delayed"
                  value={data.counts.delayed}
                  tone="destructive"
                  icon={<DispatchIcon className="h-4 w-4" />}
                />
                <StatCard
                  label="Ready For Dispatch"
                  value={data.counts.readyForDispatch}
                  tone="success"
                  icon={<ReportsIcon className="h-4 w-4" />}
                />
              </>
            )}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Pending By Customer</CardTitle>
              </CardHeader>
              {loading || !data ? (
                <TableSkeleton rows={4} cols={2} />
              ) : data.pendingByCustomer.length === 0 ? (
                <EmptyState title="Nothing pending" description="No customers currently have pending or delayed orders." />
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Customer</TH>
                      <TH className="text-right">Pending</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {data.pendingByCustomer.map((row) => (
                      <TR key={row.id}>
                        <TD>
                          <Link href={`/dashboard/customers/${row.id}`} className="font-medium text-primary hover:underline">
                            {row.entity?.name ?? row.id}
                          </Link>
                          {row.entity?.companyName && (
                            <p className="text-xs text-muted-foreground">{row.entity.companyName}</p>
                          )}
                        </TD>
                        <TD className="text-right font-medium">{row.count}</TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Pending By Sales Executive</CardTitle>
              </CardHeader>
              {loading || !data ? (
                <TableSkeleton rows={4} cols={2} />
              ) : data.pendingBySalesExecutive.length === 0 ? (
                <EmptyState title="Nothing pending" description="No sales executives currently have pending orders." />
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Sales Executive</TH>
                      <TH className="text-right">Pending</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {data.pendingBySalesExecutive.map((row) => (
                      <TR key={row.id}>
                        <TD className="font-medium">{row.entity?.name ?? row.id}</TD>
                        <TD className="text-right font-medium">{row.count}</TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Pending By Product</CardTitle>
              </CardHeader>
              {loading || !data ? (
                <TableSkeleton rows={4} cols={3} />
              ) : data.pendingByProduct.length === 0 ? (
                <EmptyState title="Nothing pending" description="No products are currently on pending or delayed orders." />
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Product</TH>
                      <TH>SKU</TH>
                      <TH className="text-right">Pending Quantity</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {data.pendingByProduct.map((row, idx) => (
                      <TR key={row.product?.id ?? idx}>
                        <TD className="font-medium">{row.product?.name ?? 'Unknown product'}</TD>
                        <TD className="text-muted-foreground">{row.product?.sku ?? '-'}</TD>
                        <TD className="text-right font-medium">{row.pendingQuantity}</TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
