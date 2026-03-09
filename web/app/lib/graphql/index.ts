// GraphQL Queries, Mutations and Subscriptions

// Geofence queries
export {
  GET_MY_OPERATIONS,
  GET_GEOFENCES,
  GET_GEOFENCE,
  GEOFENCE_CREATED_SUBSCRIPTION,
  GEOFENCE_UPDATED_SUBSCRIPTION,
  GET_VEHICLES_ON_MAP,
} from './queries';

// Telemetry queries
export {
  GET_TELEMETRY_HISTORY,
  GET_LAST_TELEMETRY,
  GET_ROUTE_REPLAY,
  TELEMETRY_UPDATE_SUBSCRIPTION,
  GET_VEHICLES_WITH_TELEMETRY,
} from './telemetry-queries';

// Error handling
export { getUserFriendlyErrorMessage, extractErrorType, isRetryableError, withRetry, ERROR_MESSAGES } from './error-handling';
