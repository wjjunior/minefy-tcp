'use client';

import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, Bell, Check, ChevronRight, Info, X } from 'lucide-react';
import { AlertItem } from './types';

interface RecentAlertsProps {
  alerts: AlertItem[];
  loading?: boolean;
  onMarkAsRead?: (id: string) => void;
  onViewAll?: () => void;
}

type SeverityFilter = 'all' | 'info' | 'warning' | 'critical';

const severityConfig = {
  info: {
    icon: Info,
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
    textColor: 'text-blue-700',
    iconColor: 'text-blue-500',
    label: 'Info',
  },
  warning: {
    icon: AlertTriangle,
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200',
    textColor: 'text-amber-700',
    iconColor: 'text-amber-500',
    label: 'Atenção',
  },
  critical: {
    icon: AlertCircle,
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200',
    textColor: 'text-red-700',
    iconColor: 'text-red-500',
    label: 'Crítico',
  },
};

function formatTimestamp(timestamp: string): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Agora';
  if (diffMins < 60) return `${diffMins} min atrás`;
  if (diffHours < 24) return `${diffHours}h atrás`;
  if (diffDays === 1) return 'Ontem';
  return `${diffDays} dias atrás`;
}

function AlertRow({
  alert,
  onMarkAsRead,
}: {
  alert: AlertItem;
  onMarkAsRead?: (id: string) => void;
}) {
  const config = severityConfig[alert.severity];
  const Icon = config.icon;

  return (
    <div
      className={`p-4 border-b border-gray-100 hover:bg-gray-50 transition-colors ${
        !alert.read ? 'bg-blue-50/30' : ''
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg ${config.bgColor} flex-shrink-0`}>
          <Icon className={`w-4 h-4 ${config.iconColor}`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-900 text-sm">{alert.type}</span>
            {!alert.read && (
              <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded-full">
                Novo
              </span>
            )}
          </div>
          <p className="text-sm text-gray-600 mt-0.5 truncate">{alert.vehicle}</p>
          {alert.message && (
            <p className="text-xs text-gray-500 mt-1">{alert.message}</p>
          )}
          <div className="flex items-center justify-between mt-2">
            <span className="text-xs text-gray-400">
              {formatTimestamp(alert.timestamp)}
            </span>
            {!alert.read && onMarkAsRead && (
              <button
                onClick={() => onMarkAsRead(alert.id)}
                className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1 transition-colors"
              >
                <Check className="w-3 h-3" />
                Marcar lido
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function RecentAlerts({
  alerts,
  loading,
  onMarkAsRead,
  onViewAll,
}: RecentAlertsProps) {
  const [filter, setFilter] = useState<SeverityFilter>('all');
  const [markedAsRead, setMarkedAsRead] = useState<Set<string>>(new Set());

  const filteredAlerts = alerts.filter((alert) => {
    if (filter === 'all') return true;
    return alert.severity === filter;
  });

  const unreadCount = alerts.filter((a) => !a.read && !markedAsRead.has(a.id)).length;

  const handleMarkAsRead = (id: string) => {
    setMarkedAsRead((prev) => new Set(prev).add(id));
    onMarkAsRead?.(id);
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 animate-pulse">
          <div className="h-6 w-32 bg-gray-200 rounded" />
        </div>
        <div className="divide-y divide-gray-100">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="p-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-gray-200 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-24 bg-gray-200 rounded" />
                  <div className="h-3 w-32 bg-gray-200 rounded" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-gray-600" />
          <h3 className="font-semibold text-gray-900">Alertas Recentes</h3>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 text-xs bg-red-100 text-red-700 rounded-full font-medium">
              {unreadCount}
            </span>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="px-4 py-3 border-b border-gray-100 flex gap-2 overflow-x-auto">
        {(['all', 'critical', 'warning', 'info'] as SeverityFilter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 text-sm rounded-full whitespace-nowrap transition-colors ${
              filter === f
                ? 'bg-gray-900 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {f === 'all' && 'Todos'}
            {f === 'critical' && 'Críticos'}
            {f === 'warning' && 'Atenção'}
            {f === 'info' && 'Info'}
          </button>
        ))}
      </div>

      {/* Alerts List */}
      <div className="flex-1 overflow-y-auto max-h-[400px]">
        {filteredAlerts.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <Bell className="w-8 h-8 mx-auto mb-2 text-gray-300" />
            <p className="text-sm">Nenhum alerta encontrado</p>
          </div>
        ) : (
          filteredAlerts.slice(0, 10).map((alert) => (
            <AlertRow
              key={alert.id}
              alert={{
                ...alert,
                read: alert.read || markedAsRead.has(alert.id),
              }}
              onMarkAsRead={handleMarkAsRead}
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-gray-200 bg-gray-50">
        <button
          onClick={onViewAll}
          className="w-full flex items-center justify-center gap-1 text-sm text-gray-600 hover:text-gray-900 transition-colors py-2"
        >
          Ver todos os alertas
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
