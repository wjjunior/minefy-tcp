'use client';

import { ReactNode } from 'react';
import { Toaster } from 'react-hot-toast';
import { NotificationBadge } from '../components/NotificationBadge';
import { useAlertNotifications } from '../hooks/useAlertNotifications';

interface DashboardLayoutProps {
  children: ReactNode;
}

function DashboardHeader() {
  // TODO: Obter operationId do contexto ou estado global
  const operationId = '1'; // Placeholder - deve vir do contexto da operação selecionada

  const {
    unreadCount,
    resetUnreadCount,
    hasNewAlert,
    clearNewAlertFlag,
  } = useAlertNotifications({ operationId, enabled: !!operationId });

  const handleBadgeClick = () => {
    resetUnreadCount();
    clearNewAlertFlag();
  };

  return (
    <header className="bg-white shadow-sm border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center">
            <h1 className="text-xl font-semibold text-gray-900">
              Minefy TCP
            </h1>
          </div>
          <div className="flex items-center space-x-4">
            <NotificationBadge
              count={unreadCount}
              hasNewAlert={hasNewAlert}
              onClick={handleBadgeClick}
            />
            {/* TODO: Adicionar OperationSelector aqui */}
          </div>
        </div>
      </div>
    </header>
  );
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>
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
    </div>
  );
}
