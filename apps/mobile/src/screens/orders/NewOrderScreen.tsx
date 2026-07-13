import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { useAsync } from '../../hooks/useAsync';
import { customersApi } from '../../api/customers';
import { productsApi } from '../../api/products';
import { ordersApi } from '../../api/orders';
import { Customer, Product } from '../../types';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateViews';
import { formatCurrency } from '../../utils/format';
import { MainStackScreenProps } from '../../navigation/types';

interface CartLine {
  product: Product;
  quantity: number;
}

export function NewOrderScreen({ route, navigation }: MainStackScreenProps<'NewOrder'>) {
  const { colors, spacing, radius } = useTheme();
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [cart, setCart] = useState<Record<string, CartLine>>({});
  const [remarks, setRemarks] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const preselectedCustomerId = route.params?.customerId;

  const {
    data: preselected,
  } = useAsync(
    () => (preselectedCustomerId ? customersApi.get(preselectedCustomerId) : Promise.resolve(null)),
    [preselectedCustomerId],
  );

  React.useEffect(() => {
    if (preselected && !selectedCustomer) setSelectedCustomer(preselected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselected]);

  const {
    data: customersPage,
    isLoading: loadingCustomers,
    error: customersError,
    refresh: refreshCustomers,
  } = useAsync(
    () => customersApi.list({ page: 1, limit: 100, search: customerSearch.trim() || undefined }),
    [customerSearch],
  );

  const {
    data: productsPage,
    isLoading: loadingProducts,
    error: productsError,
    refresh: refreshProducts,
  } = useAsync(
    () =>
      productsApi.list({
        page: 1,
        limit: 100,
        search: productSearch.trim() || undefined,
        categoryId: categoryId ?? undefined,
      }),
    [productSearch, categoryId],
  );

  const { data: categories } = useAsync(() => productsApi.categories(), []);

  const cartLines = useMemo(() => Object.values(cart), [cart]);
  const cartTotal = useMemo(
    () => cartLines.reduce((sum, line) => sum + parseFloat(line.product.unitPrice) * line.quantity, 0),
    [cartLines],
  );

  const updateQuantity = (product: Product, delta: number) => {
    setCart((prev) => {
      const existing = prev[product.id];
      const nextQty = (existing?.quantity ?? 0) + delta;
      const next = { ...prev };
      if (nextQty <= 0) {
        delete next[product.id];
      } else {
        next[product.id] = { product, quantity: nextQty };
      }
      return next;
    });
  };

  const onSubmit = async () => {
    if (!selectedCustomer) return;
    if (cartLines.length === 0) {
      setSubmitError('Add at least one product to the order.');
      return;
    }
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const order = await ordersApi.create({
        customerId: selectedCustomer.id,
        items: cartLines.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
        remarks: remarks.trim() || undefined,
      });
      navigation.replace('OrderDetail', { orderId: order.id });
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not place order');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!selectedCustomer) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, padding: spacing.lg }}>
        <Text style={[styles.title, { color: colors.text }]}>Select Customer</Text>
        <TextField
          label="Search"
          placeholder="Name, company, phone…"
          value={customerSearch}
          onChangeText={setCustomerSearch}
        />
        {loadingCustomers && !customersPage ? (
          <LoadingState />
        ) : customersError && !customersPage ? (
          <ErrorState message={customersError} onRetry={refreshCustomers} />
        ) : (
          <FlatList
            data={customersPage?.items ?? []}
            keyExtractor={(c) => c.id}
            ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
            ListEmptyComponent={<EmptyState title="No customers found" />}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => setSelectedCustomer(item)}
                style={({ pressed }) => [
                  styles.row,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>{item.name}</Text>
                {item.companyName ? <Text style={{ color: colors.textSecondary }}>{item.companyName}</Text> : null}
              </Pressable>
            )}
          />
        )}
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ padding: spacing.lg, paddingBottom: 0 }}>
        <Text style={[styles.title, { color: colors.text }]}>New Order</Text>
        <View
          style={{
            backgroundColor: colors.surfaceAlt,
            borderRadius: radius.md,
            padding: spacing.sm,
            marginBottom: spacing.md,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '600' }}>{selectedCustomer.name}</Text>
          {!preselectedCustomerId ? (
            <Pressable onPress={() => setSelectedCustomer(null)}>
              <Text style={{ color: colors.primary, fontWeight: '600' }}>Change</Text>
            </Pressable>
          ) : null}
        </View>
        <TextField label="Search Products" placeholder="Name or SKU…" value={productSearch} onChangeText={setProductSearch} />
      </View>

      {categories && categories.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}
        >
          <FilterChip label="All Categories" active={categoryId === null} onPress={() => setCategoryId(null)} />
          {categories.map((c) => (
            <FilterChip
              key={c.id}
              label={c.name}
              active={categoryId === c.id}
              onPress={() => setCategoryId(c.id)}
            />
          ))}
        </ScrollView>
      ) : null}

      {loadingProducts && !productsPage ? (
        <LoadingState />
      ) : productsError && !productsPage ? (
        <ErrorState message={productsError} onRetry={refreshProducts} />
      ) : (
        <FlatList
          data={productsPage?.items ?? []}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ paddingHorizontal: spacing.lg }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          ListEmptyComponent={<EmptyState title="No products found" />}
          renderItem={({ item }) => {
            const qty = cart[item.id]?.quantity ?? 0;
            return (
              <View
                style={[
                  styles.productRow,
                  { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>{item.name}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {item.sku} · {formatCurrency(item.unitPrice)} / {item.unit}
                  </Text>
                  {item.stockSummary ? (
                    <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                      In stock: {item.stockSummary.availableStock}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.stepper}>
                  <Pressable
                    onPress={() => updateQuantity(item, -1)}
                    disabled={qty === 0}
                    style={[styles.stepBtn, { borderColor: colors.border, opacity: qty === 0 ? 0.4 : 1 }]}
                  >
                    <Text style={{ color: colors.text, fontSize: 18 }}>−</Text>
                  </Pressable>
                  <Text style={{ color: colors.text, minWidth: 24, textAlign: 'center' }}>{qty}</Text>
                  <Pressable
                    onPress={() => updateQuantity(item, 1)}
                    style={[styles.stepBtn, { borderColor: colors.border }]}
                  >
                    <Text style={{ color: colors.text, fontSize: 18 }}>+</Text>
                  </Pressable>
                </View>
              </View>
            );
          }}
        />
      )}

      <View style={{ padding: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
        <TextField label="Remarks (optional)" value={remarks} onChangeText={setRemarks} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.md }}>
          <Text style={{ color: colors.textSecondary }}>{cartLines.length} item(s)</Text>
          <Text style={{ color: colors.text, fontWeight: '800' }}>{formatCurrency(cartTotal)}</Text>
        </View>
        {submitError ? (
          <Text style={{ color: colors.danger, marginBottom: spacing.sm }}>{submitError}</Text>
        ) : null}
        <Button title="Place Order" onPress={onSubmit} loading={isSubmitting} disabled={cartLines.length === 0} />
      </View>
    </KeyboardAvoidingView>
  );
}

function FilterChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: spacing.md,
        paddingVertical: 8,
        borderRadius: radius.pill,
        backgroundColor: active ? colors.primary : colors.surfaceAlt,
        marginRight: spacing.sm,
      }}
    >
      <Text style={{ color: active ? colors.primaryText : colors.textSecondary, fontWeight: '600', fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '800', marginBottom: 12 },
  row: { padding: 14, borderWidth: StyleSheet.hairlineWidth },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
