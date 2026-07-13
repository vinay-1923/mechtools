import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useDuty } from '../../context/DutyContext';
import { useAsync } from '../../hooks/useAsync';
import { reportsApi } from '../../api/reports';
import { gpsApi } from '../../api/gps';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { LoadingState, ErrorState } from '../../components/StateViews';
import { formatDateTime } from '../../utils/format';
import { TabScreenProps } from '../../navigation/types';

export function DashboardScreen({ navigation }: TabScreenProps<'Home'>) {
  const { colors, spacing, radius } = useTheme();
  const { user } = useAuth();
  const duty = useDuty();
  const [dutyActionError, setDutyActionError] = useState<string | null>(null);

  const {
    data: dashboard,
    isLoading,
    isRefreshing,
    error,
    refresh,
  } = useAsync(() => reportsApi.dashboard(), []);

  const { data: visitsToday, refresh: refreshVisits } = useAsync(
    () => gpsApi.visits({ page: 1, limit: 50 }),
    [],
  );

  useFocusEffect(
    useCallback(() => {
      duty.refreshStatus();
      refresh();
      refreshVisits();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const todaysVisitCount =
    visitsToday?.items.filter((v) => {
      const checkIn = new Date(v.checkInAt);
      const now = new Date();
      return (
        checkIn.getFullYear() === now.getFullYear() &&
        checkIn.getMonth() === now.getMonth() &&
        checkIn.getDate() === now.getDate()
      );
    }).length ?? 0;

  const onToggleDuty = async () => {
    setDutyActionError(null);
    try {
      if (duty.activeDuty) {
        await duty.endDuty();
      } else {
        await duty.startDuty();
      }
    } catch (e) {
      setDutyActionError(e instanceof Error ? e.message : 'Location is required for this action');
    }
  };

  if (isLoading && !dashboard) return <LoadingState label="Loading dashboard…" />;
  if (error && !dashboard) return <ErrorState message={error} onRetry={refresh} />;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg }}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => {
            refresh();
            refreshVisits();
          }}
          tintColor={colors.primary}
        />
      }
    >
      <Text style={[styles.greeting, { color: colors.text }]}>Hi, {user?.name?.split(' ')[0]}</Text>
      <Text style={{ color: colors.textSecondary, marginBottom: spacing.lg }}>
        {duty.activeDuty ? `On duty since ${formatDateTime(duty.activeDuty.startAt)}` : 'You are off duty'}
      </Text>

      <Card style={{ marginBottom: spacing.lg }}>
        <View style={styles.dutyRow}>
          <View
            style={[
              styles.dutyDot,
              { backgroundColor: duty.activeDuty ? colors.success : colors.textMuted },
            ]}
          />
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>
            {duty.activeDuty ? 'On Duty' : 'Off Duty'}
          </Text>
        </View>
        {duty.activeDuty ? (
          <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
            Location is pinged automatically every minute while on duty.
          </Text>
        ) : null}
        {dutyActionError ? (
          <Text style={{ color: colors.danger, marginTop: spacing.sm }}>{dutyActionError}</Text>
        ) : null}
        <Button
          title={duty.activeDuty ? 'End Duty' : 'Start Duty'}
          variant={duty.activeDuty ? 'danger' : 'primary'}
          onPress={onToggleDuty}
          loading={duty.isToggling}
          style={{ marginTop: spacing.md }}
        />
      </Card>

      <View style={styles.statRow}>
        <Card style={[styles.statCard, { marginRight: spacing.md }]}>
          <Text style={[styles.statValue, { color: colors.primary }]}>
            {dashboard?.counts.pendingApproval ?? 0}
          </Text>
          <Text style={{ color: colors.textSecondary }}>Pending Approval</Text>
        </Card>
        <Card style={styles.statCard}>
          <Text style={[styles.statValue, { color: colors.warning }]}>
            {dashboard?.counts.delayed ?? 0}
          </Text>
          <Text style={{ color: colors.textSecondary }}>Delayed</Text>
        </Card>
      </View>

      <View style={styles.statRow}>
        <Card style={[styles.statCard, { marginRight: spacing.md }]}>
          <Text style={[styles.statValue, { color: colors.success }]}>
            {dashboard?.counts.readyForDispatch ?? 0}
          </Text>
          <Text style={{ color: colors.textSecondary }}>Ready For Dispatch</Text>
        </Card>
        <Card style={styles.statCard}>
          <Text style={[styles.statValue, { color: colors.text }]}>{todaysVisitCount}</Text>
          <Text style={{ color: colors.textSecondary }}>Today&apos;s Visits</Text>
        </Card>
      </View>

      <View style={{ flexDirection: 'row', marginTop: spacing.md }}>
        <Button
          title="View Orders"
          variant="secondary"
          onPress={() => navigation.navigate('Orders')}
          style={{ marginRight: spacing.md, borderRadius: radius.md }}
        />
        <Button title="View Customers" variant="secondary" onPress={() => navigation.navigate('Customers')} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  greeting: { fontSize: 24, fontWeight: '800' },
  dutyRow: { flexDirection: 'row', alignItems: 'center' },
  dutyDot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  statRow: { flexDirection: 'row', marginBottom: 12 },
  statCard: { flex: 1, alignItems: 'flex-start' },
  statValue: { fontSize: 28, fontWeight: '800', marginBottom: 4 },
});
