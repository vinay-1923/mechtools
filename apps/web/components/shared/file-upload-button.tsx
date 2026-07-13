'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/lib/toast-context';
import { api } from '@/lib/api-client';
import { errorMessage } from '@/lib/utils';
import type { DocumentRow } from '@/lib/types';

interface FileUploadButtonProps {
  label: string;
  type: 'CUSTOMER_PO' | 'VISIT_PHOTO' | 'DISPATCH_PHOTO';
  orderId?: string;
  customerId?: string;
  visitId?: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'success';
  accept?: string;
  /** Called with the created Document after a successful upload — use to refresh a list or chain a follow-up call. */
  onUploaded?: (document: DocumentRow) => void;
}

/**
 * Wraps a hidden <input type="file"> + POST /documents/upload (multipart) —
 * the one generic upload flow reused for customer POs, visit photos, and
 * dispatch photos, distinguished only by `type` and which foreign key is set.
 */
export function FileUploadButton({
  label,
  type,
  orderId,
  customerId,
  visitId,
  variant = 'outline',
  accept,
  onUploaded,
}: FileUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('type', type);
      if (orderId) form.append('orderId', orderId);
      if (customerId) form.append('customerId', customerId);
      if (visitId) form.append('visitId', visitId);

      const doc = await api.post<DocumentRow>('/documents/upload', form);
      toast({ title: 'File uploaded', variant: 'success' });
      onUploaded?.(doc);
    } catch (err) {
      toast({ title: 'Upload failed', description: errorMessage(err), variant: 'error' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={handleChange}
      />
      <Button size="sm" variant={variant} loading={busy} onClick={() => inputRef.current?.click()}>
        {label}
      </Button>
    </>
  );
}
