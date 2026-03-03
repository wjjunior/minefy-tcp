'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@apollo/client/react';
import { 
  ArrowLeft, 
  Car, 
  Save,
  AlertCircle,
  Building2
} from 'lucide-react';
import Link from 'next/link';
import { AdminLayout } from '../../components/AdminLayout';
import { PermissionGuard } from '../../components/PermissionGuard';
import { CREATE_VEHICLE } from '../../graphql/mutations';
import { GET_OPERATIONS } from '../../graphql/queries';
import { Permission } from '../../types/rbac';

interface Operation {
  id: number;
  name: string;
}

interface OperationsData {
  operations: Operation[];
}

const vehicleTypes = [
  { value: 'truck', label: 'Caminhão' },
  { value: 'car', label: 'Carro' },
  { value: 'motorcycle', label: 'Moto' },
  { value: 'tractor', label: 'Trator' },
  { value: 'other', label: 'Outro' },
];

const vehicleStatuses = [
  { value: 'active', label: 'Ativo' },
  { value: 'inactive', label: 'Inativo' },
  { value: 'maintenance', label: 'Manutenção' },
];

export default function CreateVehiclePage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    plate: '',
    model: '',
    year: '',
    type: 'truck',
    color: '',
    chassis: '',
    operationId: '',
    status: 'active',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: operationsData } = useQuery<OperationsData>(GET_OPERATIONS);
  const [createVehicle] = useMutation(CREATE_VEHICLE);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!formData.plate.trim()) {
      newErrors.plate = 'Placa é obrigatória';
    }
    
    if (!formData.operationId) {
      newErrors.operationId = 'Operação é obrigatória';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setIsSubmitting(true);
    
    try {
      const input: Record<string, unknown> = {
        plate: formData.plate,
        operationId: parseInt(formData.operationId),
        status: formData.status,
      };

      if (formData.model) input.model = formData.model;
      if (formData.year) input.year = parseInt(formData.year);
      if (formData.type) input.type = formData.type;
      if (formData.color) input.color = formData.color;
      if (formData.chassis) input.chassis = formData.chassis;

      await createVehicle({ variables: { input } });
      router.push('/admin/vehicles');
    } catch (error) {
      console.error('Error creating vehicle:', error);
      setErrors({ submit: 'Erro ao criar veículo. Tente novamente.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminLayout breadcrumbs={[
      { label: 'Veículos', href: '/admin/vehicles' },
      { label: 'Novo' }
    ]}>
      <PermissionGuard 
        permission={Permission.VEHICLE_CREATE}
        fallback={
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800">Você não tem permissão para criar veículos.</p>
          </div>
        }
      >
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            <Link 
              href="/admin/vehicles"
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Novo Veículo</h1>
              <p className="text-gray-500">Cadastre um novo veículo na frota</p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6">
            {errors.submit && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-red-600" />
                <p className="text-red-800">{errors.submit}</p>
              </div>
            )}

            <div className="space-y-6">
              {/* Plate */}
              <div>
                <label htmlFor="plate" className="block text-sm font-medium text-gray-700 mb-1">
                  Placa <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="plate"
                  value={formData.plate}
                  onChange={(e) => {
                    setFormData(prev => ({ ...prev, plate: e.target.value.toUpperCase() }));
                    if (errors.plate) setErrors(prev => ({ ...prev, plate: '' }));
                  }}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono uppercase ${
                    errors.plate ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="ABC-1234"
                />
                {errors.plate && <p className="mt-1 text-sm text-red-600">{errors.plate}</p>}
              </div>

              {/* Operation */}
              <div>
                <label htmlFor="operationId" className="block text-sm font-medium text-gray-700 mb-1">
                  <Building2 className="w-4 h-4 inline mr-1" />
                  Operação <span className="text-red-500">*</span>
                </label>
                <select
                  id="operationId"
                  value={formData.operationId}
                  onChange={(e) => {
                    setFormData(prev => ({ ...prev, operationId: e.target.value }));
                    if (errors.operationId) setErrors(prev => ({ ...prev, operationId: '' }));
                  }}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.operationId ? 'border-red-300' : 'border-gray-300'
                  }`}
                >
                  <option value="">Selecione uma operação</option>
                  {operationsData?.operations?.map((op) => (
                    <option key={op.id} value={op.id}>{op.name}</option>
                  ))}
                </select>
                {errors.operationId && <p className="mt-1 text-sm text-red-600">{errors.operationId}</p>}
              </div>

              {/* Model */}
              <div>
                <label htmlFor="model" className="block text-sm font-medium text-gray-700 mb-1">
                  Modelo
                </label>
                <input
                  type="text"
                  id="model"
                  value={formData.model}
                  onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Ex: Volvo FH 540"
                />
              </div>

              {/* Year and Type */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="year" className="block text-sm font-medium text-gray-700 mb-1">
                    Ano
                  </label>
                  <input
                    type="number"
                    id="year"
                    value={formData.year}
                    onChange={(e) => setFormData(prev => ({ ...prev, year: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="2024"
                    min="1900"
                    max="2100"
                  />
                </div>
                <div>
                  <label htmlFor="type" className="block text-sm font-medium text-gray-700 mb-1">
                    Tipo
                  </label>
                  <select
                    id="type"
                    value={formData.type}
                    onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    {vehicleTypes.map(type => (
                      <option key={type.value} value={type.value}>{type.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Color */}
              <div>
                <label htmlFor="color" className="block text-sm font-medium text-gray-700 mb-1">
                  Cor
                </label>
                <input
                  type="text"
                  id="color"
                  value={formData.color}
                  onChange={(e) => setFormData(prev => ({ ...prev, color: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Ex: Branco"
                />
              </div>

              {/* Chassis */}
              <div>
                <label htmlFor="chassis" className="block text-sm font-medium text-gray-700 mb-1">
                  Chassi
                </label>
                <input
                  type="text"
                  id="chassis"
                  value={formData.chassis}
                  onChange={(e) => setFormData(prev => ({ ...prev, chassis: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono uppercase"
                  placeholder="9BWZZZ377VT004251"
                />
              </div>

              {/* Status */}
              <div>
                <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-1">
                  Status
                </label>
                <select
                  id="status"
                  value={formData.status}
                  onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  {vehicleStatuses.map(status => (
                    <option key={status.value} value={status.value}>{status.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 mt-8 pt-6 border-t border-gray-200">
              <Link
                href="/admin/vehicles"
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancelar
              </Link>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {isSubmitting ? 'Criando...' : 'Criar Veículo'}
              </button>
            </div>
          </form>
        </div>
      </PermissionGuard>
    </AdminLayout>
  );
}
