'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, Select, Textarea, FieldError } from '@/components/ui/input';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/state';
import { api } from '@/lib/api-client';
import { useDebouncedValue } from '@/lib/use-paginated';
import { useToast } from '@/lib/toast-context';
import { CustomerRow, ProductRow } from '@/lib/types';
import { errorMessage, formatCurrency } from '@/lib/utils';

interface CartLine {
  product: ProductRow;
  quantity: number;
}

export default function NewOrderPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [customerQuery, setCustomerQuery] = useState('');
  const debouncedCustomerQuery = useDebouncedValue(customerQuery);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [loadingCustomers, setLoadingCustomers] = useState(false);

  const [productQuery, setProductQuery] = useState('');
  const debouncedProductQuery = useDebouncedValue(productQuery);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoadingCustomers(true);
    api
      .get<{ items: CustomerRow[] }>('/customers', { search: debouncedCustomerQuery || undefined, limit: 20 })
      .then((res) => setCustomers(res.items))
      .catch(() => setCustomers([]))
      .finally(() => setLoadingCustomers(false));
  }, [debouncedCustomerQuery]);

  useEffect(() => {
    setLoadingProducts(true);
    api
      .get<{ items: ProductRow[] }>('/products', { search: debouncedProductQuery || undefined, limit: 20 })
      .then((res) => setProducts(res.items))
      .catch(() => setProducts([]))
      .finally(() => setLoadingProducts(false));
  }, [debouncedProductQuery]);

  function addToCart(product: ProductRow) {
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        return prev.map((l) => (l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function setQuantity(productId: string, quantity: number) {
    setCart((prev) => prev.map((l) => (l.product.id === productId ? { ...l, quantity: Math.max(1, quantity) } : l)));
  }

  function removeLine(productId: string) {
    setCart((prev) => prev.filter((l) => l.product.id !== productId));
  }

  const subtotal = cart.reduce((sum, l) => sum + Number(l.product.unitPrice) * l.quantity, 0);

  async function submit() {
    if (!customerId) {
      setError('Select a customer for this order');
      return;
    }
    if (cart.length === 0) {
      setError('Add at least one product to the order');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const order = await api.post<{ id: string }>('/orders', {
        customerId,
        items: cart.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
        remarks: remarks || undefined,
      });
      toast({ title: 'Order created', description: 'Awaiting approval.', variant: 'success' });
      router.push(`/dashboard/orders/${order.id}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader title="New order" description="Create an order on behalf of a customer." />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input placeholder="Search your customers..." value={customerQuery} onChange={(e) => setCustomerQuery(e.target.value)} />
              <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">{loadingCustomers ? 'Loading...' : 'Select a customer'}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.companyName ? `(${c.companyName})` : ''} &middot; {c.phone}
                  </option>
                ))}
              </Select>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Add products</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input placeholder="Search products by name or SKU..." value={productQuery} onChange={(e) => setProductQuery(e.target.value)} />
              <div className="max-h-64 space-y-1 overflow-y-auto">
                {loadingProducts ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">Loading...</p>
                ) : products.length === 0 ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">No products found</p>
                ) : (
                  products.map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                      <div>
                        <p className="text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {p.sku} &middot; {formatCurrency(p.unitPrice)} / {p.unit}
                        </p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => addToCart(p)}>
                        Add
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Remarks</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea placeholder="Optional notes for this order" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
            </CardContent>
          </Card>
        </div>

        <div>
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle>Order summary</CardTitle>
            </CardHeader>
            {cart.length === 0 ? (
              <EmptyState title="Cart is empty" description="Add products from the list to build this order." />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Item</TH>
                    <TH>Qty</TH>
                    <TH></TH>
                  </TR>
                </THead>
                <TBody>
                  {cart.map((l) => (
                    <TR key={l.product.id}>
                      <TD>
                        <p className="font-medium">{l.product.name}</p>
                        <p className="text-xs text-muted-foreground">{formatCurrency(l.product.unitPrice)} each</p>
                      </TD>
                      <TD>
                        <Input
                          type="number"
                          min={1}
                          value={l.quantity}
                          onChange={(e) => setQuantity(l.product.id, Number(e.target.value))}
                          className="w-16"
                        />
                      </TD>
                      <TD>
                        <button
                          onClick={() => removeLine(l.product.id)}
                          className="text-xs text-destructive hover:underline"
                        >
                          Remove
                        </button>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
            <CardContent className="border-t border-border">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-base font-semibold">{formatCurrency(subtotal)}</span>
              </div>
              <FieldError>{error}</FieldError>
              <Button className="mt-4 w-full" size="lg" loading={submitting} onClick={submit}>
                Submit order
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
