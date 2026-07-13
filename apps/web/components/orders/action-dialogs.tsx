'use client';

import { useEffect, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea, FieldError } from '@/components/ui/input';
import { errorMessage } from '@/lib/utils';

interface ReasonDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  reasonLabel?: string;
  reasonRequired?: boolean;
  showDate?: boolean;
  dateLabel?: string;
  confirmLabel?: string;
  variant?: 'primary' | 'destructive';
  onConfirm: (reason: string, date?: string) => Promise<void>;
}

export function ReasonDialog({
  open,
  onClose,
  title,
  description,
  reasonLabel = 'Reason',
  reasonRequired = false,
  showDate = false,
  dateLabel = 'Date',
  confirmLabel = 'Confirm',
  variant = 'primary',
  onConfirm,
}: ReasonDialogProps) {
  const [reason, setReason] = useState('');
  const [date, setDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setDate('');
      setError(null);
    }
  }, [open]);

  async function submit() {
    if (reasonRequired && !reason.trim()) {
      setError(`${reasonLabel} is required`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(reason.trim(), date || undefined);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={title} description={description}>
      <div className="space-y-4">
        {showDate && (
          <div>
            <Label htmlFor="action-date">{dateLabel}</Label>
            <Input id="action-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        )}
        <div>
          <Label htmlFor="action-reason">
            {reasonLabel} {reasonRequired && '*'}
          </Label>
          <Textarea id="action-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          <FieldError>{error}</FieldError>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={variant === 'destructive' ? 'destructive' : 'primary'} onClick={submit} loading={submitting}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

interface DispatchFormValues {
  courier: string;
  transportName: string;
  lrNumber: string;
  vehicleNumber: string;
  driverName: string;
  trackingNumber: string;
}

export function DispatchDialog({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (values: DispatchFormValues) => Promise<void>;
}) {
  const [values, setValues] = useState<DispatchFormValues>({
    courier: '',
    transportName: '',
    lrNumber: '',
    vehicleNumber: '',
    driverName: '',
    trackingNumber: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setValues({ courier: '', transportName: '', lrNumber: '', vehicleNumber: '', driverName: '', trackingNumber: '' });
      setError(null);
    }
  }, [open]);

  function set<K extends keyof DispatchFormValues>(key: K, val: string) {
    setValues((v) => ({ ...v, [key]: val }));
  }

  async function submit() {
    if (!values.transportName.trim() || !values.vehicleNumber.trim() || !values.driverName.trim()) {
      setError('Transport name, vehicle number and driver name are required');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(values);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Dispatch order" description="Enter transport details to dispatch this order.">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="transportName">Transport name *</Label>
            <Input id="transportName" value={values.transportName} onChange={(e) => set('transportName', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="courier">Courier</Label>
            <Input id="courier" value={values.courier} onChange={(e) => set('courier', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="vehicleNumber">Vehicle number *</Label>
            <Input id="vehicleNumber" value={values.vehicleNumber} onChange={(e) => set('vehicleNumber', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="driverName">Driver name *</Label>
            <Input id="driverName" value={values.driverName} onChange={(e) => set('driverName', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="lrNumber">LR number</Label>
            <Input id="lrNumber" value={values.lrNumber} onChange={(e) => set('lrNumber', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="trackingNumber">Tracking number</Label>
            <Input id="trackingNumber" value={values.trackingNumber} onChange={(e) => set('trackingNumber', e.target.value)} />
          </div>
        </div>
        <FieldError>{error}</FieldError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={submitting}>
            Dispatch
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
