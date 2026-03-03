'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@apollo/client/react';
import { 
  ArrowLeft, 
  Building2, 
  Save,
  AlertCircle
} from 'lucide-react';
import Link from 'next/link';
import { AdminLayout } from '../../components/AdminLayout';
import { PermissionGuard } from '../../components/PermissionGuard';
import { CREATE_TENANT } from '../../graphql/mutations';
import { Permission } from '../../types/rbac';

export default function CreateTenantPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    document: '',
    settings: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [createTenant] = useMutation(CREATE_TENANT);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!formData.name.trim()) {
      newErrors.name = 'Nome é obrigatório';
    }
    
    if (!formData.slug.trim()) {
      newErrors.slug = 'Slug é obrigatório';
    } else if (!/^[a-z0-9-]+$/.test(formData.slug)) {
      newErrors.slug = 'Slug deve conter apenas letras minúsculas, números e hífens';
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
        slug: formData.slug,
      };

      if (formData.document) input.document = formData.document;
      if (formData.settings) {
        try {
          input.settings = JSON.parse(formData.settings);
        } catch {
          setErrors({ settings: 'JSON inválido' });
          setIsSubmitting(false);
          return;
        }
      }

      await createTenant({ variables: { input } });
      router.push('/admin/tenants');
    } catch (error) {
      console.error('Error creating tenant:', error);
      setErrors({ submit: 'Erro ao criar tenant. Tente novamente.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  };

  return (
    <AdminLayout breadcrumbs={[
      { label: 'Tenants', href: '/admin/tenants' },
      { label: 'Novo' }
    ]}>
      <PermissionGuard 
        permission={Permission.TENANT_CREATE}
        fallback={
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800">Você não tem permissão para criar tenants.</p>
          </div>
        }
      >
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            <Link 
              href="/admin/tenants"
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Novo Tenant</h1>
              <p className="text-gray-500">Crie uma nova organização no sistema</p>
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
                    const name = e.target.value;
                    setFormData(prev => ({ 
                      ...prev, 
                      name,
                      slug: prev.slug || generateSlug(name)
                    }));
                    if (errors.name) setErrors(prev => ({ ...prev, name: '' }));
                  }}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.name ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="Ex: Mineração XYZ"
                />
                {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
              </div>

              {/* Slug */}
              <div>
                <label htmlFor="slug" className="block text-sm font-medium text-gray-700 mb-1">
                  Slug <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="slug"
                  value={formData.slug}
                  onChange={(e) => {
                    setFormData(prev => ({ ...prev, slug: e.target.value }));
                    if (errors.slug) setErrors(prev => ({ ...prev, slug: '' }));
                  }}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono ${
                    errors.slug ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="Ex: mineracao-xyz"
                />
                {errors.slug && <p className="mt-1 text-sm text-red-600">{errors.slug}</p>}
                <p className="mt-1 text-xs text-gray-500">
                  Identificador único usado nas URLs. Use apenas letras minúsculas, números e hífens.
                </p>
              </div>

              {/* Document */}
              <div>
                <label htmlFor="document" className="block text-sm font-medium text-gray-700 mb-1">
                  Documento (CNPJ)
                </label>
                <input
                  type="text"
                  id="document"
                  value={formData.document}
                  onChange={(e) => setFormData(prev => ({ ...prev, document: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Ex: 12.345.678/0001-90"
                />
              </div>

              {/* Settings */}
              <div>
                <label htmlFor="settings" className="block text-sm font-medium text-gray-700 mb-1">
                  Configurações (JSON)
                </label>
                <textarea
                  id="settings"
                  value={formData.settings}
                  onChange={(e) => setFormData(prev => ({ ...prev, settings: e.target.value }))}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm ${
                    errors.settings ? 'border-red-300' : 'border-gray-300'
                  }`}
                  rows={6}
                  placeholder={`{\n  "theme": "light",\n  "language": "pt-BR"\n}`}
                />
                {errors.settings && <p className="mt-1 text-sm text-red-600">{errors.settings}</p>}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 mt-8 pt-6 border-t border-gray-200">
              <Link
                href="/admin/tenants"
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
                {isSubmitting ? 'Criando...' : 'Criar Tenant'}
              </button>
            </div>
          </form>
        </div>
      </PermissionGuard>
    </AdminLayout>
  );
}
