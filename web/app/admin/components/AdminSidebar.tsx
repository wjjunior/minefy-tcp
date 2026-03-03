'use client';

import { ReactNode, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Building2, 
  Users, 
  MapPin, 
  Car, 
  Cpu,
  ChevronLeft,
  ChevronRight,
  Menu,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PermissionGuard } from './PermissionGuard';
import { Permission } from '../types/rbac';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  permission?: Permission;
  roles?: string[];
}

interface AdminSidebarProps {
  isCollapsed?: boolean;
  onToggle?: () => void;
}

const navItems: NavItem[] = [
  {
    href: '/admin',
    label: 'Dashboard',
    icon: <LayoutDashboard className="w-5 h-5" />,
  },
  {
    href: '/admin/tenants',
    label: 'Tenants',
    icon: <Building2 className="w-5 h-5" />,
    permission: Permission.TENANT_READ,
    roles: ['super_admin'],
  },
  {
    href: '/admin/users',
    label: 'Usuários',
    icon: <Users className="w-5 h-5" />,
    permission: Permission.USER_READ,
  },
  {
    href: '/admin/operations',
    label: 'Operações',
    icon: <MapPin className="w-5 h-5" />,
    permission: Permission.OPERATION_READ,
  },
  {
    href: '/admin/vehicles',
    label: 'Veículos',
    icon: <Car className="w-5 h-5" />,
    permission: Permission.VEHICLE_READ,
  },
  {
    href: '/admin/devices',
    label: 'Dispositivos',
    icon: <Cpu className="w-5 h-5" />,
    permission: Permission.DEVICE_READ,
  },
];

export function AdminSidebar({ isCollapsed = false, onToggle }: AdminSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === '/admin') {
      return pathname === '/admin';
    }
    return pathname.startsWith(href);
  };

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        onClick={() => setMobileOpen(!mobileOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-white rounded-lg shadow-md border border-gray-200"
      >
        {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/50 z-30"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:sticky top-0 left-0 h-screen bg-white border-r border-gray-200 z-40
          transition-all duration-300 ease-in-out
          ${isCollapsed ? 'w-16' : 'w-64'}
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Logo */}
        <div className="h-16 flex items-center px-4 border-b border-gray-200">
          <Link href="/admin" className="flex items-center gap-2 overflow-hidden">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <span className="text-white font-bold text-sm">M</span>
            </div>
            {!isCollapsed && (
              <span className="font-bold text-gray-800 whitespace-nowrap">Minefy Admin</span>
            )}
          </Link>
        </div>

        {/* Navigation */}
        <nav className="p-2 space-y-1 overflow-y-auto" style={{ height: 'calc(100vh - 8rem)' }}>
          {navItems.map((item) => {
            const active = isActive(item.href);
            const navContent = (
              <Link
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors
                  ${active 
                    ? 'bg-blue-50 text-blue-700' 
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }
                `}
                title={isCollapsed ? item.label : undefined}
              >
                <span className={active ? 'text-blue-600' : 'text-gray-400'}>
                  {item.icon}
                </span>
                {!isCollapsed && (
                  <span className="font-medium whitespace-nowrap">{item.label}</span>
                )}
              </Link>
            );

            // Se tem permissão específica
            if (item.permission) {
              return (
                <PermissionGuard 
                  key={item.href} 
                  permission={item.permission}
                  hideOnDeny
                >
                  {navContent}
                </PermissionGuard>
              );
            }

            // Se tem roles específicos
            if (item.roles) {
              return (
                <PermissionGuard 
                  key={item.href} 
                  roles={item.roles}
                  hideOnDeny
                >
                  {navContent}
                </PermissionGuard>
              );
            }

            return <div key={item.href}>{navContent}</div>;
          })}
        </nav>

        {/* Collapse Toggle (Desktop only) */}
        <div className="absolute bottom-0 left-0 right-0 p-2 border-t border-gray-200 hidden lg:block">
          <button
            onClick={onToggle}
            className="w-full flex items-center justify-center p-2 rounded-lg hover:bg-gray-100 transition-colors"
            title={isCollapsed ? 'Expandir menu' : 'Colapsar menu'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-5 h-5 text-gray-400" />
            ) : (
              <ChevronLeft className="w-5 h-5 text-gray-400" />
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
