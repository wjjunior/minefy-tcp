'use client';

import { ReactNode } from 'react';
import { AuthProvider } from '../admin/context/AuthContext';
import { RouteGuard } from '../admin/components/RouteGuard';

/**
 * Geofences Layout
 *
 * Wraps geofence pages with AuthProvider + RouteGuard so unauthenticated
 * users are redirected to /admin/login. See RouteGuard.tsx for rationale.
 */
export default function GeofencesLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <RouteGuard>{children}</RouteGuard>
    </AuthProvider>
  );
}
