'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Role } from '@mechtools/shared';
import { useAuth } from '@/lib/auth-context';
import { roleHome } from '@/lib/nav';
import { Button } from '@/components/ui/button';
import { Input, Label, FieldError } from '@/components/ui/input';
import { errorMessage, isValidEmail } from '@/lib/utils';
import { ThemeToggle } from '@/components/theme-toggle';
import { BrandPanel } from '@/components/shared/brand-panel';

export default function StaffLoginPage() {
  const { user, loading, loginStaff } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      router.replace(roleHome(user.role as Role));
    }
  }, [user, loading, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const nextErrors: typeof errors = {};
    if (!isValidEmail(email)) nextErrors.email = 'Enter a valid email address';
    if (password.length < 6) nextErrors.password = 'Password must be at least 6 characters';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setFormError(null);
    setSubmitting(true);
    try {
      const sessionUser = await loginStaff(email, password);
      router.replace(roleHome(sessionUser.role as Role));
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <BrandPanel />
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20">
        <div className="mb-8 flex items-center justify-between lg:justify-end">
          <span className="text-lg font-semibold lg:hidden">MECHTOOLS</span>
          <ThemeToggle />
        </div>
        <div className="mx-auto w-full max-w-sm">
          <h1 className="text-2xl font-semibold tracking-tight">Staff sign in</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Sign in with your MECHFORCE staff account to access the dashboard.
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
            <div>
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@mechforce.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <FieldError>{errors.email}</FieldError>
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <FieldError>{errors.password}</FieldError>
            </div>

            {formError && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {formError}
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" loading={submitting}>
              Sign in
            </Button>
          </form>

          <div className="mt-6 rounded-md border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
            <p className="mb-1 font-medium text-foreground">Demo accounts</p>
            <p>Super Admin: admin@mechforce.com</p>
            <p>Admin: ops.admin@mechforce.com</p>
            <p>Sales Exec: sales1@mechforce.com</p>
            <p>Store Manager: store1@mechforce.com</p>
            <p className="mt-1">Password: ChangeMe@123</p>
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Are you a customer?{' '}
            <Link href="/portal/login" className="font-medium text-primary hover:underline">
              Sign in to the customer portal
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
