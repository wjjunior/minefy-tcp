export enum AlertRuleType {
  SPEED = 'speed',
  GEOFENCE = 'geofence',
  OFFLINE = 'offline',
  BATTERY = 'battery',
  FUEL_DROP = 'fuel_drop',
  COOLANT = 'coolant',
  RPM = 'rpm',
}

export enum AlertVehicleScope {
  ALL = 'all',
  SPECIFIC = 'specific',
}

export enum AlertRuleStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

export interface AlertRule {
  id: string;
  operationId: string;
  type: AlertRuleType;
  params: Record<string, unknown>;
  vehicleScope: AlertVehicleScope;
  vehicleIds?: string[] | null;
  channels: string[];
  activeHours?: Record<string, unknown> | null;
  cooldownMin: number;
  status: AlertRuleStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AlertRulePagination {
  items: AlertRule[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface AlertRuleFilter {
  operationId?: string;
  type?: AlertRuleType;
  status?: AlertRuleStatus;
}

export interface SpeedParams {
  maxSpeed: number;
}

export interface OfflineParams {
  timeoutMinutes: number;
}

export interface BatteryParams {
  minVoltage: number;
}

export interface FuelDropParams {
  maxDropPercent: number;
  timeWindowMinutes: number;
}

export interface CoolantParams {
  maxTemp: number;
}

export interface RpmParams {
  maxRpm: number;
}

export interface GeofenceParams {
  geofenceId: string;
}

export type AlertRuleParams =
  | SpeedParams
  | OfflineParams
  | BatteryParams
  | FuelDropParams
  | CoolantParams
  | RpmParams
  | GeofenceParams;

export interface ActiveHours {
  enabled: boolean;
  startTime?: string;
  endTime?: string;
  timezone?: string;
}

export const ALERT_TYPE_CONFIG: Record<
  AlertRuleType,
  {
    label: string;
    description: string;
    icon: string;
    defaultParams: Record<string, number | string>;
  }
> = {
  [AlertRuleType.SPEED]: {
    label: 'Velocidade Excedida',
    description: 'Alerta quando o veículo ultrapassa a velocidade máxima configurada',
    icon: 'Gauge',
    defaultParams: { maxSpeed: 80 },
  },
  [AlertRuleType.OFFLINE]: {
    label: 'Veículo Offline',
    description: 'Alerta quando o veículo não envia dados por um período',
    icon: 'WifiOff',
    defaultParams: { timeoutMinutes: 30 },
  },
  [AlertRuleType.BATTERY]: {
    label: 'Bateria Baixa',
    description: 'Alerta quando a tensão da bateria está abaixo do limite',
    icon: 'BatteryWarning',
    defaultParams: { minVoltage: 11.5 },
  },
  [AlertRuleType.FUEL_DROP]: {
    label: 'Queda de Combustível',
    description: 'Alerta quando há queda abrupta no nível de combustível',
    icon: 'Fuel',
    defaultParams: { maxDropPercent: 10, timeWindowMinutes: 5 },
  },
  [AlertRuleType.COOLANT]: {
    label: 'Temperatura Alta',
    description: 'Alerta quando a temperatura do motor excede o limite',
    icon: 'Thermometer',
    defaultParams: { maxTemp: 100 },
  },
  [AlertRuleType.RPM]: {
    label: 'RPM Excessivo',
    description: 'Alerta quando as rotações do motor excedem o limite',
    icon: 'Gauge',
    defaultParams: { maxRpm: 4000 },
  },
  [AlertRuleType.GEOFENCE]: {
    label: 'Entrada/Saída de Geocerca',
    description: 'Alerta quando o veículo entra ou sai de uma área delimitada',
    icon: 'MapPin',
    defaultParams: { geofenceId: '' },
  },
};

export const CHANNELS_CONFIG = [
  { id: 'in-app', label: 'No aplicativo', description: 'Notificação dentro do dashboard' },
  { id: 'email', label: 'E-mail', description: 'Envio de e-mail para os responsáveis' },
  { id: 'webhook', label: 'Webhook', description: 'Chamada para URL configurada' },
] as const;

export type ChannelType = (typeof CHANNELS_CONFIG)[number]['id'];
