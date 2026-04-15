'use client';

import { ReactNode } from 'react';
import { Toaster } from 'react-hot-toast';
import { ImpersonateBanner } from '../components/ImpersonateBanner';
import { AuthProvider } from '../admin/context/AuthContext';
import { RouteGuard } from '../admin/components/RouteGuard';

interface DashboardLayoutProps {
  children: ReactNode;
}

/**
 * Dashboard Layout
 *
 * Wraps dashboard pages with:
 * - AuthProvider: makes the current user / token available via useAuth()
 * - RouteGuard: client-side auth gate that redirects unauthenticated users
 *   to /admin/login. See `RouteGuard.tsx` for the rationale on why this
 *   guard runs on the client rather than in `middleware.ts`.
 *
 * The dashboard page manages its own header and operation selection.
 */
export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <AuthProvider>
      <RouteGuard>
        <ImpersonateBanner />
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 10000,
            style: {
              background: '#fff',
              border: '1px solid #e5e7eb',
              padding: 0,
              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
            },
          }}
        />
      </RouteGuard>
    </AuthProvider>
  );
}
