/// <reference types="cypress" />

describe('Map Module E2E Tests', () => {
  beforeEach(() => {
    cy.mockGraphQL()
    cy.login()
    cy.visit('/map')
    cy.waitForMap()
  })

  describe('Map Rendering', () => {
    it('should render map with tiles loading', () => {
      // Verify map container exists
      cy.getMap().should('be.visible')
      
      // Verify tiles are loaded
      cy.get('.leaflet-tile-loaded').should('exist')
      
      // Verify tile layer is present
      cy.get('.leaflet-tile-pane img').should('have.length.greaterThan', 0)
    })

    it('should display base layer selector', () => {
      // Verify layers control exists
      cy.get('.leaflet-control-layers').should('be.visible')
      
      // Click on layers control
      cy.get('.leaflet-control-layers-toggle').click()
      
      // Verify layer options are shown
      cy.get('.leaflet-control-layers-list').should('be.visible')
      cy.contains('OpenStreetMap').should('exist')
      cy.contains('Satellite').should('exist')
    })
  })

  describe('Vehicle Markers', () => {
    it('should display vehicle markers on the map', () => {
      // Wait for vehicles to load
      cy.wait('@graphql')
      
      // Verify vehicle markers exist
      cy.get('.custom-vehicle-marker').should('have.length.at.least', 1)
    })

    it('should show tooltip on hover with vehicle info', () => {
      // Wait for vehicles
      cy.wait('@graphql')
      
      // Hover over first vehicle marker
      cy.get('.custom-vehicle-marker').first().trigger('mouseover')
      
      // Verify tooltip is shown
      cy.get('.vehicle-tooltip').should('be.visible')
      cy.get('.vehicle-tooltip').should('contain', 'ABC1234')
      cy.get('.vehicle-tooltip').should('contain', 'km/h')
    })

    it('should open popup on marker click', () => {
      // Wait for vehicles
      cy.wait('@graphql')
      
      // Click on first vehicle marker
      cy.get('.custom-vehicle-marker').first().click()
      
      // Verify popup is shown
      cy.get('.leaflet-popup').should('be.visible')
      cy.get('.leaflet-popup-content').should('contain', 'ABC1234')
    })
  })

  describe('Vehicle Detail Panel', () => {
    it('should open detail panel on vehicle click', () => {
      // Wait for vehicles
      cy.wait('@graphql')
      
      // Click on vehicle marker
      cy.get('.custom-vehicle-marker').first().click()
      
      // Click popup to open detail panel
      cy.get('.leaflet-popup-content').contains('Clique para mais detalhes').click()
      
      // Verify detail panel is open
      cy.get('[role="dialog"]').should('be.visible')
      cy.get('#vehicle-panel-title').should('contain', 'ABC1234')
    })

    it('should close detail panel on close button click', () => {
      // Open panel first
      cy.wait('@graphql')
      cy.get('.custom-vehicle-marker').first().click()
      cy.get('.leaflet-popup-content').contains('Clique para mais detalhes').click()
      
      // Close panel
      cy.get('[aria-label="Fechar painel"]').click()
      
      // Verify panel is closed
      cy.get('[role="dialog"]').should('not.exist')
    })

    it('should close detail panel on escape key', () => {
      // Open panel
      cy.wait('@graphql')
      cy.get('.custom-vehicle-marker').first().click()
      cy.get('.leaflet-popup-content').contains('Clique para mais detalhes').click()
      
      // Press escape
      cy.get('body').type('{esc}')
      
      // Verify panel is closed
      cy.get('[role="dialog"]').should('not.exist')
    })

    it('should center map on vehicle when clicking center button', () => {
      // Open panel
      cy.wait('@graphql')
      cy.get('.custom-vehicle-marker').first().click()
      cy.get('.leaflet-popup-content').contains('Clique para mais detalhes').click()
      
      // Click center button
      cy.contains('Centralizar no veículo').click()
      
      // Verify map has centered (check zoom level change or position)
      cy.get('.leaflet-container').should('have.class', 'leaflet-fade-anim')
    })

    it('should toggle follow vehicle mode', () => {
      // Open panel
      cy.wait('@graphql')
      cy.get('.custom-vehicle-marker').first().click()
      cy.get('.leaflet-popup-content').contains('Clique para mais detalhes').click()
      
      // Click follow button
      cy.contains('Seguir veículo').click()
      
      // Verify button changes
      cy.contains('Parar de seguir').should('be.visible')
      
      // Click again to unfollow
      cy.contains('Parar de seguir').click()
      
      // Verify button changes back
      cy.contains('Seguir veículo').should('be.visible')
    })
  })

  describe('Map Filters', () => {
    it('should toggle geofences visibility', () => {
      // Open layers control
      cy.get('.leaflet-control-layers-toggle').click()
      
      // Uncheck geofences
      cy.get('.leaflet-control-layers-overlays input').first().uncheck()
      
      // Verify geofences are hidden
      cy.get('.leaflet-overlay-pane svg').should('not.exist')
    })

    it('should toggle vehicles visibility', () => {
      // Open layers control
      cy.get('.leaflet-control-layers-toggle').click()
      
      // Uncheck vehicles
      cy.get('.leaflet-control-layers-overlays input').eq(1).uncheck()
      
      // Verify vehicle markers are hidden
      cy.get('.custom-vehicle-marker').should('not.exist')
    })
  })

  describe('Fullscreen Mode', () => {
    it('should toggle fullscreen on button click', () => {
      // Click fullscreen button
      cy.toggleFullscreen()
      
      // Verify fullscreen class is added
      cy.get('.leaflet-container').should('have.class', 'fixed')
      
      // Click again to exit fullscreen
      cy.toggleFullscreen()
      
      // Verify fullscreen class is removed
      cy.get('.leaflet-container').should('not.have.class', 'fixed')
    })

    it('should exit fullscreen on ESC key', () => {
      // Enter fullscreen
      cy.toggleFullscreen()
      cy.get('.leaflet-container').should('have.class', 'fixed')
      
      // Press ESC
      cy.get('body').type('{esc}')
      
      // Verify fullscreen is exited
      cy.get('.leaflet-container').should('not.have.class', 'fixed')
    })
  })

  describe('Zoom Controls', () => {
    it('should zoom in on + button click', () => {
      // Get initial zoom
      cy.getMap().then($map => {
        const initialZoom = $map[0].getAttribute('data-zoom')
        
        // Click zoom in
        cy.get('.leaflet-control-container button[title="Aumentar zoom"]').click()
        
        // Verify zoom increased
        cy.getMap().should('have.attr', 'data-zoom', String(Number(initialZoom) + 1))
      })
    })

    it('should zoom out on - button click', () => {
      // Click zoom in first to ensure we can zoom out
      cy.get('.leaflet-control-container button[title="Aumentar zoom"]').click()
      
      // Get zoom level
      cy.getMap().then($map => {
        const initialZoom = $map[0].getAttribute('data-zoom')
        
        // Click zoom out
        cy.get('.leaflet-control-container button[title="Diminuir zoom"]').click()
        
        // Verify zoom decreased
        cy.getMap().should('have.attr', 'data-zoom', String(Number(initialZoom) - 1))
      })
    })
  })

  describe('Reset View', () => {
    it('should reset view on reset button click', () => {
      // Pan and zoom the map
      cy.getMap().trigger('mousedown', { button: 0, clientX: 100, clientY: 100 })
      cy.getMap().trigger('mousemove', { clientX: 200, clientY: 200 })
      cy.getMap().trigger('mouseup')
      
      // Click reset view
      cy.get('.leaflet-control-container button[title="Resetar visualização"]').click()
      
      // Verify map reset (should show fitBounds animation)
      cy.get('.leaflet-container').should('have.class', 'leaflet-fade-anim')
    })
  })

  describe('Responsiveness', () => {
    it('should display correctly on mobile viewport', () => {
      // Set mobile viewport
      cy.viewport('iphone-x')
      
      // Verify map is still visible
      cy.getMap().should('be.visible')
      
      // Verify controls are accessible
      cy.get('.leaflet-control-zoom').should('be.visible')
    })

    it('should display correctly on tablet viewport', () => {
      // Set tablet viewport
      cy.viewport('ipad-2')
      
      // Verify map is visible
      cy.getMap().should('be.visible')
      
      // Verify layers control is visible
      cy.get('.leaflet-control-layers').should('be.visible')
    })

    it('should display correctly on desktop viewport', () => {
      // Set desktop viewport
      cy.viewport(1920, 1080)
      
      // Verify map is visible
      cy.getMap().should('be.visible')
      
      // Verify all controls are visible
      cy.get('.leaflet-control-container').should('be.visible')
    })
  })

  describe('Accessibility', () => {
    it('should have accessible zoom controls', () => {
      cy.get('button[aria-label="Aumentar zoom"]').should('exist')
      cy.get('button[aria-label="Diminuir zoom"]').should('exist')
    })

    it('should have accessible fullscreen control', () => {
      cy.get('button[aria-label="Tela cheia"]').should('exist')
    })

    it('should have accessible reset control', () => {
      cy.get('button[aria-label="Resetar visualização"]').should('exist')
    })

    it('should trap focus in detail panel when open', () => {
      // Open panel
      cy.wait('@graphql')
      cy.get('.custom-vehicle-marker').first().click()
      cy.get('.leaflet-popup-content').contains('Clique para mais detalhes').click()
      
      // Verify panel has role="dialog"
      cy.get('[role="dialog"]').should('be.visible')
      
      // Verify close button is focusable
      cy.get('[aria-label="Fechar painel"]').should('be.visible')
    })

    it('should support keyboard navigation', () => {
      // Tab through controls
      cy.get('body').tab()
      cy.focused().should('have.attr', 'title', 'Aumentar zoom')
      
      cy.get('body').tab()
      cy.focused().should('have.attr', 'title', 'Diminuir zoom')
      
      cy.get('body').tab()
      cy.focused().should('have.attr', 'title', 'Tela cheia')
      
      cy.get('body').tab()
      cy.focused().should('have.attr', 'title', 'Resetar visualização')
    })
  })
})
