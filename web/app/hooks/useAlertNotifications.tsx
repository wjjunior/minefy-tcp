'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { gql } from '@apollo/client';
import { useSubscription } from '@apollo/client/react';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';

// GraphQL Subscriptions
const ALERT_EVENT_CREATED = gql`
  subscription AlertEventCreated($operationId: ID!) {
    alertEventCreated(operationId: $operationId) {
      id
      alertRuleId
      vehicleId
      deviceId
      triggeredAt
      triggerValue
      status
      alertRule {
        id
        name
        type
        severity
      }
      vehicle {
        id
        plate
      }
      device {
        id
        imei
      }
    }
  }
`;

const ALERT_EVENT_UPDATED = gql`
  subscription AlertEventUpdated($operationId: ID!) {
    alertEventUpdated(operationId: $operationId) {
      id
      status
      resolvedBy
      resolvedAt
    }
  }
`;

// Subscription Data Types
interface AlertEventCreatedData {
  alertEventCreated: AlertEvent;
}

interface AlertEventUpdatedData {
  alertEventUpdated: {
    id: string;
    status: string;
    resolvedBy?: string;
    resolvedAt?: string;
  };
}

// Types
export interface AlertEvent {
  id: string;
  alertRuleId: number;
  vehicleId: number;
  deviceId: number;
  triggeredAt: string;
  triggerValue: string;
  status: string;
  alertRule?: {
    id: number;
    name: string;
    type: string;
    severity: string;
  };
  vehicle?: {
    id: number;
    plate: string;
  };
  device?: {
    id: number;
    imei: string;
  };
}

export interface NotificationPreferences {
  soundEnabled: boolean;
}

// Severidade para ícones e cores
const SEVERITY_CONFIG: Record<string, { icon: string; color: string; label: string }> = {
  CRITICAL: { icon: '🔴', color: '#ef4444', label: 'Crítico' },
  HIGH: { icon: '🟠', color: '#f97316', label: 'Alto' },
  MEDIUM: { icon: '🟡', color: '#eab308', label: 'Médio' },
  LOW: { icon: '🟢', color: '#22c55e', label: 'Baixo' },
  INFO: { icon: '🔵', color: '#3b82f6', label: 'Info' },
};

// Sound player using Web Audio API
class NotificationSound {
  private audioContext: AudioContext | null = null;

  private getContext(): AudioContext {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return this.audioContext;
  }

  play(): void {
    try {
      const ctx = this.getContext();
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      // Suave tom de notificação
      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      oscillator.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.1); // E5

      gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);

      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + 0.3);
    } catch (error) {
      console.warn('Failed to play notification sound:', error);
    }
  }
}

const soundPlayer = typeof window !== 'undefined' ? new NotificationSound() : null;

// Storage key for preferences
const PREFERENCES_KEY = 'minefy-notification-preferences';

// Get stored preferences
export function getNotificationPreferences(): NotificationPreferences {
  if (typeof window === 'undefined') {
    return { soundEnabled: true };
  }
  try {
    const stored = localStorage.getItem(PREFERENCES_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {
    // Ignore parse errors
  }
  return { soundEnabled: true };
}

// Save preferences
export function saveNotificationPreferences(preferences: NotificationPreferences): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
}

interface AlertEventCreatedData {
  alertEventCreated: AlertEvent;
}

interface AlertEventUpdatedData {
  alertEventUpdated: {
    id: string;
    status: string;
    resolvedBy?: string;
    resolvedAt?: string;
  };
}

interface UseAlertNotificationsProps {
  operationId: string;
  enabled?: boolean;
}

interface UseAlertNotificationsReturn {
  unreadCount: number;
  setUnreadCount: (count: number | ((prev: number) => number)) => void;
  resetUnreadCount: () => void;
  preferences: NotificationPreferences;
  setPreferences: (prefs: NotificationPreferences) => void;
  lastAlert: AlertEvent | null;
  hasNewAlert: boolean;
  clearNewAlertFlag: () => void;
}

export function useAlertNotifications({
  operationId,
  enabled = true,
}: UseAlertNotificationsProps): UseAlertNotificationsReturn {
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastAlert, setLastAlert] = useState<AlertEvent | null>(null);
  const [hasNewAlert, setHasNewAlert] = useState(false);
  const [preferences, setPreferencesState] = useState<NotificationPreferences>(getNotificationPreferences());
  const toastShownRef = useRef<Set<string>>(new Set());

  // Load preferences on mount
  useEffect(() => {
    setPreferencesState(getNotificationPreferences());
  }, []);

  // Subscribe to alert events created
  const { data: createdData } = useSubscription<AlertEventCreatedData>(ALERT_EVENT_CREATED, {
    variables: { operationId },
    skip: !enabled || !operationId,
  });

  // Subscribe to alert events updated
  const { data: updatedData } = useSubscription<AlertEventUpdatedData>(ALERT_EVENT_UPDATED, {
    variables: { operationId },
    skip: !enabled || !operationId,
  });

  // Handle new alert
  useEffect(() => {
    if (createdData?.alertEventCreated) {
      const alert: AlertEvent = createdData.alertEventCreated;

      // Evitar duplicados
      if (toastShownRef.current.has(alert.id)) {
        return;
      }
      toastShownRef.current.add(alert.id);

      // Atualizar estado
      setLastAlert(alert);
      setHasNewAlert(true);
      setUnreadCount((prev) => prev + 1);

      // Tocar som se habilitado
      if (preferences.soundEnabled && soundPlayer) {
        soundPlayer.play();
      }

      // Mostrar toast
      const severity = alert.alertRule?.severity || 'MEDIUM';
      const config = SEVERITY_CONFIG[severity] || SEVERITY_CONFIG.MEDIUM;
      const vehiclePlate = alert.vehicle?.plate || `Veículo ${alert.vehicleId}`;
      const ruleName = alert.alertRule?.name || 'Alerta';

      toast.custom(
        (t) => (
          <div
            className={`${
              t.visible ? 'animate-enter' : 'animate-leave'
            } max-w-md w-full bg-white shadow-lg rounded-lg pointer-events-auto flex ring-1 ring-black ring-opacity-5`}
            style={{ borderLeft: `4px solid ${config.color}` }}
          >
            <div className="flex-1 w-0 p-4">
              <div className="flex items-start">
                <div className="flex-shrink-0 pt-0.5">
                  <span className="text-2xl">{config.icon}</span>
                </div>
                <div className="ml-3 flex-1">
                  <p className="text-sm font-medium text-gray-900">
                    {config.label}: {ruleName}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    {vehiclePlate} - {alert.triggerValue}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex border-l border-gray-200">
              <button
                onClick={() => {
                  router.push('/alerts');
                  toast.dismiss(t.id);
                }}
                className="w-full border border-transparent rounded-none rounded-r-lg p-4 flex items-center justify-center text-sm font-medium text-indigo-600 hover:text-indigo-500 focus:outline-none"
              >
                Ver
              </button>
              <button
                onClick={() => toast.dismiss(t.id)}
                className="w-full border border-transparent rounded-none rounded-r-lg p-4 flex items-center justify-center text-sm font-medium text-gray-400 hover:text-gray-500 focus:outline-none"
              >
                ✕
              </button>
            </div>
          </div>
        ),
        {
          duration: 10000, // Auto-dismiss após 10s
          position: 'top-right',
        }
      );
    }
  }, [createdData, preferences.soundEnabled, router]);

  // Handle updated alerts
  useEffect(() => {
    if (updatedData?.alertEventUpdated) {
      // Quando um alerta é resolvido/reconhecido, podemos atualizar contadores se necessário
      // Por agora, apenas logamos
      console.log('Alert updated:', updatedData.alertEventUpdated);
    }
  }, [updatedData]);

  const resetUnreadCount = useCallback(() => {
    setUnreadCount(0);
  }, []);

  const setPreferences = useCallback((prefs: NotificationPreferences) => {
    setPreferencesState(prefs);
    saveNotificationPreferences(prefs);
  }, []);

  const clearNewAlertFlag = useCallback(() => {
    setHasNewAlert(false);
  }, []);

  return {
    unreadCount,
    setUnreadCount,
    resetUnreadCount,
    preferences,
    setPreferences,
    lastAlert,
    hasNewAlert,
    clearNewAlertFlag,
  };
}
