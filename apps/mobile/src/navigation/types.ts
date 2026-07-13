import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Home: undefined;
  Customers: undefined;
  Orders: undefined;
  Visits: undefined;
  Profile: undefined;
};

export type MainStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  CustomerDetail: { customerId: string };
  AddCustomer: undefined;
  EditCustomer: { customerId: string };
  NewOrder: { customerId?: string };
  OrderDetail: { orderId: string };
  Search: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
};

export type MainStackScreenProps<T extends keyof MainStackParamList> = NativeStackScreenProps<
  MainStackParamList,
  T
>;

export type TabScreenProps<T extends keyof TabParamList> = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, T>,
  NativeStackScreenProps<MainStackParamList>
>;
