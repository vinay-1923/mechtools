'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Card } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state';
import { usePaginatedList } from '@/lib/use-paginated';
import { WhatsappNotificationRow } from '@/lib/types';
import { api } from '@/lib/api-client';
import { useToast } from '@/lib/toast-context';
import { errorMessage, formatDateTime } from '@/lib/utils';

const STATUS_TONE = {
  PENDING: 'warning',
  SENT: 'success',
  FAILED: 'destructive',
} as const;

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const { toast } = useToast();
  const { data, loading, error, reload } = usePaginatedList<WhatsappNotificationRow>(
    '/whatsapp/notifications',
    { page, limit: 20 },
  );
  const [resendingId, setResendingId] = useState<string | null>(null);

  async function resend(id: string) {
    setResendingId(id);
    try {
      await api.post(`/whatsapp/notifications/${id}/resend`);
      toast({ title: 'Notification resent', variant: 'success' });
      reload();
    } catch (err) {
      toast({ title: 'Resend failed', description: errorMessage(err), variant: 'error' });
    } finally {
      setResendingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="WhatsApp Notifications"
        description="Automatic order-lifecycle messages sent to customers. Failed sends can be manually resent."
      />

      <Card>
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No notifications yet" description="Notifications appear here as orders move through their lifecycle." />
        ) : (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Event</TH>
                  <TH>Order</TH>
                  <TH>Phone</TH>
                  <TH>Message</TH>
                  <TH>Status</TH>
                  <TH>Sent at</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {data?.items.map((n) => (
                  <TR key={n.id}>
                    <TD className="font-medium">{n.eventType.replace(/_/g, ' ')}</TD>
                    <TD>{n.order?.orderNumber ?? '-'}</TD>
                    <TD>{n.phone}</TD>
                    <TD className="max-w-xs truncate text-muted-foreground" title={n.message}>
                      {n.message}
                    </TD>
                    <TD>
                      <Badge tone={STATUS_TONE[n.status]}>{n.status}</Badge>
                      {n.status === 'FAILED' && n.error && (
                        <p className="mt-1 max-w-xs truncate text-xs text-destructive" title={n.error}>
                          {n.error}
                        </p>
                      )}
                    </TD>
                    <TD>{n.sentAt ? formatDateTime(n.sentAt) : '-'}</TD>
                    <TD className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        loading={resendingId === n.id}
                        onClick={() => resend(n.id)}
                      >
                        Resend
                      </Button>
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
    </div>
  );
}
