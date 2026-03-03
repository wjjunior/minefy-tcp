/// <reference types="cypress" />

/**
 * E2E Tests for Geofence CRUD Operations
 * Tests creation, editing, deletion, and entry/exit detection
 * 
 * Coverage:
 * - Create geofence (polygon, rectangle, circle)
 * - Edit geofence
 * - Delete geofence
 * - Detect vehicle entry/exit
 * 
 * Jira: MNY-122, MNY-117
 */

describe('Geofence E2E Tests', () => {
  beforeEach(() => {
    cy.login();
    cy.visit('/dashboard');
    cy.waitForMap();
  });

  describe('Create Geofence', () => {
    it('should create a polygon geofence', () => {
      // Select operation
      cy.get('select').first().select('1');
      
      // Click new geofence button
      cy.contains('Nova Geocerca').click();
      
      // Select polygon tool
      cy.get('[data-testid="tool-polygon"]').click();
      
      // Draw polygon on map (click 4 points to create a rectangle-like polygon)
      const mapCenter = { x: 400, y: 300 };
      const offset = 50;
      
      cy.getMap().click(mapCenter.x - offset, mapCenter.y - offset);
      cy.getMap().click(mapCenter.x + offset, mapCenter.y - offset);
      cy.getMap().click(mapCenter.x + offset, mapCenter.y + offset);
      cy.getMap().click(mapCenter.x - offset, mapCenter.y + offset);
      cy.getMap().click(mapCenter.x - offset, mapCenter.y - offset); // Close polygon

      // Fill form
      cy.get('input[name="name"]').type('Área de Teste Polígono');
      cy.get('select[name="triggerOn"]').select('enter');
      cy.get('input[name="color"]').invoke('val', '#FF0000').trigger('change');
      
      // Submit form
      cy.contains('Salvar').click();
      
      // Verify success
      cy.contains('Geocerca criada com sucesso').should('be.visible');
      cy.contains('Área de Teste Polígono').should('be.visible');
    });

    it('should create a rectangle geofence', () => {
      cy.get('select').first().select('1');
      cy.contains('Nova Geocerca').click();
      
      // Select rectangle tool
      cy.get('[data-testid="tool-rectangle"]').click();
      
      // Draw rectangle
      cy.getMap().trigger('mousedown', { button: 0, clientX: 300, clientY: 250 });
      cy.getMap().trigger('mousemove', { clientX: 500, clientY: 450 });
      cy.getMap().trigger('mouseup');

      // Fill form
      cy.get('input[name="name"]').type('Área Retangular Teste');
      cy.get('select[name="triggerOn"]').select('exit');
      
      // Submit
      cy.contains('Salvar').click();
      
      // Verify
      cy.contains('Área Retangular Teste').should('be.visible');
    });

    it('should create a circle geofence', () => {
      cy.get('select').first().select('1');
      cy.contains('Nova Geocerca').click();
      
      // Select circle tool
      cy.get('[data-testid="tool-circle"]').click();
      
      // Draw circle (center + radius)
      cy.getMap().click(400, 300); // Center
      cy.getMap().click(500, 300); // Edge

      // Fill form
      cy.get('input[name="name"]').type('Área Circular Teste');
      cy.get('select[name="triggerOn"]').select('both');
      
      // Submit
      cy.contains('Salvar').click();
      
      // Verify
      cy.contains('Área Circular Teste').should('be.visible');
    });

    it('should validate required fields', () => {
      cy.get('select').first().select('1');
      cy.contains('Nova Geocerca').click();
      
      // Try to submit without drawing
      cy.contains('Salvar').click();
      
      // Should show error
      cy.contains('Desenhe uma área no mapa').should('be.visible');
      
      // Draw without name
      cy.get('[data-testid="tool-polygon"]').click();
      cy.getMap().click(400, 300);
      cy.getMap().click(450, 300);
      cy.getMap().click(450, 350);
      cy.getMap().click(400, 350);
      cy.getMap().click(400, 300);
      
      cy.contains('Salvar').click();
      cy.contains('Nome é obrigatório').should('be.visible');
    });

    it('should show error when operation not selected', () => {
      // Try to create without selecting operation
      cy.contains('Nova Geocerca').click();
      
      cy.contains('Selecione uma operação primeiro').should('be.visible');
    });
  });

  describe('Edit Geofence', () => {
    beforeEach(() => {
      // Setup: Create a geofence first
      cy.createGeofence({
        name: 'Geocerca para Editar',
        type: 'polygon',
        color: '#3B82F6',
        triggerOn: 'enter',
      });
    });

    it('should edit geofence name', () => {
      // Find and click edit
      cy.contains('Geocerca para Editar')
        .parents('.geofence-item')
        .find('[data-testid="edit-button"]')
        .click();

      // Change name
      cy.get('input[name="name"]').clear().type('Nome Atualizado');
      cy.contains('Salvar').click();

      // Verify
      cy.contains('Geocerca atualizada com sucesso').should('be.visible');
      cy.contains('Nome Atualizado').should('be.visible');
      cy.contains('Geocerca para Editar').should('not.exist');
    });

    it('should edit geofence color', () => {
      cy.contains('Geocerca para Editar')
        .parents('.geofence-item')
        .find('[data-testid="edit-button"]')
        .click();

      // Change color
      cy.get('input[name="color"]').invoke('val', '#FF0000').trigger('change');
      cy.contains('Salvar').click();

      // Verify - geofence on map should be red now
      cy.get('.leaflet-overlay-pane svg path')
        .should('have.attr', 'stroke', '#FF0000');
    });

    it('should edit geofence trigger type', () => {
      cy.contains('Geocerca para Editar')
        .parents('.geofence-item')
        .find('[data-testid="edit-button"]')
        .click();

      // Change trigger
      cy.get('select[name="triggerOn"]').select('exit');
      cy.contains('Salvar').click();

      // Verify
      cy.contains('Geocerca atualizada com sucesso').should('be.visible');
    });

    it('should cancel edit without saving', () => {
      cy.contains('Geocerca para Editar')
        .parents('.geofence-item')
        .find('[data-testid="edit-button"]')
        .click();

      // Make changes
      cy.get('input[name="name"]').clear().type('Nome Temporário');
      
      // Cancel
      cy.contains('Cancelar').click();

      // Verify original name still exists
      cy.contains('Geocerca para Editar').should('be.visible');
      cy.contains('Nome Temporário').should('not.exist');
    });

    it('should edit geofence geometry', () => {
      cy.contains('Geocerca para Editar')
        .parents('.geofence-item')
        .find('[data-testid="edit-button"]')
        .click();

      // Enter edit mode
      cy.contains('Editar Geometria').click();

      // Move a vertex
      cy.get('.leaflet-editing-icon')
        .first()
        .trigger('mousedown', { button: 0 })
        .trigger('mousemove', { clientX: 450, clientY: 350 })
        .trigger('mouseup');

      // Save
      cy.contains('Salvar').click();

      // Verify
      cy.contains('Geocerca atualizada com sucesso').should('be.visible');
    });
  });

  describe('Delete Geofence', () => {
    beforeEach(() => {
      cy.createGeofence({
        name: 'Geocerca para Deletar',
        type: 'polygon',
        color: '#EF4444',
      });
    });

    it('should delete geofence with confirmation', () => {
      // Find and click delete
      cy.contains('Geocerca para Deletar')
        .parents('.geofence-item')
        .find('[data-testid="delete-button"]')
        .click();

      // Confirm dialog should appear
      cy.contains('Tem certeza que deseja deletar').should('be.visible');

      // Confirm
      cy.contains('Sim, deletar').click();

      // Verify deletion
      cy.contains('Geocerca deletada com sucesso').should('be.visible');
      cy.contains('Geocerca para Deletar').should('not.exist');
    });

    it('should cancel delete', () => {
      cy.contains('Geocerca para Deletar')
        .parents('.geofence-item')
        .find('[data-testid="delete-button"]')
        .click();

      // Cancel
      cy.contains('Cancelar').click();

      // Verify still exists
      cy.contains('Geocerca para Deletar').should('be.visible');
    });

    it('should handle multiple deletions', () => {
      // Create additional geofences
      cy.createGeofence({ name: 'Geocerca 1', type: 'polygon' });
      cy.createGeofence({ name: 'Geocerca 2', type: 'circle' });

      // Delete first
      cy.contains('Geocerca 1')
        .parents('.geofence-item')
        .find('[data-testid="delete-button"]')
        .click();
      cy.contains('Sim, deletar').click();

      // Delete second
      cy.contains('Geocerca 2')
        .parents('.geofence-item')
        .find('[data-testid="delete-button"]')
        .click();
      cy.contains('Sim, deletar').click();

      // Verify both deleted
      cy.contains('Geocerca 1').should('not.exist');
      cy.contains('Geocerca 2').should('not.exist');
    });
  });

  describe('Geofence Detection', () => {
    beforeEach(() => {
      // Create a geofence for detection tests
      cy.createGeofence({
        name: 'Zona de Teste',
        type: 'circle',
        color: '#EF4444',
        triggerOn: 'both',
        center: { lat: -19.9167, lng: -43.9345 },
        radius: 100,
      });
    });

    it('should detect vehicle entry into geofence', () => {
      // Setup vehicle position outside geofence
      cy.mockVehiclePosition({
        vehicleId: '1',
        lat: -19.9177,
        lng: -43.9355,
        status: 'moving',
      });

      // Wait for initial position
      cy.get('.custom-vehicle-marker').should('be.visible');

      // Move vehicle into geofence
      cy.mockVehiclePosition({
        vehicleId: '1',
        lat: -19.9167,
        lng: -43.9345,
        status: 'moving',
      });

      // Check for entry alert
      cy.contains('Entrou na geocerca').should('be.visible');
      cy.contains('Zona de Teste').should('be.visible');
    });

    it('should detect vehicle exit from geofence', () => {
      // Start inside geofence
      cy.mockVehiclePosition({
        vehicleId: '1',
        lat: -19.9167,
        lng: -43.9345,
        status: 'moving',
      });

      cy.get('.custom-vehicle-marker').should('be.visible');

      // Move vehicle outside geofence
      cy.mockVehiclePosition({
        vehicleId: '1',
        lat: -19.9187,
        lng: -43.9365,
        status: 'moving',
      });

      // Check for exit alert
      cy.contains('Saiu da geocerca').should('be.visible');
    });

    it('should show geofence status in vehicle popup', () => {
      // Move vehicle inside geofence
      cy.mockVehiclePosition({
        vehicleId: '1',
        lat: -19.9167,
        lng: -43.9345,
        status: 'moving',
        currentGeofence: 'Zona de Teste',
      });

      // Click on vehicle
      cy.get('.custom-vehicle-marker').first().click();

      // Check popup shows geofence info
      cy.get('.leaflet-popup-content').should('contain', 'Dentro de: Zona de Teste');
    });

    it('should trigger alert when vehicle enters restricted zone', () => {
      // Create restricted zone
      cy.createGeofence({
        name: 'Zona Restrita',
        type: 'polygon',
        color: '#EF4444',
        triggerOn: 'enter',
      });

      // Move vehicle into restricted zone
      cy.mockVehiclePosition({
        vehicleId: '1',
        lat: -19.9167,
        lng: -43.9345,
        status: 'moving',
      });

      // Check alert is triggered
      cy.contains('Alerta: Entrada em zona restrita').should('be.visible');
      cy.get('[data-testid="alert-notification"]').should('be.visible');
    });

    it('should not trigger alerts for inactive geofences', () => {
      // Create inactive geofence
      cy.createGeofence({
        name: 'Zona Inativa',
        type: 'circle',
        color: '#6B7280',
        triggerOn: 'enter',
        status: 'inactive',
      });

      // Move vehicle into inactive geofence
      cy.mockVehiclePosition({
        vehicleId: '1',
        lat: -19.9167,
        lng: -43.9345,
        status: 'moving',
      });

      // Should not trigger alert
      cy.contains('Entrou na geocerca').should('not.exist');
    });
  });

  describe('Geofence List', () => {
    beforeEach(() => {
      // Create multiple geofences
      cy.createGeofence({ name: 'Geocerca A', type: 'polygon', status: 'active' });
      cy.createGeofence({ name: 'Geocerca B', type: 'circle', status: 'active' });
      cy.createGeofence({ name: 'Geocerca C', type: 'polygon', status: 'inactive' });
    });

    it('should display all geofences in list', () => {
      cy.contains('Geocerca A').should('be.visible');
      cy.contains('Geocerca B').should('be.visible');
      cy.contains('Geocerca C').should('be.visible');
    });

    it('should filter geofences by status', () => {
      // Filter to show only active
      cy.get('[data-testid="filter-active"]').click();
      
      cy.contains('Geocerca A').should('be.visible');
      cy.contains('Geocerca B').should('be.visible');
      cy.contains('Geocerca C').should('not.exist');
    });

    it('should search geofences by name', () => {
      cy.get('input[placeholder="Buscar geocerca"]').type('A');
      
      cy.contains('Geocerca A').should('be.visible');
      cy.contains('Geocerca B').should('not.exist');
      cy.contains('Geocerca C').should('not.exist');
    });

    it('should highlight geofence on map when hovering list item', () => {
      cy.contains('Geocerca A').trigger('mouseover');
      
      // Verify map geofence is highlighted
      cy.get('.leaflet-overlay-pane svg path')
        .should('have.css', 'stroke-width', '4');
    });

    it('should center map on geofence when clicking list item', () => {
      cy.contains('Geocerca A').click();
      
      // Verify map has centered (check for pan animation)
      cy.get('.leaflet-container').should('have.class', 'leaflet-fade-anim');
    });
  });

  describe('Geofence Visibility', () => {
    beforeEach(() => {
      cy.createGeofence({ name: 'Geocerca Visível', type: 'polygon' });
    });

    it('should toggle geofence visibility', () => {
      // Toggle off
      cy.get('[data-testid="toggle-geofences"]').click();
      
      cy.get('.leaflet-overlay-pane svg path').should('not.exist');
      
      // Toggle on
      cy.get('[data-testid="toggle-geofences"]').click();
      
      cy.get('.leaflet-overlay-pane svg path').should('exist');
    });

    it('should show geofence count', () => {
      cy.createGeofence({ name: 'Outra Geocerca', type: 'circle' });
      
      cy.get('[data-testid="geofence-count"]').should('contain', '2');
    });
  });
});
