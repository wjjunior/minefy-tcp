// GraphQL Queries, Mutations and Subscriptions

// Geofence queries
export {
  GET_MY_OPERATIONS,
  GET_GEOFENCES,
  GET_GEOFENCE,
  GET_VEHICLES_ON_MAP,
  GET_DASHBOARD_STATS,
  GET_FLEET_OVERVIEW,
  GET_RECENT_ALERT_EVENTS,
} from './queries';

// Telemetry queries
export {
  GET_TELEMETRY_HISTORY,
  GET_LAST_TELEMETRY,
  GET_ROUTE_REPLAY,
  TELEMETRY_UPDATE_SUBSCRIPTION,
  GET_VEHICLES_WITH_TELEMETRY,
} from './telemetry-queries';

// Trip queries
export { GET_TRIPS, GET_TRIPS_SANKEY } from './trips';

// Error handling
export { getUserFriendlyErrorMessage, extractErrorType, isRetryableError, withRetry, ERROR_MESSAGES } from './error-handling';
