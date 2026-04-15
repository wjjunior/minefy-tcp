'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../context/AuthContext';

interface RouteGuardProps {
  children: ReactNode;
  publicPaths?: string[];
}

const DEFAULT_PUBLIC_PATHS = ['/admin/login', '/admin/access-denied'];

// Client-side guard: access tokens live in localStorage, which edge middleware
// cannot reach. Swap to middleware.ts once tokens move to httpOnly cookies.
export function RouteGuard({ children, publicPaths = DEFAULT_PUBLIC_PATHS }: RouteGuardProps) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isPublic = publicPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  useEffect(() => {
    if (isLoading) return;
    if (isPublic) return;
    if (!user) {
      router.replace('/admin/login');
    }
  }, [isLoading, isPublic, user, router]);

  if (isPublic) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-sm text-gray-500">Verificando sessao...</div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return <>{children}</>;
}
