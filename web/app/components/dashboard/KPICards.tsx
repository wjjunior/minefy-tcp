'use client';

import React, { useEffect, useState } from 'react';
import { Activity, AlertCircle, Car, Wifi, WifiOff } from 'lucide-react';
import { KPICardProps, KPIData } from './types';

const colorClasses = {
  green: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-700',
    iconBg: 'bg-emerald-100',
    iconColor: 'text-emerald-600',
  },
  gray: {
    bg: 'bg-gray-50',
    border: 'border-gray-200',
    text: 'text-gray-700',
    iconBg: 'bg-gray-100',
    iconColor: 'text-gray-600',
  },
  blue: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-700',
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-600',
  },
  red: {
    bg: 'bg-red-50',
    border: 'border-red-200',
    text: 'text-red-700',
    iconBg: 'bg-red-100',
    iconColor: 'text-red-600',
  },
};

function KPICard({ title, value, icon: Icon, trend, trendLabel, color, loading }: KPICardProps) {
  const [displayValue, setDisplayValue] = useState(0);
  const colors = colorClasses[color];

  useEffect(() => {
    if (loading) return;
    
    const duration = 800;
    const steps = 30;
    const increment = value / steps;
    let current = 0;
    
    const timer = setInterval(() => {
      current += increment;
      if (current >= value) {
        setDisplayValue(value);
        clearInterval(timer);
      } else {
        setDisplayValue(Math.floor(current));
      }
    }, duration / steps);

    return () => clearInterval(timer);
  }, [value, loading]);

  if (loading) {
    return (
      <div className={`${colors.bg} border ${colors.border} rounded-xl p-4 sm:p-6 animate-pulse`}>
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-4 w-24 bg-gray-200 rounded" />
            <div className="h-8 w-16 bg-gray-300 rounded" />
          </div>
          <div className="h-12 w-12 bg-gray-200 rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <div className={`${colors.bg} border ${colors.border} rounded-xl p-4 sm:p-6 transition-all duration-300 hover:shadow-md`}>
      <div className="flex items-center justify-between">
        <div>
          <p className={`text-sm font-medium ${colors.text}`}>{title}</p>
          <p className={`text-2xl sm:text-3xl font-bold ${colors.text} mt-1`}>
            {displayValue.toLocaleString()}
          </p>
          {trend !== undefined && (
            <p className={`text-xs mt-1 ${trend >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {trend >= 0 ? '+' : ''}{trend}% {trendLabel}
            </p>
          )}
        </div>
        <div className={`${colors.iconBg} p-3 rounded-lg`}>
          <Icon className={`w-6 h-6 ${colors.iconColor}`} />
        </div>
      </div>
    </div>
  );
}

interface KPICardsProps {
  data: KPIData;
  loading?: boolean;
}

export function KPICards({ data, loading }: KPICardsProps) {
  const cards = [
    {
      title: 'Veículos Online',
      value: data.online,
      icon: Wifi,
      color: 'green' as const,
      trend: 5,
      trendLabel: 'vs ontem',
    },
    {
      title: 'Veículos Offline',
      value: data.offline,
      icon: WifiOff,
      color: 'gray' as const,
      trend: -2,
      trendLabel: 'vs ontem',
    },
    {
      title: 'Em Movimento',
      value: data.moving,
      icon: Activity,
      color: 'blue' as const,
      trend: 12,
      trendLabel: 'vs ontem',
    },
    {
      title: 'Alertas Pendentes',
      value: data.alerts,
      icon: AlertCircle,
      color: 'red' as const,
      trend: -8,
      trendLabel: 'vs ontem',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <KPICard
          key={card.title}
          title={card.title}
          value={card.value}
          icon={card.icon}
          color={card.color}
          trend={card.trend}
          trendLabel={card.trendLabel}
          loading={loading}
        />
      ))}
    </div>
  );
}
