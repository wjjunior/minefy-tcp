/// <reference types="cypress" />

import { mockVehicles, mockGeofences } from './map-helpers'
import {
  mockTenants,
  mockUsers,
  mockOperations,
  mockVehicles as mockAdminVehicles,
  mockDevices,
  mockDashboardKPIs,
  mockTelemetryData,
  mockAlerts,
} from './admin-helpers'

declare global {
  namespace Cypress {
    interface Chainable {
      /**
       * Login with test credentials
       */
      login(): Chainable<void>
      
      /**
       * Login as Super Admin
       */
      loginAsSuperAdmin(): Chainable<void>
      
      /**
       * Login as Owner
       */
      loginAsOwner(): Chainable<void>
      
      /**
       * Login as Admin
       */
      loginAsAdmin(): Chainable<void>

      /**
       * Login as Viewer
       */
      loginAsViewer(): Chainable<void>

      /**
       * Mock GraphQL API responses
       */
      mockGraphQL(): Chainable<void>
      
      /**
       * Mock Admin GraphQL responses
       */
      mockAdminGraphQL(): Chainable<void>
      
      /**
       * Mock Dashboard GraphQL responses
       */
      mockDashboardGraphQL(): Chainable<void>
      
      /**
       * Wait for map to be fully loaded
       */
      waitForMap(): Chainable<void>
      
      /**
       * Get map container element
       */
      getMap(): Chainable<JQuery<HTMLElement>>
      
      /**
       * Click on a vehicle marker by plate
       */
      clickVehicleMarker(plate: string): Chainable<void>
      
      /**
       * Toggle fullscreen mode
       */
      toggleFullscreen(): Chainable<void>
      
      /**
       * Check if element is in fullscreen
       */
      isFullscreen(): Chainable<boolean>
      
      /**
       * Open action menu for table row
       */
      openActionMenu(rowIndex: number): Chainable<void>
      
      /**
       * Close action menu
       */
      closeActionMenu(): Chainable<void>
      
      /**
       * Confirm dialog
       */
      confirmDialog(): Chainable<void>
      
      /**
       * Wait for table to load
       */
      waitForTable(): Chainable<void>
      
      /**
       * Select dropdown option
       */
      selectDropdownOption(selector: string, option: string): Chainable<void>
      
      /**
       * Check mobile viewport
       */
      checkMobileViewport(): Chainable<void>
      
      /**
       * Check tablet viewport
       */
      checkTabletViewport(): Chainable<void>
      
      /**
       * Trigger touch event
       */
      triggerTouch(event: string, options?: object): Chainable<JQuery<HTMLElement>>
      
      /**
       * Create a geofence for testing
       */
      createGeofence(geofence: Partial<{
        name: string;
        type: 'polygon' | 'circle' | 'rectangle';
        color: string;
        triggerOn: 'enter' | 'exit' | 'both';
        status: 'active' | 'inactive';
        center: { lat: number; lng: number };
        radius: number;
      }>): Chainable<void>
      
      /**
       * Mock vehicle position for geofence tests
       */
      mockVehiclePosition(position: {
        vehicleId: string;
        lat: number;
        lng: number;
        speed?: number;
        heading?: number;
        status?: string;
        currentGeofence?: string;
      }): Chainable<void>
      
      /**
       * Pan map by offset
       */
      panBy(x: number, y: number): Chainable<void>
    }
  }
}

// Login command
Cypress.Commands.add('login', () => {
  cy.session('user', () => {
    cy.visit('/login')
    cy.get('input[name="email"]').type('test@example.com')
    cy.get('input[name="password"]').type('password123')
    cy.get('button[type="submit"]').click()
    cy.url().should('not.include', '/login')
  })
})

// Login as Super Admin
Cypress.Commands.add('loginAsSuperAdmin', () => {
  cy.session('superadmin', () => {
    cy.visit('/admin/login')
    cy.get('input[name="email"]').type('superadmin@minefy.com')
    cy.get('input[name="password"]').type('admin123')
    cy.get('button[type="submit"]').click()
    cy.url().should('include', '/admin')
  })
})

// Login as Owner
Cypress.Commands.add('loginAsOwner', () => {
  cy.session('owner', () => {
    cy.visit('/admin/login')
    cy.get('input[name="email"]').type('owner@mineracao-xyz.com')
    cy.get('input[name="password"]').type('owner123')
    cy.get('button[type="submit"]').click()
    cy.url().should('include', '/admin')
  })
})

// Login as Admin
Cypress.Commands.add('loginAsAdmin', () => {
  cy.session('admin', () => {
    cy.visit('/admin/login')
    cy.get('input[name="email"]').type('admin@mineracao-xyz.com')
    cy.get('input[name="password"]').type('admin123')
    cy.get('button[type="submit"]').click()
    cy.url().should('include', '/admin')
  })
})

// Login as Viewer
Cypress.Commands.add('loginAsViewer', () => {
  cy.session('viewer', () => {
    cy.visit('/admin/login')
    cy.get('input[name="email"]').type('viewer@construtora-abc.com')
    cy.get('input[name="password"]').type('viewer123')
    cy.get('button[type="submit"]').click()
    cy.url().should('include', '/admin')
  })
})

// Mock GraphQL command
Cypress.Commands.add('mockGraphQL', () => {
  cy.intercept('POST', '/graphql', (req) => {
    if (req.body.query?.includes('vehicles')) {
      req.reply({
        data: {
          vehicles: mockVehicles,
        },
      })
    }
    if (req.body.query?.includes('geofences')) {
      req.reply({
        data: {
          geofences: mockGeofences,
        },
      })
    }
  }).as('graphql')
})

// Mock Admin GraphQL
Cypress.Commands.add('mockAdminGraphQL', () => {
  cy.intercept('POST', '/graphql', (req) => {
    const query = req.body.query || ''
    
    // Tenants queries
    if (query.includes('tenants') && query.includes('Tenant')) {
      req.reply({
        data: {
          tenants: mockTenants,
        },
      })
    }
    
    // Users queries
    if (query.includes('users') && query.includes('User')) {
      req.reply({
        data: {
          users: mockUsers,
        },
      })
    }
    
    // Operations queries
    if (query.includes('operations') && query.includes('Operation')) {
      req.reply({
        data: {
          operations: mockOperations,
        },
      })
    }
    
    // Vehicles queries
    if (query.includes('vehicles') && query.includes('edges')) {
      req.reply({
        data: {
          vehicles: {
            edges: mockAdminVehicles.map(v => ({ node: v })),
            totalCount: mockAdminVehicles.length,
          },
        },
      })
    }
    
    // Devices queries
    if (query.includes('devices') && query.includes('Device')) {
      req.reply({
        data: {
          devices: mockDevices,
        },
      })
    }
    
    // Mutations
    if (query.includes('mutation')) {
      req.reply({
        data: {
          success: true,
        },
      })
    }
  }).as('adminGraphql')
})

// Mock Dashboard GraphQL
Cypress.Commands.add('mockDashboardGraphQL', () => {
  cy.intercept('POST', '/graphql', (req) => {
    const query = req.body.query || ''
    
    if (query.includes('kpis') || query.includes('dashboardStats')) {
      req.reply({
        data: {
          dashboardStats: mockDashboardKPIs,
        },
      })
    }
    
    if (query.includes('telemetry') || query.includes('vehicleStats')) {
      req.reply({
        data: {
          vehicleStats: mockTelemetryData,
        },
      })
    }
    
    if (query.includes('alerts')) {
      req.reply({
        data: {
          alerts: mockAlerts,
        },
      })
    }
    
    if (query.includes('vehicles')) {
      req.reply({
        data: {
          vehicles: mockAdminVehicles,
        },
      })
    }
  }).as('dashboardGraphql')
})

// Wait for map command
Cypress.Commands.add('waitForMap', () => {
  cy.get('.leaflet-container', { timeout: 10000 }).should('be.visible')
  cy.get('.leaflet-tile-loaded', { timeout: 10000 }).should('exist')
})

// Get map command
Cypress.Commands.add('getMap', () => {
  return cy.get('.leaflet-container')
})

// Click vehicle marker command
Cypress.Commands.add('clickVehicleMarker', (plate: string) => {
  // Find marker by plate text in tooltip
  cy.get('.leaflet-tooltip-content')
    .contains(plate)
    .closest('.leaflet-marker-icon')
    .click({ force: true })
})

// Toggle fullscreen command
Cypress.Commands.add('toggleFullscreen', () => {
  cy.get('.leaflet-control-container').within(() => {
    cy.get('button[title="Tela cheia"]').click()
  })
})

// Check fullscreen command
Cypress.Commands.add('isFullscreen', () => {
  return cy.document().then((doc) => {
    return !!doc.fullscreenElement
  })
})

// Open action menu for table row
Cypress.Commands.add('openActionMenu', (rowIndex: number) => {
  cy.get('table tbody tr').eq(rowIndex).find('button').first().click()
})

// Close action menu
Cypress.Commands.add('closeActionMenu', () => {
  cy.get('body').click(0, 0)
})

// Confirm dialog
Cypress.Commands.add('confirmDialog', () => {
  cy.on('window:confirm', () => true)
})

// Wait for table to load
Cypress.Commands.add('waitForTable', () => {
  cy.get('table', { timeout: 10000 }).should('be.visible')
})

// Select dropdown option
Cypress.Commands.add('selectDropdownOption', (selector: string, option: string) => {
  cy.get(selector).click()
  cy.contains(option).click()
})

// Check mobile viewport
Cypress.Commands.add('checkMobileViewport', () => {
  cy.viewport('iphone-x')
  cy.get('body').should('be.visible')
})

// Check tablet viewport
Cypress.Commands.add('checkTabletViewport', () => {
  cy.viewport('ipad-2')
  cy.get('body').should('be.visible')
})

// Trigger touch event
Cypress.Commands.add('triggerTouch', { prevSubject: 'element' }, (subject, event, options = {}) => {
  const touchEvent = new TouchEvent(event, {
    bubbles: true,
    cancelable: true,
    ...options,
  })
  subject[0].dispatchEvent(touchEvent)
  return cy.wrap(subject)
})

// Create geofence command for testing
Cypress.Commands.add('createGeofence', (geofence) => {
  const defaultGeofence = {
    name: 'Test Geofence',
    type: 'polygon',
    color: '#3B82F6',
    triggerOn: 'enter',
    status: 'active',
  }
  
  const geofenceData = { ...defaultGeofence, ...geofence }
  
  // Mock the create geofence mutation
  cy.intercept('POST', '/graphql', (req) => {
    if (req.body.query?.includes('createGeofence') || req.body.query?.includes('CreateGeofence')) {
      req.reply({
        data: {
          createGeofence: {
            id: `geofence-${Date.now()}`,
            ...geofenceData,
            operationId: 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        },
      })
    }
  }).as('createGeofence')
  
  // Return the geofence data for assertions
  cy.wrap(geofenceData)
})

// Mock vehicle position for geofence detection tests
Cypress.Commands.add('mockVehiclePosition', (position) => {
  cy.intercept('POST', '/graphql', (req) => {
    if (req.body.query?.includes('vehiclePosition') || req.body.query?.includes('VehiclePosition')) {
      req.reply({
        data: {
          vehiclePosition: {
            vehicleId: position.vehicleId,
            position: {
              lat: position.lat,
              lng: position.lng,
              speed: position.speed || 0,
              heading: position.heading || 0,
              timestamp: new Date().toISOString(),
            },
            status: position.status || 'moving',
            currentGeofence: position.currentGeofence || null,
          },
        },
      })
    }
  }).as('vehiclePosition')
})

// Pan map by offset
Cypress.Commands.add('panBy', { prevSubject: true }, (subject, x, y) => {
  cy.wrap(subject).trigger('mousedown', { button: 0, clientX: 400, clientY: 300 })
  cy.wrap(subject).trigger('mousemove', { clientX: 400 + x, clientY: 300 + y })
  cy.wrap(subject).trigger('mouseup')
})
