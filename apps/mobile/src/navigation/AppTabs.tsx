import React from 'react';
import { Pressable } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { TabParamList } from './types';
import { useTheme } from '../context/ThemeContext';
import { DashboardScreen } from '../screens/home/DashboardScreen';
import { CustomersListScreen } from '../screens/customers/CustomersListScreen';
import { OrdersListScreen } from '../screens/orders/OrdersListScreen';
import { VisitHistoryScreen } from '../screens/visits/VisitHistoryScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';

const Tab = createBottomTabNavigator<TabParamList>();

const ICONS: Record<keyof TabParamList, keyof typeof Ionicons.glyphMap> = {
  Home: 'home',
  Customers: 'people',
  Orders: 'receipt',
  Visits: 'location',
  Profile: 'person-circle',
};

export function AppTabs() {
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={({ route, navigation }) => ({
        headerShown: true,
        headerStyle: { backgroundColor: colors.surface },
        headerTitleStyle: { color: colors.text },
        headerShadowVisible: false,
        headerRight: () => (
          <Pressable
            onPress={() => (navigation as any).navigate('Search')}
            hitSlop={12}
            style={{ marginRight: 16 }}
          >
            <Ionicons name="search" size={22} color={colors.text} />
          </Pressable>
        ),
        tabBarStyle: { backgroundColor: colors.tabBar, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={ICONS[route.name as keyof TabParamList]} size={size} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={DashboardScreen} options={{ title: 'Dashboard' }} />
      <Tab.Screen name="Customers" component={CustomersListScreen} />
      <Tab.Screen name="Orders" component={OrdersListScreen} />
      <Tab.Screen name="Visits" component={VisitHistoryScreen} options={{ title: 'Visit History' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
