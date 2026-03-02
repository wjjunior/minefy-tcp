// Export all dashboard types
export * from './dashboard.types';
export * from './dashboard-stats.types';

// FleetOverview types are exported separately to avoid conflicts
// with the FleetOverview class in dashboard.types.ts
export {
  VehicleStatusCount,
  DeviceStatusCount,
  AlertStatusCount,
  FleetOverview as FleetOverviewStats,
} from './fleet-overview.types';
