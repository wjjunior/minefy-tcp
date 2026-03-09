'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@apollo/client/react';
import { Menu, RefreshCw, Activity, Car, Zap, Thermometer, Navigation } from 'lucide-react';
import {
  RealtimeTelemetryCharts,
  Sidebar,
  KPICards,
} from '../../components/dashboard';
import {
  useTelemetryHistory,
  useRealtimeTelemetry,
  type TelemetryData,
} from '../../hooks';
import { GET_MY_OPERATIONS, GET_VEHICLES_ON_MAP } from '../../lib/graphql';

/**
 * Calculate KPI data from telemetry
 */
function calculateKPIData(telemetry: TelemetryData[], vehicleCount: number) {
  if (telemetry.length === 0) {
    return {
      online: 0,
      offline: vehicleCount,
      moving: 0,
      alerts: 0,
    };
  }

  const online = telemetry.filter(t => t.gpsValid).length;
  const moving = telemetry.filter(t => (t.speed || 0) > 0).length;
  const alerts = telemetry.filter(t => (t.coolantTemp || 0) > 90).length;

  return {
    online,
    offline: vehicleCount - online,
    moving,
    alerts,
  };
}

function TelemetryDashboardContent() {
  const searchParams = useSearchParams();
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

  // Fetch vehicles for the selected operation
  const { data: vehiclesData } = useQuery<{
    vehiclesOnMap: Array<{
      id: string;
      plate: string;
      model: string | null;
      currentDeviceId: string | null;
    }>;
  }>(GET_VEHICLES_ON_MAP, {
    variables: {
      filter: selectedOperationId ? { operationIds: [selectedOperationId] } : undefined,
    },
    skip: !selectedOperationId,
  });

  const vehicles = useMemo(() => {
    return (vehiclesData?.vehiclesOnMap ?? [])
      .filter((v) => v.currentDeviceId)
      .map((v) => ({
        id: v.id,
        plate: v.plate,
        deviceId: v.currentDeviceId!,
        name: v.model || v.plate,
      }));
  }, [vehiclesData]);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Calculate date range (last 24 hours)
  const [from, setFrom] = useState<Date>(new Date(Date.now() - 24 * 60 * 60 * 1000));
  const [to, setTo] = useState<Date>(new Date());

  // Fetch telemetry history
  const { 
    telemetry, 
    metrics, 
    loading: historyLoading, 
    refetch 
  } = useTelemetryHistory(selectedDeviceId, from, to);

  // Subscribe to real-time updates
  const { 
    telemetry: realtimeTelemetry, 
    isConnected,
    error: realtimeError 
  } = useRealtimeTelemetry(selectedOperationId);

  // Combine history with real-time data
  const [combinedTelemetry, setCombinedTelemetry] = useState<TelemetryData[]>([]);

  useEffect(() => {
    if (telemetry.length > 0) {
      setCombinedTelemetry(telemetry);
    }
  }, [telemetry]);

  useEffect(() => {
    if (realtimeTelemetry) {
      setCombinedTelemetry(prev => {
        // Add new telemetry point and keep last 100 points
        const newTelemetry = [...prev, realtimeTelemetry];
        return newTelemetry.slice(-100);
      });
    }
  }, [realtimeTelemetry]);

  // Handle vehicle selection
  const handleVehicleChange = (vehicleId: string) => {
    setSelectedVehicleId(vehicleId);
    const vehicle = vehicles.find(v => v.id === vehicleId);
    setSelectedDeviceId(vehicle?.deviceId || null);
  };

  // Handle refresh
  const handleRefresh = () => {
    setIsRefreshing(true);
    refetch();
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setTo(new Date());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // Update from/to when they change
  useEffect(() => {
    refetch();
  }, [from, to, refetch]);

  const kpiData = calculateKPIData(combinedTelemetry, vehicles.length);

  return (
    <div className="h-screen flex bg-gray-50">
      {/* Desktop Sidebar */}
      <div className="hidden md:block h-full">
        <Sidebar
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen(!sidebarOpen)}
          currentPath="/dashboard/telemetry"
        />
      </div>

      {/* Mobile Sidebar */}
      <Sidebar
        isOpen={mobileSidebarOpen}
        onToggle={() => setMobileSidebarOpen(!mobileSidebarOpen)}
        onClose={() => setMobileSidebarOpen(false)}
        currentPath="/dashboard/telemetry"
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
                  Telemetria em Tempo Real
                </h1>
                <p className="text-sm text-gray-500 hidden sm:block">
                  Dados de sensores e performance da frota
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {/* Connection Status */}
              <div className="hidden sm:flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
                <span className="text-sm text-gray-600">
                  {isConnected ? 'Conectado' : 'Desconectado'}
                </span>
              </div>

              {/* Refresh Button */}
              <button
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
                title="Atualizar dados"
              >
                <RefreshCw className={`w-5 h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
            {/* Filters */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Operation Selector */}
                <div>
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

                {/* Vehicle Selector */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Veículo
                  </label>
                  <select
                    value={selectedVehicleId || ''}
                    onChange={(e) => handleVehicleChange(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  >
                    <option value="">Selecione um veículo</option>
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.plate} - {v.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Time Range */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Período
                  </label>
                  <select
                    onChange={(e) => {
                      const hours = parseInt(e.target.value);
                      setFrom(new Date(Date.now() - hours * 60 * 60 * 1000));
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  >
                    <option value="1">Última 1 hora</option>
                    <option value="6">Últimas 6 horas</option>
                    <option value="24" selected>Últimas 24 horas</option>
                    <option value="72">Últimos 3 dias</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Real-time Indicator */}
            {isConnected && (
              <div className="flex items-center gap-2 text-sm text-green-600 bg-green-50 px-4 py-2 rounded-lg">
                <Activity className="w-4 h-4 animate-pulse" />
                <span>Recebendo dados em tempo real</span>
              </div>
            )}

            {realtimeError && (
              <div className="text-sm text-red-600 bg-red-50 px-4 py-2 rounded-lg">
                Erro na conexão em tempo real. Dados podem estar desatualizados.
              </div>
            )}

            {/* Telemetry Charts */}
            <section>
              <RealtimeTelemetryCharts
                telemetry={combinedTelemetry}
                metrics={metrics}
                loading={historyLoading}
                realtime={isConnected}
              />
            </section>

            {/* Quick Stats */}
            <section>
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Status da Frota</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <Car className="w-5 h-5 text-green-500" />
                    <span className="text-sm text-gray-600">Online</span>
                  </div>
                  <div className="text-2xl font-bold text-gray-900">{kpiData.online}</div>
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <Navigation className="w-5 h-5 text-blue-500" />
                    <span className="text-sm text-gray-600">Em Movimento</span>
                  </div>
                  <div className="text-2xl font-bold text-gray-900">{kpiData.moving}</div>
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <Thermometer className="w-5 h-5 text-red-500" />
                    <span className="text-sm text-gray-600">Alertas Temp.</span>
                  </div>
                  <div className="text-2xl font-bold text-gray-900">{kpiData.alerts}</div>
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                  <div className="flex items-center gap-2 mb-2">
                    <Zap className="w-5 h-5 text-amber-500" />
                    <span className="text-sm text-gray-600">Offline</span>
                  </div>
                  <div className="text-2xl font-bold text-gray-900">{kpiData.offline}</div>
                </div>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function TelemetryDashboard() {
  return (
    <React.Suspense fallback={<div className="h-screen flex items-center justify-center bg-gray-50">
      <div className="text-gray-500">Carregando...</div>
    </div>}>
      <TelemetryDashboardContent />
    </React.Suspense>
  );
}
