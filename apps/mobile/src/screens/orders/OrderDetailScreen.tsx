import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { useAsync } from '../../hooks/useAsync';
import { ordersApi } from '../../api/orders';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState } from '../../components/StateViews';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/format';
import { ORDER_STATUS_LABELS } from '../../constants/enums';
import { MainStackScreenProps } from '../../navigation/types';

export function OrderDetailScreen({ route, navigation }: MainStackScreenProps<'OrderDetail'>) {
  const { orderId } = route.params;
  const { colors, spacing } = useTheme();
  const [repeatError, setRepeatError] = useState<string | null>(null);
  const [isRepeating, setIsRepeating] = useState(false);

  const { data: order, isLoading, error, refresh } = useAsync(() => ordersApi.get(orderId), [orderId]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const onRepeat = async () => {
    setRepeatError(null);
    setIsRepeating(true);
    try {
      const newOrder = await ordersApi.repeat(orderId);
      navigation.replace('OrderDetail', { orderId: newOrder.id });
    } catch (e) {
      setRepeatError(e instanceof Error ? e.message : 'Could not repeat order');
    } finally {
      setIsRepeating(false);
    }
  };

  if (isLoading && !order) return <LoadingState label="Loading order…" />;
  if (error && !order) return <ErrorState message={error} onRetry={refresh} />;
  if (!order) return null;

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg }}>
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>{order.orderNumber}</Text>
          <Text style={{ color: colors.textMuted }}>{formatDate(order.createdAt)}</Text>
        </View>
        <StatusBadge status={order.status} />
      </View>

      <Card style={{ marginTop: spacing.lg, marginBottom: spacing.lg }}>
        <Text style={{ color: colors.text, fontWeight: '700' }}>{order.customer?.name}</Text>
        {order.customer?.companyName ? (
          <Text style={{ color: colors.textSecondary }}>{order.customer.companyName}</Text>
        ) : null}
        {order.customer?.phone ? <Text style={{ color: colors.textMuted }}>{order.customer.phone}</Text> : null}
        {order.remarks ? (
          <Text style={{ color: colors.textSecondary, marginTop: spacing.sm }}>Remarks: {order.remarks}</Text>
        ) : null}
        {order.delayReason ? (
          <Text style={{ color: colors.danger, marginTop: spacing.sm }}>Delay reason: {order.delayReason}</Text>
        ) : null}
        {order.expectedDispatchDate ? (
          <Text style={{ color: colors.textSecondary, marginTop: spacing.sm }}>
            Expected dispatch: {formatDate(order.expectedDispatchDate)}
          </Text>
        ) : null}
      </Card>

      <Text style={[styles.sectionTitle, { color: colors.text }]}>Items</Text>
      <Card style={{ marginTop: spacing.sm, marginBottom: spacing.lg }}>
        {order.items.map((item, idx) => (
          <View
            key={item.id}
            style={[
              styles.itemRow,
              idx < order.items.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>{item.product?.name ?? item.productId}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                {item.product?.sku} · Qty {item.quantity} × {formatCurrency(item.unitPrice)}
              </Text>
            </View>
            <Text style={{ color: colors.text, fontWeight: '700' }}>{formatCurrency(item.total)}</Text>
          </View>
        ))}
        <View style={[styles.itemRow, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border }]}>
          <Text style={{ color: colors.text, fontWeight: '700' }}>Subtotal</Text>
          <Text style={{ color: colors.text, fontWeight: '800' }}>{formatCurrency(order.subtotal)}</Text>
        </View>
      </Card>

      {order.dispatch ? (
        <>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Dispatch</Text>
          <Card style={{ marginTop: spacing.sm, marginBottom: spacing.lg }}>
            {order.dispatch.trackingNumber ? (
              <InfoLine label="Tracking Number" value={order.dispatch.trackingNumber} />
            ) : null}
            {order.dispatch.courier ? <InfoLine label="Courier" value={order.dispatch.courier} /> : null}
            {order.dispatch.transportName ? (
              <InfoLine label="Transport" value={order.dispatch.transportName} />
            ) : null}
            {order.dispatch.vehicleNumber ? (
              <InfoLine label="Vehicle" value={order.dispatch.vehicleNumber} />
            ) : null}
            {order.dispatch.driverName ? <InfoLine label="Driver" value={order.dispatch.driverName} /> : null}
            {order.dispatch.dispatchDate ? (
              <InfoLine label="Dispatched" value={formatDateTime(order.dispatch.dispatchDate)} />
            ) : null}
            {order.dispatch.deliveredAt ? (
              <InfoLine label="Delivered" value={formatDateTime(order.dispatch.deliveredAt)} />
            ) : null}
          </Card>
        </>
      ) : null}

      {order.statusHistory && order.statusHistory.length > 0 ? (
        <>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Status History</Text>
          <Card style={{ marginTop: spacing.sm, marginBottom: spacing.lg }}>
            {order.statusHistory.map((entry, idx) => (
              <View
                key={entry.id}
                style={[
                  styles.historyRow,
                  idx < order.statusHistory!.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={{ color: colors.text, fontWeight: '600' }}>
                  {ORDER_STATUS_LABELS[entry.status]}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>{formatDateTime(entry.createdAt)}</Text>
                {entry.note ? <Text style={{ color: colors.textSecondary }}>{entry.note}</Text> : null}
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {repeatError ? (
        <Text style={{ color: colors.danger, marginBottom: spacing.sm }}>{repeatError}</Text>
      ) : null}
      <Button title="Repeat Order" variant="secondary" onPress={onRepeat} loading={isRepeating} />
    </ScrollView>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ marginBottom: spacing.xs }}>
      <Text style={{ color: colors.textMuted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: colors.text }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  title: { fontSize: 20, fontWeight: '800' },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  historyRow: { paddingVertical: 8 },
});
