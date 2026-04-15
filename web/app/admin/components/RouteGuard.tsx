'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../context/AuthContext';

interface RouteGuardProps {
  children: ReactNode;
  /**
   * Paths that should be accessible without authentication.
   * Matched as a prefix against the current pathname.
   * Defaults to `/admin/login` and `/admin/access-denied`.
   */
  publicPaths?: string[];
}

const DEFAULT_PUBLIC_PATHS = ['/admin/login', '/admin/access-denied'];

/**
 * Client-side auth guard.
 *
 * Why client-side and not `middleware.ts`?
 * Auth tokens currently live in `localStorage` (see AuthContext) which is
 * inaccessible to Next.js edge middleware. Mirroring the JWT into a cookie
 * just for the middleware would introduce a second source of truth that can
 * drift on refresh/impersonate flows. Until token storage is migrated to
 * httpOnly cookies, this component is the authoritative guard — render-time
 * on the client, before any protected child is mounted.
 *
 * Protected routes that want this guard must be wrapped in a layout that
 * renders <RouteGuard>.
 */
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
    // Redirect is in-flight; avoid flashing protected content.
    return null;
  }

  return <>{children}</>;
}
