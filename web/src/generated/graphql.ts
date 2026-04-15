export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = {
  [K in keyof T]: T[K];
};
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & {
  [SubKey in K]?: Maybe<T[SubKey]>;
};
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & {
  [SubKey in K]: Maybe<T[SubKey]>;
};
export type MakeEmpty<
  T extends { [key: string]: unknown },
  K extends keyof T,
> = { [_ in K]?: never };
export type Incremental<T> =
  | T
  | {
      [P in keyof T]?: P extends " $fragmentName" | "__typename" ? T[P] : never;
    };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string };
  String: { input: string; output: string };
  Boolean: { input: boolean; output: boolean };
  Int: { input: number; output: number };
  Float: { input: number; output: number };
  /** A date-time string at UTC, such as 2019-12-03T09:54:33Z, compliant with the date-time format. */
  DateTime: { input: string; output: string };
  /** Arbitrary JSON value */
  JSON: { input: Record<string, unknown>; output: Record<string, unknown> };
};

export type AcknowledgeAlertEventInput = {
  id: Scalars["ID"]["input"];
  note?: InputMaybe<Scalars["String"]["input"]>;
};

export type ActiveHours = {
  __typename?: "ActiveHours";
  days: Maybe<Array<Scalars["String"]["output"]>>;
  endTime: Maybe<Scalars["String"]["output"]>;
  startTime: Maybe<Scalars["String"]["output"]>;
};

export type ActiveHoursInput = {
  days?: InputMaybe<Array<Scalars["String"]["input"]>>;
  endTime?: InputMaybe<Scalars["String"]["input"]>;
  startTime?: InputMaybe<Scalars["String"]["input"]>;
};

export type AdminActivateDeviceInput = {
  deviceId: Scalars["ID"]["input"];
  vehicleId: Scalars["ID"]["input"];
};

export type AdminAssignDeviceToVehicleInput = {
  deviceId: Scalars["ID"]["input"];
  vehicleId?: InputMaybe<Scalars["ID"]["input"]>;
};

export type AdminAssignTenantToOperationInput = {
  operationId: Scalars["ID"]["input"];
  tenantId: Scalars["ID"]["input"];
};

export type AdminBulkVehicleOperationInput = {
  newStatus: AdminVehicleStatusInput;
  vehicleIds: Array<Scalars["ID"]["input"]>;
};

export type AdminCreateDeviceInput = {
  fwVersion?: InputMaybe<Scalars["Int"]["input"]>;
  hasCan?: InputMaybe<Scalars["Boolean"]["input"]>;
  hwVersion?: InputMaybe<Scalars["Int"]["input"]>;
  imei: Scalars["String"]["input"];
  tenantId?: InputMaybe<Scalars["ID"]["input"]>;
};

export type AdminCreateOperationInput = {
  address?: InputMaybe<Scalars["String"]["input"]>;
  area?: InputMaybe<Scalars["String"]["input"]>;
  centerPoint?: InputMaybe<Scalars["String"]["input"]>;
  name: Scalars["String"]["input"];
  settings?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<AdminOperationStatusInput>;
  tenantId: Scalars["ID"]["input"];
  timezone: Scalars["String"]["input"];
  type: Scalars["String"]["input"];
};

export type AdminCreateTenantInput = {
  cnpj?: InputMaybe<Scalars["String"]["input"]>;
  email?: InputMaybe<Scalars["String"]["input"]>;
  logo?: InputMaybe<Scalars["String"]["input"]>;
  name: Scalars["String"]["input"];
  phone?: InputMaybe<Scalars["String"]["input"]>;
  settings?: InputMaybe<Scalars["String"]["input"]>;
};

export type AdminCreateUserInput = {
  avatar?: InputMaybe<Scalars["String"]["input"]>;
  email: Scalars["String"]["input"];
  name: Scalars["String"]["input"];
  password: Scalars["String"]["input"];
  phone?: InputMaybe<Scalars["String"]["input"]>;
  role: AdminUserRoleInput;
  tenantId?: InputMaybe<Scalars["ID"]["input"]>;
};

export type AdminCreateVehicleInput = {
  chassis?: InputMaybe<Scalars["String"]["input"]>;
  color?: InputMaybe<Scalars["String"]["input"]>;
  model?: InputMaybe<Scalars["String"]["input"]>;
  operationId: Scalars["ID"]["input"];
  plate: Scalars["String"]["input"];
  status?: InputMaybe<AdminVehicleStatusInput>;
  type?: InputMaybe<Scalars["String"]["input"]>;
  year?: InputMaybe<Scalars["Int"]["input"]>;
};

export type AdminDashboardStats = {
  __typename?: "AdminDashboardStats";
  totalDevices: Scalars["Int"]["output"];
  totalOperations: Scalars["Int"]["output"];
  totalTenants: Scalars["Int"]["output"];
  totalUsers: Scalars["Int"]["output"];
  totalVehicles: Scalars["Int"]["output"];
};

export type AdminDevice = {
  __typename?: "AdminDevice";
  createdAt: Scalars["DateTime"]["output"];
  firstSeen: Maybe<Scalars["DateTime"]["output"]>;
  fwVersion: Maybe<Scalars["Int"]["output"]>;
  hasCan: Scalars["Boolean"]["output"];
  hwVersion: Maybe<Scalars["Int"]["output"]>;
  id: Scalars["ID"]["output"];
  imei: Scalars["String"]["output"];
  isActive: Scalars["Boolean"]["output"];
  lastSeen: Maybe<Scalars["DateTime"]["output"]>;
  registrationStatus: Scalars["String"]["output"];
  tenantId: Maybe<Scalars["ID"]["output"]>;
  updatedAt: Scalars["DateTime"]["output"];
};

export type AdminDeviceConnection = {
  __typename?: "AdminDeviceConnection";
  edges: Array<AdminDeviceEdge>;
  pageInfo: AdminPageInfo;
};

export type AdminDeviceEdge = {
  __typename?: "AdminDeviceEdge";
  cursor: Scalars["String"]["output"];
  node: AdminDevice;
};

export type AdminDeviceFilterInput = {
  imei?: InputMaybe<Scalars["String"]["input"]>;
  isActive?: InputMaybe<Scalars["Boolean"]["input"]>;
  registrationStatus?: InputMaybe<AdminDeviceStatusInput>;
  search?: InputMaybe<Scalars["String"]["input"]>;
  tenantId?: InputMaybe<Scalars["ID"]["input"]>;
};

export enum AdminDeviceStatusInput {
  ACTIVE = "ACTIVE",
  DECOMMISSIONED = "DECOMMISSIONED",
  PENDING = "PENDING",
  SUSPENDED = "SUSPENDED",
}

export type AdminOperation = {
  __typename?: "AdminOperation";
  address: Maybe<Scalars["String"]["output"]>;
  createdAt: Scalars["DateTime"]["output"];
  id: Scalars["ID"]["output"];
  name: Scalars["String"]["output"];
  status: Scalars["String"]["output"];
  tenant: Maybe<AdminOperationTenant>;
  tenantId: Scalars["ID"]["output"];
  timezone: Scalars["String"]["output"];
  type: Scalars["String"]["output"];
  updatedAt: Scalars["DateTime"]["output"];
};

export type AdminOperationConnection = {
  __typename?: "AdminOperationConnection";
  edges: Array<AdminOperationEdge>;
  pageInfo: AdminPageInfo;
};

export type AdminOperationEdge = {
  __typename?: "AdminOperationEdge";
  cursor: Scalars["String"]["output"];
  node: AdminOperation;
};

export type AdminOperationFilterInput = {
  search?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<AdminOperationStatusInput>;
  tenantId?: InputMaybe<Scalars["ID"]["input"]>;
};

export enum AdminOperationStatusInput {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
}

export type AdminOperationTenant = {
  __typename?: "AdminOperationTenant";
  id: Scalars["ID"]["output"];
  name: Scalars["String"]["output"];
};

export type AdminPageInfo = {
  __typename?: "AdminPageInfo";
  endCursor: Maybe<Scalars["String"]["output"]>;
  hasNextPage: Scalars["Boolean"]["output"];
  hasPreviousPage: Scalars["Boolean"]["output"];
  startCursor: Maybe<Scalars["String"]["output"]>;
  totalCount: Scalars["Int"]["output"];
};

export type AdminPaginationInput = {
  limit?: Scalars["Int"]["input"];
  page?: Scalars["Int"]["input"];
};

export type AdminResetPasswordInput = {
  newPassword: Scalars["String"]["input"];
  sendEmail?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type AdminTenant = {
  __typename?: "AdminTenant";
  cnpj: Maybe<Scalars["String"]["output"]>;
  createdAt: Scalars["DateTime"]["output"];
  email: Maybe<Scalars["String"]["output"]>;
  id: Scalars["ID"]["output"];
  logo: Maybe<Scalars["String"]["output"]>;
  name: Scalars["String"]["output"];
  phone: Maybe<Scalars["String"]["output"]>;
  status: Scalars["String"]["output"];
  updatedAt: Scalars["DateTime"]["output"];
};

export type AdminTenantFilterInput = {
  search?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<AdminTenantStatusInput>;
};

export enum AdminTenantStatusInput {
  ACTIVE = "ACTIVE",
  CANCELLED = "CANCELLED",
  SUSPENDED = "SUSPENDED",
}

export type AdminTransferVehicleInput = {
  targetOperationId: Scalars["ID"]["input"];
  vehicleId: Scalars["ID"]["input"];
};

export type AdminUpdateDeviceInput = {
  fwVersion?: InputMaybe<Scalars["Int"]["input"]>;
  hasCan?: InputMaybe<Scalars["Boolean"]["input"]>;
  hwVersion?: InputMaybe<Scalars["Int"]["input"]>;
  isActive?: InputMaybe<Scalars["Boolean"]["input"]>;
  registrationStatus?: InputMaybe<AdminDeviceStatusInput>;
  tenantId?: InputMaybe<Scalars["ID"]["input"]>;
};

export type AdminUpdateOperationInput = {
  address?: InputMaybe<Scalars["String"]["input"]>;
  area?: InputMaybe<Scalars["String"]["input"]>;
  centerPoint?: InputMaybe<Scalars["String"]["input"]>;
  name?: InputMaybe<Scalars["String"]["input"]>;
  settings?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<AdminOperationStatusInput>;
  timezone?: InputMaybe<Scalars["String"]["input"]>;
  type?: InputMaybe<Scalars["String"]["input"]>;
};

export type AdminUpdateTenantInput = {
  email?: InputMaybe<Scalars["String"]["input"]>;
  logo?: InputMaybe<Scalars["String"]["input"]>;
  name?: InputMaybe<Scalars["String"]["input"]>;
  phone?: InputMaybe<Scalars["String"]["input"]>;
  settings?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<AdminTenantStatusInput>;
};

export type AdminUpdateUserInput = {
  avatar?: InputMaybe<Scalars["String"]["input"]>;
  email?: InputMaybe<Scalars["String"]["input"]>;
  name?: InputMaybe<Scalars["String"]["input"]>;
  phone?: InputMaybe<Scalars["String"]["input"]>;
  role?: InputMaybe<AdminUserRoleInput>;
  status?: InputMaybe<AdminUserStatusInput>;
  tenantId?: InputMaybe<Scalars["ID"]["input"]>;
};

export type AdminUpdateVehicleInput = {
  chassis?: InputMaybe<Scalars["String"]["input"]>;
  color?: InputMaybe<Scalars["String"]["input"]>;
  model?: InputMaybe<Scalars["String"]["input"]>;
  operationId?: InputMaybe<Scalars["ID"]["input"]>;
  plate?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<AdminVehicleStatusInput>;
  type?: InputMaybe<Scalars["String"]["input"]>;
  year?: InputMaybe<Scalars["Int"]["input"]>;
};

export type AdminUser = {
  __typename?: "AdminUser";
  avatar: Maybe<Scalars["String"]["output"]>;
  createdAt: Scalars["DateTime"]["output"];
  email: Scalars["String"]["output"];
  id: Scalars["ID"]["output"];
  lastLogin: Maybe<Scalars["DateTime"]["output"]>;
  name: Scalars["String"]["output"];
  phone: Maybe<Scalars["String"]["output"]>;
  role: AdminUserRoleInput;
  status: AdminUserStatusInput;
  tenantId: Maybe<Scalars["ID"]["output"]>;
  updatedAt: Scalars["DateTime"]["output"];
};

export type AdminUserConnection = {
  __typename?: "AdminUserConnection";
  edges: Array<AdminUserEdge>;
  pageInfo: AdminPageInfo;
};

export type AdminUserEdge = {
  __typename?: "AdminUserEdge";
  cursor: Scalars["String"]["output"];
  node: AdminUser;
};

export type AdminUserFilterInput = {
  role?: InputMaybe<AdminUserRoleInput>;
  search?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<AdminUserStatusInput>;
  tenantId?: InputMaybe<Scalars["ID"]["input"]>;
};

export enum AdminUserRoleInput {
  ADMIN = "ADMIN",
  OPERATOR = "OPERATOR",
  OWNER = "OWNER",
  SUPER_ADMIN = "SUPER_ADMIN",
  VIEWER = "VIEWER",
}

export enum AdminUserStatusInput {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
  INVITED = "INVITED",
}

export type AdminVehicle = {
  __typename?: "AdminVehicle";
  chassis: Maybe<Scalars["String"]["output"]>;
  color: Maybe<Scalars["String"]["output"]>;
  createdAt: Scalars["DateTime"]["output"];
  currentDeviceId: Maybe<Scalars["ID"]["output"]>;
  id: Scalars["ID"]["output"];
  model: Maybe<Scalars["String"]["output"]>;
  operationId: Scalars["ID"]["output"];
  plate: Scalars["String"]["output"];
  status: Scalars["String"]["output"];
  type: Scalars["String"]["output"];
  updatedAt: Scalars["DateTime"]["output"];
  year: Maybe<Scalars["Int"]["output"]>;
};

export type AdminVehicleConnection = {
  __typename?: "AdminVehicleConnection";
  edges: Array<AdminVehicleEdge>;
  pageInfo: AdminPageInfo;
};

export type AdminVehicleEdge = {
  __typename?: "AdminVehicleEdge";
  cursor: Scalars["String"]["output"];
  node: AdminVehicle;
};

export type AdminVehicleFilterInput = {
  model?: InputMaybe<Scalars["String"]["input"]>;
  operationId?: InputMaybe<Scalars["ID"]["input"]>;
  plate?: InputMaybe<Scalars["String"]["input"]>;
  search?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<AdminVehicleStatusInput>;
  tenantId?: InputMaybe<Scalars["ID"]["input"]>;
  type?: InputMaybe<Scalars["String"]["input"]>;
};

export enum AdminVehicleStatusInput {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
  MAINTENANCE = "MAINTENANCE",
}

export type AlertEvent = {
  __typename?: "AlertEvent";
  alertRuleId: Scalars["ID"]["output"];
  createdAt: Scalars["DateTime"]["output"];
  deviceId: Scalars["ID"]["output"];
  id: Scalars["ID"]["output"];
  notes: Maybe<Scalars["String"]["output"]>;
  position: Scalars["JSON"]["output"];
  resolvedAt: Maybe<Scalars["DateTime"]["output"]>;
  resolvedBy: Maybe<Scalars["ID"]["output"]>;
  status: AlertEventStatus;
  triggerValue: Scalars["String"]["output"];
  triggeredAt: Scalars["DateTime"]["output"];
  updatedAt: Scalars["DateTime"]["output"];
  vehicleId: Scalars["ID"]["output"];
};

export type AlertEventFilter = {
  alertRuleId?: InputMaybe<Scalars["ID"]["input"]>;
  fromDate?: InputMaybe<Scalars["DateTime"]["input"]>;
  operationId?: InputMaybe<Scalars["ID"]["input"]>;
  status?: InputMaybe<AlertEventStatus>;
  toDate?: InputMaybe<Scalars["DateTime"]["input"]>;
  vehicleId?: InputMaybe<Scalars["ID"]["input"]>;
};

export type AlertEventPagination = {
  __typename?: "AlertEventPagination";
  hasMore: Scalars["Boolean"]["output"];
  items: Array<AlertEvent>;
  limit: Scalars["Int"]["output"];
  page: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export type AlertEventPaginationInput = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  page?: InputMaybe<Scalars["Int"]["input"]>;
};

/** Status do evento de alerta */
export enum AlertEventStatus {
  ACKNOWLEDGED = "ACKNOWLEDGED",
  NEW = "NEW",
  RESOLVED = "RESOLVED",
  SEEN = "SEEN",
}

export type AlertRule = {
  __typename?: "AlertRule";
  activeHours: Maybe<Scalars["JSON"]["output"]>;
  channels: Array<Scalars["String"]["output"]>;
  cooldownMin: Scalars["Int"]["output"];
  createdAt: Scalars["DateTime"]["output"];
  id: Scalars["ID"]["output"];
  operationId: Scalars["ID"]["output"];
  params: Scalars["JSON"]["output"];
  status: AlertRuleStatus;
  type: AlertRuleType;
  updatedAt: Scalars["DateTime"]["output"];
  vehicleIds: Maybe<Array<Scalars["Int"]["output"]>>;
  vehicleScope: AlertVehicleScope;
};

export type AlertRuleFilter = {
  operationId?: InputMaybe<Scalars["ID"]["input"]>;
  status?: InputMaybe<AlertRuleStatus>;
  type?: InputMaybe<AlertRuleType>;
};

export type AlertRulePagination = {
  __typename?: "AlertRulePagination";
  hasMore: Scalars["Boolean"]["output"];
  items: Array<AlertRule>;
  limit: Scalars["Int"]["output"];
  page: Scalars["Int"]["output"];
  total: Scalars["Int"]["output"];
};

export type AlertRulePaginationInput = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  page?: InputMaybe<Scalars["Int"]["input"]>;
};

/** Status da regra de alerta */
export enum AlertRuleStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
}

/** Tipo de regra de alerta */
export enum AlertRuleType {
  BATTERY = "BATTERY",
  COOLANT = "COOLANT",
  FUEL_DROP = "FUEL_DROP",
  GEOFENCE = "GEOFENCE",
  OFFLINE = "OFFLINE",
  RPM = "RPM",
  SPEED = "SPEED",
}

export type AlertStats = {
  __typename?: "AlertStats";
  /** Alertas por severidade: Crítica */
  criticalCount: Scalars["Int"]["output"];
  /** Alertas por severidade: Alta */
  highCount: Scalars["Int"]["output"];
  /** Alertas por severidade: Baixa */
  lowCount: Scalars["Int"]["output"];
  /** Alertas por severidade: Média */
  mediumCount: Scalars["Int"]["output"];
  /** Alertas pendentes */
  pendingCount: Scalars["Int"]["output"];
  /** Alertas resolvidos */
  resolvedCount: Scalars["Int"]["output"];
  /** Total de alertas no período */
  totalAlerts: Scalars["Int"]["output"];
};

export type AlertStatusCount = {
  __typename?: "AlertStatusCount";
  acknowledged: Scalars["Int"]["output"];
  new: Scalars["Int"]["output"];
  resolved: Scalars["Int"]["output"];
  seen: Scalars["Int"]["output"];
};

/** Escopo de veículos afetados pela regra */
export enum AlertVehicleScope {
  ALL = "ALL",
  SPECIFIC = "SPECIFIC",
}

export type AssignDeviceToVehicleInput = {
  deviceId: Scalars["ID"]["input"];
  vehicleId: Scalars["ID"]["input"];
};

export type AssignOperationsToUserInput = {
  operationIds: Array<Scalars["ID"]["input"]>;
  userId: Scalars["ID"]["input"];
};

export type AuthPayload = {
  __typename?: "AuthPayload";
  accessToken: Scalars["String"]["output"];
  expiresIn: Scalars["Float"]["output"];
  refreshToken: Scalars["String"]["output"];
  user: User;
};

export type BoundingBoxInput = {
  maxLat: Scalars["Float"]["input"];
  maxLng: Scalars["Float"]["input"];
  minLat: Scalars["Float"]["input"];
  minLng: Scalars["Float"]["input"];
};

export type BulkAcknowledgeAlertEventsInput = {
  ids: Array<Scalars["ID"]["input"]>;
  note?: InputMaybe<Scalars["String"]["input"]>;
};

export type BulkOperationResult = {
  __typename?: "BulkOperationResult";
  errors: Array<Scalars["String"]["output"]>;
  processedCount: Scalars["Int"]["output"];
  success: Scalars["Boolean"]["output"];
  successCount: Scalars["Int"]["output"];
};

export type ChartDataPoint = {
  __typename?: "ChartDataPoint";
  /** Label ou categoria */
  label: Maybe<Scalars["String"]["output"]>;
  /** Data/hora do ponto */
  timestamp: Scalars["DateTime"]["output"];
  /** Valor */
  value: Scalars["Float"]["output"];
};

export type ChartSeries = {
  __typename?: "ChartSeries";
  /** Dados da série */
  data: Array<ChartDataPoint>;
  /** Nome da série */
  name: Scalars["String"]["output"];
};

export type Contract = {
  __typename?: "Contract";
  endDate: Maybe<Scalars["String"]["output"]>;
  id: Scalars["ID"]["output"];
  maxDevices: Scalars["Float"]["output"];
  startDate: Scalars["String"]["output"];
  status: Scalars["String"]["output"];
};

export type CreateAlertRuleInput = {
  activeHours?: InputMaybe<Scalars["JSON"]["input"]>;
  channels: Array<Scalars["String"]["input"]>;
  cooldownMin?: Scalars["Int"]["input"];
  operationId: Scalars["ID"]["input"];
  params: Scalars["JSON"]["input"];
  status?: AlertRuleStatus;
  type: AlertRuleType;
  vehicleIds?: InputMaybe<Array<Scalars["Int"]["input"]>>;
  vehicleScope?: AlertVehicleScope;
};

export type CreateDeviceInput = {
  deviceId?: InputMaybe<Scalars["Float"]["input"]>;
  firstSeen?: InputMaybe<Scalars["DateTime"]["input"]>;
  fwVersion?: InputMaybe<Scalars["Float"]["input"]>;
  hwVersion?: InputMaybe<Scalars["Float"]["input"]>;
  imei: Scalars["String"]["input"];
  isActive?: InputMaybe<Scalars["Boolean"]["input"]>;
  lastSeen?: InputMaybe<Scalars["DateTime"]["input"]>;
  registrationStatus?: InputMaybe<DeviceRegistrationStatus>;
};

export type CreateEmailTemplateInput = {
  htmlContent: Scalars["String"]["input"];
  name: Scalars["String"]["input"];
  operationId: Scalars["Int"]["input"];
  status?: InputMaybe<EmailTemplateStatus>;
  subject: Scalars["String"]["input"];
  textContent?: InputMaybe<Scalars["String"]["input"]>;
};

export type CreateGeofenceInput = {
  activeHours?: InputMaybe<ActiveHoursInput>;
  color?: Scalars["String"]["input"];
  geometry: GeoJSONGeometryInput;
  name: Scalars["String"]["input"];
  operationId: Scalars["ID"]["input"];
  status?: GeofenceStatusInput;
  triggerOn?: GeofenceTriggerOnInput;
  type: GeofenceTypeInput;
  vehicleIds?: InputMaybe<Array<Scalars["ID"]["input"]>>;
};

export type CreateOperationInput = {
  address?: InputMaybe<Scalars["String"]["input"]>;
  area?: InputMaybe<GeoJSONPolygonInput>;
  centerPoint?: InputMaybe<GeoJSONPointInput>;
  contractId?: InputMaybe<Scalars["ID"]["input"]>;
  name: Scalars["String"]["input"];
  settings?: InputMaybe<OperationSettingsInput>;
  status?: OperationStatusInput;
  timezone: Scalars["String"]["input"];
  type: OperationTypeInput;
};

export type CreateTenantInput = {
  cnpj?: InputMaybe<Scalars["String"]["input"]>;
  email?: InputMaybe<Scalars["String"]["input"]>;
  logo?: InputMaybe<Scalars["String"]["input"]>;
  name: Scalars["String"]["input"];
  phone?: InputMaybe<Scalars["String"]["input"]>;
  settings?: InputMaybe<TenantSettingsInput>;
};

export type CreateVehicleInput = {
  chassis?: InputMaybe<Scalars["String"]["input"]>;
  color?: InputMaybe<Scalars["String"]["input"]>;
  currentDeviceId?: InputMaybe<Scalars["ID"]["input"]>;
  model?: InputMaybe<Scalars["String"]["input"]>;
  operationId: Scalars["ID"]["input"];
  plate: Scalars["String"]["input"];
  status?: InputMaybe<VehicleStatus>;
  type?: InputMaybe<VehicleType>;
  year?: InputMaybe<Scalars["Int"]["input"]>;
};

export type CreateWebhookInput = {
  events?: InputMaybe<Array<Scalars["String"]["input"]>>;
  operationId: Scalars["Int"]["input"];
  retryCount?: InputMaybe<Scalars["Int"]["input"]>;
  status?: InputMaybe<WebhookStatus>;
  url: Scalars["String"]["input"];
};

export type DashboardFilterInput = {
  /** Data de fim do período */
  dataFim?: InputMaybe<Scalars["DateTime"]["input"]>;
  /** Data de início do período */
  dataInicio?: InputMaybe<Scalars["DateTime"]["input"]>;
  /** IDs das operações para filtrar */
  operationIds?: InputMaybe<Array<Scalars["ID"]["input"]>>;
};

export type DashboardStats = {
  __typename?: "DashboardStats";
  /** Estatísticas de alertas */
  alerts: AlertStats;
  /** Dados para gráficos (alertas por dia) */
  alertsByDay: Array<ChartSeries>;
  /** Estatísticas de dispositivos */
  devices: DeviceStatsAggregate;
  /** Estatísticas de geocercas */
  geofences: GeofenceStats;
  /** Dados para gráficos (km por dia) */
  kmByDay: Array<ChartSeries>;
  /** Timestamp da última atualização */
  lastUpdated: Scalars["DateTime"]["output"];
  /** Período das estatísticas */
  period: Scalars["String"]["output"];
  /** Estatísticas de telemetria */
  telemetry: TelemetryStats;
  /** Estatísticas de veículos */
  vehicles: VehicleStatsAggregate;
};

export type DashboardStatsUpdatedPayload = {
  __typename?: "DashboardStatsUpdatedPayload";
  /** ID da operação */
  operationId: Scalars["ID"]["output"];
  /** Estatísticas atualizadas */
  stats: DashboardStats;
  /** Timestamp da atualização */
  timestamp: Scalars["DateTime"]["output"];
};

export type Device = {
  __typename?: "Device";
  createdAt: Scalars["DateTime"]["output"];
  deviceId: Maybe<Scalars["Float"]["output"]>;
  firstSeen: Scalars["DateTime"]["output"];
  fwVersion: Maybe<Scalars["Float"]["output"]>;
  hwVersion: Maybe<Scalars["Float"]["output"]>;
  id: Scalars["ID"]["output"];
  imei: Scalars["String"]["output"];
  isActive: Scalars["Boolean"]["output"];
  lastSeen: Scalars["DateTime"]["output"];
  latestTelemetry: Maybe<DeviceTelemetry>;
  registrationStatus: DeviceRegistrationStatus;
  tenant: Maybe<DeviceTenant>;
  tenantId: Maybe<Scalars["Float"]["output"]>;
  updatedAt: Scalars["DateTime"]["output"];
  vehicle: Maybe<DeviceVehicle>;
};

export type DeviceFilter = {
  isActive?: InputMaybe<Scalars["Boolean"]["input"]>;
  registrationStatus?: InputMaybe<DeviceRegistrationStatus>;
  search?: InputMaybe<Scalars["String"]["input"]>;
};

/** Status de registro do dispositivo (pending, active, suspended, decommissioned) */
export enum DeviceRegistrationStatus {
  ACTIVE = "ACTIVE",
  DECOMMISSIONED = "DECOMMISSIONED",
  PENDING = "PENDING",
  SUSPENDED = "SUSPENDED",
}

export type DeviceStatsAggregate = {
  __typename?: "DeviceStatsAggregate";
  /** Dispositivos ativos */
  activeDevices: Scalars["Int"]["output"];
  /** Dispositivos offline */
  offlineDevices: Scalars["Int"]["output"];
  /** Dispositivos online */
  onlineDevices: Scalars["Int"]["output"];
  /** Dispositivos pendentes */
  pendingDevices: Scalars["Int"]["output"];
  /** Dispositivos suspensos */
  suspendedDevices: Scalars["Int"]["output"];
  /** Total de dispositivos */
  totalDevices: Scalars["Int"]["output"];
};

export type DeviceStatusCount = {
  __typename?: "DeviceStatusCount";
  active: Scalars["Int"]["output"];
  decommissioned: Scalars["Int"]["output"];
  pending: Scalars["Int"]["output"];
  suspended: Scalars["Int"]["output"];
};

export type DeviceTelemetry = {
  __typename?: "DeviceTelemetry";
  coolantTemp: Maybe<Scalars["Float"]["output"]>;
  cycleEndAt: Maybe<Scalars["DateTime"]["output"]>;
  cycleStartAt: Maybe<Scalars["DateTime"]["output"]>;
  deviceId: Scalars["Float"]["output"];
  direction: Maybe<Scalars["Float"]["output"]>;
  ecoAccel: Maybe<Scalars["Float"]["output"]>;
  ecoBrake: Maybe<Scalars["Float"]["output"]>;
  ecoCornering: Maybe<Scalars["Float"]["output"]>;
  elevation: Maybe<Scalars["Float"]["output"]>;
  engineRpm: Maybe<Scalars["Float"]["output"]>;
  fuelLevel: Maybe<Scalars["Float"]["output"]>;
  fuelUsed: Maybe<Scalars["Float"]["output"]>;
  geofenceId: Maybe<Scalars["Float"]["output"]>;
  gpsValid: Maybe<Scalars["Boolean"]["output"]>;
  hdop: Maybe<Scalars["Float"]["output"]>;
  id: Scalars["ID"]["output"];
  latitude: Maybe<Scalars["Float"]["output"]>;
  loadingTimeSecs: Maybe<Scalars["Float"]["output"]>;
  longitude: Maybe<Scalars["Float"]["output"]>;
  mileage: Maybe<Scalars["Float"]["output"]>;
  queueTimeSecs: Maybe<Scalars["Float"]["output"]>;
  receivedAt: Maybe<Scalars["DateTime"]["output"]>;
  recordedAt: Scalars["DateTime"]["output"];
  satellites: Maybe<Scalars["Float"]["output"]>;
  speed: Maybe<Scalars["Float"]["output"]>;
};

export type DeviceTenant = {
  __typename?: "DeviceTenant";
  id: Scalars["ID"]["output"];
  name: Scalars["String"]["output"];
};

export type DeviceVehicle = {
  __typename?: "DeviceVehicle";
  id: Scalars["ID"]["output"];
  model: Maybe<Scalars["String"]["output"]>;
  plate: Scalars["String"]["output"];
};

/** Email template status */
export enum EmailTemplateStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
}

export type EmailTemplateType = {
  __typename?: "EmailTemplateType";
  createdAt: Scalars["DateTime"]["output"];
  htmlContent: Scalars["String"]["output"];
  id: Scalars["ID"]["output"];
  name: Scalars["String"]["output"];
  operationId: Scalars["ID"]["output"];
  status: EmailTemplateStatus;
  subject: Scalars["String"]["output"];
  textContent: Maybe<Scalars["String"]["output"]>;
  updatedAt: Scalars["DateTime"]["output"];
};

export type FleetOverview = {
  __typename?: "FleetOverview";
  /** Total de alertas ativos (não resolvidos) */
  activeAlerts: Scalars["Int"]["output"];
  /** Total de geocercas ativas na operação */
  activeGeofences: Scalars["Int"]["output"];
  /** Alertas agrupados por status */
  alertsByStatus: AlertStatusCount;
  /** Velocidade média da frota (km/h) baseada na última telemetria */
  averageSpeed: Maybe<Scalars["Float"]["output"]>;
  /** Dispositivos agrupados por status de registro */
  devicesByStatus: DeviceStatusCount;
  /** Dispositivos offline (sem telemetria recente) */
  devicesOffline: Scalars["Int"]["output"];
  /** Dispositivos online (com telemetria recente) */
  devicesOnline: Scalars["Int"]["output"];
  /** Total de dispositivos vinculados a veículos da operação */
  totalDevices: Scalars["Int"]["output"];
  /** Km total rodados hoje por todos os veículos da operação */
  totalKmToday: Scalars["Float"]["output"];
  /** Total de veículos na operação */
  totalVehicles: Scalars["Int"]["output"];
  /** Veículos agrupados por status */
  vehiclesByStatus: VehicleStatusCount;
  /** Veículos offline (sem telemetria recente) */
  vehiclesOffline: Scalars["Int"]["output"];
  /** Veículos online (com telemetria recente) */
  vehiclesOnline: Scalars["Int"]["output"];
};

export type ForgotPasswordInput = {
  email: Scalars["String"]["input"];
};

export type GeoJSONGeometry = {
  __typename?: "GeoJSONGeometry";
  coordinates: Maybe<Array<Array<Array<Scalars["Float"]["output"]>>>>;
  type: Scalars["String"]["output"];
};

export type GeoJSONGeometryInput = {
  coordinates?: InputMaybe<Array<Array<Array<Scalars["Float"]["input"]>>>>;
  type: Scalars["String"]["input"];
};

export type GeoJSONPoint = {
  __typename?: "GeoJSONPoint";
  coordinates: Array<Scalars["Float"]["output"]>;
  type: Scalars["String"]["output"];
};

export type GeoJSONPointInput = {
  coordinates: Array<Scalars["Float"]["input"]>;
  type: Scalars["String"]["input"];
};

export type GeoJSONPolygon = {
  __typename?: "GeoJSONPolygon";
  coordinates: Array<Array<Array<Scalars["Float"]["output"]>>>;
  type: Scalars["String"]["output"];
};

export type GeoJSONPolygonInput = {
  coordinates: Array<Array<Array<Scalars["Float"]["input"]>>>;
  type: Scalars["String"]["input"];
};

export type Geofence = {
  __typename?: "Geofence";
  activeHours: Maybe<ActiveHours>;
  color: Scalars["String"]["output"];
  createdAt: Scalars["DateTime"]["output"];
  geometry: GeoJSONGeometry;
  id: Scalars["ID"]["output"];
  name: Scalars["String"]["output"];
  operationId: Scalars["ID"]["output"];
  status: GeofenceStatusInput;
  triggerOn: GeofenceTriggerOnInput;
  type: GeofenceTypeInput;
  updatedAt: Scalars["DateTime"]["output"];
  vehicleIds: Maybe<Array<Scalars["ID"]["output"]>>;
};

export type GeofenceStats = {
  __typename?: "GeofenceStats";
  /** Entradas em geocercas no período */
  entriesCount: Scalars["Int"]["output"];
  /** Saídas de geocercas no período */
  exitsCount: Scalars["Int"]["output"];
  /** Total de geocercas ativas */
  totalGeofences: Scalars["Int"]["output"];
  /** Violações de geocercas no período */
  violationsCount: Scalars["Int"]["output"];
};

/** Status da geocerca */
export enum GeofenceStatusInput {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
}

/** Quando disparar o alerta da geocerca */
export enum GeofenceTriggerOnInput {
  BOTH = "BOTH",
  ENTER = "ENTER",
  EXIT = "EXIT",
}

/** Tipo de geocerca (polígono ou círculo) */
export enum GeofenceTypeInput {
  CIRCLE = "CIRCLE",
  POLYGON = "POLYGON",
}

/** Health check response do GraphQL API */
export type HealthResponse = {
  __typename?: "HealthResponse";
  /** Status da API */
  status: Scalars["String"]["output"];
  /** Timestamp do check */
  timestamp: Scalars["String"]["output"];
  /** Versão da API */
  version: Scalars["String"]["output"];
};

export type InviteUserInput = {
  email: Scalars["String"]["input"];
  name: Scalars["String"]["input"];
  phone?: InputMaybe<Scalars["String"]["input"]>;
  role: UserRole;
};

export type ListVehiclesInput = {
  filter?: InputMaybe<VehicleFilter>;
  pagination?: InputMaybe<PaginationInput>;
  sort?: InputMaybe<Array<SortInput>>;
};

export type LoginInput = {
  email: Scalars["String"]["input"];
  password: Scalars["String"]["input"];
};

export type LogoutInput = {
  allDevices?: InputMaybe<Scalars["Boolean"]["input"]>;
};

export type MapFilterInput = {
  boundingBox?: InputMaybe<BoundingBoxInput>;
  operationIds?: InputMaybe<Array<Scalars["ID"]["input"]>>;
  statuses?: InputMaybe<Array<VehicleStatus>>;
  types?: InputMaybe<Array<VehicleType>>;
  vehicleId?: InputMaybe<Scalars["ID"]["input"]>;
};

export type MapPosition = {
  __typename?: "MapPosition";
  direction: Maybe<Scalars["Float"]["output"]>;
  latitude: Maybe<Scalars["Float"]["output"]>;
  longitude: Maybe<Scalars["Float"]["output"]>;
  recordedAt: Maybe<Scalars["DateTime"]["output"]>;
  speed: Maybe<Scalars["Float"]["output"]>;
};

export type Mutation = {
  __typename?: "Mutation";
  acknowledgeAlertEvent: AlertEvent;
  activateTenant: Tenant;
  adminActivateDevice: AdminDevice;
  adminActivateUser: AdminUser;
  adminAssignDeviceToVehicle: AdminDevice;
  adminAssignTenantToOperation: AdminOperation;
  adminBulkUpdateVehicleStatus: BulkOperationResult;
  adminCreateDevice: AdminDevice;
  adminCreateOperation: AdminOperation;
  adminCreateTenant: AdminTenant;
  adminCreateUser: AdminUser;
  adminCreateVehicle: AdminVehicle;
  adminDeactivateDevice: AdminDevice;
  adminDeactivateTenant: AdminTenant;
  adminDeactivateUser: AdminUser;
  adminDeleteOperation: Scalars["Boolean"]["output"];
  adminDeleteVehicle: Scalars["Boolean"]["output"];
  adminImpersonateUser: AuthPayload;
  adminInviteUser: AdminUser;
  adminResetPassword: AdminUser;
  adminTransferVehicle: AdminVehicle;
  adminUpdateDevice: AdminDevice;
  adminUpdateOperation: AdminOperation;
  adminUpdateTenant: AdminTenant;
  adminUpdateUser: AdminUser;
  adminUpdateVehicle: AdminVehicle;
  assignDeviceToVehicle: Vehicle;
  assignOperationsToUser: User;
  bulkAcknowledgeAlertEvents: Array<AlertEvent>;
  cancelTenant: Tenant;
  createAlertRule: AlertRule;
  createDevice: Device;
  createEmailTemplate: EmailTemplateType;
  createGeofence: Geofence;
  createOperation: Operation;
  createTenant: Tenant;
  createVehicle: Vehicle;
  createWebhook: WebhookType;
  deactivateUser: User;
  deleteAlertRule: Scalars["Boolean"]["output"];
  deleteDevice: Scalars["Boolean"]["output"];
  deleteEmailTemplate: Scalars["Boolean"]["output"];
  deleteGeofence: Scalars["Boolean"]["output"];
  deleteOperation: Scalars["Boolean"]["output"];
  deleteTenant: Scalars["Boolean"]["output"];
  deleteVehicle: Vehicle;
  deleteWebhook: Scalars["Boolean"]["output"];
  forgotPassword: Scalars["Boolean"]["output"];
  inviteUser: User;
  login: AuthPayload;
  logout: Scalars["Boolean"]["output"];
  refreshToken: AuthPayload;
  regenerateWebhookSecret: WebhookType;
  resetPassword: Scalars["Boolean"]["output"];
  resolveAlertEvent: AlertEvent;
  suspendTenant: Tenant;
  toggleAlertRule: AlertRule;
  updateAlertRule: AlertRule;
  updateDevice: Device;
  updateEmailTemplate: EmailTemplateType;
  updateGeofence: Geofence;
  updateOperation: Operation;
  updateTenant: Tenant;
  updateUser: User;
  updateVehicle: Vehicle;
  updateWebhook: WebhookType;
};

export type MutationacknowledgeAlertEventArgs = {
  input: AcknowledgeAlertEventInput;
};

export type MutationactivateTenantArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationadminActivateDeviceArgs = {
  input: AdminActivateDeviceInput;
};

export type MutationadminActivateUserArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationadminAssignDeviceToVehicleArgs = {
  input: AdminAssignDeviceToVehicleInput;
};

export type MutationadminAssignTenantToOperationArgs = {
  input: AdminAssignTenantToOperationInput;
};

export type MutationadminBulkUpdateVehicleStatusArgs = {
  input: AdminBulkVehicleOperationInput;
};

export type MutationadminCreateDeviceArgs = {
  input: AdminCreateDeviceInput;
};

export type MutationadminCreateOperationArgs = {
  input: AdminCreateOperationInput;
};

export type MutationadminCreateTenantArgs = {
  input: AdminCreateTenantInput;
};

export type MutationadminCreateUserArgs = {
  input: AdminCreateUserInput;
};

export type MutationadminCreateVehicleArgs = {
  input: AdminCreateVehicleInput;
};

export type MutationadminDeactivateDeviceArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationadminDeactivateTenantArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationadminDeactivateUserArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationadminDeleteOperationArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationadminDeleteVehicleArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationadminImpersonateUserArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationadminInviteUserArgs = {
  input: AdminCreateUserInput;
};

export type MutationadminResetPasswordArgs = {
  id: Scalars["ID"]["input"];
  input: AdminResetPasswordInput;
};

export type MutationadminTransferVehicleArgs = {
  input: AdminTransferVehicleInput;
};

export type MutationadminUpdateDeviceArgs = {
  id: Scalars["ID"]["input"];
  input: AdminUpdateDeviceInput;
};

export type MutationadminUpdateOperationArgs = {
  id: Scalars["ID"]["input"];
  input: AdminUpdateOperationInput;
};

export type MutationadminUpdateTenantArgs = {
  id: Scalars["ID"]["input"];
  input: AdminUpdateTenantInput;
};

export type MutationadminUpdateUserArgs = {
  id: Scalars["ID"]["input"];
  input: AdminUpdateUserInput;
};

export type MutationadminUpdateVehicleArgs = {
  id: Scalars["ID"]["input"];
  input: AdminUpdateVehicleInput;
};

export type MutationassignDeviceToVehicleArgs = {
  input: AssignDeviceToVehicleInput;
};

export type MutationassignOperationsToUserArgs = {
  input: AssignOperationsToUserInput;
};

export type MutationbulkAcknowledgeAlertEventsArgs = {
  input: BulkAcknowledgeAlertEventsInput;
};

export type MutationcancelTenantArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationcreateAlertRuleArgs = {
  input: CreateAlertRuleInput;
};

export type MutationcreateDeviceArgs = {
  input: CreateDeviceInput;
};

export type MutationcreateEmailTemplateArgs = {
  input: CreateEmailTemplateInput;
};

export type MutationcreateGeofenceArgs = {
  input: CreateGeofenceInput;
};

export type MutationcreateOperationArgs = {
  input: CreateOperationInput;
};

export type MutationcreateTenantArgs = {
  input: CreateTenantInput;
};

export type MutationcreateVehicleArgs = {
  input: CreateVehicleInput;
};

export type MutationcreateWebhookArgs = {
  input: CreateWebhookInput;
};

export type MutationdeactivateUserArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationdeleteAlertRuleArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationdeleteDeviceArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationdeleteEmailTemplateArgs = {
  id: Scalars["Int"]["input"];
};

export type MutationdeleteGeofenceArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationdeleteOperationArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationdeleteTenantArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationdeleteVehicleArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationdeleteWebhookArgs = {
  id: Scalars["Int"]["input"];
};

export type MutationforgotPasswordArgs = {
  input: ForgotPasswordInput;
};

export type MutationinviteUserArgs = {
  input: InviteUserInput;
};

export type MutationloginArgs = {
  input: LoginInput;
};

export type MutationlogoutArgs = {
  input: LogoutInput;
};

export type MutationrefreshTokenArgs = {
  input: RefreshTokenInput;
};

export type MutationregenerateWebhookSecretArgs = {
  id: Scalars["Int"]["input"];
};

export type MutationresetPasswordArgs = {
  input: ResetPasswordInput;
};

export type MutationresolveAlertEventArgs = {
  input: ResolveAlertEventInput;
};

export type MutationsuspendTenantArgs = {
  id: Scalars["ID"]["input"];
};

export type MutationtoggleAlertRuleArgs = {
  active: Scalars["Boolean"]["input"];
  id: Scalars["ID"]["input"];
};

export type MutationupdateAlertRuleArgs = {
  id: Scalars["ID"]["input"];
  input: UpdateAlertRuleInput;
};

export type MutationupdateDeviceArgs = {
  id: Scalars["ID"]["input"];
  input: UpdateDeviceInput;
};

export type MutationupdateEmailTemplateArgs = {
  id: Scalars["Int"]["input"];
  input: UpdateEmailTemplateInput;
};

export type MutationupdateGeofenceArgs = {
  id: Scalars["ID"]["input"];
  input: UpdateGeofenceInput;
};

export type MutationupdateOperationArgs = {
  id: Scalars["ID"]["input"];
  input: UpdateOperationInput;
};

export type MutationupdateTenantArgs = {
  id: Scalars["ID"]["input"];
  input: UpdateTenantInput;
};

export type MutationupdateUserArgs = {
  id: Scalars["ID"]["input"];
  input: UpdateUserInput;
};

export type MutationupdateVehicleArgs = {
  id: Scalars["ID"]["input"];
  input: UpdateVehicleInput;
};

export type MutationupdateWebhookArgs = {
  id: Scalars["Int"]["input"];
  input: UpdateWebhookInput;
};

export type NumberFilter = {
  eq?: InputMaybe<Scalars["Float"]["input"]>;
  gt?: InputMaybe<Scalars["Float"]["input"]>;
  gte?: InputMaybe<Scalars["Float"]["input"]>;
  in?: InputMaybe<Array<Scalars["Float"]["input"]>>;
  lt?: InputMaybe<Scalars["Float"]["input"]>;
  lte?: InputMaybe<Scalars["Float"]["input"]>;
  ne?: InputMaybe<Scalars["Float"]["input"]>;
};

export type Operation = {
  __typename?: "Operation";
  address: Maybe<Scalars["String"]["output"]>;
  alertRules: Array<AlertRule>;
  area: Maybe<GeoJSONPolygon>;
  centerPoint: Maybe<GeoJSONPoint>;
  contractId: Maybe<Scalars["ID"]["output"]>;
  createdAt: Scalars["DateTime"]["output"];
  deletedAt: Maybe<Scalars["DateTime"]["output"]>;
  geofences: Array<Geofence>;
  id: Scalars["ID"]["output"];
  name: Scalars["String"]["output"];
  settings: Maybe<OperationSettings>;
  status: OperationStatusInput;
  tenantId: Scalars["ID"]["output"];
  timezone: Scalars["String"]["output"];
  type: OperationTypeInput;
  updatedAt: Scalars["DateTime"]["output"];
  vehicles: Array<Vehicle>;
};

export type OperationSettings = {
  __typename?: "OperationSettings";
  autoAlertEnabled: Maybe<Scalars["Boolean"]["output"]>;
  geofenceCheckInterval: Maybe<Scalars["Float"]["output"]>;
  notificationEmail: Maybe<Scalars["String"]["output"]>;
};

export type OperationSettingsInput = {
  autoAlertEnabled?: InputMaybe<Scalars["Boolean"]["input"]>;
  geofenceCheckInterval?: InputMaybe<Scalars["Float"]["input"]>;
  notificationEmail?: InputMaybe<Scalars["String"]["input"]>;
};

/** Status da operação */
export enum OperationStatusInput {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
}

/** Tipo da operação (mineração, fábrica, distribuição, outros) */
export enum OperationTypeInput {
  DISTRIBUTION = "DISTRIBUTION",
  FACTORY = "FACTORY",
  MINING = "MINING",
  OTHER = "OTHER",
}

export type PageInfo = {
  __typename?: "PageInfo";
  endCursor: Maybe<Scalars["String"]["output"]>;
  hasNextPage: Scalars["Boolean"]["output"];
  hasPreviousPage: Scalars["Boolean"]["output"];
  startCursor: Maybe<Scalars["String"]["output"]>;
  totalCount: Scalars["Int"]["output"];
};

export type PaginationInput = {
  /** Cursor to paginate forward from */
  after?: InputMaybe<Scalars["String"]["input"]>;
  /** Cursor to paginate backward from */
  before?: InputMaybe<Scalars["String"]["input"]>;
  /** Number of items to return from the start */
  first?: InputMaybe<Scalars["Int"]["input"]>;
  /** Number of items to return from the end */
  last?: InputMaybe<Scalars["Int"]["input"]>;
};

export type Position = {
  __typename?: "Position";
  coordinates: Maybe<Array<Scalars["Float"]["output"]>>;
  type: Maybe<Scalars["String"]["output"]>;
};

export type Query = {
  __typename?: "Query";
  adminAllDevices: AdminDeviceConnection;
  adminAllOperations: AdminOperationConnection;
  adminAllVehicles: AdminVehicleConnection;
  adminDashboardStats: AdminDashboardStats;
  adminDevice: AdminDevice;
  adminOperation: AdminOperation;
  adminTenant: AdminTenant;
  adminTenants: Array<AdminTenant>;
  adminUser: AdminUser;
  adminUsers: AdminUserConnection;
  adminVehicle: AdminVehicle;
  alertEvent: Maybe<AlertEvent>;
  alertEvents: AlertEventPagination;
  alertEventsByRule: AlertEventPagination;
  alertEventsByVehicle: AlertEventPagination;
  alertRule: Maybe<AlertRule>;
  alertRules: AlertRulePagination;
  dashboardStats: DashboardStats;
  device: Device;
  deviceByVehicle: Maybe<Device>;
  devices: Array<Device>;
  emailTemplate: EmailTemplateType;
  emailTemplates: Array<EmailTemplateType>;
  fleetOverview: FleetOverview;
  geofence: Maybe<Geofence>;
  geofences: Array<Geofence>;
  /** Health check do GraphQL API */
  health: HealthResponse;
  lastTelemetry: Maybe<Telemetry>;
  me: User;
  operation: Maybe<Operation>;
  operations: Array<Operation>;
  routeReplay: Array<RoutePoint>;
  telemetryHistory: Array<Telemetry>;
  tenant: Tenant;
  tenants: Array<Tenant>;
  user: Maybe<User>;
  users: Array<User>;
  vehicle: Maybe<Vehicle>;
  vehicleDetails: Maybe<VehicleDetails>;
  vehiclePosition: Maybe<VehiclePosition>;
  vehicles: VehicleConnection;
  vehiclesOnMap: Array<VehicleOnMap>;
  webhook: WebhookType;
  webhookDeliveries: Array<WebhookDeliveryType>;
  webhooks: Array<WebhookType>;
};

export type QueryadminAllDevicesArgs = {
  filter?: InputMaybe<AdminDeviceFilterInput>;
  pagination?: InputMaybe<AdminPaginationInput>;
};

export type QueryadminAllOperationsArgs = {
  filter?: InputMaybe<AdminOperationFilterInput>;
  pagination?: InputMaybe<AdminPaginationInput>;
};

export type QueryadminAllVehiclesArgs = {
  filter?: InputMaybe<AdminVehicleFilterInput>;
  pagination?: InputMaybe<AdminPaginationInput>;
};

export type QueryadminDeviceArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryadminOperationArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryadminTenantArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryadminTenantsArgs = {
  filter?: InputMaybe<AdminTenantFilterInput>;
};

export type QueryadminUserArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryadminUsersArgs = {
  filter?: InputMaybe<AdminUserFilterInput>;
  pagination?: InputMaybe<AdminPaginationInput>;
};

export type QueryadminVehicleArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryalertEventArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryalertEventsArgs = {
  filter?: InputMaybe<AlertEventFilter>;
  pagination?: InputMaybe<AlertEventPaginationInput>;
};

export type QueryalertEventsByRuleArgs = {
  alertRuleId: Scalars["ID"]["input"];
  pagination?: InputMaybe<AlertEventPaginationInput>;
};

export type QueryalertEventsByVehicleArgs = {
  pagination?: InputMaybe<AlertEventPaginationInput>;
  vehicleId: Scalars["ID"]["input"];
};

export type QueryalertRuleArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryalertRulesArgs = {
  filter?: InputMaybe<AlertRuleFilter>;
  pagination?: InputMaybe<AlertRulePaginationInput>;
};

export type QuerydashboardStatsArgs = {
  filter?: InputMaybe<DashboardFilterInput>;
};

export type QuerydeviceArgs = {
  id: Scalars["ID"]["input"];
};

export type QuerydeviceByVehicleArgs = {
  vehicleId: Scalars["ID"]["input"];
};

export type QuerydevicesArgs = {
  filter?: InputMaybe<DeviceFilter>;
};

export type QueryemailTemplateArgs = {
  id: Scalars["Int"]["input"];
};

export type QueryemailTemplatesArgs = {
  operationId: Scalars["Int"]["input"];
};

export type QueryfleetOverviewArgs = {
  operationId: Scalars["ID"]["input"];
};

export type QuerygeofenceArgs = {
  id: Scalars["ID"]["input"];
};

export type QuerygeofencesArgs = {
  operationId: Scalars["ID"]["input"];
};

export type QuerylastTelemetryArgs = {
  deviceId: Scalars["ID"]["input"];
};

export type QueryoperationArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryrouteReplayArgs = {
  from: Scalars["DateTime"]["input"];
  to: Scalars["DateTime"]["input"];
  vehicleId: Scalars["ID"]["input"];
};

export type QuerytelemetryHistoryArgs = {
  deviceId: Scalars["ID"]["input"];
  from: Scalars["DateTime"]["input"];
  to: Scalars["DateTime"]["input"];
};

export type QuerytenantArgs = {
  id: Scalars["ID"]["input"];
};

export type QuerytenantsArgs = {
  filter?: InputMaybe<TenantFilter>;
};

export type QueryuserArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryusersArgs = {
  filter?: InputMaybe<UserFilter>;
};

export type QueryvehicleArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryvehicleDetailsArgs = {
  id: Scalars["ID"]["input"];
};

export type QueryvehiclePositionArgs = {
  vehicleId: Scalars["ID"]["input"];
};

export type QueryvehiclesArgs = {
  input?: InputMaybe<ListVehiclesInput>;
};

export type QueryvehiclesOnMapArgs = {
  filter?: InputMaybe<MapFilterInput>;
};

export type QuerywebhookArgs = {
  id: Scalars["Int"]["input"];
};

export type QuerywebhookDeliveriesArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
  webhookId: Scalars["Int"]["input"];
};

export type QuerywebhooksArgs = {
  operationId: Scalars["Int"]["input"];
};

export type RefreshTokenInput = {
  token: Scalars["String"]["input"];
};

export type ResetPasswordInput = {
  password: Scalars["String"]["input"];
  token: Scalars["String"]["input"];
};

export type ResolveAlertEventInput = {
  id: Scalars["ID"]["input"];
  note?: InputMaybe<Scalars["String"]["input"]>;
};

export type RoutePoint = {
  __typename?: "RoutePoint";
  direction: Maybe<Scalars["Float"]["output"]>;
  position: Position;
  recordedAt: Scalars["DateTime"]["output"];
  speed: Maybe<Scalars["Float"]["output"]>;
};

export type SortInput = {
  /** Sort direction: ASC or DESC */
  direction?: Scalars["String"]["input"];
  /** Field name to sort by */
  field: Scalars["String"]["input"];
};

export type StringFilter = {
  contains?: InputMaybe<Scalars["String"]["input"]>;
  endsWith?: InputMaybe<Scalars["String"]["input"]>;
  eq?: InputMaybe<Scalars["String"]["input"]>;
  in?: InputMaybe<Array<Scalars["String"]["input"]>>;
  ne?: InputMaybe<Scalars["String"]["input"]>;
  startsWith?: InputMaybe<Scalars["String"]["input"]>;
};

export type Subscription = {
  __typename?: "Subscription";
  alertEventCreated: AlertEvent;
  alertEventUpdated: AlertEvent;
  dashboardStatsUpdated: DashboardStatsUpdatedPayload;
  telemetryUpdate: Telemetry;
  vehicleClicked: VehicleClickEvent;
  vehiclePositionUpdated: VehiclePosition;
};

export type SubscriptiondashboardStatsUpdatedArgs = {
  operationId: Scalars["ID"]["input"];
};

export type SubscriptiontelemetryUpdateArgs = {
  operationId: Scalars["ID"]["input"];
};

export type SubscriptionvehicleClickedArgs = {
  vehicleId?: InputMaybe<Scalars["ID"]["input"]>;
};

export type SubscriptionvehiclePositionUpdatedArgs = {
  operationId?: InputMaybe<Scalars["ID"]["input"]>;
};

export type Telemetry = {
  __typename?: "Telemetry";
  coolantTemp: Maybe<Scalars["Float"]["output"]>;
  device: Maybe<TelemetryDevice>;
  deviceId: Scalars["ID"]["output"];
  direction: Maybe<Scalars["Float"]["output"]>;
  ecoAccel: Maybe<Scalars["Float"]["output"]>;
  ecoBrake: Maybe<Scalars["Float"]["output"]>;
  ecoCornering: Maybe<Scalars["Float"]["output"]>;
  elevation: Maybe<Scalars["Float"]["output"]>;
  engineRpm: Maybe<Scalars["Float"]["output"]>;
  fuelLevel: Maybe<Scalars["Float"]["output"]>;
  fuelUsed: Maybe<Scalars["Float"]["output"]>;
  gpsValid: Maybe<Scalars["Boolean"]["output"]>;
  hdop: Maybe<Scalars["Float"]["output"]>;
  id: Scalars["ID"]["output"];
  latitude: Maybe<Scalars["Float"]["output"]>;
  longitude: Maybe<Scalars["Float"]["output"]>;
  mileage: Maybe<Scalars["Float"]["output"]>;
  position: Maybe<Position>;
  receivedAt: Maybe<Scalars["DateTime"]["output"]>;
  recordedAt: Scalars["DateTime"]["output"];
  satellites: Maybe<Scalars["Float"]["output"]>;
  speed: Maybe<Scalars["Float"]["output"]>;
};

export type TelemetryDevice = {
  __typename?: "TelemetryDevice";
  id: Scalars["ID"]["output"];
  imei: Scalars["String"]["output"];
  isActive: Scalars["Boolean"]["output"];
  tenantId: Maybe<Scalars["ID"]["output"]>;
};

export type TelemetryStats = {
  __typename?: "TelemetryStats";
  /** Consumo médio de combustível (L/100km) */
  avgFuelConsumption: Maybe<Scalars["Float"]["output"]>;
  /** Velocidade média (km/h) */
  avgSpeed: Maybe<Scalars["Float"]["output"]>;
  /** Velocidade máxima (km/h) */
  maxSpeed: Maybe<Scalars["Float"]["output"]>;
  /** Horas em movimento */
  movingHours: Maybe<Scalars["Float"]["output"]>;
  /** Horas paradas */
  stoppedHours: Maybe<Scalars["Float"]["output"]>;
  /** Distância total percorrida (km) */
  totalDistance: Maybe<Scalars["Float"]["output"]>;
  /** Total de registros de telemetria */
  totalRecords: Scalars["Int"]["output"];
};

export type Tenant = {
  __typename?: "Tenant";
  cnpj: Maybe<Scalars["String"]["output"]>;
  contracts: Array<Contract>;
  createdAt: Scalars["DateTime"]["output"];
  devices: Array<TenantDevice>;
  email: Maybe<Scalars["String"]["output"]>;
  id: Scalars["ID"]["output"];
  logo: Maybe<Scalars["String"]["output"]>;
  name: Scalars["String"]["output"];
  operations: Array<TenantOperation>;
  phone: Maybe<Scalars["String"]["output"]>;
  settings: Maybe<Scalars["String"]["output"]>;
  status: TenantStatus;
  updatedAt: Scalars["DateTime"]["output"];
  users: Array<TenantUser>;
};

export type TenantDevice = {
  __typename?: "TenantDevice";
  id: Scalars["ID"]["output"];
  imei: Scalars["String"]["output"];
  isActive: Scalars["Boolean"]["output"];
  registrationStatus: Scalars["String"]["output"];
};

export type TenantFilter = {
  search?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<TenantStatus>;
};

export type TenantOperation = {
  __typename?: "TenantOperation";
  id: Scalars["ID"]["output"];
  name: Scalars["String"]["output"];
  status: Scalars["String"]["output"];
  type: Scalars["String"]["output"];
};

export type TenantSettingsInput = {
  currency?: InputMaybe<Scalars["String"]["input"]>;
  language?: InputMaybe<Scalars["String"]["input"]>;
  timezone?: InputMaybe<Scalars["String"]["input"]>;
};

/** Status do tenant (active, suspended, cancelled) */
export enum TenantStatus {
  ACTIVE = "ACTIVE",
  CANCELLED = "CANCELLED",
  SUSPENDED = "SUSPENDED",
}

export type TenantUser = {
  __typename?: "TenantUser";
  email: Scalars["String"]["output"];
  id: Scalars["ID"]["output"];
  name: Scalars["String"]["output"];
};

export type UpdateAlertRuleInput = {
  activeHours?: InputMaybe<Scalars["JSON"]["input"]>;
  channels?: InputMaybe<Array<Scalars["String"]["input"]>>;
  cooldownMin?: InputMaybe<Scalars["Int"]["input"]>;
  params?: InputMaybe<Scalars["JSON"]["input"]>;
  status?: InputMaybe<AlertRuleStatus>;
  type?: InputMaybe<AlertRuleType>;
  vehicleIds?: InputMaybe<Array<Scalars["Int"]["input"]>>;
  vehicleScope?: InputMaybe<AlertVehicleScope>;
};

export type UpdateDeviceInput = {
  deviceId?: InputMaybe<Scalars["Float"]["input"]>;
  fwVersion?: InputMaybe<Scalars["Float"]["input"]>;
  hwVersion?: InputMaybe<Scalars["Float"]["input"]>;
  imei?: InputMaybe<Scalars["String"]["input"]>;
  isActive?: InputMaybe<Scalars["Boolean"]["input"]>;
  lastSeen?: InputMaybe<Scalars["DateTime"]["input"]>;
  registrationStatus?: InputMaybe<DeviceRegistrationStatus>;
};

export type UpdateEmailTemplateInput = {
  htmlContent?: InputMaybe<Scalars["String"]["input"]>;
  name?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<EmailTemplateStatus>;
  subject?: InputMaybe<Scalars["String"]["input"]>;
  textContent?: InputMaybe<Scalars["String"]["input"]>;
};

export type UpdateGeofenceInput = {
  activeHours?: InputMaybe<ActiveHoursInput>;
  color?: InputMaybe<Scalars["String"]["input"]>;
  geometry?: InputMaybe<GeoJSONGeometryInput>;
  name?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<GeofenceStatusInput>;
  triggerOn?: InputMaybe<GeofenceTriggerOnInput>;
  type?: InputMaybe<GeofenceTypeInput>;
  vehicleIds?: InputMaybe<Array<Scalars["ID"]["input"]>>;
};

export type UpdateOperationInput = {
  address?: InputMaybe<Scalars["String"]["input"]>;
  area?: InputMaybe<GeoJSONPolygonInput>;
  centerPoint?: InputMaybe<GeoJSONPointInput>;
  contractId?: InputMaybe<Scalars["ID"]["input"]>;
  name?: InputMaybe<Scalars["String"]["input"]>;
  settings?: InputMaybe<OperationSettingsInput>;
  status?: InputMaybe<OperationStatusInput>;
  timezone?: InputMaybe<Scalars["String"]["input"]>;
  type?: InputMaybe<OperationTypeInput>;
};

export type UpdateTenantInput = {
  email?: InputMaybe<Scalars["String"]["input"]>;
  logo?: InputMaybe<Scalars["String"]["input"]>;
  name?: InputMaybe<Scalars["String"]["input"]>;
  phone?: InputMaybe<Scalars["String"]["input"]>;
  settings?: InputMaybe<TenantSettingsInput>;
  status?: InputMaybe<TenantStatus>;
};

export type UpdateUserInput = {
  avatar?: InputMaybe<Scalars["String"]["input"]>;
  name?: InputMaybe<Scalars["String"]["input"]>;
  phone?: InputMaybe<Scalars["String"]["input"]>;
  role?: InputMaybe<UserRole>;
  status?: InputMaybe<UserStatus>;
};

export type UpdateVehicleInput = {
  chassis?: InputMaybe<Scalars["String"]["input"]>;
  color?: InputMaybe<Scalars["String"]["input"]>;
  currentDeviceId?: InputMaybe<Scalars["ID"]["input"]>;
  model?: InputMaybe<Scalars["String"]["input"]>;
  plate?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<VehicleStatus>;
  type?: InputMaybe<VehicleType>;
  year?: InputMaybe<Scalars["Int"]["input"]>;
};

export type UpdateWebhookInput = {
  events?: InputMaybe<Array<Scalars["String"]["input"]>>;
  retryCount?: InputMaybe<Scalars["Int"]["input"]>;
  status?: InputMaybe<WebhookStatus>;
  url?: InputMaybe<Scalars["String"]["input"]>;
};

export type User = {
  __typename?: "User";
  avatar: Maybe<Scalars["String"]["output"]>;
  createdAt: Scalars["DateTime"]["output"];
  email: Scalars["String"]["output"];
  id: Scalars["ID"]["output"];
  lastLogin: Maybe<Scalars["DateTime"]["output"]>;
  name: Scalars["String"]["output"];
  operations: Array<Operation>;
  phone: Maybe<Scalars["String"]["output"]>;
  role: UserRole;
  status: UserStatus;
  tenant: Maybe<Tenant>;
  tenantId: Maybe<Scalars["ID"]["output"]>;
  updatedAt: Scalars["DateTime"]["output"];
};

export type UserFilter = {
  role?: InputMaybe<UserRole>;
  search?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<UserStatus>;
};

/** Perfil de usuário (super_admin, owner, admin, operator, viewer) */
export enum UserRole {
  ADMIN = "ADMIN",
  OPERATOR = "OPERATOR",
  OWNER = "OWNER",
  SUPER_ADMIN = "SUPER_ADMIN",
  VIEWER = "VIEWER",
}

/** Status do usuário (active, inactive, invited) */
export enum UserStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
  INVITED = "INVITED",
}

export type Vehicle = {
  __typename?: "Vehicle";
  chassis: Maybe<Scalars["String"]["output"]>;
  color: Maybe<Scalars["String"]["output"]>;
  createdAt: Scalars["DateTime"]["output"];
  currentDevice: Maybe<Device>;
  currentDeviceId: Maybe<Scalars["ID"]["output"]>;
  currentDriverId: Maybe<Scalars["ID"]["output"]>;
  id: Scalars["ID"]["output"];
  model: Maybe<Scalars["String"]["output"]>;
  operation: Maybe<Operation>;
  operationId: Scalars["ID"]["output"];
  plate: Scalars["String"]["output"];
  status: VehicleStatus;
  type: VehicleType;
  updatedAt: Scalars["DateTime"]["output"];
  year: Maybe<Scalars["Float"]["output"]>;
};

export type VehicleClickEvent = {
  __typename?: "VehicleClickEvent";
  clickedAt: Scalars["DateTime"]["output"];
  clickedBy: Maybe<Scalars["String"]["output"]>;
  vehicleId: Scalars["ID"]["output"];
};

export type VehicleConnection = {
  __typename?: "VehicleConnection";
  edges: Array<VehicleEdge>;
  pageInfo: PageInfo;
};

export type VehicleDetails = {
  __typename?: "VehicleDetails";
  chassis: Maybe<Scalars["String"]["output"]>;
  color: Maybe<Scalars["String"]["output"]>;
  createdAt: Scalars["DateTime"]["output"];
  currentDeviceId: Maybe<Scalars["ID"]["output"]>;
  currentPosition: Maybe<MapPosition>;
  id: Scalars["ID"]["output"];
  model: Maybe<Scalars["String"]["output"]>;
  operationId: Scalars["ID"]["output"];
  operationName: Maybe<Scalars["String"]["output"]>;
  plate: Scalars["String"]["output"];
  status: Scalars["String"]["output"];
  type: Scalars["String"]["output"];
  updatedAt: Scalars["DateTime"]["output"];
  year: Maybe<Scalars["Float"]["output"]>;
};

export type VehicleEdge = {
  __typename?: "VehicleEdge";
  cursor: Scalars["String"]["output"];
  node: Vehicle;
};

export type VehicleFilter = {
  AND?: InputMaybe<Array<VehicleFilter>>;
  NOT?: InputMaybe<VehicleFilter>;
  OR?: InputMaybe<Array<VehicleFilter>>;
  color?: InputMaybe<StringFilter>;
  currentDeviceId?: InputMaybe<Scalars["ID"]["input"]>;
  model?: InputMaybe<StringFilter>;
  operationId?: InputMaybe<Scalars["ID"]["input"]>;
  plate?: InputMaybe<StringFilter>;
  search?: InputMaybe<Scalars["String"]["input"]>;
  status?: InputMaybe<VehicleStatus>;
  type?: InputMaybe<VehicleType>;
  year?: InputMaybe<NumberFilter>;
};

export type VehicleOnMap = {
  __typename?: "VehicleOnMap";
  currentDeviceId: Maybe<Scalars["ID"]["output"]>;
  id: Scalars["ID"]["output"];
  model: Maybe<Scalars["String"]["output"]>;
  operationId: Scalars["ID"]["output"];
  operationName: Maybe<Scalars["String"]["output"]>;
  plate: Scalars["String"]["output"];
  position: Maybe<MapPosition>;
  status: VehicleStatus;
  type: VehicleType;
};

export type VehiclePosition = {
  __typename?: "VehiclePosition";
  deviceId: Scalars["ID"]["output"];
  direction: Maybe<Scalars["Float"]["output"]>;
  latitude: Maybe<Scalars["Float"]["output"]>;
  longitude: Maybe<Scalars["Float"]["output"]>;
  recordedAt: Maybe<Scalars["DateTime"]["output"]>;
  speed: Maybe<Scalars["Float"]["output"]>;
  vehicleId: Scalars["ID"]["output"];
};

export type VehicleStatsAggregate = {
  __typename?: "VehicleStatsAggregate";
  /** Veículos ativos */
  activeVehicles: Scalars["Int"]["output"];
  /** Veículos inativos */
  inactiveVehicles: Scalars["Int"]["output"];
  /** Veículos em manutenção */
  maintenanceVehicles: Scalars["Int"]["output"];
  /** Veículos offline */
  offlineVehicles: Scalars["Int"]["output"];
  /** Veículos online */
  onlineVehicles: Scalars["Int"]["output"];
  /** Total de veículos */
  totalVehicles: Scalars["Int"]["output"];
};

/** Status do veículo (active, maintenance, inactive) */
export enum VehicleStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
  MAINTENANCE = "MAINTENANCE",
}

export type VehicleStatusCount = {
  __typename?: "VehicleStatusCount";
  active: Scalars["Int"]["output"];
  inactive: Scalars["Int"]["output"];
  maintenance: Scalars["Int"]["output"];
};

/** Tipo do veículo (truck, car, motorcycle, machine, other) */
export enum VehicleType {
  CAR = "CAR",
  MACHINE = "MACHINE",
  MOTORCYCLE = "MOTORCYCLE",
  OTHER = "OTHER",
  TRUCK = "TRUCK",
}

/** Status da entrega do webhook */
export enum WebhookDeliveryStatus {
  FAILED = "FAILED",
  PENDING = "PENDING",
  RETRYING = "RETRYING",
  SUCCESS = "SUCCESS",
}

export type WebhookDeliveryType = {
  __typename?: "WebhookDeliveryType";
  attemptCount: Scalars["Int"]["output"];
  createdAt: Scalars["DateTime"]["output"];
  errorMessage: Maybe<Scalars["String"]["output"]>;
  eventType: Scalars["String"]["output"];
  id: Scalars["ID"]["output"];
  nextRetryAt: Maybe<Scalars["DateTime"]["output"]>;
  payload: Scalars["String"]["output"];
  responseBody: Maybe<Scalars["String"]["output"]>;
  responseStatus: Maybe<Scalars["Int"]["output"]>;
  signature: Scalars["String"]["output"];
  status: WebhookDeliveryStatus;
  webhookId: Scalars["ID"]["output"];
};

/** Webhook configuration status */
export enum WebhookStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
}

export type WebhookType = {
  __typename?: "WebhookType";
  createdAt: Scalars["DateTime"]["output"];
  events: Maybe<Array<Scalars["String"]["output"]>>;
  failureCount: Scalars["Int"]["output"];
  id: Scalars["ID"]["output"];
  lastUsedAt: Maybe<Scalars["DateTime"]["output"]>;
  operationId: Scalars["ID"]["output"];
  recentDeliveries: Array<WebhookDeliveryType>;
  retryCount: Scalars["Int"]["output"];
  secretKey: Scalars["String"]["output"];
  status: WebhookStatus;
  updatedAt: Scalars["DateTime"]["output"];
  url: Scalars["String"]["output"];
};

export type WebhookTyperecentDeliveriesArgs = {
  limit?: InputMaybe<Scalars["Int"]["input"]>;
};

export type GetAlertEventsQueryVariables = Exact<{
  filter?: InputMaybe<AlertEventFilter>;
  pagination?: InputMaybe<AlertEventPaginationInput>;
}>;

export type GetAlertEventsQuery = {
  __typename?: "Query";
  alertEvents: {
    __typename?: "AlertEventPagination";
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
    items: Array<{
      __typename?: "AlertEvent";
      id: string;
      alertRuleId: string;
      vehicleId: string;
      deviceId: string;
      position: Record<string, unknown>;
      triggeredAt: string;
      triggerValue: string;
      status: AlertEventStatus;
      resolvedBy: string | null;
      resolvedAt: string | null;
      notes: string | null;
      createdAt: string;
      updatedAt: string;
    }>;
  };
};

export type GetAlertEventQueryVariables = Exact<{
  id: Scalars["ID"]["input"];
}>;

export type GetAlertEventQuery = {
  __typename?: "Query";
  alertEvent: {
    __typename?: "AlertEvent";
    id: string;
    alertRuleId: string;
    vehicleId: string;
    deviceId: string;
    position: Record<string, unknown>;
    triggeredAt: string;
    triggerValue: string;
    status: AlertEventStatus;
    resolvedBy: string | null;
    resolvedAt: string | null;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
  } | null;
};

export type AcknowledgeAlertEventMutationVariables = Exact<{
  input: AcknowledgeAlertEventInput;
}>;

export type AcknowledgeAlertEventMutation = {
  __typename?: "Mutation";
  acknowledgeAlertEvent: {
    __typename?: "AlertEvent";
    id: string;
    status: AlertEventStatus;
    notes: string | null;
    updatedAt: string;
  };
};

export type ResolveAlertEventMutationVariables = Exact<{
  input: ResolveAlertEventInput;
}>;

export type ResolveAlertEventMutation = {
  __typename?: "Mutation";
  resolveAlertEvent: {
    __typename?: "AlertEvent";
    id: string;
    status: AlertEventStatus;
    resolvedBy: string | null;
    resolvedAt: string | null;
    notes: string | null;
    updatedAt: string;
  };
};

export type BulkAcknowledgeAlertEventsMutationVariables = Exact<{
  input: BulkAcknowledgeAlertEventsInput;
}>;

export type BulkAcknowledgeAlertEventsMutation = {
  __typename?: "Mutation";
  bulkAcknowledgeAlertEvents: Array<{
    __typename?: "AlertEvent";
    id: string;
    status: AlertEventStatus;
    notes: string | null;
    updatedAt: string;
  }>;
};

export type OnAlertEventCreatedSubscriptionVariables = Exact<{
  [key: string]: never;
}>;

export type OnAlertEventCreatedSubscription = {
  __typename?: "Subscription";
  alertEventCreated: {
    __typename?: "AlertEvent";
    id: string;
    alertRuleId: string;
    vehicleId: string;
    deviceId: string;
    position: Record<string, unknown>;
    triggeredAt: string;
    triggerValue: string;
    status: AlertEventStatus;
    createdAt: string;
  };
};

export type OnAlertEventUpdatedSubscriptionVariables = Exact<{
  [key: string]: never;
}>;

export type OnAlertEventUpdatedSubscription = {
  __typename?: "Subscription";
  alertEventUpdated: {
    __typename?: "AlertEvent";
    id: string;
    status: AlertEventStatus;
    resolvedBy: string | null;
    resolvedAt: string | null;
    notes: string | null;
    updatedAt: string;
  };
};
