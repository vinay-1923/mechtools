import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { Button } from './Button';

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.primary} size="large" />
      <Text style={{ color: colors.textSecondary, marginTop: spacing.md }}>{label}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={styles.center}>
      <Text style={[styles.emoji]}>⚠️</Text>
      <Text style={[styles.title, { color: colors.text, marginTop: spacing.sm }]}>
        Something went wrong
      </Text>
      <Text
        style={{
          color: colors.textSecondary,
          textAlign: 'center',
          marginTop: spacing.xs,
          marginBottom: spacing.lg,
        }}
      >
        {message}
      </Text>
      <Button title="Retry" onPress={onRetry} fullWidth={false} />
    </View>
  );
}

export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
}: {
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors, spacing } = useTheme();
  return (
    <View style={styles.center}>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      {message ? (
        <Text
          style={{
            color: colors.textSecondary,
            textAlign: 'center',
            marginTop: spacing.xs,
            marginBottom: spacing.lg,
          }}
        >
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} fullWidth={false} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emoji: {
    fontSize: 32,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
});
