import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { OrderStatus, ORDER_STATUS_LABELS } from '../constants/enums';
import { STATUS_COLOR_KEY } from '../constants/theme';

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { colors, radius, spacing } = useTheme();
  const key = STATUS_COLOR_KEY[status];
  const bg =
    key === 'success'
      ? colors.successBg
      : key === 'danger'
        ? colors.dangerBg
        : key === 'warning'
          ? colors.warningBg
          : colors.surfaceAlt;
  const fg =
    key === 'success'
      ? colors.success
      : key === 'danger'
        ? colors.danger
        : key === 'warning'
          ? colors.warning
          : colors.primary;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: spacing.md },
      ]}
    >
      <Text style={[styles.text, { color: fg }]}>{ORDER_STATUS_LABELS[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
  },
});
