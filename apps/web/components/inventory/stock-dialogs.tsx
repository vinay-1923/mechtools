'use client';

import { useEffect, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Label, Select, FieldError } from '@/components/ui/input';
import { ProductRow, WarehouseRow } from '@/lib/types';
import { errorMessage } from '@/lib/utils';

type Mode = 'in' | 'out' | 'adjust' | 'transfer';

const TITLES: Record<Mode, string> = {
  in: 'Stock in',
  out: 'Stock out',
  adjust: 'Adjust stock',
  transfer: 'Transfer stock',
};

export function StockDialog({
  mode,
  open,
  onClose,
  products,
  warehouses,
  onSubmit,
}: {
  mode: Mode;
  open: boolean;
  onClose: () => void;
  products: ProductRow[];
  warehouses: WarehouseRow[];
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [productId, setProductId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [toWarehouseId, setToWarehouseId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setProductId('');
      setWarehouseId('');
      setToWarehouseId('');
      setQuantity('');
      setReason('');
      setError(null);
    }
  }, [open, mode]);

  async function submit() {
    if (!productId) return setError('Select a product');
    if (!warehouseId) return setError(mode === 'transfer' ? 'Select a source warehouse' : 'Select a warehouse');
    if (mode === 'transfer' && !toWarehouseId) return setError('Select a destination warehouse');
    if (mode === 'transfer' && toWarehouseId === warehouseId) return setError('Source and destination must differ');
    const qty = Number(quantity);
    if (!qty || qty <= 0) return setError('Enter a valid quantity');
    if (mode === 'adjust' && reason.trim() === '') return setError('Reason is required for adjustments');

    setSubmitting(true);
    setError(null);
    try {
      if (mode === 'transfer') {
        await onSubmit({ productId, fromWarehouseId: warehouseId, toWarehouseId, quantity: qty });
      } else if (mode === 'adjust') {
        await onSubmit({ productId, warehouseId, newQuantity: qty, reason });
      } else {
        await onSubmit({ productId, warehouseId, quantity: qty, reason: reason || undefined });
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={TITLES[mode]}>
      <div className="space-y-4">
        <div>
          <Label htmlFor="stock-product">Product</Label>
          <Select id="stock-product" value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">Select a product</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="stock-warehouse">{mode === 'transfer' ? 'From warehouse' : 'Warehouse'}</Label>
          <Select id="stock-warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
            <option value="">Select a warehouse</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>
        </div>
        {mode === 'transfer' && (
          <div>
            <Label htmlFor="stock-to-warehouse">To warehouse</Label>
            <Select id="stock-to-warehouse" value={toWarehouseId} onChange={(e) => setToWarehouseId(e.target.value)}>
              <option value="">Select a warehouse</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>
          </div>
        )}
        <div>
          <Label htmlFor="stock-quantity">{mode === 'adjust' ? 'New absolute quantity' : 'Quantity'}</Label>
          <Input id="stock-quantity" type="number" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </div>
        {mode !== 'transfer' && (
          <div>
            <Label htmlFor="stock-reason">
              Reason {mode === 'adjust' && '*'}
            </Label>
            <Input id="stock-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        )}
        <FieldError>{error}</FieldError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={submitting}>
            Submit
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export function WarehouseDialog({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (name: string, location: string) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setLocation('');
      setError(null);
    }
  }, [open]);

  async function submit() {
    if (!name.trim()) return setError('Warehouse name is required');
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(name.trim(), location.trim());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="New warehouse">
      <div className="space-y-4">
        <div>
          <Label htmlFor="wh-name">Name</Label>
          <Input id="wh-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="wh-location">Location</Label>
          <Input id="wh-location" value={location} onChange={(e) => setLocation(e.target.value)} />
        </div>
        <FieldError>{error}</FieldError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={submitting}>
            Create
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export function CategoryDialog({
  open,
  onClose,
  categories,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  categories: { id: string; name: string }[];
  onSubmit: (name: string, parentId?: string) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setParentId('');
      setError(null);
    }
  }, [open]);

  async function submit() {
    if (!name.trim()) return setError('Category name is required');
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(name.trim(), parentId || undefined);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="New category">
      <div className="space-y-4">
        <div>
          <Label htmlFor="cat-name">Name</Label>
          <Input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="cat-parent">Parent category (optional)</Label>
          <Select id="cat-parent" value={parentId} onChange={(e) => setParentId(e.target.value)}>
            <option value="">None</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <FieldError>{error}</FieldError>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={submitting}>
            Create
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
