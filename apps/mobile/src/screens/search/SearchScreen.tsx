import React, { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { useAsync } from '../../hooks/useAsync';
import { searchApi } from '../../api/search';
import { Customer, Order } from '../../types';
import { TextField } from '../../components/TextField';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateViews';
import { formatCurrency, formatDate } from '../../utils/format';
import { MainStackScreenProps } from '../../navigation/types';

type ResultRow =
  | { kind: 'customer'; data: Customer }
  | { kind: 'order'; data: Order };

export function SearchScreen({ navigation }: MainStackScreenProps<'Search'>) {
  const { colors, spacing, radius } = useTheme();
  const [query, setQuery] = useState('');

  const { data, isLoading, error, refresh } = useAsync(
    () => (query.trim().length >= 2 ? searchApi.query(query.trim()) : Promise.resolve(null)),
    [query],
  );

  const rows: ResultRow[] = data
    ? [
        ...data.customers.map((c): ResultRow => ({ kind: 'customer', data: c })),
        ...data.orders.map((o): ResultRow => ({ kind: 'order', data: o })),
      ]
    : [];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ padding: spacing.lg, paddingBottom: 0 }}>
        <TextField
          label="Search"
          placeholder="Customer name, phone, order number..."
          value={query}
          onChangeText={setQuery}
          autoFocus
        />
      </View>

      {query.trim().length < 2 ? (
        <EmptyState title="Search MECHTOOLS" message="Type at least 2 characters to search your customers and orders." />
      ) : isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : rows.length === 0 ? (
        <EmptyState title="No results" message={`Nothing matched "${query}".`} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(row) => `${row.kind}-${row.data.id}`}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          renderItem={({ item }) =>
            item.kind === 'customer' ? (
              <Pressable
                onPress={() => navigation.navigate('CustomerDetail', { customerId: item.data.id })}
                style={({ pressed }) => [
                  { padding: 14, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>CUSTOMER</Text>
                <Text style={{ color: colors.text, fontWeight: '700', marginTop: 2 }}>{item.data.name}</Text>
                {item.data.companyName ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{item.data.companyName}</Text>
                ) : null}
                <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>{item.data.phone}</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => navigation.navigate('OrderDetail', { orderId: item.data.id })}
                style={({ pressed }) => [
                  { padding: 14, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View>
                    <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>ORDER</Text>
                    <Text style={{ color: colors.text, fontWeight: '700', marginTop: 2 }}>{item.data.orderNumber}</Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{item.data.customer?.name}</Text>
                  </View>
                  <StatusBadge status={item.data.status} />
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
                  {formatCurrency(item.data.subtotal)} · {formatDate(item.data.createdAt)}
                </Text>
              </Pressable>
            )
          }
        />
      )}
    </View>
  );
}
