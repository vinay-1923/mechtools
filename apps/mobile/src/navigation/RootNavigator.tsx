import React from 'react';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { DutyProvider } from '../context/DutyContext';
import { useTheme } from '../context/ThemeContext';
import { LoadingState } from '../components/StateViews';
import { AuthNavigator } from './AuthNavigator';
import { MainNavigator } from './MainNavigator';

export function RootNavigator() {
  const { isAuthenticated, isBootstrapping } = useAuth();
  const { colors, isDark } = useTheme();

  const navigationTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };

  if (isBootstrapping) {
    return <LoadingState label="Starting up…" />;
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      {isAuthenticated ? (
        <DutyProvider>
          <MainNavigator />
        </DutyProvider>
      ) : (
        <AuthNavigator />
      )}
    </NavigationContainer>
  );
}
