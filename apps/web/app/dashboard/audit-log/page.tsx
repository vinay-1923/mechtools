'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Card } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state';
import { usePaginatedList } from '@/lib/use-paginated';
import { AuditLogRow } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';

const ENTITY_TYPES = ['Customer', 'Order', 'Dispatch', 'Product', 'StockItem', 'User', 'Document'];

export default function AuditLogPage() {
  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState('');

  const { data, loading, error, reload } = usePaginatedList<AuditLogRow>('/audit-log', {
    page,
    limit: 25,
    entityType: entityType || undefined,
  });

  return (
    <div>
      <PageHeader
        title="Audit Log"
        description="Every recorded write across the system — who did what, and when."
      />

      <Card>
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <Select
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(1);
            }}
            className="w-56"
          >
            <option value="">All entity types</option>
            {ENTITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No audit entries" description="Nothing recorded for this filter yet." />
        ) : (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Action</TH>
                  <TH>Entity</TH>
                  <TH>Performed by</TH>
                  <TH>IP address</TH>
                  <TH>When</TH>
                </TR>
              </THead>
              <TBody>
                {data?.items.map((entry) => (
                  <TR key={entry.id}>
                    <TD className="font-medium">{entry.action.replace(/_/g, ' ')}</TD>
                    <TD>
                      <Badge tone="info">{entry.entityType}</Badge>
                      {entry.entityId && (
                        <span className="ml-2 font-mono text-xs text-muted-foreground">
                          {entry.entityId.slice(0, 8)}…
                        </span>
                      )}
                    </TD>
                    <TD>
                      {entry.user ? (
                        <>
                          {entry.user.name}
                          {entry.user.role && (
                            <span className="ml-1.5 text-xs text-muted-foreground">({entry.user.role})</span>
                          )}
                        </>
                      ) : (
                        <span className="text-muted-foreground">System</span>
                      )}
                    </TD>
                    <TD className="text-muted-foreground">{entry.ipAddress ?? '-'}</TD>
                    <TD>{formatDateTime(entry.createdAt)}</TD>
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
