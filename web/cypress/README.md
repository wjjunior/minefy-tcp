# E2E Tests - Minefy TCP

This directory contains the End-to-End (E2E) tests for the Minefy TCP project using Cypress.

## Index

- [Installation](#installation)
- [Structure](#structure)
- [Commands](#commands)
- [Available Tests](#available-tests)
- [Mocks and Helpers](#mocks-and-helpers)
- [Best Practices](#best-practices)

## Installation

Cypress is already installed as a development dependency. To reinstall:

```bash
npm install
```

## Structure

```
cypress/
├── e2e/                          # E2E tests
│   ├── admin-tenants.cy.ts      # CRUD Tenants
│   ├── admin-users.cy.ts        # CRUD Users
│   ├── admin-operations.cy.ts   # CRUD Operations
│   ├── admin-vehicles.cy.ts     # CRUD Vehicles
│   ├── admin-devices.cy.ts      # CRUD Devices
│   ├── dashboard.cy.ts          # Dashboard (KPIs, Charts, Alerts)
│   ├── mobile-responsive.cy.ts  # Mobile responsiveness
│   └── map.cy.ts                # Map module
├── support/                      # Support files
│   ├── commands.ts              # Custom commands
│   ├── e2e.ts                   # Support configuration
│   ├── map-helpers.ts           # Map helpers
│   ├── admin-helpers.ts         # Admin helpers
│   └── cypress-testing-library.d.ts  # Testing Library types
└── tsconfig.json                # TypeScript configuration
```

## Commands

```bash
# Open Cypress in interactive mode
npm run cypress:open

# Run all tests in headless mode
npm run test:e2e

# Run specific tests
npm run test:e2e:admin      # Admin panel tests
npm run test:e2e:dashboard  # Dashboard tests
npm run test:e2e:mobile     # Mobile responsiveness tests
```

## Available Tests

### MNY-159: Admin Panel E2E Tests

#### admin-tenants.cy.ts
- Tenant listing
- Search and filters (name, status)
- Create new tenant
- Edit existing tenant
- Delete tenant
- Suspend/Cancel tenant
- Details view
- Responsive design
- Accessibility

#### admin-users.cy.ts
- User listing
- Search and filters (name, role, status)
- Invite user
- Edit user
- Reset password
- Deactivate user
- Bulk selection
- Responsive design

#### admin-operations.cy.ts
- Operations listing
- Search and filters (name, type, status)
- Create new operation
- Edit operation
- Delete operation
- Assign tenant
- Map integration
- Responsive design

#### admin-vehicles.cy.ts
- Vehicle listing
- Search and filters (plate, model, status)
- Create new vehicle
- Edit vehicle
- Delete vehicle
- Transfer vehicle
- Bulk actions
- Details view
- Responsive design

#### admin-devices.cy.ts
- Device listing
- Search and filters (IMEI, status, online/offline)
- Create new device
- Edit device
- Activate device
- Deactivate device
- Delete device
- Send commands
- Responsive design

### MNY-151: Dashboard E2E Tests

#### dashboard.cy.ts
- KPI view
  - Total vehicles
  - Online/offline vehicles
  - Average speed
  - Total distance
  - Fuel consumption
  - Active alerts
- Telemetry charts
  - Speed history
  - Fuel level
  - Distance traveled
  - Period selection
  - Data export
- Alert list
  - Filter by type
  - Filter by severity
  - Filter by vehicle
  - Mark as read
  - Archive alerts
  - Real-time notifications
- Responsive design
- Error handling

### MNY-123/MNY-118: Mobile Responsiveness

#### mobile-responsive.cy.ts
- Tests on multiple viewports (iPhone SE, iPhone 12, iPad Mini, iPad Pro)
- Admin panel responsiveness
- Dashboard responsiveness
- Touch events (tap, swipe, pinch zoom)
- Mobile navigation
- Mobile forms
- Responsive tables
- Mobile modals
- Mobile performance
- Mobile accessibility

### Map Tests

#### map.cy.ts
- Map rendering
- Vehicle markers
- Vehicle detail panel
- Map filters
- Fullscreen mode
- Zoom controls
- View reset
- Responsive design
- Accessibility

## Mocks and Helpers

### admin-helpers.ts
Contains mocked data for:
- `mockTenants` - Tenant list
- `mockUsers` - User list
- `mockOperations` - Operations list
- `mockVehicles` - Vehicle list
- `mockDevices` - Device list
- `mockDashboardKPIs` - Dashboard KPIs
- `mockTelemetryData` - Telemetry data
- `mockAlerts` - Alert list

### map-helpers.ts
Contains mocked data for:
- `mockVehicles` - Vehicles on the map
- `mockGeofences` - Geofences

### Custom Commands

#### Authentication
```typescript
cy.login()              // Default login
cy.loginAsSuperAdmin()  // Login as Super Admin
cy.loginAsOwner()       // Login as Owner
cy.loginAsAdmin()       // Login as Admin
```

#### GraphQL Mocks
```typescript
cy.mockGraphQL()         // Basic mock
cy.mockAdminGraphQL()    // Admin mock
cy.mockDashboardGraphQL() // Dashboard mock
```

#### Utilities
```typescript
cy.openActionMenu(rowIndex)   // Open action menu
cy.closeActionMenu()          // Close action menu
cy.confirmDialog()            // Confirm dialog
cy.waitForTable()             // Wait for table to load
cy.selectDropdownOption(selector, option)  // Select option
cy.checkMobileViewport()      // Check mobile viewport
cy.checkTabletViewport()      // Check tablet viewport
cy.triggerTouch(event, options)  // Touch event
```

## Best Practices

1. **Isolation**: Each test must be independent
2. **Mocking**: Use GraphQL mocks for consistent data
3. **Selectors**: Prefer data-testid or roles over CSS classes
4. **Viewport**: Test multiple screen sizes
5. **Accessibility**: Check ARIA attributes and keyboard navigation
6. **Performance**: Limit the number of assertions per test
7. **Cleanup**: Use `beforeEach` to reset state

## Configuration

Cypress is configured in `cypress.config.js`:

```javascript
{
  e2e: {
    baseUrl: 'http://localhost:3000',
    viewportWidth: 1280,
    viewportHeight: 720,
    video: false,
    screenshotOnRunFailure: true,
    defaultCommandTimeout: 10000,
  }
}
```

## Troubleshooting

### TypeScript Error
If there are type errors, run:
```bash
cd web && npx tsc --project cypress/tsconfig.json --noEmit
```

### Cypress Does Not Start
Check that port 3000 is available or change `baseUrl` in the configuration file.

### Tests Fail Intermittently
Increase `defaultCommandTimeout` in `cypress.config.js` or use strategic `cy.wait()` calls.

## Coverage

The tests cover:
- **5 CRUD modules** in the admin panel
- **3 areas** of the dashboard (KPIs, Charts, Alerts)
- **8 different viewports** for mobile tests
- **100+ test cases** in total

## CI/CD

For CI/CD integration, use:
```bash
npm run test:e2e
```

This runs all tests in headless mode with output suitable for continuous integration.
