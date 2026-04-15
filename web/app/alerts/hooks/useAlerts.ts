'use client';

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useQuery, useMutation, useSubscription } from '@apollo/client/react/index.js';
import { gql } from '@apollo/client';
import {
  AlertEvent,
  AlertEventStatus,
  AlertEventFilter,
  AlertEventPagination,
  AlertSeverity,
  AlertRuleType,
} from '../types/alerts';
import type { OnAlertEventCreatedSubscription } from '../../../src/generated/graphql';
import { playNotificationSound } from '../../lib/sound';

// GraphQL Queries
const GET_ALERT_EVENTS = gql`
  query GetAlertEvents($filter: AlertEventFilter, $pagination: AlertEventPaginationInput) {
    alertEvents(filter: $filter, pagination: $pagination) {
      items {
        id
        alertRuleId
        vehicleId
        deviceId
        position
        triggeredAt
        triggerValue
        status
        resolvedBy
        resolvedAt
        notes
        createdAt
        updatedAt
      }
      total
      page
      limit
      hasMore
    }
  }
`;

const GET_ALERT_EVENT = gql`
  query GetAlertEvent($id: ID!) {
    alertEvent(id: $id) {
      id
      alertRuleId
      vehicleId
      deviceId
      position
      triggeredAt
      triggerValue
      status
      resolvedBy
      resolvedAt
      notes
      createdAt
      updatedAt
    }
  }
`;

// GraphQL Mutations
const ACKNOWLEDGE_ALERT_EVENT = gql`
  mutation AcknowledgeAlertEvent($input: AcknowledgeAlertEventInput!) {
    acknowledgeAlertEvent(input: $input) {
      id
      status
      notes
      updatedAt
    }
  }
`;

const RESOLVE_ALERT_EVENT = gql`
  mutation ResolveAlertEvent($input: ResolveAlertEventInput!) {
    resolveAlertEvent(input: $input) {
      id
      status
      resolvedBy
      resolvedAt
      notes
      updatedAt
    }
  }
`;

const BULK_ACKNOWLEDGE_ALERT_EVENTS = gql`
  mutation BulkAcknowledgeAlertEvents($input: BulkAcknowledgeAlertEventsInput!) {
    bulkAcknowledgeAlertEvents(input: $input) {
      id
      status
      notes
      updatedAt
    }
  }
`;

// GraphQL Subscriptions
const ALERT_EVENT_CREATED = gql`
  subscription OnAlertEventCreated {
    alertEventCreated {
      id
      alertRuleId
      vehicleId
      deviceId
      position
      triggeredAt
      triggerValue
      status
      createdAt
    }
  }
`;

const ALERT_EVENT_UPDATED = gql`
  subscription OnAlertEventUpdated {
    alertEventUpdated {
      id
      status
      resolvedBy
      resolvedAt
      notes
      updatedAt
    }
  }
`;

/**
 * Alert type display names — keys match backend AlertRuleType enum values.
 */
export const ALERT_TYPE_LABELS: Record<string, string> = {
  [AlertRuleType.SPEED]: 'Velocidade Excedida',
  [AlertRuleType.OFFLINE]: 'Veiculo Offline',
  [AlertRuleType.GEOFENCE]: 'Geocerca',
  [AlertRuleType.BATTERY]: 'Bateria Baixa',
  [AlertRuleType.FUEL_DROP]: 'Queda de Combustivel',
  [AlertRuleType.COOLANT]: 'Temperatura Alta',
  [AlertRuleType.RPM]: 'RPM Excessivo',
};

// Status display names
export const ALERT_STATUS_LABELS: Record<AlertEventStatus, string> = {
  [AlertEventStatus.NEW]: 'Novo',
  [AlertEventStatus.SEEN]: 'Visto',
  [AlertEventStatus.ACKNOWLEDGED]: 'Reconhecido',
  [AlertEventStatus.RESOLVED]: 'Resolvido',
};

// Status colors for badges
export const ALERT_STATUS_COLORS: Record<AlertEventStatus, string> = {
  [AlertEventStatus.NEW]: 'bg-red-100 text-red-800 border-red-200',
  [AlertEventStatus.SEEN]: 'bg-orange-100 text-orange-800 border-orange-200',
  [AlertEventStatus.ACKNOWLEDGED]: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  [AlertEventStatus.RESOLVED]: 'bg-green-100 text-green-800 border-green-200',
};

// Severity colors
export const ALERT_SEVERITY_COLORS: Record<AlertSeverity, string> = {
  [AlertSeverity.LOW]: 'bg-blue-100 text-blue-800 border-blue-200',
  [AlertSeverity.MEDIUM]: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  [AlertSeverity.HIGH]: 'bg-orange-100 text-orange-800 border-orange-200',
  [AlertSeverity.CRITICAL]: 'bg-red-100 text-red-800 border-red-200',
};

// Severity icons
export const getSeverityIcon = (severity?: AlertSeverity) => {
  switch (severity) {
    case AlertSeverity.CRITICAL:
      return '!!';
    case AlertSeverity.HIGH:
      return '!';
    case AlertSeverity.MEDIUM:
      return '*';
    case AlertSeverity.LOW:
      return '-';
    default:
      return '';
  }
};

interface UseAlertsOptions {
  operationId?: string | null;
  pageSize?: number;
  enableRealtime?: boolean;
  onNewAlert?: (alert: AlertEvent) => void;
}

interface UseAlertsReturn {
  // Data
  alerts: AlertEvent[];
  pagination: AlertEventPagination | null;
  filteredAlerts: AlertEvent[];
  paginatedAlerts: AlertEvent[];
  unreadCount: number;

  // Pagination
  currentPage: number;
  totalPages: number;
  hasMore: boolean;
  loadMore: () => void;

  // Filters
  filter: AlertEventFilter;
  setFilter: (filter: AlertEventFilter) => void;
  applyFilter: (newFilter: Partial<AlertEventFilter>) => void;
  resetFilters: () => void;

  // Selection
  selectedAlerts: string[];
  toggleSelection: (id: string) => void;
  selectAll: () => void;
  deselectAll: () => void;
  selectMultiple: (ids: string[]) => void;

  // Actions
  acknowledgeAlert: (id: string, note?: string) => Promise<void>;
  resolveAlert: (id: string, note?: string) => Promise<void>;
  bulkAcknowledge: (ids: string[], note?: string) => Promise<void>;

  // Loading states
  loading: boolean;
  loadingMore: boolean;
  acknowledgingIds: string[];
  resolvingIds: string[];
  error: Error | null | undefined;

  // Refetch
  refetch: () => void;
}

export function useAlerts(options: UseAlertsOptions = {}): UseAlertsReturn {
  const { operationId, pageSize = 20, enableRealtime = true, onNewAlert } = options;

  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilterState] = useState<AlertEventFilter>({});
  const [selectedAlerts, setSelectedAlerts] = useState<string[]>([]);
  const [acknowledgingIds, setAcknowledgingIds] = useState<string[]>([]);
  const [resolvingIds, setResolvingIds] = useState<string[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);

  // Query for alerts — operationId is passed as ID (string), not Number
  const { data, loading, error, refetch, fetchMore } = useQuery<
    { alertEvents: AlertEventPagination },
    { filter?: AlertEventFilter; pagination?: { page?: number; limit?: number } }
  >(
    GET_ALERT_EVENTS,
    {
      variables: {
        filter: {
          ...filter,
          operationId: operationId || undefined,
        },
        pagination: {
          page: 1,
          limit: pageSize,
        },
      },
      skip: false,
      notifyOnNetworkStatusChange: true,
    }
  );

  // Mutations
  const [acknowledgeMutation] = useMutation(ACKNOWLEDGE_ALERT_EVENT);
  const [resolveMutation] = useMutation(RESOLVE_ALERT_EVENT);
  const [bulkAcknowledgeMutation] = useMutation(BULK_ACKNOWLEDGE_ALERT_EVENTS);

  // Subscription for new alerts — typed via GraphQL codegen.
  // `OnAlertEventCreatedSubscription` is generated from the gql document below
  // and gives us the exact shape of `alertEventCreated` (id, vehicleId,
  // position, status, ...) instead of reaching for `any`.
  useSubscription<OnAlertEventCreatedSubscription>(ALERT_EVENT_CREATED, {
    skip: !enableRealtime,
    onData: ({ data }) => {
      const newAlert = data.data?.alertEventCreated;
      if (newAlert) {
        // Play notification sound
        playNotificationSound();

        // The local AlertEvent type is richer (includes optional fields the
        // subscription payload doesn't carry), so widen through unknown rather
        // than casting from a narrower shape directly.
        onNewAlert?.(newAlert as unknown as AlertEvent);

        // Refetch to include new alert
        refetch();
      }
    },
  });

  // Subscription for updated alerts
  useSubscription(ALERT_EVENT_UPDATED, {
    skip: !enableRealtime,
    onData: () => {
      refetch();
    },
  });

  const alerts = useMemo(() => data?.alertEvents?.items || [], [data]);
  const pagination = data?.alertEvents || null;

  // Count unread (NEW + SEEN) alerts
  const unreadCount = useMemo(() => {
    return alerts.filter(
      (a) => a.status === AlertEventStatus.NEW || a.status === AlertEventStatus.SEEN
    ).length;
  }, [alerts]);

  // Client-side filtering (additional to server-side)
  const filteredAlerts = useMemo(() => {
    let result = [...alerts];
    return result;
  }, [alerts]);

  // Pagination
  const totalPages = Math.ceil((pagination?.total || 0) / pageSize);
  const hasMore = pagination?.hasMore || false;
  const paginatedAlerts = useMemo(() => {
    return filteredAlerts;
  }, [filteredAlerts]);

  // Load more (infinite scroll)
  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore) return;

    setLoadingMore(true);
    try {
      await fetchMore({
        variables: {
          pagination: {
            page: (pagination?.page || 1) + 1,
            limit: pageSize,
          },
        },
      });
      setCurrentPage((prev) => prev + 1);
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, pagination?.page, pageSize, fetchMore]);

  // Filter actions
  const setFilter = useCallback((newFilter: AlertEventFilter) => {
    setFilterState(newFilter);
    setCurrentPage(1);
    setSelectedAlerts([]);
  }, []);

  const applyFilter = useCallback((newFilter: Partial<AlertEventFilter>) => {
    setFilterState((prev) => ({ ...prev, ...newFilter }));
    setCurrentPage(1);
    setSelectedAlerts([]);
  }, []);

  const resetFilters = useCallback(() => {
    setFilterState({
      operationId: operationId || undefined,
    });
    setCurrentPage(1);
    setSelectedAlerts([]);
  }, [operationId]);

  // Selection actions
  const toggleSelection = useCallback((id: string) => {
    setSelectedAlerts((prev) =>
      prev.includes(id) ? prev.filter((alertId) => alertId !== id) : [...prev, id]
    );
  }, []);

  const selectAll = useCallback(() => {
    setSelectedAlerts(filteredAlerts.map((a) => a.id));
  }, [filteredAlerts]);

  const deselectAll = useCallback(() => {
    setSelectedAlerts([]);
  }, []);

  const selectMultiple = useCallback((ids: string[]) => {
    setSelectedAlerts(ids);
  }, []);

  // Acknowledge action
  const acknowledgeAlert = useCallback(
    async (id: string, note?: string) => {
      setAcknowledgingIds((prev) => [...prev, id]);
      try {
        await acknowledgeMutation({
          variables: {
            input: { id, note },
          },
        });
        refetch();
      } catch (err) {
        console.error('Error acknowledging alert:', err);
        throw err;
      } finally {
        setAcknowledgingIds((prev) => prev.filter((alertId) => alertId !== id));
      }
    },
    [acknowledgeMutation, refetch]
  );

  // Resolve action
  const resolveAlert = useCallback(
    async (id: string, note?: string) => {
      setResolvingIds((prev) => [...prev, id]);
      try {
        await resolveMutation({
          variables: {
            input: { id, note },
          },
        });
        refetch();
      } catch (err) {
        console.error('Error resolving alert:', err);
        throw err;
      } finally {
        setResolvingIds((prev) => prev.filter((alertId) => alertId !== id));
      }
    },
    [resolveMutation, refetch]
  );

  // Bulk acknowledge action
  const bulkAcknowledge = useCallback(
    async (ids: string[], note?: string) => {
      setAcknowledgingIds(ids);
      try {
        await bulkAcknowledgeMutation({
          variables: {
            input: { ids, note },
          },
        });
        setSelectedAlerts([]);
        refetch();
      } catch (err) {
        console.error('Error bulk acknowledging alerts:', err);
        throw err;
      } finally {
        setAcknowledgingIds([]);
      }
    },
    [bulkAcknowledgeMutation, refetch]
  );

  return {
    alerts,
    pagination,
    filteredAlerts,
    paginatedAlerts,
    unreadCount,
    currentPage,
    totalPages,
    hasMore,
    loadMore,
    filter,
    setFilter,
    applyFilter,
    resetFilters,
    selectedAlerts,
    toggleSelection,
    selectAll,
    deselectAll,
    selectMultiple,
    acknowledgeAlert,
    resolveAlert,
    bulkAcknowledge,
    loading,
    loadingMore,
    acknowledgingIds,
    resolvingIds,
    error,
    refetch,
  };
}
