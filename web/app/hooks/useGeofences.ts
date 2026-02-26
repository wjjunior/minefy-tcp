'use client';

import { useCallback, useState, useEffect } from 'react';
import { useQuery, useSubscription } from '@apollo/client/react/index.js';
import { toast } from 'react-hot-toast';
import { GET_GEOFENCES, GEOFENCE_CREATED_SUBSCRIPTION, GEOFENCE_UPDATED_SUBSCRIPTION } from '../lib/graphql/queries';
import { getUserFriendlyErrorMessage, withRetry } from '../lib/graphql/error-handling';
import { Geofence } from '../types/geofence';

interface GetGeofencesData {
  geofences: Geofence[];
}

interface GetGeofencesVars {
  operationId: string;
}

export interface UseGeofencesReturn {
  geofences: Geofence[];
  loading: boolean;
  error: Error | null;
  errorMessage: string;
  refetch: () => Promise<void>;
  retry: () => Promise<void>;
  isRetrying: boolean;
  hasError: boolean;
  clearError: () => void;
}

/**
 * Hook to fetch and subscribe to geofences with robust error handling and toast notifications
 */
export function useGeofences(operationId: string | null): UseGeofencesReturn {
  const [isRetrying, setIsRetrying] = useState(false);
  const [localError, setLocalError] = useState<Error | null>(null);

  const { data, loading, error, refetch: originalRefetch } = useQuery<GetGeofencesData, GetGeofencesVars>(
    GET_GEOFENCES,
    {
      variables: { operationId: operationId || '' },
      skip: !operationId,
      pollInterval: 30000, // Auto-refresh every 30 seconds as fallback
      notifyOnNetworkStatusChange: true,
    }
  );

  // Handle query errors with toast notification
  useEffect(() => {
    if (error) {
      console.error('useGeofences query error:', error);
      const errorMessage = getUserFriendlyErrorMessage(error);
      setLocalError(error);
      toast.error(errorMessage, {
        position: 'bottom-right',
        duration: 4000,
      });
    }
  }, [error]);

  // Subscribe to real-time updates (if subscriptions are available)
  useSubscription(GEOFENCE_CREATED_SUBSCRIPTION, {
    variables: { operationId: operationId || '' },
    skip: !operationId,
    onData: () => {
      originalRefetch().catch(console.error);
    },
    onError: (err) => {
      console.error('Geofence created subscription error:', err);
    },
  });

  useSubscription(GEOFENCE_UPDATED_SUBSCRIPTION, {
    variables: { operationId: operationId || '' },
    skip: !operationId,
    onData: () => {
      originalRefetch().catch(console.error);
    },
    onError: (err) => {
      console.error('Geofence updated subscription error:', err);
    },
  });

  // Enhanced refetch with retry logic
  const refetch = useCallback(async (): Promise<void> => {
    if (!operationId) return;
    
    try {
      await originalRefetch();
    } catch (err) {
      console.error('Refetch failed:', err);
      throw err;
    }
  }, [operationId, originalRefetch]);

  // Manual retry function with exponential backoff and toast feedback
  const retry = useCallback(async (): Promise<void> => {
    if (!operationId || isRetrying) return;
    
    setIsRetrying(true);
    setLocalError(null);
    const toastId = toast.loading('Tentando novamente...', {
      position: 'bottom-right',
    });

    try {
      await withRetry(
        async () => {
          const result = await originalRefetch();
          if (result.error) {
            throw result.error;
          }
        },
        {
          maxRetries: 3,
          retryDelay: 1000,
          onRetry: (attempt) => {
            console.log(`Retrying geofences fetch (attempt ${attempt})...`);
          },
        }
      );
      toast.success('Geocercas recarregadas com sucesso!', {
        id: toastId,
        position: 'bottom-right',
        duration: 3000,
      });
    } catch (err) {
      const errorMessage = err instanceof Error 
        ? getUserFriendlyErrorMessage(err)
        : 'Falha ao recarregar geocercas após várias tentativas';
      
      setLocalError(err instanceof Error ? err : new Error(String(err)));
      console.error('All retry attempts failed:', err);
      
      toast.error(errorMessage, {
        id: toastId,
        position: 'bottom-right',
        duration: 4000,
      });
    } finally {
      setIsRetrying(false);
    }
  }, [operationId, isRetrying, originalRefetch]);

  const clearError = useCallback(() => {
    setLocalError(null);
  }, []);

  const displayError = localError || error;
  const errorMessage = displayError ? getUserFriendlyErrorMessage(displayError) : '';
  const hasError = !!displayError;

  return {
    geofences: data?.geofences || [],
    loading,
    error: displayError || null,
    errorMessage,
    refetch,
    retry,
    isRetrying,
    hasError,
    clearError,
  };
}
