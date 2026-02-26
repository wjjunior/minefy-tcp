'use client';

import { useState, useCallback } from 'react';
import { useMutation, ApolloError } from '@apollo/client/react/index.js';
import { gql } from '@apollo/client';
import { toast } from 'react-hot-toast';
import { Geofence, GeofenceType, GeofenceTriggerOn } from '../types/geofence';
import { 
  getUserFriendlyErrorMessage, 
  withRetry, 
  extractErrorType,
  GraphQLErrorType 
} from '../lib/graphql/error-handling';

const CREATE_GEOFENCE = gql`
  mutation CreateGeofence($input: CreateGeofenceInput!) {
    createGeofence(input: $input) {
      id
      operationId
      name
      type
      geometry {
        type
        coordinates
      }
      color
      triggerOn
      activeHours {
        days
        startTime
        endTime
      }
      vehicleIds
      status
      createdAt
      updatedAt
    }
  }
`;

const UPDATE_GEOFENCE = gql`
  mutation UpdateGeofence($id: ID!, $input: UpdateGeofenceInput!) {
    updateGeofence(id: $id, input: $input) {
      id
      operationId
      name
      type
      geometry {
        type
        coordinates
      }
      color
      triggerOn
      activeHours {
        days
        startTime
        endTime
      }
      vehicleIds
      status
      createdAt
      updatedAt
    }
  }
`;

const DELETE_GEOFENCE = gql`
  mutation DeleteGeofence($id: ID!) {
    deleteGeofence(id: $id)
  }
`;

export interface CreateGeofenceInput {
  operationId: string;
  name: string;
  type: GeofenceType;
  geometry: {
    type: string;
    coordinates: number[][][] | number[];
  };
  color: string;
  triggerOn: GeofenceTriggerOn;
  activeHours?: {
    days?: string[];
    startTime?: string;
    endTime?: string;
  } | null;
  vehicleIds?: number[] | null;
}

export interface UpdateGeofenceInput extends Partial<CreateGeofenceInput> {
  status?: import('../types/geofence').GeofenceStatus;
}

interface CreateGeofenceData {
  createGeofence: Geofence;
}

interface UpdateGeofenceData {
  updateGeofence: Geofence;
}

interface DeleteGeofenceData {
  deleteGeofence: boolean;
}

interface CreateGeofenceVars {
  input: CreateGeofenceInput;
}

interface UpdateGeofenceVars {
  id: string;
  input: UpdateGeofenceInput;
}

interface DeleteGeofenceVars {
  id: string;
}

export interface MutationError {
  message: string;
  type: GraphQLErrorType;
  retryable: boolean;
}

export interface UseCreateGeofenceReturn {
  createGeofence: (input: CreateGeofenceInput, options?: { retry?: boolean; showToast?: boolean }) => Promise<Geofence>;
  updateGeofence: (id: string, input: UpdateGeofenceInput, options?: { retry?: boolean; showToast?: boolean }) => Promise<Geofence>;
  deleteGeofence: (id: string, options?: { retry?: boolean; showToast?: boolean }) => Promise<boolean>;
  loading: boolean;
  error: MutationError | null;
  clearError: () => void;
  isRetrying: boolean;
}

/**
 * Extract mutation error with detailed information
 */
function extractMutationError(err: ApolloError | Error | null | undefined): MutationError | null {
  if (!err) return null;
  
  const errorType = extractErrorType(err);
  const message = getUserFriendlyErrorMessage(err);
  
  // Determine if error is retryable
  const retryable = ['NETWORK_ERROR', 'TIMEOUT_ERROR', 'SERVER_ERROR'].includes(errorType);
  
  return {
    message,
    type: errorType,
    retryable,
  };
}

/**
 * Hook to manage geofence CRUD operations with error handling, retry logic, and toast notifications
 */
export function useCreateGeofence(): UseCreateGeofenceReturn {
  const [isRetrying, setIsRetrying] = useState(false);
  const [mutationError, setMutationError] = useState<MutationError | null>(null);

  const handleMutationError = (err: ApolloError, operation: string) => {
    const mutationErr = extractMutationError(err);
    setMutationError(mutationErr);
    
    // Show error toast with user-friendly message
    toast.error(mutationErr?.message || `Erro ao ${operation}`, {
      position: 'bottom-right',
      duration: 4000,
    });
  };

  const [createMutation, { loading: createLoading }] = useMutation<CreateGeofenceData, CreateGeofenceVars>(CREATE_GEOFENCE, {
    onError: (err) => {
      handleMutationError(err, 'criar geocerca');
    },
  });
  
  const [updateMutation, { loading: updateLoading }] = useMutation<UpdateGeofenceData, UpdateGeofenceVars>(UPDATE_GEOFENCE, {
    onError: (err) => {
      handleMutationError(err, 'atualizar geocerca');
    },
  });
  
  const [deleteMutation, { loading: deleteLoading }] = useMutation<DeleteGeofenceData, DeleteGeofenceVars>(DELETE_GEOFENCE, {
    onError: (err) => {
      handleMutationError(err, 'deletar geocerca');
    },
  });

  const clearError = useCallback(() => {
    setMutationError(null);
  }, []);

  const createGeofence = useCallback(async (
    input: CreateGeofenceInput, 
    options: { retry?: boolean; showToast?: boolean } = {}
  ): Promise<Geofence> => {
    const { retry = true, showToast = true } = options;
    setMutationError(null);
    setIsRetrying(false);
    let toastId: string | undefined;

    const executeMutation = async (): Promise<Geofence> => {
      const { data, errors } = await createMutation({
        variables: { input },
      });
      
      if (errors && errors.length > 0) {
        throw new ApolloError({ graphQLErrors: errors });
      }
      
      if (!data) {
        throw new Error('Failed to create geofence: No data returned');
      }
      
      return data.createGeofence;
    };

    try {
      if (retry) {
        if (showToast) {
          toastId = toast.loading('Criando geocerca...', {
            position: 'bottom-right',
          });
        }

        const result = await withRetry(executeMutation, {
          maxRetries: 3,
          retryDelay: 1000,
          onRetry: (attempt) => {
            setIsRetrying(true);
            console.log(`Retrying create geofence (attempt ${attempt})...`);
          },
        });

        if (showToast && toastId) {
          toast.success('Geocerca criada com sucesso!', {
            id: toastId,
            position: 'bottom-right',
            duration: 3000,
          });
        }

        return result;
      } else {
        return await executeMutation();
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      const mutationErr = extractMutationError(error as ApolloError);
      setMutationError(mutationErr);
      
      if (showToast && toastId) {
        toast.dismiss(toastId);
      }
      
      throw error;
    } finally {
      setIsRetrying(false);
    }
  }, [createMutation]);

  const updateGeofence = useCallback(async (
    id: string, 
    input: UpdateGeofenceInput,
    options: { retry?: boolean; showToast?: boolean } = {}
  ): Promise<Geofence> => {
    const { retry = true, showToast = true } = options;
    setMutationError(null);
    setIsRetrying(false);
    let toastId: string | undefined;

    const executeMutation = async (): Promise<Geofence> => {
      const { data, errors } = await updateMutation({
        variables: { id, input },
      });
      
      if (errors && errors.length > 0) {
        throw new ApolloError({ graphQLErrors: errors });
      }
      
      if (!data) {
        throw new Error('Failed to update geofence: No data returned');
      }
      
      return data.updateGeofence;
    };

    try {
      if (retry) {
        if (showToast) {
          toastId = toast.loading('Atualizando geocerca...', {
            position: 'bottom-right',
          });
        }

        const result = await withRetry(executeMutation, {
          maxRetries: 3,
          retryDelay: 1000,
          onRetry: (attempt) => {
            setIsRetrying(true);
            console.log(`Retrying update geofence (attempt ${attempt})...`);
          },
        });

        if (showToast && toastId) {
          toast.success('Geocerca atualizada com sucesso!', {
            id: toastId,
            position: 'bottom-right',
            duration: 3000,
          });
        }

        return result;
      } else {
        return await executeMutation();
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      const mutationErr = extractMutationError(error as ApolloError);
      setMutationError(mutationErr);
      
      if (showToast && toastId) {
        toast.dismiss(toastId);
      }
      
      throw error;
    } finally {
      setIsRetrying(false);
    }
  }, [updateMutation]);

  const deleteGeofence = useCallback(async (
    id: string,
    options: { retry?: boolean; showToast?: boolean } = {}
  ): Promise<boolean> => {
    const { retry = true, showToast = true } = options;
    setMutationError(null);
    setIsRetrying(false);
    let toastId: string | undefined;

    const executeMutation = async (): Promise<boolean> => {
      const { data, errors } = await deleteMutation({
        variables: { id },
      });
      
      if (errors && errors.length > 0) {
        throw new ApolloError({ graphQLErrors: errors });
      }
      
      return data?.deleteGeofence ?? false;
    };

    try {
      if (retry) {
        if (showToast) {
          toastId = toast.loading('Deletando geocerca...', {
            position: 'bottom-right',
          });
        }

        const result = await withRetry(executeMutation, {
          maxRetries: 3,
          retryDelay: 1000,
          onRetry: (attempt) => {
            setIsRetrying(true);
            console.log(`Retrying delete geofence (attempt ${attempt})...`);
          },
        });

        if (showToast && toastId) {
          toast.success('Geocerca deletada com sucesso!', {
            id: toastId,
            position: 'bottom-right',
            duration: 3000,
          });
        }

        return result;
      } else {
        return await executeMutation();
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      const mutationErr = extractMutationError(error as ApolloError);
      setMutationError(mutationErr);
      
      if (showToast && toastId) {
        toast.dismiss(toastId);
      }
      
      throw error;
    } finally {
      setIsRetrying(false);
    }
  }, [deleteMutation]);

  return {
    createGeofence,
    updateGeofence,
    deleteGeofence,
    loading: createLoading || updateLoading || deleteLoading,
    error: mutationError,
    clearError,
    isRetrying,
  };
}
