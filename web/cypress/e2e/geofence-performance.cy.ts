/// <reference types="cypress" />

/**
 * Performance Tests for Geofence Rendering
 * Tests the rendering performance with 50+ geofences
 * 
 * Requirements:
 * - Chrome DevTools Performance tab should show < 16ms frame time
 * - Memory usage should be stable during pan/zoom
 * - No visible lag when interacting with map
 * 
 * Jira: MNY-126, MNY-121
 */

describe('Geofence Rendering Performance', () => {
  const GEOFENCE_COUNTS = [10, 50, 100, 200];
  
  beforeEach(() => {
    cy.login();
    cy.visit('/dashboard');
    cy.waitForMap();
  });

  describe('Initial Render Performance', () => {
    GEOFENCE_COUNTS.forEach(count => {
      it(`should render ${count} geofences within acceptable time`, () => {
        // Mock API response with N geofences
        const mockGeofences = generateMockGeofences(count);
        cy.intercept('POST', '/graphql', (req) => {
          if (req.body.query.includes('geofences')) {
            req.reply({
              data: { geofences: mockGeofences },
            });
          }
        }).as('geofences');

        // Measure render time
        const startTime = performance.now();
        
        cy.wait('@geofences');
        
        // Wait for geofences to be rendered
        cy.get('.leaflet-overlay-pane svg path', { timeout: 10000 })
          .should('have.length.at.least', Math.min(count, 50)); // Max 50 visible at once

        const endTime = performance.now();
        const renderTime = endTime - startTime;

        // Assert render time is acceptable
        // 50 geofences should render in < 100ms
        expect(renderTime).to.be.lessThan(count > 100 ? 200 : 100);
      });
    });
  });

  describe('Pan Performance', () => {
    it('should maintain smooth panning with 50+ geofences', () => {
      // Setup 50 geofences
      const mockGeofences = generateMockGeofences(50);
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query.includes('geofences')) {
          req.reply({ data: { geofences: mockGeofences } });
        }
      });

      cy.wait('@geofences');
      cy.get('.leaflet-overlay-pane svg path').should('have.length.at.least', 10);

      // Perform multiple pan operations
      let frameDrops = 0;
      
      cy.window().then((win) => {
        // Enable FPS monitoring
        let lastTime = performance.now();
        let frames = 0;
        let lowFrameCount = 0;
        
        const checkFrame = () => {
          const now = performance.now();
          const delta = now - lastTime;
          
          if (delta > 20) { // Less than 50 FPS
            lowFrameCount++;
          }
          
          frames++;
          lastTime = now;
          
          if (frames < 60) {
            win.requestAnimationFrame(checkFrame);
          }
        };
        
        win.requestAnimationFrame(checkFrame);
      });

      // Pan the map
      cy.getMap().panBy(200, 200);
      cy.getMap().panBy(-100, 100);
      cy.getMap().panBy(300, -200);

      // Check that we maintained reasonable frame rate
      cy.window().then((win) => {
        // Frame drops should be minimal during pan
        expect(lowFrameCount).to.be.lessThan(10);
      });
    });
  });

  describe('Zoom Performance', () => {
    it('should handle rapid zoom changes smoothly', () => {
      const mockGeofences = generateMockGeofences(100);
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query.includes('geofences')) {
          req.reply({ data: { geofences: mockGeofences } });
        }
      });

      cy.wait('@geofences');

      // Rapid zoom in/out
      cy.getMap().then(map => {
        const initialZoom = map.getZoom();
        
        // Zoom in 3 levels
        map.setZoom(initialZoom + 3);
        
        // Zoom out 2 levels
        map.setZoom(initialZoom + 1);
        
        // Zoom in 1 level
        map.setZoom(initialZoom + 2);
      });

      // Should still be responsive
      cy.get('.leaflet-container').should('not.have.class', 'leaflet-dragging');
    });
  });

  describe('Memory Usage', () => {
    it('should not leak memory when adding/removing geofences', () => {
      // Get initial memory snapshot (if available)
      cy.window().then((win) => {
        if (win.performance && (win.performance as any).memory) {
          const initialMemory = (win.performance as any).memory.usedJSHeapSize;
          
          // Add and remove geofences multiple times
          for (let i = 0; i < 5; i++) {
            const mockGeofences = generateMockGeofences(50);
            cy.intercept('POST', '/graphql', (req) => {
              if (req.body.query.includes('geofences')) {
                req.reply({ data: { geofences: mockGeofences } });
              }
            });
            
            cy.reload();
            cy.waitForMap();
            cy.wait('@geofences');
          }

          // Force garbage collection if available
          if ((win as any).gc) {
            (win as any).gc();
          }

          const finalMemory = (win.performance as any).memory.usedJSHeapSize;
          const memoryGrowth = finalMemory - initialMemory;
          
          // Memory growth should be reasonable (< 50MB)
          expect(memoryGrowth).to.be.lessThan(50 * 1024 * 1024);
        }
      });
    });
  });

  describe('Viewport Culling', () => {
    it('should only render geofences in viewport', () => {
      const mockGeofences = generateMockGeofences(200);
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query.includes('geofences')) {
          req.reply({ data: { geofences: mockGeofences } });
        }
      });

      cy.wait('@geofences');

      // Count rendered geofences
      cy.get('.leaflet-overlay-pane svg path').then($paths => {
        const renderedCount = $paths.length;
        
        // Should not render all 200 at once
        expect(renderedCount).to.be.lessThan(100);
      });

      // Pan to a different area
      cy.getMap().panBy(500, 500);

      // Should update visible geofences
      cy.get('.leaflet-overlay-pane svg path').then($paths => {
        // Different set of geofences should be visible
        expect($paths.length).to.be.greaterThan(0);
      });
    });
  });

  describe('Large Dataset Handling', () => {
    it('should handle 500+ geofences with clustering', () => {
      const mockGeofences = generateMockGeofences(500);
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query.includes('geofences')) {
          req.reply({ data: { geofences: mockGeofences } });
        }
      });

      const startTime = performance.now();
      
      cy.reload();
      cy.waitForMap();
      cy.wait('@geofences');

      // Wait for render
      cy.get('.leaflet-overlay-pane').should('exist');

      const endTime = performance.now();
      const renderTime = endTime - startTime;

      // Should render in reasonable time even with 500 geofences
      expect(renderTime).to.be.lessThan(2000);

      // Map should still be interactive
      cy.getMap().panBy(100, 100);
      cy.get('.leaflet-container').should('have.class', 'leaflet-dragging');
    });
  });
});

/**
 * Generate mock geofences for testing
 */
function generateMockGeofences(count: number) {
  const geofences = [];
  const baseLat = -19.9167;
  const baseLng = -43.9345;

  for (let i = 0; i < count; i++) {
    const offsetX = (Math.random() - 0.5) * 2;
    const offsetY = (Math.random() - 0.5) * 2;
    
    geofences.push({
      id: `geofence-${i}`,
      operationId: 1,
      name: `Geocerca ${i + 1}`,
      type: Math.random() > 0.3 ? 'polygon' : 'circle',
      geometry: {
        type: Math.random() > 0.3 ? 'Polygon' : 'Point',
        coordinates: Math.random() > 0.3 
          ? [[
              [baseLng + offsetX, baseLat + offsetY],
              [baseLng + offsetX + 0.01, baseLat + offsetY],
              [baseLng + offsetX + 0.01, baseLat + offsetY + 0.01],
              [baseLng + offsetX, baseLat + offsetY + 0.01],
              [baseLng + offsetX, baseLat + offsetY],
            ]]
          : [baseLng + offsetX, baseLat + offsetY],
        radius: Math.random() > 0.3 ? undefined : 100 + Math.random() * 200,
      },
      color: ['#EF4444', '#3B82F6', '#10B981', '#F59E0B'][Math.floor(Math.random() * 4)],
      triggerOn: 'enter',
      status: Math.random() > 0.2 ? 'active' : 'inactive',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  return geofences;
}
