'use client';

import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state';
import { Pagination } from '@/components/ui/pagination';
import { usePaginatedList } from '@/lib/use-paginated';
import { api } from '@/lib/api-client';
import { GpsLivePoint, VisitRow } from '@/lib/types';
import { errorMessage, formatDateTime } from '@/lib/utils';

export default function GpsPage() {
  const [live, setLive] = useState<GpsLivePoint[] | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const loadLive = useCallback(() => {
    setLiveError(null);
    api
      .get<GpsLivePoint[]>('/gps/live')
      .then(setLive)
      .catch((err) => setLiveError(errorMessage(err)));
  }, []);

  useEffect(() => {
    loadLive();
    const t = setInterval(loadLive, 45000);
    return () => clearInterval(t);
  }, [loadLive]);

  const { data, loading, error, reload } = usePaginatedList<VisitRow>('/gps/visits', { page, limit: 20 });

  return (
    <div>
      <PageHeader title="GPS Tracking" description="Live field sales locations and customer visit history." />

      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Live locations</CardTitle>
          <span className="text-xs text-muted-foreground">Auto-refreshes every 45s</span>
        </CardHeader>
        {liveError ? (
          <ErrorState message={liveError} onRetry={loadLive} />
        ) : live === null ? (
          <TableSkeleton rows={3} cols={4} />
        ) : live.length === 0 ? (
          <EmptyState title="No one on duty" description="No sales executives are currently on duty." />
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Sales Executive</TH>
                <TH>Latitude</TH>
                <TH>Longitude</TH>
                <TH>Last updated</TH>
              </TR>
            </THead>
            <TBody>
              {live.map((p) => (
                <TR key={p.salesExecutiveId}>
                  <TD className="font-medium">{p.salesExecutive?.name ?? p.salesExecutiveId}</TD>
                  <TD>{p.lat.toFixed(5)}</TD>
                  <TD>{p.lng.toFixed(5)}</TD>
                  <TD>
                    <Badge tone="success">{formatDateTime(p.recordedAt)}</Badge>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Visit history</CardTitle>
        </CardHeader>
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No visits recorded" />
        ) : (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Sales Executive</TH>
                  <TH>Customer</TH>
                  <TH>Checked in</TH>
                  <TH>Checked out</TH>
                  <TH>Notes</TH>
                </TR>
              </THead>
              <TBody>
                {data?.items.map((v) => (
                  <TR key={v.id}>
                    <TD className="font-medium">{v.salesExecutive?.name ?? '-'}</TD>
                    <TD>{v.customer?.name ?? '-'}</TD>
                    <TD>{formatDateTime(v.checkInAt)}</TD>
                    <TD>{v.checkOutAt ? formatDateTime(v.checkOutAt) : <Badge tone="warning">In progress</Badge>}</TD>
                    <TD className="max-w-xs truncate text-muted-foreground">{v.notes ?? '-'}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            {data && (
              <Pagination page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} limit={data.meta.limit} onChange={setPage} />
            )}
          </>
        )}
      </Card>
    </div>
  );
}
