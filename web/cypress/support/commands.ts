/// <reference types="cypress" />

import { mockVehicles, mockGeofences } from './map-helpers'

declare global {
  namespace Cypress {
    interface Chainable {
      /**
       * Login with test credentials
       */
      login(): Chainable<void>
      
      /**
       * Mock GraphQL API responses
       */
      mockGraphQL(): Chainable<void>
      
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
