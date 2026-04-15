'use client';

import { ReactNode } from 'react';
import { AuthProvider } from '../admin/context/AuthContext';
import { RouteGuard } from '../admin/components/RouteGuard';

/**
 * Alerts Layout
 *
 * Wraps alert pages with AuthProvider + RouteGuard so unauthenticated users
 * are redirected to /admin/login. See RouteGuard.tsx for the rationale on
 * client-side guarding (tokens live in localStorage, not cookies).
 */
export default function AlertsLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <RouteGuard>{children}</RouteGuard>
    </AuthProvider>
  );
}
