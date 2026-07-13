import React, { useCallback } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { useAsync } from '../../hooks/useAsync';
import { gpsApi } from '../../api/gps';
import { Visit } from '../../types';
import { Card } from '../../components/Card';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateViews';
import { formatDateTime, formatDuration, formatDistance } from '../../utils/format';
import { distanceMeters } from '../../utils/geo';
import { TabScreenProps } from '../../navigation/types';

export function VisitHistoryScreen({}: TabScreenProps<'Visits'>) {
  const { colors, spacing, radius } = useTheme();

  const { data, isLoading, isRefreshing, error, refresh } = useAsync(
    () => gpsApi.visits({ page: 1, limit: 100 }),
    [],
  );

  useFocusEffect(
    useCallback(() => {
      refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const renderItem = ({ item }: { item: Visit }) => {
    const isOpen = !item.checkOutAt;
    const straightLineDistance =
      item.checkOutLat != null && item.checkOutLng != null
        ? distanceMeters(
            { lat: item.checkInLat, lng: item.checkInLng },
            { lat: item.checkOutLat, lng: item.checkOutLng },
          )
        : null;

    return (
      <Card style={{ marginBottom: spacing.sm }}>
        <View style={styles.headerRow}>
          <Text style={{ color: colors.text, fontWeight: '700' }}>
            {item.customer?.name ?? 'Customer'}
          </Text>
          {isOpen ? (
            <View style={{ backgroundColor: colors.successBg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
              <Text style={{ color: colors.success, fontSize: 12, fontWeight: '700' }}>In progress</Text>
            </View>
          ) : null}
        </View>
        {item.customer?.companyName ? (
          <Text style={{ color: colors.textSecondary }}>{item.customer.companyName}</Text>
        ) : null}
        <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: spacing.xs }}>
          Check-in: {formatDateTime(item.checkInAt)}
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 12 }}>
          Check-out: {item.checkOutAt ? formatDateTime(item.checkOutAt) : '—'}
        </Text>
        <View style={{ flexDirection: 'row', marginTop: spacing.xs }}>
          <Text style={{ color: colors.textSecondary, fontSize: 12, marginRight: spacing.lg }}>
            Duration: {formatDuration(item.checkInAt, item.checkOutAt)}
          </Text>
          {straightLineDistance !== null ? (
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
              Distance: {formatDistance(straightLineDistance)}
            </Text>
          ) : null}
        </View>
        {item.notes ? <Text style={{ color: colors.textSecondary, marginTop: spacing.xs }}>{item.notes}</Text> : null}
      </Card>
    );
  };

  if (isLoading && !data) return <LoadingState label="Loading visits…" />;
  if (error && !data) return <ErrorState message={error} onRetry={refresh} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: spacing.lg }}>
      <FlatList
        data={data?.items ?? []}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={refresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={<EmptyState title="No visits yet" message="Check in on a customer to log your first visit." />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
