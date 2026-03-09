'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { Menu, RefreshCw } from 'lucide-react';
import {
  KPICards,
  TelemetryCharts,
  RecentAlerts,
  Sidebar,
} from '../../components/dashboard';
import type { KPIData, AlertItem, ChartData, DistanceData, StatusData } from '../../components/dashboard';
import { GET_MY_OPERATIONS, GET_DASHBOARD_STATS, GET_FLEET_OVERVIEW, GET_RECENT_ALERT_EVENTS } from '../../lib/graphql';

interface DashboardStatsResponse {
  dashboardStats: {
    vehicles: {
      totalVehicles: number;
      activeVehicles: number;
      maintenanceVehicles: number;
      inactiveVehicles: number;
      onlineVehicles: number;
      offlineVehicles: number;
    };
    devices: {
      totalDevices: number;
      onlineDevices: number;
      offlineDevices: number;
    };
    telemetry: {
      totalRecords: number;
      avgSpeed: number | null;
      maxSpeed: number | null;
      totalDistance: number | null;
      movingHours: number | null;
    };
    alerts: {
      totalAlerts: number;
      pendingCount: number;
      resolvedCount: number;
      criticalCount: number;
      highCount: number;
      mediumCount: number;
      lowCount: number;
    };
    geofences: {
      totalGeofences: number;
    };
    kmByDay: Array<{
      name: string;
      data: Array<{ timestamp: string; value: number; label: string | null }>;
    }>;
    alertsByDay: Array<{
      name: string;
      data: Array<{ timestamp: string; value: number; label: string | null }>;
    }>;
    lastUpdated: string;
  };
}

interface FleetOverviewResponse {
  fleetOverview: {
    totalVehicles: number;
    vehiclesOnline: number;
    vehiclesOffline: number;
    activeAlerts: number;
    totalKmToday: number;
    averageSpeed: number | null;
  };
}

interface AlertEventsResponse {
  alertEvents: {
    items: Array<{
      id: string;
      alertRuleId: string;
      vehicleId: string;
      triggeredAt: string;
      triggerValue: string;
      status: string;
      createdAt: string;
    }>;
    total: number;
  };
}

/**
 * Map backend alert event status to frontend severity
 */
function mapAlertToItem(alert: AlertEventsResponse['alertEvents']['items'][0]): AlertItem {
  const severityMap: Record<string, 'info' | 'warning' | 'critical'> = {
    NEW: 'critical',
    SEEN: 'warning',
    ACKNOWLEDGED: 'info',
    RESOLVED: 'info',
  };

  return {
    id: alert.id,
    type: alert.triggerValue || 'Alerta',
    vehicle: `Veiculo #${alert.vehicleId}`,
    severity: severityMap[alert.status] || 'info',
    timestamp: alert.triggeredAt || alert.createdAt,
    read: alert.status === 'RESOLVED' || alert.status === 'ACKNOWLEDGED',
    message: `Regra #${alert.alertRuleId} - ${alert.triggerValue}`,
  };
}

export default function MonitoringDashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [selectedOperationId, setSelectedOperationId] = useState<string>('');

  const { data: operationsData, loading: operationsLoading } = useQuery<{ operations: { id: string; name: string }[] }>(GET_MY_OPERATIONS);
  const operations = operationsData?.operations ?? [];

  // Auto-select first operation
  useEffect(() => {
    if (!selectedOperationId && operations.length > 0) {
      setSelectedOperationId(operations[0].id);
    }
  }, [operations, selectedOperationId]);

  // Fetch dashboard stats
  const { data: statsData, loading: statsLoading, refetch: refetchStats } = useQuery<DashboardStatsResponse>(
    GET_DASHBOARD_STATS,
    {
      variables: {
        filter: selectedOperationId ? { operationIds: [selectedOperationId] } : undefined,
      },
      skip: !selectedOperationId,
      pollInterval: 30000,
      fetchPolicy: 'cache-and-network',
    }
  );

  // Fetch fleet overview for the selected operation
  const { data: fleetData, loading: fleetLoading } = useQuery<FleetOverviewResponse>(
    GET_FLEET_OVERVIEW,
    {
      variables: { operationId: selectedOperationId },
      skip: !selectedOperationId,
      pollInterval: 30000,
      fetchPolicy: 'cache-and-network',
    }
  );

  // Fetch recent alert events
  const { data: alertsData, loading: alertsLoading } = useQuery<AlertEventsResponse>(
    GET_RECENT_ALERT_EVENTS,
    {
      variables: {
        filter: selectedOperationId ? { operationId: selectedOperationId } : undefined,
        pagination: { page: 1, limit: 10 },
      },
      skip: !selectedOperationId,
      pollInterval: 30000,
      fetchPolicy: 'cache-and-network',
    }
  );

  const loading = statsLoading || fleetLoading;
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Build KPI data from real queries
  const kpiData: KPIData = useMemo(() => {
    const fleet = fleetData?.fleetOverview;
    const stats = statsData?.dashboardStats;
    if (fleet) {
      return {
        online: fleet.vehiclesOnline,
        offline: fleet.vehiclesOffline,
        moving: fleet.vehiclesOnline, // Best approximation from available data
        alerts: fleet.activeAlerts,
      };
    }
    if (stats) {
      return {
        online: stats.vehicles.onlineVehicles,
        offline: stats.vehicles.offlineVehicles,
        moving: stats.vehicles.onlineVehicles,
        alerts: stats.alerts.pendingCount,
      };
    }
    return { online: 0, offline: 0, moving: 0, alerts: 0 };
  }, [fleetData, statsData]);

  // Build speed chart data from kmByDay (use alertsByDay timestamps as hourly breakdown isn't available)
  const speedData: ChartData[] = useMemo(() => {
    const kmSeries = statsData?.dashboardStats?.kmByDay?.[0]?.data;
    if (!kmSeries || kmSeries.length === 0) return [];
    // Show daily average speed equivalent (km / estimated hours)
    return kmSeries.map((point) => ({
      hour: point.label || new Date(point.timestamp).toLocaleDateString('pt-BR', { weekday: 'short' }),
      speed: Math.round(point.value / 8), // rough avg: km driven / 8h workday
    }));
  }, [statsData]);

  // Build distance chart data from kmByDay
  const distanceData: DistanceData[] = useMemo(() => {
    const kmSeries = statsData?.dashboardStats?.kmByDay?.[0]?.data;
    if (!kmSeries || kmSeries.length === 0) return [];
    return kmSeries.map((point) => ({
      day: point.label
        ? new Date(point.label).toLocaleDateString('pt-BR', { weekday: 'short' })
        : new Date(point.timestamp).toLocaleDateString('pt-BR', { weekday: 'short' }),
      distance: Math.round(point.value * 100) / 100,
    }));
  }, [statsData]);

  // Build status chart data from vehicle stats
  const statusData: StatusData[] = useMemo(() => {
    const stats = statsData?.dashboardStats?.vehicles ?? fleetData?.fleetOverview;
    if (!stats) return [];
    if ('onlineVehicles' in stats) {
      return [
        { name: 'Online', value: stats.onlineVehicles, color: '#10b981' },
        { name: 'Offline', value: stats.offlineVehicles, color: '#6b7280' },
        { name: 'Ativos', value: stats.activeVehicles, color: '#3b82f6' },
        { name: 'Manutencao', value: stats.maintenanceVehicles, color: '#f59e0b' },
      ].filter((d) => d.value > 0);
    }
    // FleetOverview shape
    const fo = stats as FleetOverviewResponse['fleetOverview'];
    return [
      { name: 'Online', value: fo.vehiclesOnline, color: '#10b981' },
      { name: 'Offline', value: fo.vehiclesOffline, color: '#6b7280' },
    ].filter((d) => d.value > 0);
  }, [statsData, fleetData]);

  // Build alert items from real data
  const alertItems: AlertItem[] = useMemo(() => {
    const items = alertsData?.alertEvents?.items;
    if (!items || items.length === 0) return [];
    return items.map(mapAlertToItem);
  }, [alertsData]);

  // Handle refresh
  const handleRefresh = () => {
    setIsRefreshing(true);
    refetchStats();
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const lastUpdate = statsData?.dashboardStats?.lastUpdated
    ? new Date(statsData.dashboardStats.lastUpdated)
    : new Date();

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
                  Visao geral da frota em tempo real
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
              <KPICards data={kpiData} loading={loading && !statsData && !fleetData} />
            </section>

            {/* Charts and Alerts Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {/* Charts - Takes 2 columns on xl */}
              <div className="xl:col-span-2 space-y-6">
                <TelemetryCharts
                  speedData={speedData}
                  distanceData={distanceData}
                  statusData={statusData}
                  loading={loading && !statsData}
                />
              </div>

              {/* Alerts - Takes 1 column */}
              <div className="xl:col-span-1">
                <RecentAlerts
                  alerts={alertItems}
                  loading={alertsLoading && !alertsData}
                  onMarkAsRead={(id) => console.log('Mark as read:', id)}
                  onViewAll={() => {
                    window.location.href = '/alerts';
                  }}
                />
              </div>
            </div>

            {/* Mobile Operation Selector */}
            <div className="sm:hidden">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Operacao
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
