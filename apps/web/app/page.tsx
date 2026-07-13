'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Role } from '@mechtools/shared';
import { useAuth } from '@/lib/auth-context';
import { roleHome } from '@/lib/nav';
import { PageSpinner } from '@/components/ui/spinner';

export default function RootPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    router.replace(roleHome(user.role as Role));
  }, [user, loading, router]);

  return <PageSpinner />;
}
