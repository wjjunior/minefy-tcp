/// <reference types="cypress" />

/**
 * Mock vehicle data for E2E testing
 * MNY-133: Test data for Vehicle GraphQL CRUD operations
 */

export const mockVehicle = {
  id: '1',
  plate: 'ABC1234',
  model: 'Toyota Hilux',
  year: 2023,
  color: 'Prata',
  type: 'TRUCK',
  status: 'ACTIVE',
  chassis: '9BWZZZ377VT004251',
  operationId: '1',
  currentDeviceId: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

export const mockVehicle2 = {
  id: '2',
  plate: 'XYZ5678',
  model: 'Ford Ranger',
  year: 2022,
  color: 'Preto',
  type: 'TRUCK',
  status: 'ACTIVE',
  chassis: '9BWZZZ377VT004252',
  operationId: '1',
  currentDeviceId: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

export const mockVehicle3 = {
  id: '3',
  plate: 'DEF9012',
  model: 'Chevrolet S10',
  year: 2021,
  color: 'Branco',
  type: 'TRUCK',
  status: 'MAINTENANCE',
  chassis: '9BWZZZ377VT004253',
  operationId: '1',
  currentDeviceId: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

export const mockVehiclesConnection = {
  edges: [
    {
      node: mockVehicle,
      cursor: 'eyJpZCI6MX0=',
    },
    {
      node: mockVehicle2,
      cursor: 'eyJpZCI6Mn0=',
    },
    {
      node: mockVehicle3,
      cursor: 'eyJpZCI6M30=',
    },
  ],
  pageInfo: {
    hasNextPage: false,
    hasPreviousPage: false,
    startCursor: 'eyJpZCI6MX0=',
    endCursor: 'eyJpZCI6M30=',
    totalCount: 3,
  },
}

export const mockCreateVehicleResponse = {
  createVehicle: {
    ...mockVehicle,
    id: '4',
    plate: 'NEW1234',
    model: 'Novo Veículo',
  },
}

export const mockUpdateVehicleResponse = {
  updateVehicle: {
    ...mockVehicle,
    model: 'Toyota Hilux SW4',
    color: 'Branco',
    updatedAt: new Date().toISOString(),
  },
}

export const mockDeleteVehicleResponse = {
  deleteVehicle: {
    ...mockVehicle,
    status: 'INACTIVE',
    updatedAt: new Date().toISOString(),
  },
}

/**
 * GraphQL queries for vehicles
 */
export const GET_VEHICLES_QUERY = `
  query GetVehicles($input: ListVehiclesInput) {
    vehicles(input: $input) {
      edges {
        node {
          id
          plate
          model
          year
          color
          type
          status
          chassis
          operationId
          currentDeviceId
          createdAt
          updatedAt
        }
        cursor
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
        totalCount
      }
    }
  }
`

export const CREATE_VEHICLE_MUTATION = `
  mutation CreateVehicle($input: CreateVehicleInput!) {
    createVehicle(input: $input) {
      id
      plate
      model
      year
      color
      type
      status
      chassis
      operationId
      createdAt
      updatedAt
    }
  }
`

export const UPDATE_VEHICLE_MUTATION = `
  mutation UpdateVehicle($id: ID!, $input: UpdateVehicleInput!) {
    updateVehicle(id: $id, input: $input) {
      id
      plate
      model
      year
      color
      type
      status
      chassis
      updatedAt
    }
  }
`

export const DELETE_VEHICLE_MUTATION = `
  mutation DeleteVehicle($id: ID!) {
    deleteVehicle(id: $id) {
      id
      plate
      status
      updatedAt
    }
  }
`

/**
 * Intercept vehicle GraphQL operations
 */
export const interceptVehicleOperations = () => {
  cy.intercept('POST', '/graphql', (req) => {
    if (req.body.query?.includes('vehicles(')) {
      req.reply({
        data: {
          vehicles: mockVehiclesConnection,
        },
      })
    }
    if (req.body.query?.includes('createVehicle')) {
      req.reply({
        data: mockCreateVehicleResponse,
      })
    }
    if (req.body.query?.includes('updateVehicle')) {
      req.reply({
        data: mockUpdateVehicleResponse,
      })
    }
    if (req.body.query?.includes('deleteVehicle')) {
      req.reply({
        data: mockDeleteVehicleResponse,
      })
    }
  }).as('vehicleOperations')
}
