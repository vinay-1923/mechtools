import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { useAsync } from '../../hooks/useAsync';
import { ordersApi } from '../../api/orders';
import { Order } from '../../types';
import { OrderStatus, ORDER_STATUS_FILTERS, ORDER_STATUS_LABELS } from '../../constants/enums';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateViews';
import { Button } from '../../components/Button';
import { formatCurrency, formatDate } from '../../utils/format';
import { TabScreenProps } from '../../navigation/types';

export function OrdersListScreen({ navigation }: TabScreenProps<'Orders'>) {
  const { colors, spacing, radius } = useTheme();
  const [statusFilter, setStatusFilter] = useState<OrderStatus | null>(null);

  const { data, isLoading, isRefreshing, error, refresh } = useAsync(
    () => ordersApi.list({ page: 1, limit: 100, status: statusFilter ?? undefined }),
    [statusFilter],
  );

  useFocusEffect(
    useCallback(() => {
      refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const renderItem = ({ item }: { item: Order }) => (
    <Pressable
      onPress={() => navigation.navigate('OrderDetail', { orderId: item.id })}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: '700' }}>{item.orderNumber}</Text>
        <Text style={{ color: colors.textSecondary, marginTop: 2 }}>
          {item.customer?.name ?? 'Customer'}
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
          {formatDate(item.createdAt)} · {formatCurrency(item.subtotal)}
        </Text>
      </View>
      <StatusBadge status={item.status} />
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg }}>
        <Button title="+ New Order" onPress={() => navigation.navigate('NewOrder', {})} />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ maxHeight: 56 }}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, alignItems: 'center' }}
      >
        <FilterChip label="All" active={statusFilter === null} onPress={() => setStatusFilter(null)} />
        {ORDER_STATUS_FILTERS.map((status) => (
          <FilterChip
            key={status}
            label={ORDER_STATUS_LABELS[status]}
            active={statusFilter === status}
            onPress={() => setStatusFilter(status)}
          />
        ))}
      </ScrollView>

      {isLoading && !data ? (
        <LoadingState />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : (
        <FlatList
          data={data?.items ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.xs }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={refresh} tintColor={colors.primary} />
          }
          ListEmptyComponent={<EmptyState title="No orders" message="No orders match this filter yet." />}
        />
      )}
    </View>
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
