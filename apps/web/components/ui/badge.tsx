import { HTMLAttributes } from 'react';
import { OrderStatus } from '@mechtools/shared';
import { cn } from '@/lib/utils';

type Tone = 'default' | 'success' | 'warning' | 'destructive' | 'info' | 'muted';

const toneClasses: Record<Tone, string> = {
  default: 'bg-secondary text-secondary-foreground',
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/15 text-warning',
  destructive: 'bg-destructive/15 text-destructive',
  info: 'bg-primary/15 text-primary',
  muted: 'bg-muted text-muted-foreground',
};

export function Badge({
  className,
  tone = 'default',
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium',
        toneClasses[tone],
        className,
      )}
      {...props}
    />
  );
}

const STATUS_TONE: Record<OrderStatus, Tone> = {
  [OrderStatus.PENDING_APPROVAL]: 'warning',
  [OrderStatus.APPROVED]: 'info',
  [OrderStatus.PACKING]: 'info',
  [OrderStatus.READY_FOR_DISPATCH]: 'info',
  [OrderStatus.DISPATCHED]: 'success',
  [OrderStatus.DELIVERED]: 'success',
  [OrderStatus.CANCELLED]: 'destructive',
  [OrderStatus.DELAYED]: 'destructive',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={STATUS_TONE[status] ?? 'default'}>{status.replace(/_/g, ' ')}</Badge>;
}
