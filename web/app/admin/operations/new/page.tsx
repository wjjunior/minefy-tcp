'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@apollo/client/react';
import {
  ArrowLeft,
  MapPin,
  Save,
  AlertCircle,
  Building2,
  Globe
} from 'lucide-react';
import Link from 'next/link';
import { AdminLayout } from '../../components/AdminLayout';
import { PermissionGuard } from '../../components/PermissionGuard';
import { CREATE_OPERATION, ADMIN_CREATE_OPERATION } from '../../graphql/mutations';
import { GET_TENANTS } from '../../graphql/queries';
import { Permission } from '../../types/rbac';
import { usePermissions } from '../../hooks/usePermissions';

const operationTypes = [
  { value: 'MINING', label: 'Mineracao' },
  { value: 'FACTORY', label: 'Fabrica' },
  { value: 'DISTRIBUTION', label: 'Distribuicao' },
  { value: 'OTHER', label: 'Outro' },
];

const operationStatuses = [
  { value: 'ACTIVE', label: 'Ativo' },
  { value: 'INACTIVE', label: 'Inativo' },
];

const timezones = [
  'America/Sao_Paulo',
  'America/New_York',
  'America/Los_Angeles',
  'America/Chicago',
  'America/Denver',
  'America/Toronto',
  'America/Mexico_City',
  'America/Buenos_Aires',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'UTC',
];

export default function CreateOperationPage() {
  const router = useRouter();
  const { isSuperAdmin } = usePermissions();
  const isAdmin = isSuperAdmin();

  const [formData, setFormData] = useState({
    name: '',
    type: 'MINING',
    address: '',
    timezone: 'America/Sao_Paulo',
    tenantId: '',
    status: 'ACTIVE',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: tenantsData } = useQuery(GET_TENANTS, { skip: !isAdmin });

  const [createOperation] = useMutation(CREATE_OPERATION);
  const [adminCreateOperation] = useMutation(ADMIN_CREATE_OPERATION);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Nome e obrigatorio';
    }

    if (isAdmin && !formData.tenantId) {
      newErrors.tenantId = 'Selecione um tenant';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsSubmitting(true);

    try {
      if (isAdmin) {
        // Super admin uses the admin mutation which requires tenantId
        await adminCreateOperation({
          variables: {
            input: {
              name: formData.name,
              type: formData.type.toLowerCase(),
              timezone: formData.timezone,
              status: formData.status,
              ...(formData.address ? { address: formData.address } : {}),
              tenantId: formData.tenantId,
            },
          },
        });
      } else {
        // Regular user uses the standard mutation (tenant auto-assigned from JWT)
        await createOperation({
          variables: {
            input: {
              name: formData.name,
              type: formData.type,
              timezone: formData.timezone,
              status: formData.status,
              ...(formData.address ? { address: formData.address } : {}),
            },
          },
        });
      }
      router.push('/admin/operations');
    } catch (error) {
      console.error('Error creating operation:', error);
      setErrors({ submit: 'Erro ao criar operacao. Tente novamente.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminLayout breadcrumbs={[
      { label: 'Operacoes', href: '/admin/operations' },
      { label: 'Nova' }
    ]}>
      <PermissionGuard
        permission={Permission.OPERATION_CREATE}
        fallback={
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800">Voce nao tem permissao para criar operacoes.</p>
          </div>
        }
      >
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            <Link
              href="/admin/operations"
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Nova Operacao</h1>
              <p className="text-gray-500">Crie uma nova operacao de rastreamento</p>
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
              {/* Name */}
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                  Nome <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="name"
                  value={formData.name}
                  onChange={(e) => {
                    setFormData(prev => ({ ...prev, name: e.target.value }));
                    if (errors.name) setErrors(prev => ({ ...prev, name: '' }));
                  }}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.name ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="Ex: Operacao Norte"
                />
                {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
              </div>

              {/* Type and Status */}
              <div className="grid grid-cols-2 gap-4">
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
                    {operationTypes.map(type => (
                      <option key={type.value} value={type.value}>{type.label}</option>
                    ))}
                  </select>
                </div>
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
                    {operationStatuses.map(status => (
                      <option key={status.value} value={status.value}>{status.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Address */}
              <div>
                <label htmlFor="address" className="block text-sm font-medium text-gray-700 mb-1">
                  Endereco
                </label>
                <input
                  type="text"
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Ex: Rodovia BR-101, KM 123, Sao Paulo - SP"
                />
              </div>

              {/* Timezone */}
              <div>
                <label htmlFor="timezone" className="block text-sm font-medium text-gray-700 mb-1">
                  <Globe className="w-4 h-4 inline mr-1" />
                  Fuso Horario
                </label>
                <select
                  id="timezone"
                  value={formData.timezone}
                  onChange={(e) => setFormData(prev => ({ ...prev, timezone: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  {timezones.map(tz => (
                    <option key={tz} value={tz}>{tz}</option>
                  ))}
                </select>
              </div>

              {/* Tenant (super_admin only) */}
              {isAdmin && (
                <div>
                  <label htmlFor="tenantId" className="block text-sm font-medium text-gray-700 mb-1">
                    <Building2 className="w-4 h-4 inline mr-1" />
                    Tenant <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="tenantId"
                    value={formData.tenantId}
                    onChange={(e) => {
                      setFormData(prev => ({ ...prev, tenantId: e.target.value }));
                      if (errors.tenantId) setErrors(prev => ({ ...prev, tenantId: '' }));
                    }}
                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.tenantId ? 'border-red-300' : 'border-gray-300'
                    }`}
                  >
                    <option value="">Selecione um tenant</option>
                    {(tenantsData as { tenants?: {id: number; name: string}[] })?.tenants?.map((tenant: {id: number; name: string}) => (
                      <option key={tenant.id} value={tenant.id}>{tenant.name}</option>
                    ))}
                  </select>
                  {errors.tenantId && <p className="mt-1 text-sm text-red-600">{errors.tenantId}</p>}
                </div>
              )}
            </div>

            {/* Info Box */}
            <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-blue-900">Configuracao de area</p>
                  <p className="text-sm text-blue-700 mt-1">
                    Apos criar a operacao, voce podera definir a area de atuacao e centro no mapa
                    na pagina de detalhes da operacao.
                  </p>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 mt-8 pt-6 border-t border-gray-200">
              <Link
                href="/admin/operations"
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
                {isSubmitting ? 'Criando...' : 'Criar Operacao'}
              </button>
            </div>
          </form>
        </div>
      </PermissionGuard>
    </AdminLayout>
  );
}
