import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { useAsync } from '../../hooks/useAsync';
import { customersApi } from '../../api/customers';
import { ordersApi } from '../../api/orders';
import { gpsApi } from '../../api/gps';
import { documentsApi } from '../../api/documents';
import { DocumentType } from '../../constants/enums';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { StatusBadge } from '../../components/StatusBadge';
import { LoadingState, ErrorState } from '../../components/StateViews';
import { getCurrentPoint } from '../../utils/location';
import { pickImageFromLibrary, captureImageFromCamera } from '../../utils/imagePicker';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/format';
import { MainStackScreenProps } from '../../navigation/types';

export function CustomerDetailScreen({ route, navigation }: MainStackScreenProps<'CustomerDetail'>) {
  const { customerId } = route.params;
  const { colors, spacing } = useTheme();

  const {
    data: customer,
    isLoading,
    error,
    refresh,
  } = useAsync(() => customersApi.get(customerId), [customerId]);

  const { data: orders, refresh: refreshOrders } = useAsync(
    () => ordersApi.list({ customerId, page: 1, limit: 20 }),
    [customerId],
  );

  const { data: myVisits, refresh: refreshVisits } = useAsync(
    () => gpsApi.visits({ page: 1, limit: 1 }),
    [],
  );

  const [visitBusy, setVisitBusy] = useState(false);
  const [visitError, setVisitError] = useState<string | null>(null);
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingPo, setUploadingPo] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      refresh();
      refreshOrders();
      refreshVisits();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const latestVisit = myVisits?.items[0];
  const openVisit = latestVisit && !latestVisit.checkOutAt ? latestVisit : null;
  const myOpenVisitHere = openVisit && openVisit.customerId === customerId ? openVisit : null;
  const myOpenVisitElsewhere = openVisit && openVisit.customerId !== customerId ? openVisit : null;

  const onCheckIn = async () => {
    setVisitError(null);
    setVisitBusy(true);
    try {
      const point = await getCurrentPoint();
      await gpsApi.checkIn({ customerId, ...point });
      await refreshVisits();
    } catch (e) {
      setVisitError(e instanceof Error ? e.message : 'Check-in failed');
    } finally {
      setVisitBusy(false);
    }
  };

  const onCheckOut = async () => {
    if (!myOpenVisitHere) return;
    setVisitError(null);
    setVisitBusy(true);
    try {
      const point = await getCurrentPoint();
      await gpsApi.checkOut(myOpenVisitHere.id, { ...point, notes: checkoutNotes.trim() || undefined });
      setCheckoutNotes('');
      await refreshVisits();
    } catch (e) {
      setVisitError(e instanceof Error ? e.message : 'Check-out failed');
    } finally {
      setVisitBusy(false);
    }
  };

  const onAttachVisitPhoto = async (source: 'camera' | 'library') => {
    if (!myOpenVisitHere) return;
    setVisitError(null);
    setUploadingPhoto(true);
    try {
      const file =
        source === 'camera' ? await captureImageFromCamera('visit') : await pickImageFromLibrary('visit');
      if (!file) return;
      await documentsApi.upload({
        ...file,
        type: DocumentType.VISIT_PHOTO,
        visitId: myOpenVisitHere.id,
        customerId,
      });
      setActionMessage('Visit photo uploaded.');
    } catch (e) {
      setVisitError(e instanceof Error ? e.message : 'Photo upload failed');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const onUploadPo = async (source: 'camera' | 'library') => {
    setVisitError(null);
    setUploadingPo(true);
    try {
      const file =
        source === 'camera' ? await captureImageFromCamera('po') : await pickImageFromLibrary('po');
      if (!file) return;
      await documentsApi.upload({ ...file, type: DocumentType.CUSTOMER_PO, customerId });
      setActionMessage('Customer PO uploaded.');
    } catch (e) {
      setVisitError(e instanceof Error ? e.message : 'PO upload failed');
    } finally {
      setUploadingPo(false);
    }
  };

  if (isLoading && !customer) return <LoadingState label="Loading customer…" />;
  if (error && !customer) return <ErrorState message={error} onRetry={refresh} />;
  if (!customer) return null;

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg }}>
      <Text style={[styles.name, { color: colors.text }]}>{customer.name}</Text>
      {customer.companyName ? (
        <Text style={{ color: colors.textSecondary, marginBottom: spacing.md }}>{customer.companyName}</Text>
      ) : null}

      <Card style={{ marginBottom: spacing.lg }}>
        <InfoRow label="Code" value={customer.customerCode} />
        <InfoRow label="Phone" value={customer.phone} />
        {customer.email ? <InfoRow label="Email" value={customer.email} /> : null}
        {customer.city || customer.state ? (
          <InfoRow label="Location" value={[customer.city, customer.state].filter(Boolean).join(', ')} />
        ) : null}
        {customer.shippingAddress ? (
          <InfoRow label="Shipping Address" value={customer.shippingAddress} />
        ) : null}
        {customer.gstNumber ? <InfoRow label="GST" value={customer.gstNumber} /> : null}
      </Card>

      <View style={{ flexDirection: 'row', marginBottom: spacing.lg }}>
        <Button
          title="Create Order"
          onPress={() => navigation.navigate('NewOrder', { customerId })}
          style={{ flex: 1, marginRight: spacing.sm }}
        />
        <Button
          title="Edit"
          variant="secondary"
          onPress={() => navigation.navigate('EditCustomer', { customerId })}
          style={{ flex: 1 }}
        />
      </View>

      <Card style={{ marginBottom: spacing.lg }}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Site Visit</Text>
        {visitError ? (
          <Text style={{ color: colors.danger, marginTop: spacing.xs }}>{visitError}</Text>
        ) : null}
        {actionMessage ? (
          <Text style={{ color: colors.success, marginTop: spacing.xs }}>{actionMessage}</Text>
        ) : null}

        {myOpenVisitHere ? (
          <View style={{ marginTop: spacing.sm }}>
            <Text style={{ color: colors.textSecondary }}>
              Checked in at {formatDateTime(myOpenVisitHere.checkInAt)}
            </Text>
            <TextField
              label="Visit notes (optional)"
              placeholder="What did you discuss?"
              value={checkoutNotes}
              onChangeText={setCheckoutNotes}
              multiline
            />
            <View style={{ flexDirection: 'row', marginBottom: spacing.sm }}>
              <Button
                title="Attach Photo"
                variant="secondary"
                onPress={() => onAttachVisitPhoto('camera')}
                loading={uploadingPhoto}
                style={{ marginRight: spacing.sm }}
              />
              <Button
                title="From Library"
                variant="secondary"
                onPress={() => onAttachVisitPhoto('library')}
                loading={uploadingPhoto}
              />
            </View>
            <Button title="Check Out" variant="danger" onPress={onCheckOut} loading={visitBusy} />
          </View>
        ) : myOpenVisitElsewhere ? (
          <Text style={{ color: colors.textMuted, marginTop: spacing.sm }}>
            You have an open visit with another customer. Check out there before checking in here.
          </Text>
        ) : (
          <Button
            title="Check In"
            onPress={onCheckIn}
            loading={visitBusy}
            style={{ marginTop: spacing.sm }}
          />
        )}
      </Card>

      <Card style={{ marginBottom: spacing.lg }}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Customer PO</Text>
        <View style={{ flexDirection: 'row', marginTop: spacing.sm }}>
          <Button
            title="Scan / Camera"
            variant="secondary"
            onPress={() => onUploadPo('camera')}
            loading={uploadingPo}
            style={{ marginRight: spacing.sm }}
          />
          <Button title="From Library" variant="secondary" onPress={() => onUploadPo('library')} loading={uploadingPo} />
        </View>
      </Card>

      <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: spacing.sm }]}>
        Order History
      </Text>
      {(orders?.items.length ?? 0) === 0 ? (
        <Text style={{ color: colors.textMuted }}>No orders yet.</Text>
      ) : (
        orders?.items.map((order) => (
          <Card
            key={order.id}
            style={{ marginBottom: spacing.sm }}
          >
            <View style={styles.orderRow}>
              <View>
                <Text style={{ color: colors.text, fontWeight: '700' }}>{order.orderNumber}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>{formatDate(order.createdAt)}</Text>
              </View>
              <StatusBadge status={order.status} />
            </View>
            <Text style={{ color: colors.textSecondary, marginTop: spacing.xs }}>
              {formatCurrency(order.subtotal)}
            </Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ marginBottom: spacing.sm }}>
      <Text style={{ color: colors.textMuted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 15 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 22, fontWeight: '800' },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  orderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
});
