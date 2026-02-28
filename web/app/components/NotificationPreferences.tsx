'use client';

import React from 'react';
import { NotificationPreferences, getNotificationPreferences, saveNotificationPreferences } from '../hooks/useAlertNotifications';

interface NotificationPreferencesPanelProps {
  preferences: NotificationPreferences;
  onChange: (preferences: NotificationPreferences) => void;
}

export function NotificationPreferencesPanel({
  preferences,
  onChange,
}: NotificationPreferencesPanelProps) {
  const handleSoundToggle = () => {
    const newPrefs = { ...preferences, soundEnabled: !preferences.soundEnabled };
    onChange(newPrefs);
  };

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <h3 className="text-lg font-medium text-gray-900 mb-4">
        Preferências de Notificação
      </h3>

      <div className="space-y-4">
        {/* Sound toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                {preferences.soundEnabled ? (
                  <>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
                    />
                  </>
                ) : (
                  <>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"
                    />
                  </>
                )}
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-900">
                Som de notificação
              </p>
              <p className="text-xs text-gray-500">
                Tocar som quando receber novos alertas
              </p>
            </div>
          </div>
          <button
            onClick={handleSoundToggle}
            className={`
              relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent
              transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2
              ${preferences.soundEnabled ? 'bg-indigo-600' : 'bg-gray-200'}
            `}
            role="switch"
            aria-checked={preferences.soundEnabled}
          >
            <span
              className={`
                pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0
                transition duration-200 ease-in-out
                ${preferences.soundEnabled ? 'translate-x-5' : 'translate-x-0'}
              `}
            />
          </button>
        </div>

        {/* Test sound button */}
        {preferences.soundEnabled && (
          <div className="pt-2 border-t border-gray-200">
            <button
              onClick={() => {
                // Play test sound
                try {
                  const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
                  const ctx = new AudioContext();
                  const oscillator = ctx.createOscillator();
                  const gainNode = ctx.createGain();

                  oscillator.connect(gainNode);
                  gainNode.connect(ctx.destination);

                  oscillator.frequency.setValueAtTime(523.25, ctx.currentTime);
                  oscillator.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.1);

                  gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
                  gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);

                  oscillator.start(ctx.currentTime);
                  oscillator.stop(ctx.currentTime + 0.3);
                } catch (error) {
                  console.warn('Failed to play test sound:', error);
                }
              }}
              className="text-sm text-indigo-600 hover:text-indigo-500 font-medium"
            >
              Testar som
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
