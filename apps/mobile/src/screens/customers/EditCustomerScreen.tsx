import React, { useEffect, useState } from 'react';
import { customersApi } from '../../api/customers';
import { CustomerForm, CustomerFormState } from '../../components/CustomerForm';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { MainStackScreenProps } from '../../navigation/types';

export function EditCustomerScreen({ navigation, route }: MainStackScreenProps<'EditCustomer'>) {
  const { customerId } = route.params;
  const [initial, setInitial] = useState<Partial<CustomerFormState> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setError(null);
    setInitial(null);
    customersApi
      .get(customerId)
      .then((customer) =>
        setInitial({
          name: customer.name,
          companyName: customer.companyName ?? '',
          phone: customer.phone,
          email: customer.email ?? '',
          billingAddress: customer.billingAddress ?? '',
          shippingAddress: customer.shippingAddress ?? '',
          city: customer.city ?? '',
          state: customer.state ?? '',
          pincode: customer.pincode ?? '',
          gstNumber: customer.gstNumber ?? '',
        }),
      )
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load customer'));
  };

  useEffect(load, [customerId]);

  const onSubmit = async (payload: CustomerFormState) => {
    await customersApi.update(customerId, payload);
    navigation.goBack();
  };

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!initial) return <LoadingState label="Loading customer…" />;

  return <CustomerForm initial={initial} submitLabel="Save Changes" onSubmit={onSubmit} />;
}
