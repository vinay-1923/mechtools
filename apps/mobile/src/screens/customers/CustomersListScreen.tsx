import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { useAsync } from '../../hooks/useAsync';
import { customersApi } from '../../api/customers';
import { Customer } from '../../types';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateViews';
import { TabScreenProps } from '../../navigation/types';

export function CustomersListScreen({ navigation }: TabScreenProps<'Customers'>) {
  const { colors, spacing, radius } = useTheme();
  const [search, setSearch] = useState('');

  const { data, isLoading, isRefreshing, error, refresh } = useAsync(
    () => customersApi.list({ page: 1, limit: 100, search: search.trim() || undefined }),
    [search],
  );

  useFocusEffect(
    useCallback(() => {
      refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const renderItem = ({ item }: { item: Customer }) => (
    <Pressable
      onPress={() => navigation.navigate('CustomerDetail', { customerId: item.id })}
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
      <View style={{ flex: 1 }}>
        <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
        {item.companyName ? (
          <Text style={{ color: colors.textSecondary }}>{item.companyName}</Text>
        ) : null}
        <Text style={{ color: colors.textMuted, marginTop: 2 }}>{item.phone}</Text>
      </View>
      <Text style={{ color: colors.textMuted, fontSize: 12 }}>{item.customerCode}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: spacing.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, marginRight: spacing.sm }}>
          <TextField
            label="Search"
            placeholder="Name, company, phone…"
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>
      <Button
        title="+ Add Customer"
        variant="secondary"
        onPress={() => navigation.navigate('AddCustomer')}
        style={{ marginBottom: spacing.md }}
      />

      {isLoading && !data ? (
        <LoadingState />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : (
        <FlatList
          data={data?.items ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={refresh} tintColor={colors.primary} />
          }
          ListEmptyComponent={
            <EmptyState
              title="No customers found"
              message={search ? 'Try a different search.' : 'You have no assigned customers yet.'}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  name: { fontSize: 16, fontWeight: '700' },
});
