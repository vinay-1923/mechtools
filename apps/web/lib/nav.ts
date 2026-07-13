import { Role } from '@mechtools/shared';

export interface NavItem {
  label: string;
  href: string;
  roles: Role[];
  icon:
    | 'dashboard'
    | 'customers'
    | 'orders'
    | 'inventory'
    | 'dispatch'
    | 'gps'
    | 'reports'
    | 'users'
    | 'settings'
    | 'notifications'
    | 'audit';
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/dashboard',
    roles: [Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE, Role.STORE_MANAGER],
    icon: 'dashboard',
  },
  {
    label: 'Customers',
    href: '/dashboard/customers',
    roles: [Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE],
    icon: 'customers',
  },
  {
    label: 'Orders',
    href: '/dashboard/orders',
    roles: [Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE, Role.STORE_MANAGER],
    icon: 'orders',
  },
  {
    label: 'Inventory',
    href: '/dashboard/inventory',
    roles: [Role.SUPER_ADMIN, Role.ADMIN],
    icon: 'inventory',
  },
  {
    label: 'Dispatch',
    href: '/dashboard/dispatch',
    roles: [Role.SUPER_ADMIN, Role.ADMIN, Role.STORE_MANAGER],
    icon: 'dispatch',
  },
  {
    label: 'GPS Tracking',
    href: '/dashboard/gps',
    roles: [Role.SUPER_ADMIN, Role.ADMIN],
    icon: 'gps',
  },
  {
    label: 'Reports',
    href: '/dashboard/reports',
    roles: [Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE],
    icon: 'reports',
  },
  {
    label: 'Notifications',
    href: '/dashboard/notifications',
    roles: [Role.SUPER_ADMIN, Role.ADMIN],
    icon: 'notifications',
  },
  {
    label: 'Users',
    href: '/dashboard/users',
    roles: [Role.SUPER_ADMIN],
    icon: 'users',
  },
  {
    label: 'Audit Log',
    href: '/dashboard/audit-log',
    roles: [Role.SUPER_ADMIN],
    icon: 'audit',
  },
  {
    label: 'Settings',
    href: '/dashboard/settings',
    roles: [Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE, Role.STORE_MANAGER],
    icon: 'settings',
  },
];

export const ROLE_LABELS: Record<Role, string> = {
  [Role.SUPER_ADMIN]: 'Super Admin',
  [Role.ADMIN]: 'Admin',
  [Role.SALES_EXECUTIVE]: 'Sales Executive',
  [Role.STORE_MANAGER]: 'Store Manager',
  [Role.CUSTOMER]: 'Customer',
};

export function roleHome(role: Role): string {
  return role === Role.CUSTOMER ? '/portal' : '/dashboard';
}
