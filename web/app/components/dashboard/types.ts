import { LucideIcon } from 'lucide-react';

export interface KPIData {
  online: number;
  offline: number;
  moving: number;
  alerts: number;
}

export interface AlertItem {
  id: string;
  type: string;
  vehicle: string;
  severity: 'info' | 'warning' | 'critical';
  timestamp: string;
  read: boolean;
  message?: string;
}

export interface ChartData {
  hour: string;
  speed: number;
}

export interface DistanceData {
  day: string;
  distance: number;
}

export interface StatusData {
  name: string;
  value: number;
  color: string;
}

export interface KPICardProps {
  title: string;
  value: number;
  icon: LucideIcon;
  trend?: number;
  trendLabel?: string;
  color: 'green' | 'gray' | 'blue' | 'red';
  loading?: boolean;
}

export interface TelemetryChartsProps {
  speedData: ChartData[];
  distanceData: DistanceData[];
  statusData: StatusData[];
  loading?: boolean;
}

export interface RecentAlertsProps {
  alerts: AlertItem[];
  loading?: boolean;
  onMarkAsRead?: (id: string) => void;
  onViewAll?: () => void;
}

export interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  currentPath?: string;
}
