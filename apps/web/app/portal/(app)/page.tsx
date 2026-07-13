'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OrderStatusBadge } from '@/components/ui/badge';
import { EmptyState, ErrorState } from '@/components/ui/state';
import { TableSkeleton } from '@/components/ui/skeleton';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { api } from '@/lib/api-client';
import { useDebouncedValue } from '@/lib/use-paginated';
import { useToast } from '@/lib/toast-context';
import { ProductRow, OrderRow } from '@/lib/types';
import { errorMessage, formatCurrency, formatDate } from '@/lib/utils';

interface CartLine {
  product: ProductRow;
  quantity: number;
}

export default function PortalHomePage() {
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  useEffect(() => {
    setLoadingProducts(true);
    api
      .get<{ items: ProductRow[] }>('/products', { search: debounced || undefined, limit: 30 })
      .then((res) => setProducts(res.items))
      .catch(() => setProducts([]))
      .finally(() => setLoadingProducts(false));
  }, [debounced]);

  function loadOrders() {
    setOrdersError(null);
    api
      .get<{ items: OrderRow[] }>('/orders', { limit: 20 })
      .then((res) => setOrders(res.items))
      .catch((err) => setOrdersError(errorMessage(err)));
  }

  useEffect(() => {
    loadOrders();
  }, []);

  function addToCart(product: ProductRow) {
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) return prev.map((l) => (l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l));
      return [...prev, { product, quantity: 1 }];
    });
  }

  function setQuantity(id: string, qty: number) {
    setCart((prev) => prev.map((l) => (l.product.id === id ? { ...l, quantity: Math.max(1, qty) } : l)));
  }

  function removeLine(id: string) {
    setCart((prev) => prev.filter((l) => l.product.id !== id));
  }

  async function submitOrder() {
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      await api.post('/orders', { items: cart.map((l) => ({ productId: l.product.id, quantity: l.quantity })) });
      toast({ title: 'Order placed', description: 'We will confirm it shortly.', variant: 'success' });
      setCart([]);
      loadOrders();
    } catch (err) {
      toast({ title: 'Could not place order', description: errorMessage(err), variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Place a new order</h1>
        <p className="mt-1 text-sm text-muted-foreground">Browse products and add them to your order.</p>

        <Input className="mt-4" placeholder="Search products..." value={query} onChange={(e) => setQuery(e.target.value)} />

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {loadingProducts ? (
            <>
              <TableSkeleton rows={2} cols={1} />
            </>
          ) : products.length === 0 ? (
            <EmptyState title="No products found" />
          ) : (
            products.map((p) => (
              <Card key={p.id} className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.sku} &middot; {formatCurrency(p.unitPrice)} / {p.unit}
                  </p>
                  <p className="mt-1 text-xs">
                    {p.inStock === false ? (
                      <span className="text-destructive">Out of stock</span>
                    ) : (
                      <span className="text-success">In stock</span>
                    )}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => addToCart(p)} disabled={p.inStock === false}>
                  Add
                </Button>
              </Card>
            ))
          )}
        </div>
      </div>

      {cart.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your order</CardTitle>
          </CardHeader>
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
                    <button onClick={() => removeLine(l.product.id)} className="text-xs text-destructive hover:underline">
                      Remove
                    </button>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <CardContent className="flex items-center justify-between border-t border-border">
            <div>
              <p className="text-xs text-muted-foreground">Estimated subtotal</p>
              <p className="text-lg font-semibold">
                {formatCurrency(cart.reduce((s, l) => s + Number(l.product.unitPrice) * l.quantity, 0))}
              </p>
            </div>
            <Button loading={submitting} onClick={submitOrder}>
              Place order
            </Button>
          </CardContent>
        </Card>
      )}

      <div>
        <h2 className="text-lg font-semibold tracking-tight">Your order history</h2>
        <Card className="mt-3">
          {ordersError ? (
            <ErrorState message={ordersError} onRetry={loadOrders} />
          ) : orders === null ? (
            <TableSkeleton />
          ) : orders.length === 0 ? (
            <EmptyState title="No orders yet" description="Place your first order above." />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Order #</TH>
                  <TH>Status</TH>
                  <TH>Subtotal</TH>
                  <TH>Placed on</TH>
                </TR>
              </THead>
              <TBody>
                {orders.map((o) => (
                  <TR key={o.id}>
                    <TD>
                      <Link href={`/portal/orders/${o.id}`} className="font-medium text-primary hover:underline">
                        {o.orderNumber}
                      </Link>
                    </TD>
                    <TD>
                      <OrderStatusBadge status={o.status} />
                    </TD>
                    <TD>{formatCurrency(o.subtotal)}</TD>
                    <TD>{formatDate(o.createdAt)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}
