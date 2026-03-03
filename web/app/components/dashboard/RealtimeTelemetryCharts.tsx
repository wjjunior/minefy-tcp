'use client';

import React, { useMemo } from 'react';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { Activity, Gauge, Thermometer, Droplets } from 'lucide-react';
import { TelemetryData, TelemetryMetrics } from '../../hooks/useTelemetry';

interface RealtimeTelemetryChartsProps {
  telemetry: TelemetryData[];
  metrics: TelemetryMetrics | null;
  loading?: boolean;
  realtime?: boolean;
}

interface ChartCardProps {
  title: string;
  icon: React.ReactNode;
  value?: string | number;
  unit?: string;
  status?: 'normal' | 'warning' | 'critical';
  children: React.ReactNode;
}

function ChartCard({ title, icon, value, unit, status = 'normal', children }: ChartCardProps) {
  const statusColors = {
    normal: 'border-gray-200',
    warning: 'border-amber-400',
    critical: 'border-red-400',
  };

  return (
    <div className={`bg-white rounded-xl border-2 ${statusColors[status]} p-4 shadow-sm`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-blue-50 rounded-lg">
            {icon}
          </div>
          <h3 className="font-semibold text-gray-900">{title}</h3>
        </div>
        {value !== undefined && (
          <div className="text-right">
            <div className="text-2xl font-bold text-gray-900">
              {typeof value === 'number' ? value.toFixed(1) : value}
            </div>
            {unit && <div className="text-xs text-gray-500">{unit}</div>}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

function SpeedChart({ 
  data, 
  loading,
  avgSpeed,
  maxSpeed,
}: { 
  data: TelemetryData[]; 
  loading?: boolean;
  avgSpeed?: number;
  maxSpeed?: number;
}) {
  if (loading) {
    return (
      <div className="h-48 bg-gray-50 rounded-lg animate-pulse flex items-center justify-center">
        <div className="h-4 w-32 bg-gray-200 rounded" />
      </div>
    );
  }

  const chartData = data.map((t, index) => ({
    time: new Date(t.recordedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    speed: t.speed || 0,
    index,
  }));

  return (
    <ResponsiveContainer width="100%" height={192}>
      <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        <defs>
          <linearGradient id="speedGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis 
          dataKey="time" 
          stroke="#6b7280"
          fontSize={11}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis 
          stroke="#6b7280"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          unit=" km/h"
          domain={[0, 'auto']}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          }}
          formatter={(value: number | undefined) => [`${value?.toFixed(1) ?? '0'} km/h`, 'Velocidade'] as [string, string]}
          labelFormatter={(label) => `Horário: ${label}`}
        />
        {avgSpeed !== undefined && avgSpeed > 0 && (
          <ReferenceLine y={avgSpeed} stroke="#10b981" strokeDasharray="3 3" />
        )}
        <Area
          type="monotone"
          dataKey="speed"
          stroke="#3b82f6"
          strokeWidth={2}
          fill="url(#speedGradient)"
          dot={false}
          activeDot={{ r: 4, fill: '#3b82f6' }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function TemperatureChart({ 
  data, 
  loading,
  avgTemp,
  maxTemp,
}: { 
  data: TelemetryData[]; 
  loading?: boolean;
  avgTemp?: number;
  maxTemp?: number;
}) {
  if (loading) {
    return (
      <div className="h-48 bg-gray-50 rounded-lg animate-pulse flex items-center justify-center">
        <div className="h-4 w-32 bg-gray-200 rounded" />
      </div>
    );
  }

  const chartData = data.map((t) => ({
    time: new Date(t.recordedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    temp: t.coolantTemp || 0,
  }));

  // Determine status based on temperature
  const currentTemp = data[data.length - 1]?.coolantTemp || 0;
  const status = currentTemp > 100 ? 'critical' : currentTemp > 90 ? 'warning' : 'normal';

  return (
    <ResponsiveContainer width="100%" height={192}>
      <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis 
          dataKey="time" 
          stroke="#6b7280"
          fontSize={11}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis 
          stroke="#6b7280"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          unit="°C"
          domain={[60, 'auto']}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          }}
          formatter={(value: number | undefined) => [`${value?.toFixed(1) ?? '0'}°C`, 'Temperatura'] as [string, string]}
          labelFormatter={(label) => `Horário: ${label}`}
        />
        {/* Warning threshold */}
        <ReferenceLine y={90} stroke="#f59e0b" strokeDasharray="3 3" label="Alerta" />
        {/* Critical threshold */}
        <ReferenceLine y={100} stroke="#ef4444" strokeDasharray="3 3" label="Crítico" />
        <Line
          type="monotone"
          dataKey="temp"
          stroke={status === 'critical' ? '#ef4444' : status === 'warning' ? '#f59e0b' : '#f97316'}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function RPMChart({ data, loading }: { data: TelemetryData[]; loading?: boolean }) {
  if (loading) {
    return (
      <div className="h-48 bg-gray-50 rounded-lg animate-pulse flex items-center justify-center">
        <div className="h-4 w-32 bg-gray-200 rounded" />
      </div>
    );
  }

  const chartData = data.map((t) => ({
    time: new Date(t.recordedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    rpm: t.engineRpm || 0,
  }));

  return (
    <ResponsiveContainer width="100%" height={192}>
      <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        <defs>
          <linearGradient id="rpmGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis 
          dataKey="time" 
          stroke="#6b7280"
          fontSize={11}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis 
          stroke="#6b7280"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          unit=" rpm"
          domain={[0, 'auto']}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          }}
          formatter={(value: number | undefined) => [`${Math.round(value ?? 0)} RPM`, 'Rotação'] as [string, string]}
          labelFormatter={(label) => `Horário: ${label}`}
        />
        <ReferenceLine y={3000} stroke="#f59e0b" strokeDasharray="3 3" label="Alto" />
        <Area
          type="monotone"
          dataKey="rpm"
          stroke="#8b5cf6"
          strokeWidth={2}
          fill="url(#rpmGradient)"
          dot={false}
          activeDot={{ r: 4 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function FuelChart({ data, loading }: { data: TelemetryData[]; loading?: boolean }) {
  if (loading) {
    return (
      <div className="h-48 bg-gray-50 rounded-lg animate-pulse flex items-center justify-center">
        <div className="h-4 w-32 bg-gray-200 rounded" />
      </div>
    );
  }

  // Calculate fuel level (assuming 100% is max)
  const chartData = data.map((t) => ({
    time: new Date(t.recordedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    level: t.fuelLevel || 0,
  }));

  const currentLevel = data[data.length - 1]?.fuelLevel || 0;
  const status = currentLevel < 20 ? 'warning' : 'normal';

  return (
    <ResponsiveContainer width="100%" height={192}>
      <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        <defs>
          <linearGradient id="fuelGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
            <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis 
          dataKey="time" 
          stroke="#6b7280"
          fontSize={11}
          tickLine={false}
          interval="preserveStartEnd"
        />
        <YAxis 
          stroke="#6b7280"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          unit="%"
          domain={[0, 100]}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          }}
          formatter={(value: number | undefined) => [`${value?.toFixed(1) ?? '0'}%`, 'Combustível'] as [string, string]}
          labelFormatter={(label) => `Horário: ${label}`}
        />
        <ReferenceLine y={20} stroke="#ef4444" strokeDasharray="3 3" label="Reserva" />
        <Area
          type="step"
          dataKey="level"
          stroke={status === 'warning' ? '#ef4444' : '#10b981'}
          strokeWidth={2}
          fill="url(#fuelGradient)"
          dot={false}
          activeDot={{ r: 4 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function RealtimeTelemetryCharts({
  telemetry,
  metrics,
  loading,
  realtime = false,
}: RealtimeTelemetryChartsProps) {
  // Determine status for temperature
  const lastTemp = telemetry[telemetry.length - 1]?.coolantTemp || 0;
  const tempStatus = lastTemp > 100 ? 'critical' : lastTemp > 90 ? 'warning' : 'normal';

  // Determine status for fuel
  const lastFuel = telemetry[telemetry.length - 1]?.fuelLevel || 0;
  const fuelStatus = lastFuel < 20 ? 'warning' : 'normal';

  return (
    <div className="space-y-6">
      {/* Header with real-time indicator */}
      {realtime && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            <span className="text-sm font-medium text-gray-700">Tempo Real</span>
          </div>
          <div className="text-sm text-gray-500">
            Última atualização: {telemetry.length > 0 
              ? new Date(telemetry[telemetry.length - 1].recordedAt).toLocaleTimeString('pt-BR')
              : '--'
            }
          </div>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Speed Chart */}
        <ChartCard
          title="Velocidade"
          icon={<Gauge className="w-5 h-5 text-blue-500" />}
          value={metrics?.avgSpeed}
          unit="km/h média"
        >
          <SpeedChart 
            data={telemetry} 
            loading={loading}
            avgSpeed={metrics?.avgSpeed}
            maxSpeed={metrics?.maxSpeed}
          />
        </ChartCard>

        {/* Temperature Chart */}
        <ChartCard
          title="Temperatura do Motor"
          icon={<Thermometer className="w-5 h-5 text-orange-500" />}
          value={metrics?.avgTemperature}
          unit="°C média"
          status={tempStatus}
        >
          <TemperatureChart 
            data={telemetry} 
            loading={loading}
            avgTemp={metrics?.avgTemperature}
            maxTemp={metrics?.maxTemperature}
          />
        </ChartCard>

        {/* RPM Chart */}
        <ChartCard
          title="Rotação do Motor"
          icon={<Activity className="w-5 h-5 text-purple-500" />}
          value={telemetry[telemetry.length - 1]?.engineRpm ?? undefined}
          unit="RPM atual"
        >
          <RPMChart data={telemetry} loading={loading} />
        </ChartCard>

        {/* Fuel Chart */}
        <ChartCard
          title="Nível de Combustível"
          icon={<Droplets className="w-5 h-5 text-green-500" />}
          value={lastFuel}
          unit="%"
          status={fuelStatus}
        >
          <FuelChart data={telemetry} loading={loading} />
        </ChartCard>
      </div>

      {/* Metrics Summary */}
      {metrics && (
        <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
          <h4 className="font-semibold text-gray-900 mb-3">Resumo do Período</h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{metrics.maxSpeed}</div>
              <div className="text-xs text-gray-500">Vel. Máx (km/h)</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">{metrics.maxTemperature}</div>
              <div className="text-xs text-gray-500">Temp. Máx (°C)</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{metrics.totalDistance}</div>
              <div className="text-xs text-gray-500">Distância (km)</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">{metrics.engineHours}</div>
              <div className="text-xs text-gray-500">Horas Motor</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
