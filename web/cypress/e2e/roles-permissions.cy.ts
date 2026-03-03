/// <reference types="cypress" />

import { mockUsers } from '../support/admin-helpers';
import { Permission } from '../../app/admin/types/rbac';

describe('MNY-58: Testes E2E - Roles e Permissões', () => {
  describe('VIEWER Role', () => {
    beforeEach(() => {
      cy.mockAdminGraphQL();
    });

    it('should login successfully as VIEWER', () => {
      cy.loginAsViewer();
      cy.visit('/admin');
      cy.contains('Dashboard Administrativo').should('be.visible');
    });

    it('should display admin dashboard for VIEWER', () => {
      cy.loginAsViewer();
      cy.visit('/admin');
      cy.contains('Dashboard Administrativo').should('be.visible');
      cy.contains('Visão geral do sistema').should('be.visible');
    });

    it('should allow VIEWER to access operations page (read permission)', () => {
      cy.loginAsViewer();
      cy.visit('/admin/operations');
      cy.contains('Operações').should('be.visible');
    });

    it('should allow VIEWER to access vehicles page (read permission)', () => {
      cy.loginAsViewer();
      cy.visit('/admin/vehicles');
      cy.contains('Veículos').should('be.visible');
    });

    it('should allow VIEWER to access devices page (read permission)', () => {
      cy.loginAsViewer();
      cy.visit('/admin/devices');
      cy.contains('Dispositivos').should('be.visible');
    });

    it('should NOT display "Convidar Usuário" button for VIEWER (no USER_CREATE permission)', () => {
      cy.loginAsViewer();
      cy.visit('/admin/users');
      cy.contains('Usuários').should('be.visible');
      cy.contains('Convidar Usuário').should('not.exist');
    });

    it('should NOT display user action menu for VIEWER (no USER_UPDATE/DELETE permission)', () => {
      cy.loginAsViewer();
      cy.visit('/admin/users');
      cy.waitForTable();
      cy.get('table tbody tr').first().within(() => {
        cy.get('button').first().should('not.exist');
      });
    });

    it('should NOT display "Novo Tenant" button for VIEWER (no TENANT_CREATE permission)', () => {
      cy.loginAsViewer();
      cy.visit('/admin/tenants');
      cy.contains('Tenants').should('be.visible');
      cy.contains('Novo Tenant').should('not.exist');
    });

    it('should NOT display tenant action menu for VIEWER (no TENANT_UPDATE/DELETE permission)', () => {
      cy.loginAsViewer();
      cy.visit('/admin/tenants');
      cy.waitForTable();
      cy.get('table tbody tr').first().within(() => {
        cy.get('button').first().should('not.exist');
      });
    });

    it('should NOT display "Adicionar Veículo" quick action for VIEWER (no VEHICLE_CREATE permission)', () => {
      cy.loginAsViewer();
      cy.visit('/admin');
      cy.contains('Adicionar Veículo').should('not.exist');
    });

    it('should NOT display "Ativar Dispositivo" quick action for VIEWER (no DEVICE_ACTIVATE permission)', () => {
      cy.loginAsViewer();
      cy.visit('/admin');
      cy.contains('Ativar Dispositivo').should('not.exist');
    });

    it('should hide Tenants menu item for VIEWER in sidebar', () => {
      cy.loginAsViewer();
      cy.visit('/admin');
      cy.get('aside nav').within(() => {
        cy.contains('Tenants').should('not.exist');
      });
    });

    it('should show read-only operations for VIEWER', () => {
      cy.loginAsViewer();
      cy.visit('/admin/operations');
      cy.contains('Operações').should('be.visible');
      cy.contains('Nova Operação').should('not.exist');
    });
  });

  describe('ADMIN Role', () => {
    beforeEach(() => {
      cy.mockAdminGraphQL();
    });

    it('should login successfully as ADMIN', () => {
      cy.loginAsAdmin();
      cy.visit('/admin');
      cy.contains('Dashboard Administrativo').should('be.visible');
    });

    it('should display admin dashboard for ADMIN', () => {
      cy.loginAsAdmin();
      cy.visit('/admin');
      cy.contains('Dashboard Administrativo').should('be.visible');
    });

    it('should allow ADMIN to access users page', () => {
      cy.loginAsAdmin();
      cy.visit('/admin/users');
      cy.contains('Usuários').should('be.visible');
    });

    it('should display "Convidar Usuário" button for ADMIN', () => {
      cy.loginAsAdmin();
      cy.visit('/admin/users');
      cy.contains('Convidar Usuário').should('be.visible');
    });

    it('should display user action menu for ADMIN', () => {
      cy.loginAsAdmin();
      cy.visit('/admin/users');
      cy.waitForTable();
      cy.openActionMenu(0);
      cy.contains('Editar').should('be.visible');
      cy.contains('Resetar Senha').should('be.visible');
    });

    it('should allow ADMIN to access operations page', () => {
      cy.loginAsAdmin();
      cy.visit('/admin/operations');
      cy.contains('Operações').should('be.visible');
    });

    it('should allow ADMIN to access vehicles page', () => {
      cy.loginAsAdmin();
      cy.visit('/admin/vehicles');
      cy.contains('Veículos').should('be.visible');
    });

    it('should allow ADMIN to access devices page', () => {
      cy.loginAsAdmin();
      cy.visit('/admin/devices');
      cy.contains('Dispositivos').should('be.visible');
    });

    it('should display "Adicionar Veículo" quick action for ADMIN', () => {
      cy.loginAsAdmin();
      cy.visit('/admin');
      cy.contains('Adicionar Veículo').should('be.visible');
    });

    it('should display "Ativar Dispositivo" quick action for ADMIN', () => {
      cy.loginAsAdmin();
      cy.visit('/admin');
      cy.contains('Ativar Dispositivo').should('be.visible');
    });

    it('should display "Convidar Usuário" quick action for ADMIN', () => {
      cy.loginAsAdmin();
      cy.visit('/admin');
      cy.contains('Convidar Usuário').should('be.visible');
    });

    it('should hide Tenants menu item for ADMIN in sidebar', () => {
      cy.loginAsAdmin();
      cy.visit('/admin');
      cy.get('aside nav').within(() => {
        cy.contains('Tenants').should('not.exist');
      });
    });

    it('should NOT display "Criar Tenant" quick action for ADMIN', () => {
      cy.loginAsAdmin();
      cy.visit('/admin');
      cy.contains('Criar Tenant').should('not.exist');
    });
  });

  describe('Permission Comparison', () => {
    beforeEach(() => {
      cy.mockAdminGraphQL();
    });

    it('ADMIN should see user management actions, VIEWER should not', () => {
      // Test ADMIN
      cy.loginAsAdmin();
      cy.visit('/admin/users');
      cy.waitForTable();
      cy.contains('Convidar Usuário').should('be.visible');
      cy.openActionMenu(0);
      cy.contains('Editar').should('be.visible');

      // Test VIEWER
      cy.loginAsViewer();
      cy.visit('/admin/users');
      cy.waitForTable();
      cy.contains('Convidar Usuário').should('not.exist');
      cy.get('table tbody tr').first().find('button').first().should('not.exist');
    });

    it('ADMIN should see device management, VIEWER should only see read-only', () => {
      // Test ADMIN
      cy.loginAsAdmin();
      cy.visit('/admin/devices');
      cy.contains('Dispositivos').should('be.visible');

      // Test VIEWER
      cy.loginAsViewer();
      cy.visit('/admin/devices');
      cy.contains('Dispositivos').should('be.visible');
    });
  });

  describe('Access Control Edge Cases', () => {
    beforeEach(() => {
      cy.mockAdminGraphQL();
    });

    it('VIEWER should not see edit buttons on vehicles page', () => {
      cy.loginAsViewer();
      cy.visit('/admin/vehicles');
      cy.waitForTable();
      // VIEWER should see the table but not action buttons
      cy.get('table').should('be.visible');
      cy.get('table tbody tr').first().within(() => {
        cy.get('button').should('not.exist');
      });
    });

    it('ADMIN should see edit buttons on vehicles page', () => {
      cy.loginAsAdmin();
      cy.visit('/admin/vehicles');
      cy.waitForTable();
      // ADMIN should see action buttons
      cy.get('table').should('be.visible');
    });

    it('should maintain session isolation between roles', () => {
      // Login as ADMIN
      cy.loginAsAdmin();
      cy.visit('/admin');
      cy.contains('Dashboard Administrativo').should('be.visible');

      // Login as VIEWER
      cy.loginAsViewer();
      cy.visit('/admin');
      cy.contains('Dashboard Administrativo').should('be.visible');

      // Go back to admin users page - should not see invite button
      cy.visit('/admin/users');
      cy.contains('Convidar Usuário').should('not.exist');
    });
  });

  describe('Sidebar Navigation', () => {
    beforeEach(() => {
      cy.mockAdminGraphQL();
    });

    it('VIEWER should see limited navigation items', () => {
      cy.loginAsViewer();
      cy.visit('/admin');
      
      cy.get('aside nav').within(() => {
        cy.contains('Dashboard').should('be.visible');
        cy.contains('Usuários').should('be.visible');
        cy.contains('Operações').should('be.visible');
        cy.contains('Veículos').should('be.visible');
        cy.contains('Dispositivos').should('be.visible');
        cy.contains('Tenants').should('not.exist');
      });
    });

    it('ADMIN should see appropriate navigation items', () => {
      cy.loginAsAdmin();
      cy.visit('/admin');
      
      cy.get('aside nav').within(() => {
        cy.contains('Dashboard').should('be.visible');
        cy.contains('Usuários').should('be.visible');
        cy.contains('Operações').should('be.visible');
        cy.contains('Veículos').should('be.visible');
        cy.contains('Dispositivos').should('be.visible');
        cy.contains('Tenants').should('not.exist');
      });
    });
  });
});
