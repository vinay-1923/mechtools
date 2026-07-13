import { Role } from '@prisma/client';

/**
 * Normalized shape attached to `req.user` for both staff (User table)
 * and customers (Customer table) — they share `id` + `role` so guards
 * and decorators don't need to special-case the principal type.
 */
export interface AuthUser {
  id: string;
  role: Role;
  type: 'staff' | 'customer';
  email?: string;
  phone?: string;
  name?: string;
}

export interface JwtPayload {
  sub: string;
  role: Role;
  type: 'staff' | 'customer';
  tokenType: 'access' | 'refresh';
}
