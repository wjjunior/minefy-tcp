'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@apollo/client/react';
import { 
  ArrowLeft, 
  UserPlus, 
  Send,
  AlertCircle,
  Mail,
  User,
  Building2,
  Shield
} from 'lucide-react';
import Link from 'next/link';
import { AdminLayout } from '../../components/AdminLayout';
import { PermissionGuard } from '../../components/PermissionGuard';
import { INVITE_USER } from '../../graphql/mutations';
import { GET_OPERATIONS, GET_TENANTS } from '../../graphql/queries';
import { Permission, UserRole } from '../../types/rbac';

const roleOptions = [
  { value: UserRole.OWNER, label: 'Proprietário', description: 'Acesso total ao tenant' },
  { value: UserRole.ADMIN, label: 'Administrador', description: 'Gerencia usuários, operações e configurações' },
  { value: UserRole.OPERATOR, label: 'Operador', description: 'Gerencia alertas e visualiza dados' },
  { value: UserRole.VIEWER, label: 'Visualizador', description: 'Apenas visualização de dados' },
];

export default function InviteUserPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: UserRole.VIEWER,
    phone: '',
    tenantId: '',
    operationIds: [] as string[],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [invitedUser, setInvitedUser] = useState<{name: string; email: string} | null>(null);

  const { data: tenantsData } = useQuery(GET_TENANTS);
  const { data: operationsData } = useQuery(GET_OPERATIONS);

  const [inviteUser] = useMutation(INVITE_USER);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!formData.name.trim()) {
      newErrors.name = 'Nome é obrigatório';
    }
    
    if (!formData.email.trim()) {
      newErrors.email = 'E-mail é obrigatório';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'E-mail inválido';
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
        name: formData.name,
        email: formData.email,
        role: formData.role,
      };

      if (formData.phone) input.phone = formData.phone;
      if (formData.tenantId) input.tenantId = parseInt(formData.tenantId);
      if (formData.operationIds.length > 0) {
        input.operationIds = formData.operationIds.map(id => parseInt(id));
      }

      await inviteUser({ variables: { input } });
      setInvitedUser({ name: formData.name, email: formData.email });
    } catch (error) {
      console.error('Error inviting user:', error);
      setErrors({ submit: 'Erro ao convidar usuário. Tente novamente.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOperationToggle = (operationId: string) => {
    setFormData(prev => ({
      ...prev,
      operationIds: prev.operationIds.includes(operationId)
        ? prev.operationIds.filter(id => id !== operationId)
        : [...prev.operationIds, operationId]
    }));
  };

  if (invitedUser) {
    return (
      <AdminLayout breadcrumbs={[
        { label: 'Usuários', href: '/admin/users' },
        { label: 'Convidar' }
      ]}>
        <PermissionGuard permission={Permission.USER_CREATE}>
          <div className="max-w-md mx-auto">
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Send className="w-8 h-8 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Convite Enviado!</h2>
              <p className="text-gray-600 mb-6">
                Um e-mail de convite foi enviado para <strong>{invitedUser.email}</strong>.
                O usuário poderá acessar o sistema assim que aceitar o convite.
              </p>
              <div className="flex flex-col gap-3">
                <button
                  onClick={() => {
                    setInvitedUser(null);
                    setFormData({
                      name: '',
                      email: '',
                      role: UserRole.VIEWER,
                      phone: '',
                      tenantId: '',
                      operationIds: [],
                    });
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Convidar Outro Usuário
                </button>
                <Link
                  href="/admin/users"
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  Voltar para Lista
                </Link>
              </div>
            </div>
          </div>
        </PermissionGuard>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout breadcrumbs={[
      { label: 'Usuários', href: '/admin/users' },
      { label: 'Convidar' }
    ]}>
      <PermissionGuard 
        permission={Permission.USER_CREATE}
        fallback={
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800">Você não tem permissão para convidar usuários.</p>
          </div>
        }
      >
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            <Link 
              href="/admin/users"
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Convidar Usuário</h1>
              <p className="text-gray-500">Envie um convite para um novo usuário</p>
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
                  <User className="w-4 h-4 inline mr-1" />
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
                  placeholder="Ex: João Silva"
                />
                {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
              </div>

              {/* Email */}
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                  <Mail className="w-4 h-4 inline mr-1" />
                  E-mail <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  id="email"
                  value={formData.email}
                  onChange={(e) => {
                    setFormData(prev => ({ ...prev, email: e.target.value }));
                    if (errors.email) setErrors(prev => ({ ...prev, email: '' }));
                  }}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.email ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="Ex: joao@empresa.com"
                />
                {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
              </div>

              {/* Role */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  <Shield className="w-4 h-4 inline mr-1" />
                  Papel <span className="text-red-500">*</span>
                </label>
                <div className="space-y-3">
                  {roleOptions.map((role) => (
                    <label
                      key={role.value}
                      className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-colors ${
                        formData.role === role.value
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={role.value}
                        checked={formData.role === role.value}
                        onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value as UserRole }))}
                        className="mt-0.5"
                      />
                      <div>
                        <p className="font-medium text-gray-900">{role.label}</p>
                        <p className="text-sm text-gray-500">{role.description}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Phone */}
              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
                  Telefone
                </label>
                <input
                  type="tel"
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Ex: (11) 98765-4321"
                />
              </div>

              {/* Tenant */}
              <PermissionGuard role="super_admin">
                <div>
                  <label htmlFor="tenantId" className="block text-sm font-medium text-gray-700 mb-1">
                    <Building2 className="w-4 h-4 inline mr-1" />
                    Tenant
                  </label>
                  <select
                    id="tenantId"
                    value={formData.tenantId}
                    onChange={(e) => setFormData(prev => ({ ...prev, tenantId: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Selecione um tenant</option>
                    {(tenantsData as { tenants?: {id: number; name: string}[] })?.tenants?.map((tenant: {id: number; name: string}) => (
                      <option key={tenant.id} value={tenant.id}>{tenant.name}</option>
                    ))}
                  </select>
                </div>
              </PermissionGuard>

              {/* Operations */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Operações
                </label>
                <div className="space-y-2 max-h-48 overflow-y-auto border border-gray-200 rounded-lg p-3">
                  {(operationsData as { operations?: {id: number; name: string; type: string}[] })?.operations?.map((operation: {id: number; name: string; type: string}) => (
                    <label key={operation.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={formData.operationIds.includes(operation.id.toString())}
                        onChange={() => handleOperationToggle(operation.id.toString())}
                        className="rounded border-gray-300"
                      />
                      <span className="text-sm text-gray-700">{operation.name}</span>
                      <span className="text-xs text-gray-400">({operation.type})</span>
                    </label>
                  ))}
                  {(!(operationsData as { operations?: unknown[] })?.operations || (operationsData as { operations?: {length: number} })?.operations?.length === 0) && (
                    <p className="text-sm text-gray-500">Nenhuma operação disponível</p>
                  )}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 mt-8 pt-6 border-t border-gray-200">
              <Link
                href="/admin/users"
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancelar
              </Link>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                <UserPlus className="w-4 h-4" />
                {isSubmitting ? 'Enviando...' : 'Enviar Convite'}
              </button>
            </div>
          </form>
        </div>
      </PermissionGuard>
    </AdminLayout>
  );
}
