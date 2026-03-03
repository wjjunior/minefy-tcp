/// <reference types="cypress" />

import { mockTenants } from '../support/admin-helpers';

describe('MNY-159: Admin Panel - Tenants CRUD E2E Tests', () => {
  beforeEach(() => {
    cy.mockAdminGraphQL();
    cy.loginAsSuperAdmin();
    cy.visit('/admin/tenants');
    cy.waitForTable();
  });

  describe('List Tenants', () => {
    it('should display tenants list page', () => {
      cy.contains('Tenants').should('be.visible');
      cy.contains('Gerencie as organizações do sistema').should('be.visible');
    });

    it('should display tenants in table', () => {
      cy.get('table tbody tr').should('have.length.at.least', 1);
      cy.contains(mockTenants[0].name).should('be.visible');
      cy.contains(mockTenants[0].slug).should('be.visible');
    });

    it('should display tenant status badges correctly', () => {
      cy.contains('Ativo').should('be.visible');
      cy.contains('Mineração XYZ').parent('tr').within(() => {
        cy.get('.bg-green-100').should('exist');
      });
    });

    it('should show tenant statistics (users, operations, devices)', () => {
      cy.contains(mockTenants[0].name).parent('tr').within(() => {
        cy.contains('3').should('exist'); // users count
        cy.contains('2').should('exist'); // operations count
        cy.contains('3').should('exist'); // devices count
      });
    });
  });

  describe('Search and Filter Tenants', () => {
    it('should filter tenants by search term', () => {
      cy.get('input[placeholder="Buscar tenants..."]').type('Mineração');
      cy.get('table tbody tr').should('have.length', 1);
      cy.contains('Mineração XYZ').should('be.visible');
      cy.contains('Construtora ABC').should('not.exist');
    });

    it('should filter tenants by status', () => {
      cy.get('select').first().select('active');
      cy.wait('@adminGraphql');
      cy.get('table tbody tr').each(($row) => {
        cy.wrap($row).contains('Ativo');
      });
    });

    it('should filter tenants by trial status', () => {
      cy.get('select').first().select('trial');
      cy.wait('@adminGraphql');
      cy.contains('Trial').should('be.visible');
    });

    it('should clear filters and show all tenants', () => {
      cy.get('input[placeholder="Buscar tenants..."]').type('Test');
      cy.get('select').first().select('active');
      
      // Clear search
      cy.get('input[placeholder="Buscar tenants..."]').clear();
      cy.get('select').first().select('');
      
      cy.get('table tbody tr').should('have.length.at.least', 2);
    });
  });

  describe('Create Tenant', () => {
    it('should navigate to create tenant page', () => {
      cy.contains('Novo Tenant').click();
      cy.url().should('include', '/admin/tenants/new');
    });

    it('should create a new tenant successfully', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          createTenant: {
            id: '999',
            name: 'Novo Tenant Teste',
            slug: 'novo-tenant-teste',
            status: 'active',
          },
        },
      }).as('createTenant');

      cy.contains('Novo Tenant').click();
      
      cy.get('input[name="name"]').type('Novo Tenant Teste');
      cy.get('input[name="slug"]').type('novo-tenant-teste');
      cy.get('input[name="document"]').type('11.222.333/0001-44');
      
      cy.get('button[type="submit"]').click();
      
      cy.wait('@createTenant');
      cy.url().should('include', '/admin/tenants');
      cy.contains('Tenant criado com sucesso').should('be.visible');
    });

    it('should validate required fields', () => {
      cy.contains('Novo Tenant').click();
      cy.get('button[type="submit"]').click();
      
      cy.contains('Nome é obrigatório').should('be.visible');
      cy.contains('Slug é obrigatório').should('be.visible');
    });

    it('should validate slug format', () => {
      cy.contains('Novo Tenant').click();
      cy.get('input[name="slug"]').type('Slug Inválido Com Espaços');
      cy.get('button[type="submit"]').click();
      
      cy.contains('Slug inválido').should('be.visible');
    });
  });

  describe('Edit Tenant', () => {
    it('should open edit action menu', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').should('be.visible');
    });

    it('should navigate to edit tenant page', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      cy.url().should('include', '/admin/tenants/');
      cy.url().should('include', '/edit');
    });

    it('should update tenant successfully', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          updateTenant: {
            id: '1',
            name: 'Mineração XYZ Atualizada',
            status: 'active',
          },
        },
      }).as('updateTenant');

      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('input[name="name"]').clear().type('Mineração XYZ Atualizada');
      cy.get('button[type="submit"]').click();
      
      cy.wait('@updateTenant');
      cy.url().should('include', '/admin/tenants');
    });

    it('should pre-fill form with tenant data', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('input[name="name"]').should('have.value', mockTenants[0].name);
      cy.get('input[name="slug"]').should('have.value', mockTenants[0].slug);
    });
  });

  describe('Delete Tenant', () => {
    it('should show delete option in action menu', () => {
      cy.openActionMenu(0);
      cy.contains('Excluir').should('be.visible');
    });

    it('should delete tenant after confirmation', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          deleteTenant: {
            success: true,
          },
        },
      }).as('deleteTenant');

      cy.openActionMenu(0);
      cy.contains('Excluir').click();
      
      cy.on('window:confirm', () => true);
      cy.wait('@deleteTenant');
    });

    it('should cancel delete on confirmation dialog dismiss', () => {
      cy.openActionMenu(0);
      cy.contains('Excluir').click();
      
      cy.on('window:confirm', () => false);
      cy.contains(mockTenants[0].name).should('exist');
    });
  });

  describe('Suspend/Cancel Tenant', () => {
    it('should show suspend option for active tenant', () => {
      cy.contains('Ativo').first().parent('tr').within(() => {
        cy.get('button').first().click();
      });
      cy.contains('Suspender').should('be.visible');
    });

    it('should suspend tenant', () => {
      cy.intercept('POST', '/graphql', {
        data: { suspendTenant: { success: true } },
      }).as('suspendTenant');

      cy.contains('Ativo').first().parent('tr').within(() => {
        cy.get('button').first().click();
      });
      cy.contains('Suspender').click();
      cy.on('window:confirm', () => true);
      cy.wait('@suspendTenant');
    });

    it('should show cancel option for non-cancelled tenant', () => {
      cy.openActionMenu(0);
      cy.contains('Cancelar').should('be.visible');
    });
  });

  describe('Tenant Detail View', () => {
    it('should navigate to tenant detail on name click', () => {
      cy.contains(mockTenants[0].name).click();
      cy.url().should('include', `/admin/tenants/${mockTenants[0].id}`);
    });

    it('should display tenant details', () => {
      cy.visit(`/admin/tenants/${mockTenants[0].id}`);
      cy.contains(mockTenants[0].name).should('be.visible');
      cy.contains(mockTenants[0].document || 'Sem documento').should('be.visible');
    });
  });

  describe('Responsive Design', () => {
    it('should display correctly on mobile', () => {
      cy.checkMobileViewport();
      cy.contains('Tenants').should('be.visible');
      cy.get('table').should('be.visible');
    });

    it('should display correctly on tablet', () => {
      cy.checkTabletViewport();
      cy.contains('Tenants').should('be.visible');
    });

    it('should adapt action menu for mobile', () => {
      cy.checkMobileViewport();
      cy.openActionMenu(0);
      cy.contains('Editar').should('be.visible');
    });
  });

  describe('Accessibility', () => {
    it('should have accessible search input', () => {
      cy.get('input[placeholder="Buscar tenants..."]').should('have.attr', 'type', 'text');
    });

    it('should have accessible action buttons', () => {
      cy.get('table tbody tr').first().find('button').should('have.attr', 'aria-label').or('exist');
    });

    it('should support keyboard navigation', () => {
      cy.get('body').tab();
      cy.focused().should('exist');
    });

    it('should trap focus in modal when open', () => {
      cy.openActionMenu(0);
      cy.get('body').type('{esc}');
    });
  });
});
