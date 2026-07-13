import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { CreateCustomerInput } from '../types';
import { TextField } from './TextField';
import { Button } from './Button';
import { isValidEmail, isValidPhone, required } from '../utils/validation';

export type CustomerFormState = CreateCustomerInput;
type FormErrors = Partial<Record<keyof CustomerFormState, string>>;

interface CustomerFormProps {
  initial?: Partial<CustomerFormState>;
  submitLabel: string;
  onSubmit: (payload: CustomerFormState) => Promise<void>;
}

const emptyForm: CustomerFormState = {
  name: '',
  companyName: '',
  phone: '',
  email: '',
  billingAddress: '',
  shippingAddress: '',
  city: '',
  state: '',
  pincode: '',
  gstNumber: '',
};

/** Shared by AddCustomerScreen (create) and EditCustomerScreen (update) — same fields either way. */
export function CustomerForm({ initial, submitLabel, onSubmit }: CustomerFormProps) {
  const { colors, spacing } = useTheme();
  const [form, setForm] = useState<CustomerFormState>({ ...emptyForm, ...initial });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const set = (key: keyof CustomerFormState) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = async () => {
    const nextErrors: FormErrors = {};
    if (!required(form.name)) nextErrors.name = 'Name is required';
    if (!required(form.phone)) nextErrors.phone = 'Phone is required';
    else if (!isValidPhone(form.phone)) nextErrors.phone = 'Enter a valid phone number';
    if (form.email && !isValidEmail(form.email)) nextErrors.email = 'Enter a valid email';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const payload: CustomerFormState = {
        ...form,
        companyName: form.companyName || undefined,
        email: form.email || undefined,
        billingAddress: form.billingAddress || undefined,
        shippingAddress: form.shippingAddress || undefined,
        city: form.city || undefined,
        state: form.state || undefined,
        pincode: form.pincode || undefined,
        gstNumber: form.gstNumber || undefined,
      };
      await onSubmit(payload);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not save customer');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
        <TextField label="Name" required value={form.name} onChangeText={set('name')} error={errors.name} />
        <TextField label="Company Name" value={form.companyName} onChangeText={set('companyName')} />
        <TextField
          label="Phone"
          required
          keyboardType="phone-pad"
          value={form.phone}
          onChangeText={set('phone')}
          error={errors.phone}
          placeholder="9876543210"
        />
        <TextField
          label="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          value={form.email}
          onChangeText={set('email')}
          error={errors.email}
        />
        <TextField label="Billing Address" multiline value={form.billingAddress} onChangeText={set('billingAddress')} />
        <TextField
          label="Shipping Address"
          multiline
          value={form.shippingAddress}
          onChangeText={set('shippingAddress')}
        />
        <TextField label="City" value={form.city} onChangeText={set('city')} />
        <TextField label="State" value={form.state} onChangeText={set('state')} />
        <TextField label="Pincode" keyboardType="number-pad" value={form.pincode} onChangeText={set('pincode')} />
        <TextField label="GST Number" autoCapitalize="characters" value={form.gstNumber} onChangeText={set('gstNumber')} />

        {submitError ? (
          <View style={{ backgroundColor: colors.dangerBg, borderRadius: 10, padding: 12, marginBottom: spacing.lg }}>
            <Text style={{ color: colors.danger }}>{submitError}</Text>
          </View>
        ) : null}

        <Button title={submitLabel} onPress={handleSubmit} loading={isSubmitting} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
