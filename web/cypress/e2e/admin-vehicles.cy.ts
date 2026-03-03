/// <reference types="cypress" />

import { mockVehicles } from '../support/admin-helpers';

describe('MNY-159: Admin Panel - Vehicles CRUD E2E Tests', () => {
  beforeEach(() => {
    cy.mockAdminGraphQL();
    cy.loginAsAdmin();
    cy.visit('/admin/vehicles');
    cy.waitForTable();
  });

  describe('List Vehicles', () => {
    it('should display vehicles list page', () => {
      cy.contains('Veículos').should('be.visible');
      cy.contains('Gerencie a frota de veículos').should('be.visible');
    });

    it('should display vehicles in table', () => {
      cy.get('table tbody tr').should('have.length.at.least', 1);
      cy.contains(mockVehicles[0].plate).should('be.visible');
    });

    it('should display vehicle plates in monospace font', () => {
      cy.contains(mockVehicles[0].plate).should('have.class', 'font-mono');
    });

    it('should display vehicle status badges', () => {
      cy.contains('Ativo').should('be.visible');
      cy.contains('Manutenção').should('be.visible');
    });

    it('should show vehicle model and year', () => {
      cy.contains(mockVehicles[0].model).should('be.visible');
      cy.contains(String(mockVehicles[0].year)).should('be.visible');
    });

    it('should show operation name for vehicles', () => {
      mockVehicles.forEach(vehicle => {
        if (vehicle.operation) {
          cy.contains(vehicle.operation.name).should('exist');
        }
      });
    });

    it('should show device IMEI for vehicles with devices', () => {
      cy.contains(mockVehicles[0].currentDevice?.imei || '').should('exist');
    });
  });

  describe('Search and Filter Vehicles', () => {
    it('should filter vehicles by plate', () => {
      cy.get('input[placeholder*="placa"]').type('ABC');
      cy.get('table tbody tr').should('have.length', 1);
      cy.contains('ABC-1234').should('be.visible');
    });

    it('should filter vehicles by model', () => {
      cy.get('input[placeholder*="modelo"]').type('Hilux');
      cy.wait('@adminGraphql');
      cy.contains('Hilux').should('be.visible');
    });

    it('should filter vehicles by status', () => {
      cy.get('select').select('active');
      cy.wait('@adminGraphql');
      cy.get('table tbody tr').each(($row) => {
        cy.wrap($row).contains('Ativo');
      });
    });

    it('should filter vehicles by maintenance status', () => {
      cy.get('select').select('maintenance');
      cy.wait('@adminGraphql');
      cy.contains('Manutenção').should('be.visible');
    });

    it('should clear filters', () => {
      cy.get('input[placeholder*="placa"]').type('ABC');
      cy.get('select').select('active');
      
      cy.get('input[placeholder*="placa"]').clear();
      cy.get('select').select('');
      
      cy.get('table tbody tr').should('have.length.at.least', 2);
    });
  });

  describe('Create Vehicle', () => {
    it('should navigate to create vehicle page', () => {
      cy.contains('Novo Veículo').click();
      cy.url().should('include', '/admin/vehicles/new');
    });

    it('should create a new vehicle successfully', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          createVehicle: {
            id: '999',
            plate: 'ZZZ-9999',
            model: 'Hilux',
            status: 'active',
          },
        },
      }).as('createVehicle');

      cy.contains('Novo Veículo').click();
      
      cy.get('input[name="plate"]').type('ZZZ-9999');
      cy.get('input[name="model"]').type('Hilux');
      cy.get('input[name="year"]').type('2024');
      cy.get('input[name="color"]').type('Branco');
      cy.get('input[name="chassis"]').type('9BWZZZ377VT999999');
      cy.get('select[name="status"]').select('active');
      
      cy.get('button[type="submit"]').click();
      
      cy.wait('@createVehicle');
      cy.url().should('include', '/admin/vehicles');
    });

    it('should validate required plate field', () => {
      cy.contains('Novo Veículo').click();
      cy.get('button[type="submit"]').click();
      
      cy.contains('Placa é obrigatória').should('be.visible');
    });

    it('should validate plate format', () => {
      cy.contains('Novo Veículo').click();
      cy.get('input[name="plate"]').type('placa-invalida');
      cy.get('button[type="submit"]').click();
      
      cy.contains('Formato de placa inválido').should('be.visible');
    });

    it('should validate chassis format', () => {
      cy.contains('Novo Veículo').click();
      cy.get('input[name="chassis"]').type('123');
      cy.get('button[type="submit"]').click();
      
      cy.contains('Chassis inválido').should('be.visible');
    });

    it('should show operation selector', () => {
      cy.contains('Novo Veículo').click();
      cy.get('select[name="operationId"]').should('be.visible');
    });

    it('should show device selector', () => {
      cy.contains('Novo Veículo').click();
      cy.get('select[name="deviceId"]').should('be.visible');
    });
  });

  describe('Edit Vehicle', () => {
    it('should open edit action menu', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').should('be.visible');
    });

    it('should navigate to edit vehicle page', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      cy.url().should('include', '/admin/vehicles/');
      cy.url().should('include', '/edit');
    });

    it('should update vehicle successfully', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          updateVehicle: {
            id: '1',
            plate: 'ABC-1234',
            model: 'Hilux Atualizada',
          },
        },
      }).as('updateVehicle');

      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('input[name="model"]').clear().type('Hilux Atualizada');
      cy.get('button[type="submit"]').click();
      
      cy.wait('@updateVehicle');
      cy.url().should('include', '/admin/vehicles');
    });

    it('should pre-fill form with vehicle data', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('input[name="plate"]').should('have.value', mockVehicles[0].plate);
      cy.get('input[name="model"]').should('have.value', mockVehicles[0].model);
    });

    it('should change vehicle status', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('select[name="status"]').select('inactive');
      cy.get('button[type="submit"]').click();
      
      cy.wait('@adminGraphql');
    });
  });

  describe('Delete Vehicle', () => {
    it('should show delete option in action menu', () => {
      cy.openActionMenu(0);
      cy.contains('Excluir').should('be.visible');
    });

    it('should delete vehicle after confirmation', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          deleteVehicle: {
            success: true,
          },
        },
      }).as('deleteVehicle');

      cy.openActionMenu(0);
      cy.contains('Excluir').click();
      
      cy.on('window:confirm', () => true);
      cy.wait('@deleteVehicle');
    });
  });

  describe('Transfer Vehicle', () => {
    it('should show transfer option in action menu', () => {
      cy.openActionMenu(0);
      cy.contains('Transferir').should('be.visible');
    });

    it('should open transfer modal', () => {
      cy.openActionMenu(0);
      cy.contains('Transferir').click();
      
      cy.contains('Transferir Veículo').should('be.visible');
      cy.contains('Selecione a operação de destino').should('be.visible');
    });

    it('should transfer vehicle to new operation', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          transferVehicle: {
            success: true,
          },
        },
      }).as('transferVehicle');

      cy.openActionMenu(0);
      cy.contains('Transferir').click();
      
      cy.get('select').last().select('2');
      cy.contains('Transferir').last().click();
      
      cy.wait('@transferVehicle');
    });
  });

  describe('Bulk Actions', () => {
    it('should select multiple vehicles with checkboxes', () => {
      cy.get('table tbody tr').eq(0).find('input[type="checkbox"]').check();
      cy.get('table tbody tr').eq(1).find('input[type="checkbox"]').check();
      
      cy.contains('2 veículo(s) selecionado(s)').should('be.visible');
    });

    it('should select all vehicles', () => {
      cy.get('table thead tr').find('input[type="checkbox"]').check();
      cy.contains('selecionado(s)').should('be.visible');
    });

    it('should bulk delete vehicles', () => {
      cy.intercept('POST', '/graphql', {
        data: { deleteVehicle: { success: true } },
      }).as('bulkDelete');

      cy.get('table tbody tr').eq(0).find('input[type="checkbox"]').check();
      cy.get('table tbody tr').eq(1).find('input[type="checkbox"]').check();
      
      cy.contains('Excluir').click();
      cy.on('window:confirm', () => true);
    });

    it('should bulk transfer vehicles', () => {
      cy.get('table tbody tr').eq(0).find('input[type="checkbox"]').check();
      cy.get('table tbody tr').eq(1).find('input[type="checkbox"]').check();
      
      cy.contains('Transferir').click();
      cy.contains('Transferir Veículos').should('be.visible');
    });
  });

  describe('Vehicle Detail View', () => {
    it('should navigate to vehicle detail on plate click', () => {
      cy.contains(mockVehicles[0].plate).click();
      cy.url().should('include', `/admin/vehicles/${mockVehicles[0].id}`);
    });

    it('should display vehicle details', () => {
      cy.visit(`/admin/vehicles/${mockVehicles[0].id}`);
      cy.contains(mockVehicles[0].plate).should('be.visible');
      cy.contains(mockVehicles[0].model).should('be.visible');
      cy.contains(mockVehicles[0].chassis || '').should('exist');
    });

    it('should show vehicle telemetry', () => {
      cy.visit(`/admin/vehicles/${mockVehicles[0].id}`);
      cy.contains('Telemetria').should('exist');
    });

    it('should show vehicle location on map', () => {
      cy.visit(`/admin/vehicles/${mockVehicles[0].id}`);
      cy.get('.leaflet-container').should('be.visible');
    });
  });

  describe('Responsive Design', () => {
    it('should display correctly on mobile', () => {
      cy.checkMobileViewport();
      cy.contains('Veículos').should('be.visible');
      cy.get('table').should('be.visible');
    });

    it('should show bulk actions bar on mobile', () => {
      cy.checkMobileViewport();
      cy.get('table tbody tr').eq(0).find('input[type="checkbox"]').check();
      cy.contains('selecionado(s)').should('be.visible');
    });
  });

  describe('Accessibility', () => {
    it('should have accessible checkboxes', () => {
      cy.get('input[type="checkbox"]').first().should('exist');
    });

    it('should support keyboard navigation', () => {
      cy.get('body').tab();
      cy.focused().should('exist');
    });
  });
});
