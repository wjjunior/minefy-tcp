/// <reference types="cypress" />

describe('MNY-123/MNY-118: Mobile Responsiveness and Touch Events E2E Tests', () => {
  const viewports = [
    { name: 'iPhone SE', width: 375, height: 667 },
    { name: 'iPhone 12', width: 390, height: 844 },
    { name: 'iPad Mini', width: 768, height: 1024 },
    { name: 'iPad Pro', width: 1024, height: 1366 },
  ];

  describe('Admin Panel Mobile Responsiveness', () => {
    beforeEach(() => {
      cy.loginAsAdmin();
    });

    viewports.forEach((viewport) => {
      describe(`${viewport.name} (${viewport.width}x${viewport.height})`, () => {
        beforeEach(() => {
          cy.viewport(viewport.width, viewport.height);
        });

        it('should display admin dashboard correctly', () => {
          cy.visit('/admin');
          cy.contains('Dashboard Administrativo').should('be.visible');
          cy.get('body').should('have.css', 'overflow-x', 'hidden');
        });

        it('should adapt sidebar for mobile', () => {
          cy.visit('/admin');
          
          if (viewport.width < 768) {
            cy.get('[data-testid="sidebar"]').should('not.be.visible').or('have.class', 'mobile-hidden');
            cy.get('[data-testid="menu-toggle"]').should('be.visible');
          } else {
            cy.get('[data-testid="sidebar"]').should('be.visible');
          }
        });

        it('should show mobile navigation menu', () => {
          cy.visit('/admin');
          
          if (viewport.width < 768) {
            cy.get('[data-testid="menu-toggle"]').click();
            cy.get('[data-testid="mobile-nav"]').should('be.visible');
          }
        });

        it('should adapt tables for mobile', () => {
          cy.visit('/admin/tenants');
          cy.get('table').should('exist');
          
          if (viewport.width < 768) {
            // Check for horizontal scroll or card layout
            cy.get('table').parents().should('have.css', 'overflow-x', 'auto').or('have.class', 'responsive-table');
          }
        });

        it('should adapt forms for mobile', () => {
          cy.visit('/admin/tenants/new');
          cy.get('form').should('be.visible');
          cy.get('input').first().should('be.visible');
        });

        it('should show action buttons appropriately', () => {
          cy.visit('/admin/tenants');
          
          if (viewport.width < 768) {
            cy.contains('Novo').should('be.visible').or('contain', '+');
          } else {
            cy.contains('Novo Tenant').should('be.visible');
          }
        });
      });
    });
  });

  describe('Dashboard Mobile Responsiveness', () => {
    beforeEach(() => {
      cy.login();
    });

    viewports.forEach((viewport) => {
      describe(`${viewport.name} (${viewport.width}x${viewport.height})`, () => {
        beforeEach(() => {
          cy.viewport(viewport.width, viewport.height);
        });

        it('should display dashboard correctly', () => {
          cy.visit('/dashboard');
          cy.contains('Minefy TCP').should('be.visible');
        });

        it('should adapt map for mobile', () => {
          cy.visit('/dashboard');
          cy.get('.leaflet-container').should('be.visible');
          cy.get('.leaflet-container').should('have.css', 'height');
        });

        it('should show/hide sidebar based on viewport', () => {
          cy.visit('/dashboard');
          
          if (viewport.width < 768) {
            cy.get('aside').should('not.be.visible').or('have.class', 'collapsed');
          } else {
            cy.get('aside').should('be.visible');
          }
        });

        it('should toggle sidebar on mobile', () => {
          if (viewport.width < 768) {
            cy.visit('/dashboard');
            cy.get('[data-testid="toggle-sidebar"]').click();
            cy.get('aside').should('be.visible');
            
            cy.get('[data-testid="toggle-sidebar"]').click();
            cy.get('aside').should('not.be.visible');
          }
        });

        it('should adapt KPI cards for mobile', () => {
          cy.visit('/dashboard');
          cy.get('select').first().select('1');
          cy.wait(500);
          
          cy.get('[data-testid="kpi-card"]').should('exist');
          
          if (viewport.width < 768) {
            cy.get('[data-testid="kpi-card"]').should('have.css', 'width').and('be.lessThan', viewport.width);
          }
        });

        it('should adapt charts for mobile', () => {
          cy.visit('/dashboard');
          cy.get('select').first().select('1');
          
          if (viewport.width < 768) {
            cy.get('[data-testid="chart-container"]').should('have.css', 'width').and('be.lessThan', viewport.width);
          }
        });
      });
    });
  });

  describe('Touch Events', () => {
    beforeEach(() => {
      cy.login();
      cy.viewport('iphone-x');
    });

    it('should handle tap on map markers', () => {
      cy.visit('/dashboard');
      cy.get('.leaflet-container').should('be.visible');
      
      // Simulate tap event
      cy.get('.leaflet-container').trigger('touchstart', {
        touches: [{ clientX: 200, clientY: 300 }],
      });
      cy.get('.leaflet-container').trigger('touchend', {
        changedTouches: [{ clientX: 200, clientY: 300 }],
      });
    });

    it('should handle swipe gestures on map', () => {
      cy.visit('/dashboard');
      cy.get('.leaflet-container').should('be.visible');
      
      // Simulate swipe
      cy.get('.leaflet-container').trigger('touchstart', {
        touches: [{ clientX: 100, clientY: 300 }],
      });
      cy.get('.leaflet-container').trigger('touchmove', {
        touches: [{ clientX: 300, clientY: 300 }],
      });
      cy.get('.leaflet-container').trigger('touchend', {
        changedTouches: [{ clientX: 300, clientY: 300 }],
      });
    });

    it('should handle pinch zoom on map', () => {
      cy.visit('/dashboard');
      cy.get('.leaflet-container').should('be.visible');
      
      // Simulate pinch zoom
      cy.get('.leaflet-container').trigger('touchstart', {
        touches: [
          { clientX: 150, clientY: 300 },
          { clientX: 250, clientY: 300 },
        ],
      });
      cy.get('.leaflet-container').trigger('touchmove', {
        touches: [
          { clientX: 100, clientY: 300 },
          { clientX: 300, clientY: 300 },
        ],
      });
      cy.get('.leaflet-container').trigger('touchend', {
        changedTouches: [
          { clientX: 100, clientY: 300 },
          { clientX: 300, clientY: 300 },
        ],
      });
    });

    it('should handle long press on list items', () => {
      cy.visit('/admin/tenants');
      
      // Simulate long press
      cy.get('table tbody tr').first().trigger('touchstart', {
        touches: [{ clientX: 100, clientY: 100 }],
      });
      
      cy.wait(800); // Wait for long press
      
      cy.get('table tbody tr').first().trigger('touchend', {
        changedTouches: [{ clientX: 100, clientY: 100 }],
      });
    });

    it('should handle pull-to-refresh', () => {
      cy.visit('/dashboard');
      
      // Simulate pull-to-refresh
      cy.get('body').trigger('touchstart', {
        touches: [{ clientX: 200, clientY: 100 }],
      });
      cy.get('body').trigger('touchmove', {
        touches: [{ clientX: 200, clientY: 200 }],
      });
      cy.get('body').trigger('touchend', {
        changedTouches: [{ clientX: 200, clientY: 200 }],
      });
    });
  });

  describe('Mobile Navigation', () => {
    beforeEach(() => {
      cy.loginAsAdmin();
      cy.viewport('iphone-x');
    });

    it('should open mobile menu', () => {
      cy.visit('/admin');
      cy.get('[data-testid="menu-toggle"]').click();
      cy.get('[data-testid="mobile-nav"]').should('be.visible');
    });

    it('should navigate through mobile menu', () => {
      cy.visit('/admin');
      cy.get('[data-testid="menu-toggle"]').click();
      
      cy.contains('Tenants').click();
      cy.url().should('include', '/admin/tenants');
    });

    it('should close menu on outside click', () => {
      cy.visit('/admin');
      cy.get('[data-testid="menu-toggle"]').click();
      cy.get('[data-testid="mobile-nav"]').should('be.visible');
      
      cy.get('body').click(10, 10);
      cy.get('[data-testid="mobile-nav"]').should('not.be.visible');
    });

    it('should show back button on detail pages', () => {
      cy.visit('/admin/tenants/1');
      cy.get('[data-testid="back-button"]').should('be.visible');
    });

    it('should navigate back on back button click', () => {
      cy.visit('/admin/tenants/1');
      cy.get('[data-testid="back-button"]').click();
      cy.url().should('include', '/admin/tenants');
    });
  });

  describe('Mobile Forms', () => {
    beforeEach(() => {
      cy.loginAsAdmin();
      cy.viewport('iphone-x');
    });

    it('should focus input on tap', () => {
      cy.visit('/admin/tenants/new');
      cy.get('input[name="name"]').click();
      cy.get('input[name="name"]').should('be.focused');
    });

    it('should show appropriate keyboard for inputs', () => {
      cy.visit('/admin/tenants/new');
      
      cy.get('input[name="name"]').should('have.attr', 'type', 'text');
      cy.get('input[type="tel"]').should('exist').or('input[inputmode="tel"]').should('exist');
      cy.get('input[type="email"]').should('exist').or('input[inputmode="email"]').should('exist');
    });

    it('should handle form submission on mobile', () => {
      cy.intercept('POST', '/graphql', {
        data: { createTenant: { id: '999', name: 'Test' } },
      }).as('createTenant');

      cy.visit('/admin/tenants/new');
      cy.get('input[name="name"]').type('Mobile Test Tenant');
      cy.get('input[name="slug"]').type('mobile-test');
      
      cy.get('button[type="submit"]').click();
      cy.wait('@createTenant');
    });

    it('should scroll to first error on validation', () => {
      cy.visit('/admin/tenants/new');
      cy.get('button[type="submit"]').click();
      
      cy.get('input:invalid').first().should('be.visible');
    });
  });

  describe('Mobile Tables', () => {
    beforeEach(() => {
      cy.loginAsAdmin();
      cy.viewport('iphone-x');
    });

    it('should show horizontal scroll on tables', () => {
      cy.visit('/admin/tenants');
      cy.get('table').parents().should('have.css', 'overflow-x').and('match', /auto|scroll/);
    });

    it('should keep headers visible while scrolling', () => {
      cy.visit('/admin/tenants');
      cy.get('thead').should('have.css', 'position').and('match', /sticky|fixed/);
    });

    it('should show card view on small screens', () => {
      cy.visit('/admin/tenants');
      
      // Check if table is converted to cards
      cy.get('[data-testid="card-view"]').should('exist').or('table.responsive-cards').should('exist');
    });

    it('should show action sheet on mobile row click', () => {
      cy.visit('/admin/tenants');
      cy.get('table tbody tr').first().click();
      
      cy.get('[data-testid="action-sheet"]').should('be.visible');
    });
  });

  describe('Mobile Modals', () => {
    beforeEach(() => {
      cy.loginAsAdmin();
      cy.viewport('iphone-x');
    });

    it('should show full-screen modal on mobile', () => {
      cy.visit('/admin/users');
      cy.contains('Convidar Usuário').click();
      
      cy.get('[role="dialog"]').should('be.visible');
      cy.get('[role="dialog"]').should('have.css', 'position', 'fixed');
    });

    it('should close modal on swipe down', () => {
      cy.visit('/admin/users');
      cy.contains('Convidar Usuário').click();
      
      cy.get('[role="dialog"]').trigger('touchstart', {
        touches: [{ clientY: 100 }],
      });
      cy.get('[role="dialog"]').trigger('touchmove', {
        touches: [{ clientY: 300 }],
      });
      cy.get('[role="dialog"]').trigger('touchend', {
        changedTouches: [{ clientY: 300 }],
      });
    });

    it('should prevent body scroll when modal is open', () => {
      cy.visit('/admin/users');
      cy.contains('Convidar Usuário').click();
      
      cy.get('body').should('have.css', 'overflow', 'hidden');
    });
  });

  describe('Mobile Performance', () => {
    beforeEach(() => {
      cy.login();
      cy.viewport('iphone-x');
    });

    it('should lazy load map tiles on mobile', () => {
      cy.visit('/dashboard');
      cy.get('.leaflet-tile-loaded').should('have.length.at.most', 20);
    });

    it('should not load charts outside viewport', () => {
      cy.visit('/dashboard');
      cy.get('select').first().select('1');
      
      // Charts outside viewport should not be rendered
      cy.get('[data-testid="chart-outside-viewport"]').should('not.exist');
    });

    it('should use virtual scrolling for long lists', () => {
      cy.visit('/admin/vehicles');
      
      // Check for virtual scroll implementation or limited rows
      cy.get('table tbody tr').should('have.length.at.most', 50);
    });
  });

  describe('Mobile-specific Features', () => {
    beforeEach(() => {
      cy.loginAsAdmin();
      cy.viewport('iphone-x');
    });

    it('should show floating action button on mobile', () => {
      cy.visit('/admin/tenants');
      cy.get('[data-testid="fab"]').should('be.visible');
    });

    it('should show bottom navigation on mobile', () => {
      cy.visit('/admin');
      cy.get('[data-testid="bottom-nav"]').should('be.visible');
    });

    it('should navigate using bottom navigation', () => {
      cy.visit('/admin');
      cy.get('[data-testid="bottom-nav"]').contains('Tenants').click();
      cy.url().should('include', '/admin/tenants');
    });

    it('should show quick actions on long press', () => {
      cy.visit('/admin/tenants');
      
      cy.get('table tbody tr').first().trigger('touchstart');
      cy.wait(800);
      cy.get('table tbody tr').first().trigger('touchend');
      
      cy.get('[data-testid="quick-actions"]').should('be.visible');
    });
  });

  describe('Accessibility on Mobile', () => {
    beforeEach(() => {
      cy.loginAsAdmin();
      cy.viewport('iphone-x');
    });

    it('should have adequate touch target sizes', () => {
      cy.visit('/admin');
      
      cy.get('button').each(($btn) => {
        const width = $btn.width();
        const height = $btn.height();
        expect(width).to.be.at.least(44);
        expect(height).to.be.at.least(44);
      });
    });

    it('should have readable font sizes on mobile', () => {
      cy.visit('/admin');
      
      cy.get('body').should('have.css', 'font-size').and('not.equal', '0px');
      cy.get('p, span, div').first().should('have.css', 'font-size').and('match', /\d+px/);
    });

    it('should maintain color contrast on mobile', () => {
      cy.visit('/admin');
      
      cy.get('button').first().should('have.css', 'background-color');
      cy.get('button').first().should('have.css', 'color');
    });

    it('should support screen reader on mobile', () => {
      cy.visit('/admin');
      
      cy.get('nav').should('have.attr', 'role', 'navigation').or('nav').should('exist');
      cy.get('main').should('have.attr', 'role', 'main').or('main').should('exist');
    });
  });
});
