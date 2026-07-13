import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { TabScreenProps } from '../../navigation/types';

export function ProfileScreen({}: TabScreenProps<'Profile'>) {
  const { colors, spacing } = useTheme();
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const apiUrl = (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? 'unknown';

  const onLogout = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          setIsLoggingOut(true);
          try {
            await logout();
          } finally {
            setIsLoggingOut(false);
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg }}>
      <Card style={{ marginBottom: spacing.lg }}>
        <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800' }}>{user?.name}</Text>
        <Text style={{ color: colors.textSecondary, marginTop: 4 }}>{user?.email}</Text>
        <View
          style={{
            alignSelf: 'flex-start',
            backgroundColor: colors.surfaceAlt,
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 4,
            marginTop: spacing.sm,
          }}
        >
          <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>Sales Executive</Text>
        </View>
      </Card>

      <Button title="Log Out" variant="danger" onPress={onLogout} loading={isLoggingOut} />

      <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: spacing.xl, textAlign: 'center' }}>
        API: {apiUrl}
      </Text>
    </ScrollView>
  );
}
