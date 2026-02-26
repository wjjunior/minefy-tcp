'use client';

import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import dynamic from 'next/dynamic';
import { Geofence, GeofenceType, GeofenceTriggerOn, GeofenceStatus } from '../../types/geofence';

// Dynamically import Leaflet components (no SSR)
const MiniMap = dynamic(() => import('./MiniMap').then(mod => mod.MiniMap), {
  ssr: false,
  loading: () => (
    <div className="h-64 bg-gray-100 rounded-lg flex items-center justify-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
    </div>
  ),
});

export interface GeofenceEditFormData {
  name: string;
  type: GeofenceType;
  triggerOn: GeofenceTriggerOn;
  status: GeofenceStatus;
  color: string;
}

interface GeofenceEditModalProps {
  isOpen: boolean;
  geofence: Geofence | null;
  onSubmit: (id: string, data: GeofenceEditFormData) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

const TRIGGER_OPTIONS = [
  { value: GeofenceTriggerOn.ENTER, label: 'Entrada', description: 'Alerta quando veículo ENTRA na área' },
  { value: GeofenceTriggerOn.EXIT, label: 'Saída', description: 'Alerta quando veículo SAI da área' },
  { value: GeofenceTriggerOn.BOTH, label: 'Ambos', description: 'Alerta em ENTRADA e SAÍDA' },
];

const PRESET_COLORS = [
  '#EF4444', // red
  '#F97316', // orange
  '#F59E0B', // amber
  '#84CC16', // lime
  '#10B981', // emerald
  '#06B6D4', // cyan
  '#3B82F6', // blue
  '#8B5CF6', // violet
  '#EC4899', // pink
  '#6B7280', // gray
];

export function GeofenceEditModal({
  isOpen,
  geofence,
  onSubmit,
  onCancel,
  isSubmitting,
}: GeofenceEditModalProps) {
  const [mapCenter, setMapCenter] = useState<[number, number]>([-23.5505, -46.6333]);
  const [mapZoom, setMapZoom] = useState(13);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<GeofenceEditFormData>({
    defaultValues: {
      name: '',
      type: GeofenceType.POLYGON,
      triggerOn: GeofenceTriggerOn.BOTH,
      status: GeofenceStatus.ACTIVE,
      color: '#3B82F6',
    },
  });

  const selectedColor = watch('color');
  const selectedType = watch('type');

  // Reset form when modal opens with geofence data
  useEffect(() => {
    if (isOpen && geofence) {
      reset({
        name: geofence.name,
        type: geofence.type,
        triggerOn: geofence.triggerOn,
        status: geofence.status,
        color: geofence.color,
      });

      // Set map center based on geometry
      const center = getGeometryCenter(geofence);
      if (center) {
        setMapCenter(center);
      }
    }
  }, [isOpen, geofence, reset]);

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onCancel]);

  // Prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  const handleFormSubmit = useCallback(
    (data: GeofenceEditFormData) => {
      if (geofence) {
        onSubmit(String(geofence.id), data);
      }
    },
    [geofence, onSubmit]
  );

  if (!isOpen || !geofence) return null;

  return (
    <div className="fixed inset-0 z-[1000] overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 transition-opacity"
        onClick={onCancel}
      />

      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-4xl bg-white rounded-lg shadow-xl max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b sticky top-0 bg-white z-10">
            <h2 className="text-lg font-semibold text-gray-900">
              Editar Geocerca
            </h2>
            <button
              onClick={onCancel}
              className="text-gray-400 hover:text-gray-600 transition-colors"
              type="button"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Form */}
            <form id="edit-form" onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
              {/* Name */}
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                  Nome <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="name"
                  {...register('name', { required: 'Nome é obrigatório' })}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border px-3 py-2"
                />
                {errors.name && (
                  <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
                )}
              </div>

              {/* Type (Read-only) */}
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Tipo
                </label>
                <input
                  type="text"
                  value={selectedType === GeofenceType.POLYGON ? 'Polígono' : 'Círculo'}
                  disabled
                  className="mt-1 block w-full rounded-md border-gray-300 bg-gray-50 text-gray-500 sm:text-sm border px-3 py-2"
                />
                <input type="hidden" {...register('type')} />
                <p className="mt-1 text-xs text-gray-500">
                  O tipo não pode ser alterado. Crie uma nova geocerca para mudar o tipo.
                </p>
              </div>

              {/* Trigger Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tipo de Trigger <span className="text-red-500">*</span>
                </label>
                <div className="space-y-2">
                  {TRIGGER_OPTIONS.map((option) => (
                    <label
                      key={option.value}
                      className="flex items-start p-3 border rounded-md cursor-pointer hover:bg-gray-50 transition-colors"
                    >
                      <input
                        type="radio"
                        value={option.value}
                        {...register('triggerOn', { required: true })}
                        className="mt-1 h-4 w-4 text-blue-600 border-gray-300"
                      />
                      <div className="ml-3">
                        <span className="block text-sm font-medium text-gray-900">
                          {option.label}
                        </span>
                        <span className="block text-xs text-gray-500">
                          {option.description}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Status */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Status
                </label>
                <div className="flex gap-4">
                  <label className="flex items-center">
                    <input
                      type="radio"
                      value={GeofenceStatus.ACTIVE}
                      {...register('status')}
                      className="h-4 w-4 text-blue-600 border-gray-300"
                    />
                    <span className="ml-2 text-sm text-gray-700">Ativo</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="radio"
                      value={GeofenceStatus.INACTIVE}
                      {...register('status')}
                      className="h-4 w-4 text-blue-600 border-gray-300"
                    />
                    <span className="ml-2 text-sm text-gray-700">Inativo</span>
                  </label>
                </div>
              </div>

              {/* Color */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Cor <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setValue('color', color)}
                      className={`w-8 h-8 rounded-full border-2 transition-all ${
                        selectedColor === color
                          ? 'border-gray-900 scale-110'
                          : 'border-gray-200 hover:border-gray-400'
                      }`}
                      style={{ backgroundColor: color }}
                      title={color}
                    />
                  ))}
                </div>
                <input type="hidden" {...register('color', { required: true })} />
              </div>
            </form>

            {/* Mini Map */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                Visualização da Geocerca
              </label>
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <MiniMap
                  center={mapCenter}
                  zoom={mapZoom}
                  geofence={geofence}
                  color={selectedColor}
                />
              </div>
              <p className="text-xs text-gray-500">
                Visualização da geocerca no mapa. A posição não pode ser alterada aqui.
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row gap-3 px-6 py-4 border-t bg-gray-50 sticky bottom-0">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="edit-form"
              disabled={isSubmitting}
              className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-2 h-4 w-4 text-white inline"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Salvando...
                </>
              ) : (
                'Salvar Alterações'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper function to get geometry center
function getGeometryCenter(geofence: Geofence): [number, number] | null {
  if (geofence.type === GeofenceType.CIRCLE) {
    const coords = geofence.geometry.coordinates as number[];
    if (coords && coords.length >= 2) {
      return [coords[1], coords[0]]; // [lat, lng]
    }
  } else if (geofence.type === GeofenceType.POLYGON) {
    const coords = geofence.geometry.coordinates as number[][][];
    if (coords && coords[0] && coords[0].length > 0) {
      // Calculate centroid
      let lat = 0;
      let lng = 0;
      const points = coords[0];
      points.forEach((point) => {
        lng += point[0];
        lat += point[1];
      });
      return [lat / points.length, lng / points.length];
    }
  }
  return null;
}
