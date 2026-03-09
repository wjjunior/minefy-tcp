'use client';

import { ReactNode } from 'react';
import { Toaster } from 'react-hot-toast';
import { ImpersonateBanner } from '../components/ImpersonateBanner';

interface DashboardLayoutProps {
  children: ReactNode;
}

/**
 * Dashboard Layout
 * Provides toast notifications for the dashboard pages.
 * The dashboard page manages its own header and operation selection.
 */
export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <>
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
    </>
  );
}
