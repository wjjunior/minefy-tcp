'use client';

import { useState } from 'react';
import { NotificationPreferencesPanel } from '../components/NotificationPreferences';
import {
  useAlertNotifications,
  getNotificationPreferences,
  saveNotificationPreferences,
  type NotificationPreferences,
} from '../hooks/useAlertNotifications';

export default function AlertsPage() {
  const [preferences, setPreferences] = useState<NotificationPreferences>(getNotificationPreferences());

  const handlePreferencesChange = (newPrefs: NotificationPreferences) => {
    setPreferences(newPrefs);
    saveNotificationPreferences(newPrefs);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Alertas</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lista de alertas - placeholder */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">
              Alertas Recentes
            </h2>
            <p className="text-gray-500">
              Lista de alertas será implementada em task futura.
            </p>
          </div>
        </div>

        {/* Painel de preferências */}
        <div className="lg:col-span-1">
          <NotificationPreferencesPanel
            preferences={preferences}
            onChange={handlePreferencesChange}
          />
        </div>
      </div>
    </div>
  );
}
