/// <reference types="cypress" />

import { mockDevices, mockTenants } from '../support/admin-helpers';

describe('MNY-159: Admin Panel - Devices CRUD E2E Tests', () => {
  beforeEach(() => {
    cy.mockAdminGraphQL();
    cy.loginAsAdmin();
    cy.visit('/admin/devices');
    cy.waitForTable();
  });

  describe('List Devices', () => {
    it('should display devices list page', () => {
      cy.contains('Dispositivos').should('be.visible');
      cy.contains('Gerencie os dispositivos GPS').should('be.visible');
    });

    it('should display devices in table', () => {
      cy.get('table tbody tr').should('have.length.at.least', 1);
      cy.contains(mockDevices[0].imei).should('be.visible');
    });

    it('should display IMEI in monospace font', () => {
      cy.contains(mockDevices[0].imei).should('have.class', 'font-mono');
    });

    it('should show serial number for devices', () => {
      cy.contains(mockDevices[0].serialNumber || '').should('exist');
    });

    it('should display registration status badges', () => {
      cy.contains('Registrado').should('be.visible');
      cy.contains('Pendente').should('be.visible');
    });

    it('should display online/offline status', () => {
      cy.contains('Online').should('be.visible');
      cy.contains('Offline').should('be.visible');
    });

    it('should show tenant name for devices', () => {
      cy.contains(mockDevices[0].tenant?.name || '').should('exist');
    });

    it('should show vehicle plate for assigned devices', () => {
      cy.contains(mockDevices[0].vehicle?.plate || '').should('exist');
    });

    it('should show last connection time', () => {
      cy.contains(mockDevices[0].lastConnection ? new Date(mockDevices[0].lastConnection).toLocaleString('pt-BR') : '').should('exist');
    });
  });

  describe('Search and Filter Devices', () => {
    it('should filter devices by IMEI', () => {
      cy.get('input[placeholder*="IMEI"]').type(mockDevices[0].imei.substring(0, 5));
      cy.wait('@adminGraphql');
      cy.contains(mockDevices[0].imei).should('be.visible');
    });

    it('should filter devices by serial number', () => {
      cy.get('input[placeholder*="serial"]').type('SN123');
      cy.wait('@adminGraphql');
      cy.get('table tbody tr').should('have.length.at.least', 1);
    });

    it('should filter devices by registration status', () => {
      cy.get('select').eq(0).select('active');
      cy.wait('@adminGraphql');
      cy.get('table tbody tr').each(($row) => {
        cy.wrap($row).contains('Registrado');
      });
    });

    it('should filter devices by pending status', () => {
      cy.get('select').eq(0).select('pending');
      cy.wait('@adminGraphql');
      cy.contains('Pendente').should('be.visible');
    });

    it('should filter devices by online status', () => {
      cy.get('select').eq(1).select('true');
      cy.wait('@adminGraphql');
      cy.contains('Online').should('be.visible');
    });

    it('should filter devices by offline status', () => {
      cy.get('select').eq(1).select('false');
      cy.wait('@adminGraphql');
      cy.contains('Offline').should('be.visible');
    });

    it('should clear filters', () => {
      cy.get('input[placeholder*="IMEI"]').type('123');
      cy.get('select').eq(0).select('active');
      
      cy.get('input[placeholder*="IMEI"]').clear();
      cy.get('select').eq(0).select('');
      cy.get('select').eq(1).select('');
      
      cy.get('table tbody tr').should('have.length.at.least', 2);
    });
  });

  describe('Create Device', () => {
    it('should navigate to create device page', () => {
      cy.contains('Novo Dispositivo').click();
      cy.url().should('include', '/admin/devices/new');
    });

    it('should create a new device successfully', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          createDevice: {
            id: '999',
            imei: '359632104599999',
            model: 'TK103',
            status: 'pending',
          },
        },
      }).as('createDevice');

      cy.contains('Novo Dispositivo').click();
      
      cy.get('input[name="imei"]').type('359632104599999');
      cy.get('input[name="serialNumber"]').type('SN999999999');
      cy.get('input[name="model"]').type('TK103');
      cy.get('input[name="manufacturer"]').type('Coban');
      
      cy.get('button[type="submit"]').click();
      
      cy.wait('@createDevice');
      cy.url().should('include', '/admin/devices');
    });

    it('should validate required IMEI field', () => {
      cy.contains('Novo Dispositivo').click();
      cy.get('button[type="submit"]').click();
      
      cy.contains('IMEI é obrigatório').should('be.visible');
    });

    it('should validate IMEI format', () => {
      cy.contains('Novo Dispositivo').click();
      cy.get('input[name="imei"]').type('123');
      cy.get('button[type="submit"]').click();
      
      cy.contains('IMEI deve ter 15 dígitos').should('be.visible');
    });

    it('should validate IMEI uniqueness', () => {
      cy.intercept('POST', '/graphql', {
        errors: [{ message: 'IMEI already exists' }],
      }).as('duplicateImei');

      cy.contains('Novo Dispositivo').click();
      cy.get('input[name="imei"]').type(mockDevices[0].imei);
      cy.get('button[type="submit"]').click();
      
      cy.wait('@duplicateImei');
      cy.contains('IMEI já cadastrado').should('be.visible');
    });
  });

  describe('Edit Device', () => {
    it('should open edit action menu', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').should('be.visible');
    });

    it('should navigate to edit device page', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      cy.url().should('include', '/admin/devices/');
      cy.url().should('include', '/edit');
    });

    it('should update device successfully', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          updateDevice: {
            id: '1',
            imei: mockDevices[0].imei,
            model: 'TK103-B',
          },
        },
      }).as('updateDevice');

      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('input[name="model"]').clear().type('TK103-B');
      cy.get('button[type="submit"]').click();
      
      cy.wait('@updateDevice');
      cy.url().should('include', '/admin/devices');
    });

    it('should pre-fill form with device data', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('input[name="imei"]').should('have.value', mockDevices[0].imei);
      cy.get('input[name="model"]').should('have.value', mockDevices[0].model);
    });
  });

  describe('Activate Device', () => {
    it('should show activate option for pending device', () => {
      cy.contains('Pendente').parent('tr').within(() => {
        cy.get('button').first().click();
      });
      cy.contains('Ativar').should('be.visible');
    });

    it('should open activate modal', () => {
      cy.contains('Pendente').parent('tr').within(() => {
        cy.get('button').first().click();
      });
      cy.contains('Ativar').click();
      
      cy.contains('Ativar Dispositivo').should('be.visible');
      cy.contains('Selecione o Tenant').should('be.visible');
    });

    it('should activate device with tenant', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          activateDevice: {
            success: true,
          },
        },
      }).as('activateDevice');

      cy.contains('Pendente').parent('tr').within(() => {
        cy.get('button').first().click();
      });
      cy.contains('Ativar').click();
      
      cy.get('select').last().select(mockTenants[0].id.toString());
      cy.contains('Ativar').last().click();
      
      cy.wait('@activateDevice');
    });

    it('should not show activate option for active device', () => {
      cy.contains('Registrado').first().parent('tr').within(() => {
        cy.get('button').first().click();
      });
      cy.contains('Ativar').should('not.exist');
    });
  });

  describe('Deactivate Device', () => {
    it('should show deactivate option for active device', () => {
      cy.contains('Online').parent('tr').within(() => {
        cy.get('button').first().click();
      });
      cy.contains('Desativar').should('be.visible');
    });

    it('should deactivate device after confirmation', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          deactivateDevice: {
            success: true,
          },
        },
      }).as('deactivateDevice');

      cy.contains('Online').parent('tr').within(() => {
        cy.get('button').first().click();
      });
      cy.contains('Desativar').click();
      
      cy.on('window:confirm', () => true);
      cy.wait('@deactivateDevice');
    });

    it('should not show deactivate option for offline device', () => {
      cy.contains('Offline').parent('tr').within(() => {
        cy.get('button').first().click();
      });
      cy.contains('Desativar').should('not.exist');
    });
  });

  describe('Delete Device', () => {
    it('should show delete option in action menu', () => {
      cy.openActionMenu(0);
      cy.contains('Excluir').should('be.visible');
    });

    it('should delete device after confirmation', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          deleteDevice: {
            success: true,
          },
        },
      }).as('deleteDevice');

      cy.openActionMenu(0);
      cy.contains('Excluir').click();
      
      cy.on('window:confirm', () => true);
      cy.wait('@deleteDevice');
    });
  });

  describe('Device Detail View', () => {
    it('should navigate to device detail on IMEI click', () => {
      cy.contains(mockDevices[0].imei).click();
      cy.url().should('include', `/admin/devices/${mockDevices[0].id}`);
    });

    it('should display device details', () => {
      cy.visit(`/admin/devices/${mockDevices[0].id}`);
      cy.contains(mockDevices[0].imei).should('be.visible');
      cy.contains(mockDevices[0].model || '').should('exist');
      cy.contains(mockDevices[0].manufacturer || '').should('exist');
    });

    it('should show device connection history', () => {
      cy.visit(`/admin/devices/${mockDevices[0].id}`);
      cy.contains('Histórico de Conexões').should('exist');
    });

    it('should show assigned vehicle info', () => {
      cy.visit(`/admin/devices/${mockDevices[0].id}`);
      if (mockDevices[0].vehicle) {
        cy.contains(mockDevices[0].vehicle.plate).should('exist');
      }
    });
  });

  describe('Device Commands', () => {
    it('should show send command option', () => {
      cy.visit(`/admin/devices/${mockDevices[0].id}`);
      cy.contains('Comandos').should('exist');
    });

    it('should send command to device', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          sendDeviceCommand: {
            success: true,
          },
        },
      }).as('sendCommand');

      cy.visit(`/admin/devices/${mockDevices[0].id}`);
      cy.contains('Comandos').click();
      cy.contains('Reiniciar').click();
      
      cy.wait('@sendCommand');
    });
  });

  describe('Responsive Design', () => {
    it('should display correctly on mobile', () => {
      cy.checkMobileViewport();
      cy.contains('Dispositivos').should('be.visible');
      cy.get('table').should('be.visible');
    });

    it('should show filters on mobile', () => {
      cy.checkMobileViewport();
      cy.get('input[placeholder*="IMEI"]').should('be.visible');
    });
  });

  describe('Accessibility', () => {
    it('should have accessible search inputs', () => {
      cy.get('input[type="text"]').first().should('exist');
    });

    it('should support keyboard navigation', () => {
      cy.get('body').tab();
      cy.focused().should('exist');
    });
  });
});
