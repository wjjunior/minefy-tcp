/// <reference types="cypress" />

import { mockDashboardKPIs, mockTelemetryData, mockAlerts, mockVehicles } from '../support/admin-helpers';

describe('MNY-151: Dashboard - KPIs, Telemetry Charts and Alerts E2E Tests', () => {
  beforeEach(() => {
    cy.mockDashboardGraphQL();
    cy.login();
    cy.visit('/dashboard');
  });

  describe('Dashboard Page Structure', () => {
    it('should display dashboard page', () => {
      cy.contains('Minefy TCP').should('be.visible');
    });

    it('should display sidebar with operation selector', () => {
      cy.get('aside').should('be.visible');
      cy.contains('Operação').should('be.visible');
    });

    it('should display map container', () => {
      cy.get('.leaflet-container').should('be.visible');
    });

    it('should show loading state initially', () => {
      cy.visit('/dashboard');
      cy.get('select').should('exist');
    });
  });

  describe('KPI Visualization', () => {
    beforeEach(() => {
      cy.get('select').first().select('1');
      cy.wait('@dashboardGraphql');
    });

    it('should display total vehicles KPI', () => {
      cy.contains('Total de Veículos').should('be.visible');
      cy.contains(String(mockDashboardKPIs.totalVehicles)).should('be.visible');
    });

    it('should display online vehicles KPI', () => {
      cy.contains('Online').should('be.visible');
      cy.contains(String(mockDashboardKPIs.onlineVehicles)).should('be.visible');
    });

    it('should display offline vehicles KPI', () => {
      cy.contains('Offline').should('be.visible');
      cy.contains(String(mockDashboardKPIs.offlineVehicles)).should('be.visible');
    });

    it('should display average speed KPI', () => {
      cy.contains('Velocidade Média').should('be.visible');
      cy.contains(`${mockDashboardKPIs.avgSpeed} km/h`).should('be.visible');
    });

    it('should display total distance KPI', () => {
      cy.contains('Distância Total').should('be.visible');
      cy.contains(`${mockDashboardKPIs.totalDistance} km`).should('be.visible');
    });

    it('should display fuel consumption KPI', () => {
      cy.contains('Consumo de Combustível').should('be.visible');
      cy.contains(`${mockDashboardKPIs.fuelConsumption} L`).should('be.visible');
    });

    it('should display active alerts KPI', () => {
      cy.contains('Alertas Ativos').should('be.visible');
      cy.contains(String(mockDashboardKPIs.activeAlerts)).should('be.visible');
    });

    it('should display KPI cards with icons', () => {
      cy.get('[data-testid="kpi-card"]').each(($card) => {
        cy.wrap($card).find('svg').should('exist');
      });
    });

    it('should show KPI trend indicators', () => {
      cy.get('[data-testid="kpi-trend"]').should('exist');
    });

    it('should update KPIs when operation changes', () => {
      cy.get('select').first().select('2');
      cy.wait('@dashboardGraphql');
      cy.contains('Total de Veículos').should('be.visible');
    });
  });

  describe('Telemetry Charts', () => {
    beforeEach(() => {
      cy.get('select').first().select('1');
      cy.wait('@dashboardGraphql');
    });

    it('should display speed history chart', () => {
      cy.contains('Histórico de Velocidade').should('be.visible');
      cy.get('[data-testid="speed-chart"]').should('be.visible');
    });

    it('should display speed data points', () => {
      mockTelemetryData.speedHistory.forEach((point) => {
        cy.contains(point.time).should('exist');
      });
    });

    it('should display fuel level chart', () => {
      cy.contains('Nível de Combustível').should('be.visible');
      cy.get('[data-testid="fuel-chart"]').should('be.visible');
    });

    it('should display fuel data points', () => {
      mockTelemetryData.fuelHistory.forEach((point) => {
        cy.contains(`${point.fuel}%`).should('exist');
      });
    });

    it('should display distance traveled chart', () => {
      cy.contains('Distância Percorrida').should('be.visible');
      cy.get('[data-testid="distance-chart"]').should('be.visible');
    });

    it('should display weekly distance data', () => {
      mockTelemetryData.distanceHistory.forEach((point) => {
        cy.contains(point.day).should('exist');
        cy.contains(`${point.distance} km`).should('exist');
      });
    });

    it('should allow chart time range selection', () => {
      cy.get('[data-testid="time-range-selector"]').click();
      cy.contains('Últimas 24 horas').click();
      cy.wait('@dashboardGraphql');
    });

    it('should allow chart vehicle selection', () => {
      cy.get('[data-testid="vehicle-selector"]').click();
      cy.contains(mockVehicles[0].plate).click();
      cy.wait('@dashboardGraphql');
    });

    it('should show chart tooltips on hover', () => {
      cy.get('[data-testid="speed-chart"]').trigger('mouseover');
      cy.get('.recharts-tooltip').should('be.visible');
    });

    it('should refresh charts data', () => {
      cy.get('[data-testid="refresh-charts"]').click();
      cy.wait('@dashboardGraphql');
    });

    it('should export chart data', () => {
      cy.get('[data-testid="export-chart"]').click();
      cy.contains('Exportar CSV').should('be.visible');
      cy.contains('Exportar PDF').should('be.visible');
    });
  });

  describe('Alerts List', () => {
    beforeEach(() => {
      cy.get('select').first().select('1');
      cy.wait('@dashboardGraphql');
    });

    it('should display alerts section', () => {
      cy.contains('Alertas').should('be.visible');
    });

    it('should display alert count badge', () => {
      cy.contains(`${mockAlerts.length} alertas`).should('be.visible');
    });

    it('should display alert items', () => {
      mockAlerts.forEach((alert) => {
        cy.contains(alert.title).should('exist');
      });
    });

    it('should display alert severity badges', () => {
      cy.contains('Crítico').should('be.visible');
      cy.contains('Médio').should('be.visible');
      cy.contains('Baixo').should('be.visible');
    });

    it('should display alert types', () => {
      cy.contains('Geocerca').should('be.visible');
      cy.contains('Velocidade').should('be.visible');
      cy.contains('Manutenção').should('be.visible');
      cy.contains('Offline').should('be.visible');
    });

    it('should display alert timestamps', () => {
      mockAlerts.forEach((alert) => {
        const date = new Date(alert.timestamp).toLocaleString('pt-BR');
        cy.contains(date).should('exist');
      });
    });

    it('should display vehicle plate in alert', () => {
      mockAlerts.forEach((alert) => {
        if (alert.vehicle) {
          cy.contains(alert.vehicle.plate).should('exist');
        }
      });
    });

    it('should filter alerts by type', () => {
      cy.get('[data-testid="alert-filter-type"]').click();
      cy.contains('Geocerca').click();
      cy.get('[data-testid="alert-item"]').each(($alert) => {
        cy.wrap($alert).contains('Geocerca');
      });
    });

    it('should filter alerts by severity', () => {
      cy.get('[data-testid="alert-filter-severity"]').click();
      cy.contains('Alta').click();
      cy.get('[data-testid="alert-item"]').each(($alert) => {
        cy.wrap($alert).contains('Crítico');
      });
    });

    it('should filter alerts by vehicle', () => {
      cy.get('[data-testid="alert-filter-vehicle"]').click();
      cy.contains(mockVehicles[0].plate).click();
      cy.get('[data-testid="alert-item"]').each(($alert) => {
        cy.wrap($alert).contains(mockVehicles[0].plate);
      });
    });

    it('should mark alert as read', () => {
      cy.get('[data-testid="alert-item"]').first().find('[data-testid="mark-read"]').click();
      cy.wait('@dashboardGraphql');
    });

    it('should mark all alerts as read', () => {
      cy.get('[data-testid="mark-all-read"]').click();
      cy.on('window:confirm', () => true);
      cy.wait('@dashboardGraphql');
    });

    it('should archive alert', () => {
      cy.get('[data-testid="alert-item"]').first().find('[data-testid="archive-alert"]').click();
      cy.wait('@dashboardGraphql');
    });

    it('should show alert details on click', () => {
      cy.get('[data-testid="alert-item"]').first().click();
      cy.contains('Detalhes do Alerta').should('be.visible');
      cy.contains('Fechar').should('be.visible');
    });

    it('should close alert details modal', () => {
      cy.get('[data-testid="alert-item"]').first().click();
      cy.contains('Fechar').click();
      cy.contains('Detalhes do Alerta').should('not.exist');
    });

    it('should navigate to vehicle on alert click', () => {
      cy.get('[data-testid="alert-item"]').first().find('[data-testid="view-vehicle"]').click();
      cy.url().should('include', '/vehicles/');
    });

    it('should show unread alert indicator', () => {
      cy.get('[data-testid="unread-badge"]').should('exist');
    });

    it('should clear all filters', () => {
      cy.get('[data-testid="alert-filter-type"]').click();
      cy.contains('Geocerca').click();
      
      cy.get('[data-testid="clear-filters"]').click();
      cy.get('[data-testid="alert-item"]').should('have.length', mockAlerts.length);
    });
  });

  describe('Alert Notifications', () => {
    it('should show notification badge on new alert', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          alerts: [{
            ...mockAlerts[0],
            id: '999',
            timestamp: new Date().toISOString(),
            status: 'unread',
          }],
        },
      }).as('newAlert');

      cy.visit('/dashboard');
      cy.wait('@newAlert');
      cy.get('[data-testid="notification-badge"]').should('be.visible');
    });

    it('should play sound on critical alert', () => {
      cy.window().then((win) => {
        cy.stub(win, 'Audio').returns({ play: cy.stub() });
      });
      
      cy.intercept('POST', '/graphql', {
        data: {
          alerts: [{
            ...mockAlerts[0],
            severity: 'high',
          }],
        },
      }).as('criticalAlert');

      cy.visit('/dashboard');
      cy.wait('@criticalAlert');
    });
  });

  describe('Real-time Updates', () => {
    it('should refresh KPIs automatically', () => {
      cy.get('select').first().select('1');
      
      // Wait for auto-refresh (30 seconds interval)
      cy.wait(31000);
      cy.wait('@dashboardGraphql');
    });

    it('should update vehicle positions on map', () => {
      cy.get('select').first().select('1');
      
      cy.intercept('POST', '/graphql', {
        data: {
          vehicles: [{
            ...mockVehicles[0],
            position: {
              lat: -19.92,
              lng: -43.93,
            },
          }],
        },
      }).as('vehicleUpdate');

      cy.wait('@vehicleUpdate');
      cy.get('.custom-vehicle-marker').should('exist');
    });
  });

  describe('Responsive Design', () => {
    it('should display correctly on mobile', () => {
      cy.checkMobileViewport();
      cy.contains('Minefy TCP').should('be.visible');
      cy.get('.leaflet-container').should('be.visible');
    });

    it('should show KPIs on mobile', () => {
      cy.checkMobileViewport();
      cy.get('select').first().select('1');
      cy.contains('Total de Veículos').should('be.visible');
    });

    it('should adapt charts for mobile', () => {
      cy.checkMobileViewport();
      cy.get('select').first().select('1');
      cy.get('[data-testid="speed-chart"]').should('be.visible');
    });

    it('should show alerts on mobile', () => {
      cy.checkMobileViewport();
      cy.get('select').first().select('1');
      cy.contains('Alertas').should('be.visible');
    });

    it('should collapse sidebar on mobile', () => {
      cy.checkMobileViewport();
      cy.get('[data-testid="toggle-sidebar"]').click();
      cy.get('aside').should('not.be.visible');
    });
  });

  describe('Accessibility', () => {
    it('should have accessible KPI cards', () => {
      cy.get('select').first().select('1');
      cy.get('[data-testid="kpi-card"]').first().should('have.attr', 'role', 'region');
    });

    it('should have accessible charts', () => {
      cy.get('select').first().select('1');
      cy.get('[data-testid="speed-chart"]').should('have.attr', 'role', 'img');
    });

    it('should have accessible alert items', () => {
      cy.get('select').first().select('1');
      cy.get('[data-testid="alert-item"]').first().should('have.attr', 'role', 'listitem');
    });

    it('should support keyboard navigation', () => {
      cy.get('body').tab();
      cy.focused().should('exist');
    });

    it('should announce alert updates', () => {
      cy.get('select').first().select('1');
      cy.get('[aria-live="polite"]').should('exist');
    });
  });

  describe('Error Handling', () => {
    it('should show error message on KPI load failure', () => {
      cy.intercept('POST', '/graphql', {
        statusCode: 500,
        body: { errors: [{ message: 'Failed to load KPIs' }] },
      }).as('kpiError');

      cy.visit('/dashboard');
      cy.get('select').first().select('1');
      cy.wait('@kpiError');
      cy.contains('Erro ao carregar KPIs').should('be.visible');
    });

    it('should show error message on chart load failure', () => {
      cy.intercept('POST', '/graphql', {
        statusCode: 500,
        body: { errors: [{ message: 'Failed to load telemetry' }] },
      }).as('telemetryError');

      cy.visit('/dashboard');
      cy.get('select').first().select('1');
      cy.wait('@telemetryError');
      cy.contains('Erro ao carregar telemetria').should('be.visible');
    });

    it('should allow retry on error', () => {
      cy.intercept('POST', '/graphql', {
        statusCode: 500,
        body: { errors: [{ message: 'Error' }] },
      }).as('error');

      cy.visit('/dashboard');
      cy.get('select').first().select('1');
      cy.wait('@error');
      
      cy.intercept('POST', '/graphql', {
        data: { dashboardStats: mockDashboardKPIs },
      }).as('retrySuccess');

      cy.contains('Tentar novamente').click();
      cy.wait('@retrySuccess');
    });
  });
});
