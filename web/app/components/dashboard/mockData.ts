import { KPIData, AlertItem, ChartData, DistanceData, StatusData } from './types';

export const mockKPIData: KPIData = {
  online: 42,
  offline: 8,
  moving: 35,
  alerts: 12,
};

export const mockAlerts: AlertItem[] = [
  {
    id: '1',
    type: 'Velocidade Excedida',
    vehicle: 'CAM-001',
    severity: 'critical',
    timestamp: '2024-03-02T14:30:00Z',
    read: false,
    message: 'Veículo excedeu limite de 60 km/h',
  },
  {
    id: '2',
    type: 'Geocerca',
    vehicle: 'ESC-003',
    severity: 'warning',
    timestamp: '2024-03-02T14:15:00Z',
    read: false,
    message: 'Entrada em área restrita',
  },
  {
    id: '3',
    type: 'Manutenção',
    vehicle: 'RET-002',
    severity: 'info',
    timestamp: '2024-03-02T13:45:00Z',
    read: true,
    message: 'Próxima revisão em 500 km',
  },
  {
    id: '4',
    type: 'Velocidade Excedida',
    vehicle: 'CAM-005',
    severity: 'critical',
    timestamp: '2024-03-02T13:20:00Z',
    read: false,
    message: 'Veículo excedeu limite de 60 km/h',
  },
  {
    id: '5',
    type: 'Movimento',
    vehicle: 'ESC-001',
    severity: 'info',
    timestamp: '2024-03-02T12:55:00Z',
    read: true,
    message: 'Veículo retomou operação',
  },
  {
    id: '6',
    type: 'Geocerca',
    vehicle: 'CAM-003',
    severity: 'warning',
    timestamp: '2024-03-02T12:30:00Z',
    read: false,
    message: 'Saída de área permitida',
  },
  {
    id: '7',
    type: 'Parada',
    vehicle: 'RET-001',
    severity: 'info',
    timestamp: '2024-03-02T11:45:00Z',
    read: true,
    message: 'Parada prolongada detectada',
  },
  {
    id: '8',
    type: 'Velocidade Excedida',
    vehicle: 'CAM-007',
    severity: 'critical',
    timestamp: '2024-03-02T11:20:00Z',
    read: false,
    message: 'Veículo excedeu limite de 60 km/h',
  },
  {
    id: '9',
    type: 'Combustível',
    vehicle: 'ESC-002',
    severity: 'warning',
    timestamp: '2024-03-02T10:55:00Z',
    read: true,
    message: 'Nível de combustível baixo',
  },
  {
    id: '10',
    type: 'Manutenção',
    vehicle: 'CAM-002',
    severity: 'info',
    timestamp: '2024-03-02T10:30:00Z',
    read: true,
    message: 'Troca de óleo programada',
  },
];

export const mockSpeedData: ChartData[] = [
  { hour: '06:00', speed: 25 },
  { hour: '07:00', speed: 35 },
  { hour: '08:00', speed: 42 },
  { hour: '09:00', speed: 38 },
  { hour: '10:00', speed: 45 },
  { hour: '11:00', speed: 40 },
  { hour: '12:00', speed: 30 },
  { hour: '13:00', speed: 35 },
  { hour: '14:00', speed: 48 },
  { hour: '15:00', speed: 44 },
];

export const mockDistanceData: DistanceData[] = [
  { day: 'Seg', distance: 120 },
  { day: 'Ter', distance: 145 },
  { day: 'Qua', distance: 138 },
  { day: 'Qui', distance: 162 },
  { day: 'Sex', distance: 155 },
  { day: 'Sáb', distance: 89 },
  { day: 'Dom', distance: 45 },
];

export const mockStatusData: StatusData[] = [
  { name: 'Online', value: 42, color: '#10b981' },
  { name: 'Offline', value: 8, color: '#6b7280' },
  { name: 'Em Movimento', value: 35, color: '#3b82f6' },
  { name: 'Parado', value: 7, color: '#f59e0b' },
];
