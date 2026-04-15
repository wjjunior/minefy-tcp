'use client';

import { ReactNode } from 'react';
import { AuthProvider } from '../admin/context/AuthContext';
import { RouteGuard } from '../admin/components/RouteGuard';

export default function GeofencesLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <RouteGuard>{children}</RouteGuard>
    </AuthProvider>
  );
}
