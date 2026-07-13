'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Role } from '@mechtools/shared';
import { PageHeader } from '@/components/shared/page-header';
import { SearchInput } from '@/components/shared/search-input';
import { Card } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state';
import { usePaginatedList, useDebouncedValue } from '@/lib/use-paginated';
import { useAuth } from '@/lib/auth-context';
import { CustomerRow, UserRef } from '@/lib/types';
import { CustomerForm, CustomerFormValues } from '@/components/customers/customer-form';
import { api } from '@/lib/api-client';
import { useToast } from '@/lib/toast-context';
import { errorMessage } from '@/lib/utils';

export default function CustomersPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [createOpen, setCreateOpen] = useState(false);
  const [salesExecutives, setSalesExecutives] = useState<UserRef[]>([]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const { data, loading, error, reload } = usePaginatedList<CustomerRow>('/customers', {
    page,
    limit: 20,
    search: debouncedSearch || undefined,
  });

  const canCreate = user?.role === Role.SUPER_ADMIN || user?.role === Role.ADMIN || user?.role === Role.SALES_EXECUTIVE;
  const canAssign = user?.role === Role.SUPER_ADMIN || user?.role === Role.ADMIN;

  useEffect(() => {
    if (createOpen && canAssign && salesExecutives.length === 0) {
      api.get<UserRef[]>('/users/sales-executives').then(setSalesExecutives).catch(() => {});
    }
  }, [createOpen, canAssign, salesExecutives.length]);

  async function handleCreate(values: CustomerFormValues) {
    await api.post('/customers', {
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
      salesExecutiveId: canAssign && values.salesExecutiveId ? values.salesExecutiveId : undefined,
    });
    toast({ title: 'Customer created', variant: 'success' });
    setCreateOpen(false);
    reload();
  }

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Manage customer accounts and sales executive assignments."
        actions={
          canCreate ? (
            <Button onClick={() => setCreateOpen(true)}>
              + New customer
            </Button>
          ) : undefined
        }
      />

      <Card>
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name, company, phone, code..." />
        </div>

        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton />
        ) : data && data.items.length === 0 ? (
          <EmptyState
            title="No customers found"
            description={debouncedSearch ? 'Try a different search term.' : 'Create your first customer to get started.'}
          />
        ) : (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Customer</TH>
                  <TH>Company</TH>
                  <TH>Phone</TH>
                  <TH>Sales Executive</TH>
                  <TH>Orders</TH>
                  <TH>Status</TH>
                </TR>
              </THead>
              <TBody>
                {data?.items.map((c) => (
                  <TR key={c.id} className="cursor-pointer">
                    <TD>
                      <Link href={`/dashboard/customers/${c.id}`} className="font-medium text-primary hover:underline">
                        {c.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{c.customerCode}</p>
                    </TD>
                    <TD>{c.companyName || '-'}</TD>
                    <TD>{c.phone}</TD>
                    <TD>{c.salesExecutive?.name ?? '-'}</TD>
                    <TD>{c._count?.orders ?? 0}</TD>
                    <TD>
                      <Badge tone={c.isActive ? 'success' : 'muted'}>{c.isActive ? 'Active' : 'Inactive'}</Badge>
                    </TD>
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

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="New customer" description="Create a customer account.">
        <CustomerForm
          submitLabel="Create customer"
          salesExecutives={salesExecutives}
          onSubmit={handleCreate}
          onCancel={() => setCreateOpen(false)}
        />
      </Dialog>
    </div>
  );
}
