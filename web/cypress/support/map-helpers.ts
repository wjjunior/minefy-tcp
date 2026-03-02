/// <reference types="cypress" />

/**
 * Mock vehicle data for consistent testing
 */
export const mockVehicles = [
  {
    id: 'vehicle-1',
    plate: 'ABC1234',
    brand: 'Toyota',
    model: 'Hilux',
    year: 2022,
    status: 'moving',
    position: {
      lat: -19.9167,
      lng: -43.9345,
      speed: 60,
      heading: 45,
      timestamp: new Date().toISOString(),
    },
    driver: {
      id: 'driver-1',
      name: 'João Silva',
      phone: '(31) 99999-9999',
    },
    lastUpdate: new Date().toISOString(),
  },
  {
    id: 'vehicle-2',
    plate: 'XYZ5678',
    brand: 'Ford',
    model: 'Ranger',
    year: 2021,
    status: 'idle',
    position: {
      lat: -19.9267,
      lng: -43.9445,
      speed: 0,
      heading: 0,
      timestamp: new Date().toISOString(),
    },
    driver: {
      id: 'driver-2',
      name: 'Maria Santos',
      phone: '(31) 88888-8888',
    },
    lastUpdate: new Date().toISOString(),
  },
  {
    id: 'vehicle-3',
    plate: 'DEF9012',
    brand: 'Chevrolet',
    model: 'S10',
    year: 2023,
    status: 'offline',
    position: null,
    driver: null,
    lastUpdate: new Date(Date.now() - 3600000).toISOString(),
  },
]

/**
 * Mock geofence data
 */
export const mockGeofences = [
  {
    id: 'geofence-1',
    name: 'Área Restrita A',
    type: 'polygon',
    geometry: {
      coordinates: [[
        [-43.94, -19.92],
        [-43.93, -19.92],
        [-43.93, -19.91],
        [-43.94, -19.91],
        [-43.94, -19.92],
      ]],
    },
    color: '#EF4444',
  },
]

/**
 * Intercept GraphQL queries
 */
export const interceptGraphQL = () => {
  cy.intercept('POST', '/graphql', (req) => {
    if (req.body.query.includes('vehicles')) {
      req.reply({
        data: {
          vehicles: mockVehicles,
        },
      })
    }
    if (req.body.query.includes('geofences')) {
      req.reply({
        data: {
          geofences: mockGeofences,
        },
      })
    }
  }).as('graphql')
}

/**
 * Wait for map tiles to load
 */
export const waitForMapTiles = () => {
  cy.get('.leaflet-tile-loaded', { timeout: 10000 }).should('exist')
}

/**
 * Get vehicle marker by plate
 */
export const getVehicleMarker = (plate: string) => {
  return cy.get(`.custom-vehicle-marker`).filter(`:contains("${plate}")`)
}
