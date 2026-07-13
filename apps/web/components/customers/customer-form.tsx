'use client';

import { FormEvent, useState } from 'react';
import { Role } from '@mechtools/shared';
import { Button } from '@/components/ui/button';
import { Input, Label, FieldError, Select, Textarea } from '@/components/ui/input';
import { useAuth } from '@/lib/auth-context';
import { errorMessage, isValidEmail, isValidPhone } from '@/lib/utils';
import { UserRef } from '@/lib/types';

export interface CustomerFormValues {
  name: string;
  companyName: string;
  phone: string;
  email: string;
  billingAddress: string;
  shippingAddress: string;
  city: string;
  state: string;
  pincode: string;
  gstNumber: string;
  salesExecutiveId: string;
}

const EMPTY: CustomerFormValues = {
  name: '',
  companyName: '',
  phone: '',
  email: '',
  billingAddress: '',
  shippingAddress: '',
  city: '',
  state: '',
  pincode: '',
  gstNumber: '',
  salesExecutiveId: '',
};

export function CustomerForm({
  initial,
  salesExecutives,
  submitLabel = 'Save',
  onSubmit,
  onCancel,
}: {
  initial?: Partial<CustomerFormValues>;
  salesExecutives?: UserRef[];
  submitLabel?: string;
  onSubmit: (values: CustomerFormValues) => Promise<void>;
  onCancel?: () => void;
}) {
  const { user } = useAuth();
  const [values, setValues] = useState<CustomerFormValues>({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const canAssignExecutive = user?.role === Role.SUPER_ADMIN || user?.role === Role.ADMIN;

  function set<K extends keyof CustomerFormValues>(key: K, val: string) {
    setValues((v) => ({ ...v, [key]: val }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!values.name.trim()) nextErrors.name = 'Name is required';
    if (!isValidPhone(values.phone)) nextErrors.phone = 'Enter a valid phone number';
    if (values.email && !isValidEmail(values.email)) nextErrors.email = 'Enter a valid email address';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setFormError(null);
    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="name">Customer name *</Label>
          <Input id="name" value={values.name} onChange={(e) => set('name', e.target.value)} />
          <FieldError>{errors.name}</FieldError>
        </div>
        <div>
          <Label htmlFor="companyName">Company name</Label>
          <Input id="companyName" value={values.companyName} onChange={(e) => set('companyName', e.target.value)} />
        </div>
        <div>
          <Label htmlFor="phone">Phone *</Label>
          <Input id="phone" value={values.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+919876543210" />
          <FieldError>{errors.phone}</FieldError>
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={values.email} onChange={(e) => set('email', e.target.value)} />
          <FieldError>{errors.email}</FieldError>
        </div>
        <div>
          <Label htmlFor="city">City</Label>
          <Input id="city" value={values.city} onChange={(e) => set('city', e.target.value)} />
        </div>
        <div>
          <Label htmlFor="state">State</Label>
          <Input id="state" value={values.state} onChange={(e) => set('state', e.target.value)} />
        </div>
        <div>
          <Label htmlFor="pincode">Pincode</Label>
          <Input id="pincode" value={values.pincode} onChange={(e) => set('pincode', e.target.value)} />
        </div>
        <div>
          <Label htmlFor="gstNumber">GST number</Label>
          <Input id="gstNumber" value={values.gstNumber} onChange={(e) => set('gstNumber', e.target.value)} />
        </div>
      </div>
      <div>
        <Label htmlFor="billingAddress">Billing address</Label>
        <Textarea id="billingAddress" value={values.billingAddress} onChange={(e) => set('billingAddress', e.target.value)} />
      </div>
      <div>
        <Label htmlFor="shippingAddress">Shipping address</Label>
        <Textarea id="shippingAddress" value={values.shippingAddress} onChange={(e) => set('shippingAddress', e.target.value)} />
      </div>
      {canAssignExecutive && salesExecutives && (
        <div>
          <Label htmlFor="salesExecutiveId">Assigned sales executive</Label>
          <Select
            id="salesExecutiveId"
            value={values.salesExecutiveId}
            onChange={(e) => set('salesExecutiveId', e.target.value)}
          >
            <option value="">Assign to me</option>
            {salesExecutives.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      {formError && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {formError}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
