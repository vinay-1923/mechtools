import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { isValidEmail, required } from '../../utils/validation';

export function LoginScreen() {
  const { colors, spacing } = useTheme();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onSubmit = async () => {
    const nextErrors: typeof errors = {};
    if (!required(email)) nextErrors.email = 'Email is required';
    else if (!isValidEmail(email)) nextErrors.email = 'Enter a valid email';
    if (!required(password)) nextErrors.password = 'Password is required';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Login failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: spacing.xl }}>
        <View style={{ marginBottom: spacing.xxl }}>
          <Text style={[styles.brand, { color: colors.primary }]}>MECHTOOLS</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Field Sales — sign in with your staff account
          </Text>
        </View>

        <TextField
          label="Email"
          required
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          placeholder="sales1@mechforce.com"
        />
        <TextField
          label="Password"
          required
          secureTextEntry
          autoCapitalize="none"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          placeholder="••••••••"
        />

        {submitError ? (
          <View
            style={[
              styles.errorBox,
              { backgroundColor: colors.dangerBg, borderRadius: 10, marginBottom: spacing.lg },
            ]}
          >
            <Text style={{ color: colors.danger }}>{submitError}</Text>
          </View>
        ) : null}

        <Button title="Sign In" onPress={onSubmit} loading={isSubmitting} />

        <Text style={[styles.hint, { color: colors.textMuted, marginTop: spacing.xl }]}>
          This app is for Sales Executives only.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  brand: { fontSize: 28, fontWeight: '800', letterSpacing: 0.5 },
  subtitle: { fontSize: 15, marginTop: 6 },
  errorBox: { padding: 12 },
  hint: { fontSize: 12, textAlign: 'center' },
});
