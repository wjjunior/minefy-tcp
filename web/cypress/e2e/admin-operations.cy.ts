/// <reference types="cypress" />

import { mockOperations } from '../support/admin-helpers';

describe('MNY-159: Admin Panel - Operations CRUD E2E Tests', () => {
  beforeEach(() => {
    cy.mockAdminGraphQL();
    cy.loginAsAdmin();
    cy.visit('/admin/operations');
    cy.waitForTable();
  });

  describe('List Operations', () => {
    it('should display operations list page', () => {
      cy.contains('Operações').should('be.visible');
      cy.contains('Gerencie as operações de rastreamento').should('be.visible');
    });

    it('should display operations in table', () => {
      cy.get('table tbody tr').should('have.length.at.least', 1);
      cy.contains(mockOperations[0].name).should('be.visible');
    });

    it('should display operation type labels', () => {
      cy.contains('Mineração').should('be.visible');
      cy.contains('Construção').should('be.visible');
    });

    it('should display operation status badges', () => {
      cy.contains('Ativo').should('be.visible');
    });

    it('should show vehicle count for operations', () => {
      cy.contains(mockOperations[0].name).parent('tr').within(() => {
        cy.contains('3').should('exist');
      });
    });

    it('should show timezone for operations', () => {
      cy.contains('America/Sao_Paulo').should('be.visible');
    });
  });

  describe('Search and Filter Operations', () => {
    it('should filter operations by search term', () => {
      cy.get('input[placeholder="Buscar operações..."]').type('Mina Norte');
      cy.get('table tbody tr').should('have.length.at.least', 1);
      cy.contains('Mina Norte').should('be.visible');
    });

    it('should filter operations by type', () => {
      cy.get('select').eq(0).select('mining');
      cy.wait('@adminGraphql');
      cy.get('table tbody tr').each(($row) => {
        cy.wrap($row).contains('Mineração');
      });
    });

    it('should filter operations by status', () => {
      cy.get('select').eq(1).select('active');
      cy.wait('@adminGraphql');
      cy.get('table tbody tr').each(($row) => {
        cy.wrap($row).contains('Ativo');
      });
    });

    it('should filter operations by construction type', () => {
      cy.get('select').eq(0).select('construction');
      cy.wait('@adminGraphql');
      cy.contains('Construção').should('be.visible');
    });

    it('should filter operations by logistics type', () => {
      cy.get('select').eq(0).select('logistics');
      cy.wait('@adminGraphql');
      cy.contains('Logística').should('be.visible');
    });

    it('should clear filters', () => {
      cy.get('input[placeholder="Buscar operações..."]').type('test');
      cy.get('select').eq(0).select('mining');
      
      cy.get('input[placeholder="Buscar operações..."]').clear();
      cy.get('select').eq(0).select('');
      cy.get('select').eq(1).select('');
      
      cy.get('table tbody tr').should('have.length.at.least', 2);
    });
  });

  describe('Create Operation', () => {
    it('should navigate to create operation page', () => {
      cy.contains('Nova Operação').click();
      cy.url().should('include', '/admin/operations/new');
    });

    it('should create a new operation successfully', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          createOperation: {
            id: '999',
            name: 'Nova Operação Teste',
            type: 'mining',
            status: 'active',
          },
        },
      }).as('createOperation');

      cy.contains('Nova Operação').click();
      
      cy.get('input[name="name"]').type('Nova Operação Teste');
      cy.get('select[name="type"]').select('mining');
      cy.get('textarea[name="address"]').type('Endereço da operação, 123');
      cy.get('select[name="timezone"]').select('America/Sao_Paulo');
      
      cy.get('button[type="submit"]').click();
      
      cy.wait('@createOperation');
      cy.url().should('include', '/admin/operations');
    });

    it('should validate required fields', () => {
      cy.contains('Nova Operação').click();
      cy.get('button[type="submit"]').click();
      
      cy.contains('Nome é obrigatório').should('be.visible');
      cy.contains('Tipo é obrigatório').should('be.visible');
    });

    it('should show address field', () => {
      cy.contains('Nova Operação').click();
      cy.get('textarea[name="address"]').should('be.visible');
    });

    it('should show timezone selector', () => {
      cy.contains('Nova Operação').click();
      cy.get('select[name="timezone"]').should('be.visible');
      cy.get('select[name="timezone"]').should('contain', 'São Paulo');
    });
  });

  describe('Edit Operation', () => {
    it('should open edit action menu', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').should('be.visible');
    });

    it('should navigate to edit operation page', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      cy.url().should('include', '/admin/operations/');
      cy.url().should('include', '/edit');
    });

    it('should update operation successfully', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          updateOperation: {
            id: '1',
            name: 'Mina Norte - Setor A Atualizado',
            type: 'mining',
          },
        },
      }).as('updateOperation');

      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('input[name="name"]').clear().type('Mina Norte - Setor A Atualizado');
      cy.get('button[type="submit"]').click();
      
      cy.wait('@updateOperation');
      cy.url().should('include', '/admin/operations');
    });

    it('should pre-fill form with operation data', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('input[name="name"]').should('have.value', mockOperations[0].name);
    });

    it('should change operation type', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('select[name="type"]').select('construction');
      cy.get('button[type="submit"]').click();
      
      cy.wait('@adminGraphql');
    });

    it('should change operation status', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('select[name="status"]').select('inactive');
      cy.get('button[type="submit"]').click();
      
      cy.wait('@adminGraphql');
    });
  });

  describe('Delete Operation', () => {
    it('should show delete option in action menu', () => {
      cy.openActionMenu(0);
      cy.contains('Excluir').should('be.visible');
    });

    it('should delete operation after confirmation', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          deleteOperation: {
            success: true,
          },
        },
      }).as('deleteOperation');

      cy.openActionMenu(0);
      cy.contains('Excluir').click();
      
      cy.on('window:confirm', () => true);
      cy.wait('@deleteOperation');
    });

    it('should cancel delete on confirmation dismiss', () => {
      cy.openActionMenu(0);
      cy.contains('Excluir').click();
      
      cy.on('window:confirm', () => false);
      cy.contains(mockOperations[0].name).should('exist');
    });
  });

  describe('Assign Tenant', () => {
    it('should show assign tenant option for super admin', () => {
      cy.loginAsSuperAdmin();
      cy.visit('/admin/operations');
      cy.openActionMenu(0);
      cy.contains('Atribuir Tenant').should('be.visible');
    });

    it('should open tenant assignment modal', () => {
      cy.loginAsSuperAdmin();
      cy.visit('/admin/operations');
      cy.openActionMenu(0);
      cy.contains('Atribuir Tenant').click();
      
      cy.contains('Selecionar Tenant').should('be.visible');
    });
  });

  describe('Operation Detail View', () => {
    it('should navigate to operation detail on name click', () => {
      cy.contains(mockOperations[0].name).click();
      cy.url().should('include', `/admin/operations/${mockOperations[0].id}`);
    });

    it('should display operation details', () => {
      cy.visit(`/admin/operations/${mockOperations[0].id}`);
      cy.contains(mockOperations[0].name).should('be.visible');
      cy.contains(mockOperations[0].address || 'Sem endereço').should('be.visible');
    });

    it('should show vehicles in operation detail', () => {
      cy.visit(`/admin/operations/${mockOperations[0].id}`);
      cy.contains('Veículos').should('be.visible');
    });

    it('should show geofences in operation detail', () => {
      cy.visit(`/admin/operations/${mockOperations[0].id}`);
      cy.contains('Geocercas').should('exist');
    });
  });

  describe('Map Integration', () => {
    it('should show map in operation detail', () => {
      cy.visit(`/admin/operations/${mockOperations[0].id}`);
      cy.get('.leaflet-container').should('be.visible');
    });

    it('should show operation location on map', () => {
      cy.visit(`/admin/operations/${mockOperations[0].id}`);
      cy.get('.leaflet-container').should('be.visible');
      cy.get('.leaflet-marker-icon').should('exist');
    });
  });

  describe('Responsive Design', () => {
    it('should display correctly on mobile', () => {
      cy.checkMobileViewport();
      cy.contains('Operações').should('be.visible');
      cy.get('table').should('be.visible');
    });

    it('should display correctly on tablet', () => {
      cy.checkTabletViewport();
      cy.contains('Operações').should('be.visible');
    });

    it('should show filters on mobile', () => {
      cy.checkMobileViewport();
      cy.get('input[placeholder="Buscar operações..."]').should('be.visible');
    });
  });

  describe('Accessibility', () => {
    it('should have accessible table headers', () => {
      cy.get('th').should('have.length.at.least', 5);
    });

    it('should support keyboard navigation', () => {
      cy.get('body').tab();
      cy.focused().should('exist');
    });

    it('should have focus indicators', () => {
      cy.get('a').first().focus().should('have.css', 'outline');
    });
  });
});
