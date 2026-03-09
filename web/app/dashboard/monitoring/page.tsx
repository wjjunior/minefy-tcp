'use client';

import React, { useState, useEffect } from 'react';
import { useQuery } from '@apollo/client/react';
import { Menu, RefreshCw } from 'lucide-react';
import {
  KPICards,
  TelemetryCharts,
  RecentAlerts,
  Sidebar,
  mockKPIData,
  mockAlerts,
  mockSpeedData,
  mockDistanceData,
  mockStatusData,
} from '../../components/dashboard';
import { GET_MY_OPERATIONS } from '../../lib/graphql';

export default function MonitoringDashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [selectedOperationId, setSelectedOperationId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data: operationsData, loading: operationsLoading } = useQuery<{ operations: { id: string; name: string }[] }>(GET_MY_OPERATIONS);
  const operations = operationsData?.operations ?? [];

  // Simulate initial loading
  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  // Handle refresh
  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setLastUpdate(new Date());
      setIsRefreshing(false);
    }, 1000);
  };

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setLastUpdate(new Date());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="h-screen flex bg-gray-50">
      {/* Desktop Sidebar */}
      <div className="hidden md:block">
        <Sidebar
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen(!sidebarOpen)}
          currentPath="/dashboard/monitoring"
        />
      </div>

      {/* Mobile Sidebar */}
      <Sidebar
        isOpen={mobileSidebarOpen}
        onToggle={() => setMobileSidebarOpen(!mobileSidebarOpen)}
        onClose={() => setMobileSidebarOpen(false)}
        currentPath="/dashboard/monitoring"
        isMobile
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 shadow-sm">
          <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-4">
              {/* Mobile menu button */}
              <button
                onClick={() => setMobileSidebarOpen(true)}
                className="md:hidden p-2 -ml-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <Menu className="w-6 h-6 text-gray-600" />
              </button>

              <div>
                <h1 className="text-xl font-bold text-gray-900">
                  Dashboard de Monitoramento
                </h1>
                <p className="text-sm text-gray-500 hidden sm:block">
                  Visão geral da frota em tempo real
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {/* Operation Selector */}
              <select
                value={selectedOperationId}
                onChange={(e) => setSelectedOperationId(e.target.value)}
                className="hidden sm:block px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
              >
                {operations.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.name}
                  </option>
                ))}
              </select>

              {/* Refresh Button */}
              <button
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
                title="Atualizar dados"
              >
                <RefreshCw className={`w-5 h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>

              {/* Last Update */}
              <span className="hidden lg:block text-xs text-gray-400">
                Atualizado: {lastUpdate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
            {/* KPI Cards */}
            <section>
              <KPICards data={mockKPIData} loading={loading} />
            </section>

            {/* Charts and Alerts Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {/* Charts - Takes 2 columns on xl */}
              <div className="xl:col-span-2 space-y-6">
                <TelemetryCharts
                  speedData={mockSpeedData}
                  distanceData={mockDistanceData}
                  statusData={mockStatusData}
                  loading={loading}
                />
              </div>

              {/* Alerts - Takes 1 column */}
              <div className="xl:col-span-1">
                <RecentAlerts
                  alerts={mockAlerts}
                  loading={loading}
                  onMarkAsRead={(id) => console.log('Mark as read:', id)}
                  onViewAll={() => console.log('View all alerts')}
                />
              </div>
            </div>

            {/* Mobile Operation Selector */}
            <div className="sm:hidden">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Operação
              </label>
              <select
                value={selectedOperationId}
                onChange={(e) => setSelectedOperationId(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
              >
                {operations.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
