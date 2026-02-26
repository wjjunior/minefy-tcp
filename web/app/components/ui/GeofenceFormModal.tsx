'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { GeofenceType, GeofenceTriggerOn } from '../../types/geofence';
import { DrawnGeometry } from '../../hooks/useDrawing';

export interface GeofenceFormData {
  name: string;
  triggerOn: GeofenceTriggerOn;
  color: string;
  activeHoursEnabled: boolean;
  activeDays: string[];
  startTime: string;
  endTime: string;
  specificVehiclesEnabled: boolean;
  vehicleIds: number[];
}

interface GeofenceFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: GeofenceFormData) => void;
  onCancel: () => void;
  geometry: DrawnGeometry | null;
  availableVehicles?: { id: number; name: string; plate: string }[];
  isEditing?: boolean;
  initialData?: Partial<GeofenceFormData>;
}

const DAYS_OF_WEEK = [
  { value: 'monday', label: 'Seg' },
  { value: 'tuesday', label: 'Ter' },
  { value: 'wednesday', label: 'Qua' },
  { value: 'thursday', label: 'Qui' },
  { value: 'friday', label: 'Sex' },
  { value: 'saturday', label: 'Sáb' },
  { value: 'sunday', label: 'Dom' },
];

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

/**
 * Geofence Form Modal Component
 * Form for creating/editing geofences with validation
 * Uses React Hook Form for form management
 */
export function GeofenceFormModal({
  isOpen,
  onClose,
  onSubmit,
  onCancel,
  geometry,
  availableVehicles = [],
  isEditing = false,
  initialData,
}: GeofenceFormModalProps) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GeofenceFormData>({
    defaultValues: {
      name: '',
      triggerOn: GeofenceTriggerOn.BOTH,
      color: '#3B82F6',
      activeHoursEnabled: false,
      activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      startTime: '08:00',
      endTime: '18:00',
      specificVehiclesEnabled: false,
      vehicleIds: [],
      ...initialData,
    },
  });

  const activeHoursEnabled = watch('activeHoursEnabled');
  const specificVehiclesEnabled = watch('specificVehiclesEnabled');
  const selectedColor = watch('color');
  const selectedDays = watch('activeDays');
  const selectedVehicles = watch('vehicleIds');

  // Reset form when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      reset({
        name: '',
        triggerOn: GeofenceTriggerOn.BOTH,
        color: '#3B82F6',
        activeHoursEnabled: false,
        activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
        startTime: '08:00',
        endTime: '18:00',
        specificVehiclesEnabled: false,
        vehicleIds: [],
        ...initialData,
      });
    }
  }, [isOpen, reset, initialData]);

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Validate geometry
  const validateGeometry = (): string | null => {
    if (!geometry) return 'Nenhuma geometria desenhada';

    if (geometry.type === GeofenceType.POLYGON) {
      const coords = geometry.coordinates as number[][][];
      if (!coords || !coords[0] || coords[0].length < 3) {
        return 'Polígono deve ter pelo menos 3 pontos';
      }
    } else if (geometry.type === GeofenceType.CIRCLE) {
      if (!geometry.radius || geometry.radius <= 0) {
        return 'Círculo deve ter raio maior que 0';
      }
    }

    return null;
  };

  const geometryError = validateGeometry();

  const handleFormSubmit = (data: GeofenceFormData) => {
    if (geometryError) return;
    onSubmit(data);
  };

  const toggleDay = (day: string) => {
    const current = selectedDays || [];
    if (current.includes(day)) {
      setValue('activeDays', current.filter((d) => d !== day));
    } else {
      setValue('activeDays', [...current, day]);
    }
  };

  const toggleVehicle = (vehicleId: number) => {
    const current = selectedVehicles || [];
    if (current.includes(vehicleId)) {
      setValue('vehicleIds', current.filter((id) => id !== vehicleId));
    } else {
      setValue('vehicleIds', [...current, vehicleId]);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 transition-opacity"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-lg bg-white rounded-lg shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b">
            <h2 className="text-lg font-semibold text-gray-900">
              {isEditing ? 'Editar Geocerca' : 'Nova Geocerca'}
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
              type="button"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit(handleFormSubmit)} className="px-6 py-4 space-y-4">
            {/* Geometry validation error */}
            {geometryError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md">
                <p className="text-sm text-red-600 flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {geometryError}
                </p>
              </div>
            )}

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
                placeholder="Ex: Área Restrita - Setor A"
              />
              {errors.name && (
                <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
              )}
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

            {/* Active Hours */}
            <div className="border rounded-md p-4">
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  {...register('activeHoursEnabled')}
                  className="h-4 w-4 text-blue-600 rounded border-gray-300"
                />
                <span className="ml-2 text-sm font-medium text-gray-700">
                  Horário Ativo (opcional)
                </span>
              </label>

              {activeHoursEnabled && (
                <div className="mt-3 space-y-3">
                  {/* Days of week */}
                  <div>
                    <span className="text-xs font-medium text-gray-600">Dias da semana</span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {DAYS_OF_WEEK.map((day) => (
                        <button
                          key={day.value}
                          type="button"
                          onClick={() => toggleDay(day.value)}
                          className={`px-2 py-1 text-xs rounded transition-colors ${
                            selectedDays?.includes(day.value)
                              ? 'bg-blue-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {day.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Time range */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600">
                        Início
                      </label>
                      <input
                        type="time"
                        {...register('startTime')}
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border px-2 py-1"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600">
                        Fim
                      </label>
                      <input
                        type="time"
                        {...register('endTime')}
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm border px-2 py-1"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Specific Vehicles */}
            <div className="border rounded-md p-4">
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  {...register('specificVehiclesEnabled')}
                  className="h-4 w-4 text-blue-600 rounded border-gray-300"
                />
                <span className="ml-2 text-sm font-medium text-gray-700">
                  Veículos Específicos (opcional)
                </span>
              </label>

              {specificVehiclesEnabled && (
                <div className="mt-3">
                  {availableVehicles.length === 0 ? (
                    <p className="text-sm text-gray-500">
                      Nenhum veículo disponível para seleção
                    </p>
                  ) : (
                    <div className="max-h-32 overflow-y-auto space-y-1 border rounded-md p-2">
                      {availableVehicles.map((vehicle) => (
                        <label
                          key={vehicle.id}
                          className="flex items-center p-2 hover:bg-gray-50 rounded cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedVehicles?.includes(vehicle.id)}
                            onChange={() => toggleVehicle(vehicle.id)}
                            className="h-4 w-4 text-blue-600 rounded border-gray-300"
                          />
                          <span className="ml-2 text-sm text-gray-700">
                            {vehicle.name} ({vehicle.plate})
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-col-reverse sm:flex-row gap-3 pt-4 border-t">
              <button
                type="button"
                onClick={onCancel}
                className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !!geometryError}
                className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Salvando...' : isEditing ? 'Salvar Alterações' : 'Criar Geocerca'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
