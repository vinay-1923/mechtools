'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Label, Select, Textarea, FieldError } from '@/components/ui/input';
import { Category, ProductRow } from '@/lib/types';
import { errorMessage } from '@/lib/utils';

export interface ProductFormValues {
  sku: string;
  barcode: string;
  name: string;
  description: string;
  unitPrice: string;
  unit: string;
  categoryId: string;
  isActive: boolean;
}

export function ProductDialog({
  open,
  onClose,
  categories,
  initial,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  categories: Category[];
  initial?: ProductRow | null;
  onSubmit: (values: ProductFormValues) => Promise<void>;
}) {
  const [values, setValues] = useState<ProductFormValues>(emptyValues());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setValues(
        initial
          ? {
              sku: initial.sku,
              barcode: initial.barcode ?? '',
              name: initial.name,
              description: initial.description ?? '',
              unitPrice: initial.unitPrice,
              unit: initial.unit,
              categoryId: initial.categoryId ?? '',
              isActive: initial.isActive,
            }
          : emptyValues(),
      );
      setError(null);
    }
  }, [open, initial]);

  function set<K extends keyof ProductFormValues>(key: K, val: ProductFormValues[K]) {
    setValues((v) => ({ ...v, [key]: val }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!values.sku.trim() || !values.name.trim() || !values.unitPrice) {
      setError('SKU, name and unit price are required');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={initial ? 'Edit product' : 'New product'}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="sku">SKU *</Label>
            <Input id="sku" value={values.sku} onChange={(e) => set('sku', e.target.value)} disabled={!!initial} />
          </div>
          <div>
            <Label htmlFor="barcode">Barcode</Label>
            <Input id="barcode" value={values.barcode} onChange={(e) => set('barcode', e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="name">Name *</Label>
            <Input id="name" value={values.name} onChange={(e) => set('name', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="unitPrice">Unit price (INR) *</Label>
            <Input id="unitPrice" type="number" min="0" step="0.01" value={values.unitPrice} onChange={(e) => set('unitPrice', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="unit">Unit</Label>
            <Input id="unit" value={values.unit} onChange={(e) => set('unit', e.target.value)} placeholder="PCS" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="categoryId">Category</Label>
            <Select id="categoryId" value={values.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" value={values.description} onChange={(e) => set('description', e.target.value)} />
          </div>
          {initial && (
            <div className="flex items-center gap-2 sm:col-span-2">
              <input
                id="isActive"
                type="checkbox"
                checked={values.isActive}
                onChange={(e) => set('isActive', e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              <Label htmlFor="isActive" className="mb-0">
                Active
              </Label>
            </div>
          )}
        </div>
        <FieldError>{error}</FieldError>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {initial ? 'Save changes' : 'Create product'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function emptyValues(): ProductFormValues {
  return { sku: '', barcode: '', name: '', description: '', unitPrice: '', unit: 'PCS', categoryId: '', isActive: true };
}
