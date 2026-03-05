/// <reference types="cypress" />

/**
 * Mock tenant data for consistent testing
 */
export const mockTenants = [
  {
    id: 1,
    name: 'Mineração XYZ',
    slug: 'mineracao-xyz',
    document: '12.345.678/0001-90',
    status: 'active',
    users: [{ id: 1 }, { id: 2 }, { id: 3 }],
    operations: [{ id: 1 }, { id: 2 }],
    devices: [{ id: 1 }, { id: 2 }, { id: 3 }],
    createdAt: '2024-01-15T10:00:00Z',
  },
  {
    id: 2,
    name: 'Construtora ABC',
    slug: 'construtora-abc',
    document: '98.765.432/0001-10',
    status: 'trial',
    users: [{ id: 4 }, { id: 5 }],
    operations: [{ id: 3 }],
    devices: [{ id: 4 }],
    createdAt: '2024-02-20T14:30:00Z',
  },
  {
    id: 3,
    name: 'Logística Norte',
    slug: 'logistica-norte',
    document: '45.678.901/0001-23',
    status: 'suspended',
    users: [{ id: 6 }],
    operations: [],
    devices: [{ id: 5 }],
    createdAt: '2024-01-10T09:00:00Z',
  },
];

/**
 * Mock user data for consistent testing
 */
export const mockUsers = [
  {
    id: 1,
    name: 'João Silva',
    email: 'joao.silva@mineracao-xyz.com',
    role: 'owner',
    status: 'active',
    tenant: { id: 1, name: 'Mineração XYZ' },
    lastLogin: '2024-03-01T10:30:00Z',
  },
  {
    id: 2,
    name: 'Maria Santos',
    email: 'maria.santos@mineracao-xyz.com',
    role: 'admin',
    status: 'active',
    tenant: { id: 1, name: 'Mineração XYZ' },
    lastLogin: '2024-03-02T08:15:00Z',
  },
  {
    id: 3,
    name: 'Pedro Costa',
    email: 'pedro.costa@mineracao-xyz.com',
    role: 'operator',
    status: 'invited',
    tenant: { id: 1, name: 'Mineração XYZ' },
    lastLogin: null,
  },
  {
    id: 4,
    name: 'Ana Oliveira',
    email: 'ana.oliveira@construtora-abc.com',
    role: 'owner',
    status: 'active',
    tenant: { id: 2, name: 'Construtora ABC' },
    lastLogin: '2024-03-01T16:45:00Z',
  },
  {
    id: 5,
    name: 'Carlos Lima',
    email: 'carlos.lima@construtora-abc.com',
    role: 'viewer',
    status: 'inactive',
    tenant: { id: 2, name: 'Construtora ABC' },
    lastLogin: '2024-02-15T11:00:00Z',
  },
  {
    id: 6,
    name: 'Test Viewer',
    email: 'viewer@construtora-abc.com',
    role: 'viewer',
    status: 'active',
    tenant: { id: 2, name: 'Construtora ABC' },
    lastLogin: '2024-03-03T10:00:00Z',
  },
];

/**
 * Mock operation data for consistent testing
 */
export const mockOperations = [
  {
    id: 1,
    name: 'Mina Norte - Setor A',
    type: 'mining',
    status: 'active',
    address: 'Estrada da Mina, km 15',
    timezone: 'America/Sao_Paulo',
    tenant: { id: 1, name: 'Mineração XYZ' },
    vehicles: [{ id: 1 }, { id: 2 }, { id: 3 }],
    createdAt: '2024-01-15T10:00:00Z',
  },
  {
    id: 2,
    name: 'Mina Sul - Setor B',
    type: 'mining',
    status: 'active',
    address: 'Estrada da Mina, km 22',
    timezone: 'America/Sao_Paulo',
    tenant: { id: 1, name: 'Mineração XYZ' },
    vehicles: [{ id: 4 }, { id: 5 }],
    createdAt: '2024-01-20T14:00:00Z',
  },
  {
    id: 3,
    name: 'Canteiro de Obras Central',
    type: 'construction',
    status: 'pending',
    address: 'Av. Construção, 1500',
    timezone: 'America/Sao_Paulo',
    tenant: { id: 2, name: 'Construtora ABC' },
    vehicles: [{ id: 6 }],
    createdAt: '2024-02-25T09:30:00Z',
  },
  {
    id: 4,
    name: 'Transporte de Carga',
    type: 'logistics',
    status: 'inactive',
    address: 'Rodovia BR-381, km 450',
    timezone: 'America/Sao_Paulo',
    tenant: { id: 3, name: 'Logística Norte' },
    vehicles: [],
    createdAt: '2024-01-10T09:00:00Z',
  },
];

/**
 * Mock vehicle data for consistent testing
 */
export const mockVehicles = [
  {
    id: 1,
    plate: 'ABC-1234',
    model: 'Hilux',
    year: 2022,
    color: 'Branco',
    chassis: '9BWZZZ377VT004251',
    status: 'active',
    operation: { id: 1, name: 'Mina Norte - Setor A' },
    currentDevice: { id: 1, imei: '359632104587120' },
    createdAt: '2024-01-15T10:00:00Z',
  },
  {
    id: 2,
    plate: 'DEF-5678',
    model: 'Ranger',
    year: 2021,
    color: 'Prata',
    chassis: '8AFZZZ123VT004123',
    status: 'active',
    operation: { id: 1, name: 'Mina Norte - Setor A' },
    currentDevice: { id: 2, imei: '359632104587121' },
    createdAt: '2024-01-16T11:00:00Z',
  },
  {
    id: 3,
    plate: 'GHI-9012',
    model: 'S10',
    year: 2023,
    color: 'Preto',
    chassis: '7CDZZZ456VT004789',
    status: 'maintenance',
    operation: { id: 1, name: 'Mina Norte - Setor A' },
    currentDevice: null,
    createdAt: '2024-01-17T09:30:00Z',
  },
  {
    id: 4,
    plate: 'JKL-3456',
    model: 'Frontier',
    year: 2022,
    color: 'Vermelho',
    chassis: '6EFZZZ789VT004456',
    status: 'active',
    operation: { id: 2, name: 'Mina Sul - Setor B' },
    currentDevice: { id: 3, imei: '359632104587122' },
    createdAt: '2024-01-18T14:00:00Z',
  },
  {
    id: 5,
    plate: 'MNO-7890',
    model: 'Amarok',
    year: 2023,
    color: 'Azul',
    chassis: '5GHZZZ012VT004987',
    status: 'inactive',
    operation: { id: 2, name: 'Mina Sul - Setor B' },
    currentDevice: null,
    createdAt: '2024-01-19T10:00:00Z',
  },
];

/**
 * Mock device data for consistent testing
 */
export const mockDevices = [
  {
    id: 1,
    imei: '359632104587120',
    serialNumber: 'SN123456789',
    model: 'TK103',
    manufacturer: 'Coban',
    registrationStatus: 'active',
    isActive: true,
    tenant: { id: 1, name: 'Mineração XYZ' },
    vehicle: { id: 1, plate: 'ABC-1234' },
    lastConnection: '2024-03-03T12:00:00Z',
    createdAt: '2024-01-15T10:00:00Z',
  },
  {
    id: 2,
    imei: '359632104587121',
    serialNumber: 'SN123456790',
    model: 'TK103',
    manufacturer: 'Coban',
    registrationStatus: 'active',
    isActive: true,
    tenant: { id: 1, name: 'Mineração XYZ' },
    vehicle: { id: 2, plate: 'DEF-5678' },
    lastConnection: '2024-03-03T11:45:00Z',
    createdAt: '2024-01-16T11:00:00Z',
  },
  {
    id: 3,
    imei: '359632104587122',
    serialNumber: 'SN123456791',
    model: 'GT06',
    manufacturer: 'Coban',
    registrationStatus: 'active',
    isActive: true,
    tenant: { id: 1, name: 'Mineração XYZ' },
    vehicle: { id: 4, plate: 'JKL-3456' },
    lastConnection: '2024-03-02T18:30:00Z',
    createdAt: '2024-01-18T14:00:00Z',
  },
  {
    id: 4,
    imei: '359632104587123',
    serialNumber: 'SN123456792',
    model: 'TK103',
    manufacturer: 'Coban',
    registrationStatus: 'pending',
    isActive: false,
    tenant: null,
    vehicle: null,
    lastConnection: null,
    createdAt: '2024-02-20T14:30:00Z',
  },
  {
    id: 5,
    imei: '359632104587124',
    serialNumber: 'SN123456793',
    model: 'GT06',
    manufacturer: 'Coban',
    registrationStatus: 'suspended',
    isActive: false,
    tenant: { id: 3, name: 'Logística Norte' },
    vehicle: null,
    lastConnection: '2024-02-01T10:00:00Z',
    createdAt: '2024-01-10T09:00:00Z',
  },
];

/**
 * Mock dashboard KPI data
 */
export const mockDashboardKPIs = {
  totalVehicles: 156,
  onlineVehicles: 142,
  offlineVehicles: 14,
  avgSpeed: 45.5,
  totalDistance: 12543,
  fuelConsumption: 850.5,
  activeAlerts: 8,
  geofenceAlerts: 3,
  speedAlerts: 4,
  maintenanceAlerts: 1,
};

/**
 * Mock telemetry data for charts
 */
export const mockTelemetryData = {
  speedHistory: [
    { time: '00:00', speed: 0 },
    { time: '04:00', speed: 35 },
    { time: '08:00', speed: 65 },
    { time: '12:00', speed: 55 },
    { time: '16:00', speed: 70 },
    { time: '20:00', speed: 40 },
    { time: '23:59', speed: 10 },
  ],
  fuelHistory: [
    { time: '00:00', fuel: 100 },
    { time: '04:00', fuel: 95 },
    { time: '08:00', fuel: 87 },
    { time: '12:00', fuel: 78 },
    { time: '16:00', fuel: 65 },
    { time: '20:00', fuel: 55 },
    { time: '23:59', fuel: 45 },
  ],
  distanceHistory: [
    { day: 'Seg', distance: 120 },
    { day: 'Ter', distance: 145 },
    { day: 'Qua', distance: 130 },
    { day: 'Qui', distance: 160 },
    { day: 'Sex', distance: 140 },
    { day: 'Sáb', distance: 80 },
    { day: 'Dom', distance: 60 },
  ],
};

/**
 * Mock alerts data
 */
export const mockAlerts = [
  {
    id: 1,
    type: 'geofence',
    severity: 'high',
    title: 'Veículo fora da área permitida',
    description: 'ABC-1234 saiu da geocerca "Mina Norte"',
    vehicle: { id: 1, plate: 'ABC-1234' },
    timestamp: '2024-03-03T11:30:00Z',
    status: 'unread',
  },
  {
    id: 2,
    type: 'speed',
    severity: 'medium',
    title: 'Excesso de velocidade',
    description: 'DEF-5678 excedeu 80 km/h',
    vehicle: { id: 2, plate: 'DEF-5678' },
    timestamp: '2024-03-03T10:15:00Z',
    status: 'unread',
  },
  {
    id: 3,
    type: 'speed',
    severity: 'high',
    title: 'Excesso de velocidade crítico',
    description: 'GHI-9012 excedeu 120 km/h',
    vehicle: { id: 3, plate: 'GHI-9012' },
    timestamp: '2024-03-03T09:45:00Z',
    status: 'read',
  },
  {
    id: 4,
    type: 'maintenance',
    severity: 'low',
    title: 'Manutenção preventiva',
    description: 'JKL-3456 está próximo da revisão',
    vehicle: { id: 4, plate: 'JKL-3456' },
    timestamp: '2024-03-02T16:00:00Z',
    status: 'unread',
  },
  {
    id: 5,
    type: 'geofence',
    severity: 'medium',
    title: 'Entrada em área restrita',
    description: 'MNO-7890 entrou na geocerca "Área de Risco"',
    vehicle: { id: 5, plate: 'MNO-7890' },
    timestamp: '2024-03-02T14:20:00Z',
    status: 'read',
  },
  {
    id: 6,
    type: 'offline',
    severity: 'high',
    title: 'Dispositivo offline',
    description: 'ABC-1234 está sem comunicação há 30 minutos',
    vehicle: { id: 1, plate: 'ABC-1234' },
    timestamp: '2024-03-03T11:45:00Z',
    status: 'unread',
  },
];
