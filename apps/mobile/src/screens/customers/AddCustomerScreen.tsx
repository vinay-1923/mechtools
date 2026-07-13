import React from 'react';
import { customersApi } from '../../api/customers';
import { CustomerForm, CustomerFormState } from '../../components/CustomerForm';
import { MainStackScreenProps } from '../../navigation/types';

export function AddCustomerScreen({ navigation }: MainStackScreenProps<'AddCustomer'>) {
  const onSubmit = async (payload: CustomerFormState) => {
    const customer = await customersApi.create(payload);
    navigation.replace('CustomerDetail', { customerId: customer.id });
  };

  return <CustomerForm submitLabel="Save Customer" onSubmit={onSubmit} />;
}
