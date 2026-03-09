'use client';

import { AdminLayout } from './components/AdminLayout';
import { usePermissions } from './hooks/usePermissions';
import { useQuery } from '@apollo/client/react';
import { GET_ADMIN_DASHBOARD_STATS } from './graphql/queries';
import {
  Building2,
  Users,
  MapPin,
  Car,
  Cpu,
  TrendingUp,
  Loader2,
} from 'lucide-react';
import Link from 'next/link';

interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: React.ReactNode;
  href: string;
  trend?: string;
  trendUp?: boolean;
  loading?: boolean;
}

function StatCard({ title, value, description, icon, href, trend, trendUp, loading }: StatCardProps) {
  return (
    <Link
      href={href}
      className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition-shadow"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <h3 className="text-2xl font-bold text-gray-900 mt-1">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
            ) : (
              value
            )}
          </h3>
          {description && (
            <p className="text-sm text-gray-500 mt-1">{description}</p>
          )}
          {trend && (
            <div className={`flex items-center gap-1 mt-2 text-sm ${trendUp ? 'text-green-600' : 'text-red-600'}`}>
              <TrendingUp className={`w-4 h-4 ${!trendUp && 'rotate-180'}`} />
              {trend}
            </div>
          )}
        </div>
        <div className="p-3 bg-blue-50 rounded-lg">
          {icon}
        </div>
      </div>
    </Link>
  );
}

interface QuickActionProps {
  title: string;
  description: string;
  href: string;
  icon: React.ReactNode;
}

function QuickAction({ title, description, href, icon }: QuickActionProps) {
  return (
    <Link
      href={href}
      className="flex items-center gap-4 p-4 bg-white rounded-lg border border-gray-200 hover:border-blue-300 hover:shadow-sm transition-all"
    >
      <div className="p-3 bg-gray-50 rounded-lg">
        {icon}
      </div>
      <div className="flex-1">
        <h4 className="font-medium text-gray-900">{title}</h4>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
    </Link>
  );
}

export default function AdminDashboardPage() {
  const { isSuperAdmin, isOwner, isAdmin } = usePermissions();

  const { data, loading } = useQuery(GET_ADMIN_DASHBOARD_STATS, {
    fetchPolicy: 'cache-and-network',
  });

  const stats = (data as { adminDashboardStats?: {
    totalTenants: number;
    totalUsers: number;
    totalOperations: number;
    totalVehicles: number;
    totalDevices: number;
  } })?.adminDashboardStats;

  return (
    <AdminLayout>
      <div className="space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard Administrativo</h1>
          <p className="text-gray-500 mt-1">
            Visão geral do sistema e ações rápidas
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {isSuperAdmin() && (
            <StatCard
              title="Tenants"
              value={stats?.totalTenants ?? "\u2014"}
              description="Total de organizações"
              icon={<Building2 className="w-6 h-6 text-blue-600" />}
              href="/admin/tenants"
              loading={loading}
            />
          )}

          <StatCard
            title="Usuários"
            value={stats?.totalUsers ?? "\u2014"}
            description="Usuários cadastrados"
            icon={<Users className="w-6 h-6 text-blue-600" />}
            href="/admin/users"
            loading={loading}
          />

          <StatCard
            title="Operações"
            value={stats?.totalOperations ?? "\u2014"}
            description="Operações cadastradas"
            icon={<MapPin className="w-6 h-6 text-blue-600" />}
            href="/admin/operations"
            loading={loading}
          />

          <StatCard
            title="Veículos"
            value={stats?.totalVehicles ?? "\u2014"}
            description="Veículos monitorados"
            icon={<Car className="w-6 h-6 text-blue-600" />}
            href="/admin/vehicles"
            loading={loading}
          />

          <StatCard
            title="Dispositivos"
            value={stats?.totalDevices ?? "\u2014"}
            description="Dispositivos conectados"
            icon={<Cpu className="w-6 h-6 text-blue-600" />}
            href="/admin/devices"
            loading={loading}
          />
        </div>

        {/* Quick Actions */}
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Ações Rápidas</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {isSuperAdmin() && (
              <QuickAction
                title="Criar Tenant"
                description="Adicionar nova organização ao sistema"
                href="/admin/tenants/new"
                icon={<Building2 className="w-5 h-5 text-gray-600" />}
              />
            )}

            {(isSuperAdmin() || isOwner() || isAdmin()) && (
              <QuickAction
                title="Convidar Usuário"
                description="Enviar convite para novo usuário"
                href="/admin/users/invite"
                icon={<Users className="w-5 h-5 text-gray-600" />}
              />
            )}

            <QuickAction
              title="Nova Operação"
              description="Criar nova operação de rastreamento"
              href="/admin/operations/new"
              icon={<MapPin className="w-5 h-5 text-gray-600" />}
            />

            <QuickAction
              title="Adicionar Veículo"
              description="Cadastrar novo veículo na frota"
              href="/admin/vehicles/new"
              icon={<Car className="w-5 h-5 text-gray-600" />}
            />

            {(isSuperAdmin() || isOwner() || isAdmin()) && (
              <QuickAction
                title="Ativar Dispositivo"
                description="Ativar novo dispositivo GPS"
                href="/admin/devices/new"
                icon={<Cpu className="w-5 h-5 text-gray-600" />}
              />
            )}
          </div>
        </div>

        {/* Recent Activity — placeholder until real activity feed is implemented */}
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Atividade Recente</h2>
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
            <p className="text-sm text-gray-500">Nenhuma atividade recente</p>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
