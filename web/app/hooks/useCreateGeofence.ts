'use client';

import { useMutation } from '@apollo/client/react/index.js';
import { gql } from '@apollo/client';
import { Geofence, GeofenceType, GeofenceTriggerOn } from '../types/geofence';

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

export interface UpdateGeofenceInput extends Partial<CreateGeofenceInput> {}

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

export interface UseCreateGeofenceReturn {
  createGeofence: (input: CreateGeofenceInput) => Promise<Geofence>;
  updateGeofence: (id: string, input: UpdateGeofenceInput) => Promise<Geofence>;
  deleteGeofence: (id: string) => Promise<boolean>;
  loading: boolean;
  error: Error | null | undefined;
}

/**
 * Hook to manage geofence CRUD operations
 */
export function useCreateGeofence(): UseCreateGeofenceReturn {
  const [createMutation, { loading: createLoading, error: createError }] = useMutation<CreateGeofenceData, CreateGeofenceVars>(CREATE_GEOFENCE);
  const [updateMutation, { loading: updateLoading, error: updateError }] = useMutation<UpdateGeofenceData, UpdateGeofenceVars>(UPDATE_GEOFENCE);
  const [deleteMutation, { loading: deleteLoading, error: deleteError }] = useMutation<DeleteGeofenceData, DeleteGeofenceVars>(DELETE_GEOFENCE);

  const createGeofence = async (input: CreateGeofenceInput): Promise<Geofence> => {
    const { data } = await createMutation({
      variables: { input },
    });
    if (!data) {
      throw new Error('Failed to create geofence');
    }
    return data.createGeofence;
  };

  const updateGeofence = async (id: string, input: UpdateGeofenceInput): Promise<Geofence> => {
    const { data } = await updateMutation({
      variables: { id, input },
    });
    if (!data) {
      throw new Error('Failed to update geofence');
    }
    return data.updateGeofence;
  };

  const deleteGeofence = async (id: string): Promise<boolean> => {
    const { data } = await deleteMutation({
      variables: { id },
    });
    return data?.deleteGeofence ?? false;
  };

  return {
    createGeofence,
    updateGeofence,
    deleteGeofence,
    loading: createLoading || updateLoading || deleteLoading,
    error: createError || updateError || deleteError,
  };
}
