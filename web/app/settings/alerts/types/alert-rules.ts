/**
 * Alert rule types aligned with backend GraphQL schema.
 * Enum values MUST be uppercase to match GraphQL enum values.
 */

export enum AlertRuleType {
  SPEED = 'SPEED',
  GEOFENCE = 'GEOFENCE',
  OFFLINE = 'OFFLINE',
  BATTERY = 'BATTERY',
  FUEL_DROP = 'FUEL_DROP',
  COOLANT = 'COOLANT',
  RPM = 'RPM',
}

export enum AlertVehicleScope {
  ALL = 'ALL',
  SPECIFIC = 'SPECIFIC',
}

export enum AlertRuleStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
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
    description: 'Alerta quando o veiculo ultrapassa a velocidade maxima configurada',
    icon: 'Gauge',
    defaultParams: { maxSpeed: 80 },
  },
  [AlertRuleType.OFFLINE]: {
    label: 'Veiculo Offline',
    description: 'Alerta quando o veiculo nao envia dados por um periodo',
    icon: 'WifiOff',
    defaultParams: { timeoutMinutes: 30 },
  },
  [AlertRuleType.BATTERY]: {
    label: 'Bateria Baixa',
    description: 'Alerta quando a tensao da bateria esta abaixo do limite',
    icon: 'BatteryWarning',
    defaultParams: { minVoltage: 11.5 },
  },
  [AlertRuleType.FUEL_DROP]: {
    label: 'Queda de Combustivel',
    description: 'Alerta quando ha queda abrupta no nivel de combustivel',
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
    description: 'Alerta quando as rotacoes do motor excedem o limite',
    icon: 'Gauge',
    defaultParams: { maxRpm: 4000 },
  },
  [AlertRuleType.GEOFENCE]: {
    label: 'Entrada/Saida de Geocerca',
    description: 'Alerta quando o veiculo entra ou sai de uma area delimitada',
    icon: 'MapPin',
    defaultParams: { geofenceId: '' },
  },
};

export const CHANNELS_CONFIG = [
  { id: 'in-app', label: 'No aplicativo', description: 'Notificacao dentro do dashboard' },
  { id: 'email', label: 'E-mail', description: 'Envio de e-mail para os responsaveis' },
  { id: 'webhook', label: 'Webhook', description: 'Chamada para URL configurada' },
] as const;

export type ChannelType = (typeof CHANNELS_CONFIG)[number]['id'];
