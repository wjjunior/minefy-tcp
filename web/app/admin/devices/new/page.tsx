'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@apollo/client/react';
import { 
  ArrowLeft, 
  Cpu, 
  Save,
  AlertCircle
} from 'lucide-react';
import Link from 'next/link';
import { AdminLayout } from '../../components/AdminLayout';
import { PermissionGuard } from '../../components/PermissionGuard';
import { CREATE_DEVICE } from '../../graphql/mutations';
import { Permission } from '../../types/rbac';

export default function CreateDevicePage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    imei: '',
    serialNumber: '',
    model: '',
    manufacturer: '',
    firmwareVersion: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [createDevice] = useMutation(CREATE_DEVICE);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!formData.imei.trim()) {
      newErrors.imei = 'IMEI é obrigatório';
    } else if (!/^\d{15}$/.test(formData.imei.replace(/[^\d]/g, ''))) {
      newErrors.imei = 'IMEI deve ter 15 dígitos';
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
        imei: formData.imei.replace(/[^\d]/g, ''),
      };

      if (formData.serialNumber) input.serialNumber = formData.serialNumber;
      if (formData.model) input.model = formData.model;
      if (formData.manufacturer) input.manufacturer = formData.manufacturer;
      if (formData.firmwareVersion) input.firmwareVersion = formData.firmwareVersion;

      await createDevice({ variables: { input } });
      router.push('/admin/devices');
    } catch (error) {
      console.error('Error creating device:', error);
      setErrors({ submit: 'Erro ao criar dispositivo. Tente novamente.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatIMEI = (value: string) => {
    const digits = value.replace(/[^\d]/g, '');
    return digits.slice(0, 15);
  };

  return (
    <AdminLayout breadcrumbs={[
      { label: 'Dispositivos', href: '/admin/devices' },
      { label: 'Novo' }
    ]}>
      <PermissionGuard 
        permission={Permission.DEVICE_CREATE}
        fallback={
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800">Você não tem permissão para criar dispositivos.</p>
          </div>
        }
      >
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            <Link 
              href="/admin/devices"
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Novo Dispositivo</h1>
              <p className="text-gray-500">Cadastre um novo dispositivo GPS</p>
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
              {/* IMEI */}
              <div>
                <label htmlFor="imei" className="block text-sm font-medium text-gray-700 mb-1">
                  IMEI <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="imei"
                  value={formData.imei}
                  onChange={(e) => {
                    setFormData(prev => ({ ...prev, imei: formatIMEI(e.target.value) }));
                    if (errors.imei) setErrors(prev => ({ ...prev, imei: '' }));
                  }}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono ${
                    errors.imei ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="351234567890123"
                  maxLength={15}
                />
                <div className="flex justify-between mt-1">
                  {errors.imei ? (
                    <p className="text-sm text-red-600">{errors.imei}</p>
                  ) : (
                    <p className="text-xs text-gray-500">15 dígitos numéricos</p>
                  )}
                  <p className="text-xs text-gray-400">{formData.imei.length}/15</p>
                </div>
              </div>

              {/* Serial Number */}
              <div>
                <label htmlFor="serialNumber" className="block text-sm font-medium text-gray-700 mb-1">
                  Número de Série
                </label>
                <input
                  type="text"
                  id="serialNumber"
                  value={formData.serialNumber}
                  onChange={(e) => setFormData(prev => ({ ...prev, serialNumber: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Ex: SN123456789"
                />
              </div>

              {/* Manufacturer and Model */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="manufacturer" className="block text-sm font-medium text-gray-700 mb-1">
                    Fabricante
                  </label>
                  <input
                    type="text"
                    id="manufacturer"
                    value={formData.manufacturer}
                    onChange={(e) => setFormData(prev => ({ ...prev, manufacturer: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Ex: Queclink"
                  />
                </div>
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
                    placeholder="Ex: GV300"
                  />
                </div>
              </div>

              {/* Firmware Version */}
              <div>
                <label htmlFor="firmwareVersion" className="block text-sm font-medium text-gray-700 mb-1">
                  Versão do Firmware
                </label>
                <input
                  type="text"
                  id="firmwareVersion"
                  value={formData.firmwareVersion}
                  onChange={(e) => setFormData(prev => ({ ...prev, firmwareVersion: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Ex: 1.2.3"
                />
              </div>
            </div>

            {/* Info Box */}
            <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start gap-3">
                <Cpu className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-blue-900">Próximos passos</p>
                  <p className="text-sm text-blue-700 mt-1">
                    Após criar o dispositivo, você precisará ativá-lo e associá-lo a um tenant 
                    e veículo para começar a receber telemetria.
                  </p>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 mt-8 pt-6 border-t border-gray-200">
              <Link
                href="/admin/devices"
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
                {isSubmitting ? 'Criando...' : 'Criar Dispositivo'}
              </button>
            </div>
          </form>
        </div>
      </PermissionGuard>
    </AdminLayout>
  );
}
