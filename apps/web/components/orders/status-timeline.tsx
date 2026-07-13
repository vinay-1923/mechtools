import { OrderStatusHistoryRow } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';
import { OrderStatusBadge } from '@/components/ui/badge';

export function StatusTimeline({ history }: { history: OrderStatusHistoryRow[] }) {
  if (history.length === 0) {
    return <p className="p-5 text-sm text-muted-foreground">No status history yet.</p>;
  }
  return (
    <ol className="space-y-0 p-5">
      {history.map((h, idx) => (
        <li key={h.id} className="relative flex gap-4 pb-6 last:pb-0">
          {idx !== history.length - 1 && (
            <span className="absolute left-[7px] top-4 h-full w-px bg-border" aria-hidden />
          )}
          <span className="relative z-10 mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-primary bg-surface" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={h.status} />
              <span className="text-xs text-muted-foreground">{formatDateTime(h.createdAt)}</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              by {h.changedBy?.name ?? 'system'}
              {h.note ? ` — ${h.note}` : ''}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
