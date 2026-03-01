'use client';

import { useState, useEffect, useRef } from 'react';
import { AlertEvent } from '../types/alerts';
import { ALERT_TYPE_LABELS } from '../hooks/useAlerts';

interface AcknowledgeModalProps {
  isOpen: boolean;
  alert: AlertEvent | null;
  onConfirm: (id: string, note?: string) => Promise<void>;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export function AcknowledgeModal({
  isOpen,
  alert,
  onConfirm,
  onCancel,
  isSubmitting = false,
}: AcknowledgeModalProps) {
  const [note, setNote] = useState('');
  const modalRef = useRef<HTMLDivElement>(null);

  // Reset note when modal opens
  useEffect(() => {
    if (isOpen) {
      setNote('');
    }
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onCancel();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, onCancel, isSubmitting]);

  // Handle click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node) && !isSubmitting) {
        onCancel();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onCancel, isSubmitting]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alert) return;
    
    const trimmedNote = note.trim();
    await onConfirm(alert.id, trimmedNote || undefined);
  };

  if (!isOpen || !alert) return null;

  const alertTypeLabel = alert.alertRuleType 
    ? (ALERT_TYPE_LABELS[alert.alertRuleType] || alert.alertRuleType)
    : 'Alerta';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" />

      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4 text-center sm:p-0">
        <div
          ref={modalRef}
          className="relative transform overflow-hidden rounded-lg bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg"
        >
          <form onSubmit={handleSubmit}>
            {/* Header */}
            <div className="bg-yellow-50 px-4 py-3 sm:px-6 border-b border-yellow-100">
              <h3 className="text-lg font-semibold text-yellow-900">
                Reconhecer Alerta
              </h3>
            </div>

            {/* Content */}
            <div className="px-4 py-5 sm:p-6">
              <div className="space-y-4">
                <p className="text-sm text-gray-600">
                  Você está prestes a reconhecer o seguinte alerta:
                </p>

                <div className="bg-gray-50 rounded-lg p-4">
                  <dl className="space-y-2">
                    <div>
                      <dt className="text-xs font-medium text-gray-500 uppercase">Tipo</dt>
                      <dd className="text-sm font-medium text-gray-900">{alertTypeLabel}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-gray-500 uppercase">Veículo</dt>
                      <dd className="text-sm text-gray-900">
                        {alert.vehicleName || `Veículo #${alert.vehicleId}`}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-gray-500 uppercase">Valor</dt>
                      <dd className="text-sm text-gray-900">{alert.triggerValue}</dd>
                    </div>
                  </dl>
                </div>

                <div>
                  <label htmlFor="note" className="block text-sm font-medium text-gray-700">
                    Nota (opcional)
                  </label>
                  <textarea
                    id="note"
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Adicione uma nota sobre o reconhecimento..."
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-yellow-500 focus:ring-yellow-500 sm:text-sm border p-2"
                    disabled={isSubmitting}
                  />
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="bg-gray-50 px-4 py-3 sm:px-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={onCancel}
                disabled={isSubmitting}
                className="inline-flex justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex justify-center rounded-md border border-transparent bg-yellow-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <div className="animate-spin -ml-1 mr-2 h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                    Reconhecendo...
                  </>
                ) : (
                  'Reconhecer Alerta'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
