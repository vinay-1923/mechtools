'use client';

import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { SearchInput } from '@/components/shared/search-input';
import { Tabs } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/state';
import { usePaginatedList, useDebouncedValue } from '@/lib/use-paginated';
import { api } from '@/lib/api-client';
import { useToast } from '@/lib/toast-context';
import { Category, ProductRow, StockItemRow, StockMovementRow, WarehouseRow } from '@/lib/types';
import { errorMessage, formatCurrency, formatDateTime, titleCase } from '@/lib/utils';
import { ProductDialog, ProductFormValues } from '@/components/inventory/product-dialog';
import { CategoryDialog, StockDialog, WarehouseDialog } from '@/components/inventory/stock-dialogs';

const TABS = [
  { label: 'Products', value: 'products' },
  { label: 'Stock Levels', value: 'stock' },
  { label: 'Low Stock', value: 'low-stock' },
  { label: 'Movements', value: 'movements' },
];

export default function InventoryPage() {
  const [tab, setTab] = useState('products');

  const [categories, setCategories] = useState<Category[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [allProducts, setAllProducts] = useState<ProductRow[]>([]);

  const loadCategories = useCallback(() => {
    api.get<Category[]>('/products/categories').then(setCategories).catch(() => {});
  }, []);
  const loadWarehouses = useCallback(() => {
    api.get<WarehouseRow[]>('/inventory/warehouses').then(setWarehouses).catch(() => {});
  }, []);
  const loadAllProducts = useCallback(() => {
    api.get<{ items: ProductRow[] }>('/products', { limit: 100 }).then((r) => setAllProducts(r.items)).catch(() => {});
  }, []);

  useEffect(() => {
    loadCategories();
    loadWarehouses();
    loadAllProducts();
  }, [loadCategories, loadWarehouses, loadAllProducts]);

  return (
    <div>
      <PageHeader title="Inventory" description="Manage products, categories, warehouses and stock movements." />
      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      {tab === 'products' && (
        <ProductsTab
          categories={categories}
          reloadCategories={loadCategories}
          reloadProducts={loadAllProducts}
        />
      )}
      {tab === 'stock' && (
        <StockLevelsTab products={allProducts} warehouses={warehouses} reloadWarehouses={loadWarehouses} reloadProducts={loadAllProducts} />
      )}
      {tab === 'low-stock' && <LowStockTab />}
      {tab === 'movements' && <MovementsTab products={allProducts} warehouses={warehouses} />}
    </div>
  );
}

function ProductsTab({
  categories,
  reloadCategories,
  reloadProducts,
}: {
  categories: Category[];
  reloadCategories: () => void;
  reloadProducts: () => void;
}) {
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [productDialog, setProductDialog] = useState<{ open: boolean; product: ProductRow | null }>({ open: false, product: null });
  const [categoryDialog, setCategoryDialog] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, categoryId]);

  const { data, loading, error, reload } = usePaginatedList<ProductRow>('/products', {
    page,
    limit: 20,
    search: debouncedSearch || undefined,
    categoryId: categoryId || undefined,
  });

  async function handleProductSubmit(values: ProductFormValues) {
    const payload = {
      sku: values.sku,
      barcode: values.barcode || undefined,
      name: values.name,
      description: values.description || undefined,
      unitPrice: Number(values.unitPrice),
      unit: values.unit || 'PCS',
      categoryId: values.categoryId || undefined,
    };
    if (productDialog.product) {
      await api.patch(`/products/${productDialog.product.id}`, { ...payload, isActive: values.isActive });
      toast({ title: 'Product updated', variant: 'success' });
    } else {
      await api.post('/products', payload);
      toast({ title: 'Product created', variant: 'success' });
    }
    setProductDialog({ open: false, product: null });
    reload();
    reloadProducts();
  }

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput value={search} onChange={setSearch} placeholder="Search products..." />
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-9 rounded-md border border-input bg-surface px-3 text-sm shadow-sm"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setCategoryDialog(true)}>
              + Category
            </Button>
            <Button size="sm" onClick={() => setProductDialog({ open: true, product: null })}>
              + New product
            </Button>
          </div>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !data ? (
          <TableSkeleton />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No products found" />
        ) : (
          <>
            <Table>
              <THead>
                <TR>
                  <TH>Product</TH>
                  <TH>SKU</TH>
                  <TH>Category</TH>
                  <TH className="text-right">Price</TH>
                  <TH className="text-right">Available</TH>
                  <TH>Status</TH>
                  <TH></TH>
                </TR>
              </THead>
              <TBody>
                {data?.items.map((p) => (
                  <TR key={p.id}>
                    <TD className="font-medium">{p.name}</TD>
                    <TD className="text-muted-foreground">{p.sku}</TD>
                    <TD>{p.category?.name ?? '-'}</TD>
                    <TD className="text-right">{formatCurrency(p.unitPrice)}</TD>
                    <TD className="text-right">{p.stockSummary?.availableStock ?? '-'}</TD>
                    <TD>
                      <Badge tone={p.isActive ? 'success' : 'muted'}>{p.isActive ? 'Active' : 'Inactive'}</Badge>
                    </TD>
                    <TD>
                      <Button size="sm" variant="ghost" onClick={() => setProductDialog({ open: true, product: p })}>
                        Edit
                      </Button>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            {data && (
              <Pagination page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} limit={data.meta.limit} onChange={setPage} />
            )}
          </>
        )}
      </Card>

      <ProductDialog
        open={productDialog.open}
        onClose={() => setProductDialog({ open: false, product: null })}
        categories={categories}
        initial={productDialog.product}
        onSubmit={handleProductSubmit}
      />
      <CategoryDialog
        open={categoryDialog}
        onClose={() => setCategoryDialog(false)}
        categories={categories}
        onSubmit={async (name, parentId) => {
          await api.post('/products/categories', { name, parentId });
          toast({ title: 'Category created', variant: 'success' });
          setCategoryDialog(false);
          reloadCategories();
        }}
      />
    </>
  );
}

function StockLevelsTab({
  products,
  warehouses,
  reloadWarehouses,
  reloadProducts,
}: {
  products: ProductRow[];
  warehouses: WarehouseRow[];
  reloadWarehouses: () => void;
  reloadProducts: () => void;
}) {
  const { toast } = useToast();
  const [dialog, setDialog] = useState<'in' | 'out' | 'adjust' | 'transfer' | null>(null);
  const [warehouseDialog, setWarehouseDialog] = useState(false);

  const rows = products.flatMap((p) =>
    (p.stockItems ?? []).map((si) => ({ product: p, stockItem: si })),
  );

  async function submitStock(mode: 'in' | 'out' | 'adjust' | 'transfer', payload: Record<string, unknown>) {
    const endpoint = mode === 'in' ? 'stock-in' : mode === 'out' ? 'stock-out' : mode === 'adjust' ? 'adjust' : 'transfer';
    await api.post(`/inventory/${endpoint}`, payload);
    toast({ title: 'Stock updated', variant: 'success' });
    setDialog(null);
    reloadProducts();
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setDialog('in')}>
          Stock In
        </Button>
        <Button size="sm" variant="outline" onClick={() => setDialog('out')}>
          Stock Out
        </Button>
        <Button size="sm" variant="outline" onClick={() => setDialog('adjust')}>
          Adjust
        </Button>
        <Button size="sm" variant="outline" onClick={() => setDialog('transfer')}>
          Transfer
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setWarehouseDialog(true)}>
          + Warehouse
        </Button>
      </div>
      <Card>
        {rows.length === 0 ? (
          <EmptyState title="No stock recorded yet" description="Use Stock In to record inventory for a product and warehouse." />
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Product</TH>
                <TH>Warehouse</TH>
                <TH className="text-right">Current</TH>
                <TH className="text-right">Reserved</TH>
                <TH className="text-right">Available</TH>
                <TH className="text-right">Low stock threshold</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map(({ product, stockItem }) => (
                <TR key={stockItem.id}>
                  <TD className="font-medium">{product.name}</TD>
                  <TD>{stockItem.warehouse?.name ?? '-'}</TD>
                  <TD className="text-right">{stockItem.currentStock}</TD>
                  <TD className="text-right">{stockItem.reservedStock}</TD>
                  <TD className="text-right font-medium">{stockItem.currentStock - stockItem.reservedStock}</TD>
                  <TD className="text-right text-muted-foreground">{stockItem.lowStockThreshold}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      {dialog && (
        <StockDialog
          mode={dialog}
          open={!!dialog}
          onClose={() => setDialog(null)}
          products={products}
          warehouses={warehouses}
          onSubmit={(payload) => submitStock(dialog, payload)}
        />
      )}
      <WarehouseDialog
        open={warehouseDialog}
        onClose={() => setWarehouseDialog(false)}
        onSubmit={async (name, location) => {
          await api.post('/inventory/warehouses', { name, location: location || undefined });
          toast({ title: 'Warehouse created', variant: 'success' });
          setWarehouseDialog(false);
          reloadWarehouses();
        }}
      />
    </>
  );
}

function LowStockTab() {
  const [rows, setRows] = useState<(StockItemRow & { availableStock: number })[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api
      .get<(StockItemRow & { availableStock: number })[]>('/inventory/low-stock')
      .then(setRows)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Card>
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : rows === null ? (
        <TableSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState title="All good" description="No products are currently below their low-stock threshold." />
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Product</TH>
              <TH>Warehouse</TH>
              <TH className="text-right">Available</TH>
              <TH className="text-right">Threshold</TH>
            </TR>
          </THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.id}>
                <TD className="font-medium">{r.product?.name}</TD>
                <TD>{r.warehouse?.name}</TD>
                <TD className="text-right">
                  <Badge tone="destructive">{r.availableStock}</Badge>
                </TD>
                <TD className="text-right text-muted-foreground">{r.lowStockThreshold}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </Card>
  );
}

function MovementsTab({ products, warehouses }: { products: ProductRow[]; warehouses: WarehouseRow[] }) {
  const [page, setPage] = useState(1);
  const [productId, setProductId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');

  useEffect(() => {
    setPage(1);
  }, [productId, warehouseId]);

  const { data, loading, error, reload } = usePaginatedList<StockMovementRow>('/inventory/history', {
    page,
    limit: 20,
    productId: productId || undefined,
    warehouseId: warehouseId || undefined,
  });

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
        <select value={productId} onChange={(e) => setProductId(e.target.value)} className="h-9 rounded-md border border-input bg-surface px-3 text-sm shadow-sm">
          <option value="">All products</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="h-9 rounded-md border border-input bg-surface px-3 text-sm shadow-sm">
          <option value="">All warehouses</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </div>
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading && !data ? (
        <TableSkeleton />
      ) : data && data.items.length === 0 ? (
        <EmptyState title="No stock movements found" />
      ) : (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Date</TH>
                <TH>Product</TH>
                <TH>Warehouse</TH>
                <TH>Type</TH>
                <TH className="text-right">Quantity</TH>
                <TH>Reason</TH>
                <TH>By</TH>
              </TR>
            </THead>
            <TBody>
              {data?.items.map((m) => (
                <TR key={m.id}>
                  <TD>{formatDateTime(m.createdAt)}</TD>
                  <TD className="font-medium">{m.stockItem?.product?.name ?? '-'}</TD>
                  <TD>{m.stockItem?.warehouse?.name ?? '-'}</TD>
                  <TD>
                    <Badge tone={m.type.includes('IN') ? 'success' : m.type.includes('OUT') ? 'destructive' : 'info'}>
                      {titleCase(m.type)}
                    </Badge>
                  </TD>
                  <TD className="text-right">{m.quantity}</TD>
                  <TD className="text-muted-foreground">{m.reason ?? '-'}</TD>
                  <TD>{m.performedBy?.name ?? '-'}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
          {data && (
            <Pagination page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} limit={data.meta.limit} onChange={setPage} />
          )}
        </>
      )}
    </Card>
  );
}
