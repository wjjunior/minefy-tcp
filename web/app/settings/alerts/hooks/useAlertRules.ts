'use client';

import { useState, useMemo, useCallback } from 'react';
import { useQuery, useMutation } from '@apollo/client/react/index.js';
import { gql } from '@apollo/client';
import {
  AlertRule,
  AlertRulePagination,
  AlertRuleFilter,
  AlertRuleType,
  AlertRuleStatus,
} from '../types/alert-rules';

// GraphQL Queries
const GET_ALERT_RULES = gql`
  query GetAlertRules($filter: AlertRuleFilter, $pagination: AlertRulePaginationInput) {
    alertRules(filter: $filter, pagination: $pagination) {
      items {
        id
        operationId
        type
        params
        vehicleScope
        vehicleIds
        channels
        activeHours
        cooldownMin
        status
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

const GET_ALERT_RULE = gql`
  query GetAlertRule($id: ID!) {
    alertRule(id: $id) {
      id
      operationId
      type
      params
      vehicleScope
      vehicleIds
      channels
      activeHours
      cooldownMin
      status
      createdAt
      updatedAt
    }
  }
`;

// GraphQL Mutations
const CREATE_ALERT_RULE = gql`
  mutation CreateAlertRule($input: CreateAlertRuleInput!) {
    createAlertRule(input: $input) {
      id
      operationId
      type
      params
      vehicleScope
      vehicleIds
      channels
      activeHours
      cooldownMin
      status
      createdAt
      updatedAt
    }
  }
`;

const UPDATE_ALERT_RULE = gql`
  mutation UpdateAlertRule($id: ID!, $input: UpdateAlertRuleInput!) {
    updateAlertRule(id: $id, input: $input) {
      id
      operationId
      type
      params
      vehicleScope
      vehicleIds
      channels
      activeHours
      cooldownMin
      status
      createdAt
      updatedAt
    }
  }
`;

const DELETE_ALERT_RULE = gql`
  mutation DeleteAlertRule($id: ID!) {
    deleteAlertRule(id: $id)
  }
`;

const TOGGLE_ALERT_RULE = gql`
  mutation ToggleAlertRule($id: ID!, $active: Boolean!) {
    toggleAlertRule(id: $id, active: $active) {
      id
      status
      updatedAt
    }
  }
`;

interface UseAlertRulesOptions {
  operationId?: string | null;
  pageSize?: number;
}

export function useAlertRules(options: UseAlertRulesOptions = {}) {
  const { operationId, pageSize = 20 } = options;

  // Filter state
  const [filter, setFilter] = useState<AlertRuleFilter>({});
  const [page, setPage] = useState(1);

  // Query
  const { data, loading, error, refetch } = useQuery<{ alertRules: AlertRulePagination }>(
    GET_ALERT_RULES,
    {
      variables: {
        filter: {
          operationId: operationId || undefined,
          type: filter.type,
          status: filter.status,
        },
        pagination: {
          page,
          limit: pageSize,
        },
      },
      skip: !operationId,
      notifyOnNetworkStatusChange: true,
    }
  );

  // Mutations
  const [createAlertRuleMutation, { loading: creating }] = useMutation<{ createAlertRule: AlertRule }>(CREATE_ALERT_RULE);
  const [updateAlertRuleMutation, { loading: updating }] = useMutation<{ updateAlertRule: AlertRule }>(UPDATE_ALERT_RULE);
  const [deleteAlertRuleMutation, { loading: deleting }] = useMutation<{ deleteAlertRule: boolean }>(DELETE_ALERT_RULE);
  const [toggleAlertRuleMutation, { loading: toggling }] = useMutation<{ toggleAlertRule: AlertRule }>(TOGGLE_ALERT_RULE);

  // Derived state
  const alertRules = useMemo(() => data?.alertRules?.items || [], [data]);
  const pagination = useMemo(() => data?.alertRules, [data]);
  const hasMore = useMemo(() => data?.alertRules?.hasMore || false, [data]);

  // Filter handlers
  const applyFilter = useCallback((newFilter: Partial<AlertRuleFilter>) => {
    setFilter((prev) => ({ ...prev, ...newFilter }));
    setPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setFilter({});
    setPage(1);
  }, []);

  // Pagination handlers
  const loadMore = useCallback(() => {
    if (hasMore && !loading) {
      setPage((prev) => prev + 1);
    }
  }, [hasMore, loading]);

  // CRUD operations
  const createAlertRule = useCallback(
    async (input: {
      operationId: string;
      type: AlertRuleType;
      params: Record<string, unknown>;
      vehicleScope: string;
      vehicleIds?: string[] | null;
      channels: string[];
      activeHours?: Record<string, unknown> | null;
      cooldownMin: number;
      status?: AlertRuleStatus;
    }) => {
      const result = await createAlertRuleMutation({
        variables: {
          input: {
            operationId: input.operationId,
            type: input.type,
            params: input.params,
            vehicleScope: input.vehicleScope,
            vehicleIds: input.vehicleIds,
            channels: input.channels,
            activeHours: input.activeHours,
            cooldownMin: input.cooldownMin,
            status: input.status || AlertRuleStatus.ACTIVE,
          },
        },
      });
      await refetch();
      return result.data?.createAlertRule;
    },
    [createAlertRuleMutation, refetch]
  );

  const updateAlertRule = useCallback(
    async (
      id: string,
      input: Partial<{
        type: AlertRuleType;
        params: Record<string, unknown>;
        vehicleScope: string;
        vehicleIds: string[] | null;
        channels: string[];
        activeHours: Record<string, unknown> | null;
        cooldownMin: number;
        status: AlertRuleStatus;
      }>
    ) => {
      const result = await updateAlertRuleMutation({
        variables: {
          id,
          input: {
            type: input.type,
            params: input.params,
            vehicleScope: input.vehicleScope,
            vehicleIds: input.vehicleIds,
            channels: input.channels,
            activeHours: input.activeHours,
            cooldownMin: input.cooldownMin,
            status: input.status,
          },
        },
      });
      await refetch();
      return result.data?.updateAlertRule;
    },
    [updateAlertRuleMutation, refetch]
  );

  const deleteAlertRule = useCallback(
    async (id: string) => {
      const result = await deleteAlertRuleMutation({
        variables: { id },
      });
      await refetch();
      return result.data?.deleteAlertRule;
    },
    [deleteAlertRuleMutation, refetch]
  );

  const toggleAlertRule = useCallback(
    async (id: string, active: boolean) => {
      const result = await toggleAlertRuleMutation({
        variables: { id, active },
      });
      await refetch();
      return result.data?.toggleAlertRule;
    },
    [toggleAlertRuleMutation, refetch]
  );

  return {
    // Data
    alertRules,
    pagination,
    loading,
    error,
    hasMore,

    // Filter
    filter,
    applyFilter,
    resetFilters,

    // Pagination
    page,
    setPage,
    loadMore,

    // CRUD
    createAlertRule,
    updateAlertRule,
    deleteAlertRule,
    toggleAlertRule,

    // Loading states
    creating,
    updating,
    deleting,
    toggling,

    // Refetch
    refetch,
  };
}

export function useAlertRule(id?: string) {
  const { data, loading, error, refetch } = useQuery<{ alertRule: AlertRule }>(GET_ALERT_RULE, {
    variables: { id },
    skip: !id,
  });

  return {
    alertRule: data?.alertRule,
    loading,
    error,
    refetch,
  };
}
