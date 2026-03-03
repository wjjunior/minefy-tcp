'use client';

import React from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { ChartData, DistanceData, StatusData } from './types';

interface TelemetryChartsProps {
  speedData: ChartData[];
  distanceData: DistanceData[];
  statusData: StatusData[];
  loading?: boolean;
}

function SpeedChart({ data, loading }: { data: ChartData[]; loading?: boolean }) {
  if (loading) {
    return (
      <div className="h-64 bg-gray-50 rounded-lg animate-pulse flex items-center justify-center">
        <div className="h-4 w-32 bg-gray-200 rounded" />
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={256}>
      <LineChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis 
          dataKey="hour" 
          stroke="#6b7280"
          fontSize={12}
          tickLine={false}
        />
        <YAxis 
          stroke="#6b7280"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          unit=" km/h"
        />
        <Tooltip
          contentStyle={{
            backgroundColor: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          }}
          formatter={(value: number | undefined) => [`${value ?? '0'} km/h`, 'Velocidade Média'] as [string, string]}
        />
        <Line
          type="monotone"
          dataKey="speed"
          stroke="#3b82f6"
          strokeWidth={2}
          dot={{ fill: '#3b82f6', r: 4 }}
          activeDot={{ r: 6 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function DistanceChart({ data, loading }: { data: DistanceData[]; loading?: boolean }) {
  if (loading) {
    return (
      <div className="h-64 bg-gray-50 rounded-lg animate-pulse flex items-center justify-center">
        <div className="h-4 w-32 bg-gray-200 rounded" />
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={256}>
      <BarChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis 
          dataKey="day" 
          stroke="#6b7280"
          fontSize={12}
          tickLine={false}
        />
        <YAxis 
          stroke="#6b7280"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          unit=" km"
        />
        <Tooltip
          contentStyle={{
            backgroundColor: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          }}
          formatter={(value: number | undefined) => [`${value ?? '0'} km`, 'Distância'] as [string, string]}
        />
        <Bar 
          dataKey="distance" 
          fill="#10b981"
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

function StatusChart({ data, loading }: { data: StatusData[]; loading?: boolean }) {
  if (loading) {
    return (
      <div className="h-64 bg-gray-50 rounded-lg animate-pulse flex items-center justify-center">
        <div className="h-4 w-32 bg-gray-200 rounded" />
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={256}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={90}
          paddingAngle={2}
          dataKey="value"
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.color} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            backgroundColor: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          }}
        />
        <Legend 
          verticalAlign="bottom" 
          height={36}
          iconType="circle"
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function TelemetryCharts({
  speedData,
  distanceData,
  statusData,
  loading,
}: TelemetryChartsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Speed Chart */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Velocidade Média por Hora
        </h3>
        <SpeedChart data={speedData} loading={loading} />
      </div>

      {/* Distance Chart */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Distância Percorrida por Dia
        </h3>
        <DistanceChart data={distanceData} loading={loading} />
      </div>

      {/* Status Chart */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Status dos Veículos
        </h3>
        <StatusChart data={statusData} loading={loading} />
      </div>
    </div>
  );
}
