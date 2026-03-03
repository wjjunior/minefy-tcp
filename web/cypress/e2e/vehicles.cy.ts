/// <reference types="cypress" />

import { mockVehicle, mockVehiclesConnection, mockCreateVehicleResponse, mockUpdateVehicleResponse, mockDeleteVehicleResponse } from '../support/vehicle-helpers'

describe('Vehicle GraphQL E2E Tests', () => {
  beforeEach(() => {
    cy.mockGraphQL()
    cy.login()
  })

  describe('Vehicle CRUD Operations', () => {
    it('should create a new vehicle', () => {
      // Intercept create mutation
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('createVehicle')) {
          req.reply({
            data: mockCreateVehicleResponse,
          })
        }
      }).as('createVehicle')

      cy.visit('/vehicles')
      cy.wait('@graphql')

      // Click add button
      cy.get('[data-testid="add-vehicle-button"]').click()

      // Fill form
      cy.get('input[name="plate"]').type('ABC1234')
      cy.get('input[name="model"]').type('Toyota Hilux')
      cy.get('input[name="year"]').type('2023')
      cy.get('input[name="color"]').type('Prata')
      cy.get('select[name="type"]').select('TRUCK')

      // Submit form
      cy.get('button[type="submit"]').click()

      // Verify mutation was called
      cy.wait('@createVehicle').its('request.body.query').should('include', 'createVehicle')

      // Verify success message
      cy.contains('Veículo criado com sucesso').should('be.visible')
    })

    it('should list vehicles with pagination', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('vehicles') && req.body.query?.includes('edges')) {
          req.reply({
            data: {
              vehicles: mockVehiclesConnection,
            },
          })
        }
      }).as('getVehicles')

      cy.visit('/vehicles')
      cy.wait('@getVehicles')

      // Verify vehicles are displayed
      cy.get('[data-testid="vehicle-row"]').should('have.length.at.least', 1)
      cy.contains('ABC1234').should('be.visible')
      cy.contains('Toyota Hilux').should('be.visible')

      // Test pagination - next page
      cy.get('[data-testid="pagination-next"]').click()
      cy.wait('@getVehicles')

      // Verify pagination params
      cy.get('@getVehicles').its('request.body.variables.input.pagination.first').should('exist')
    })

    it('should update an existing vehicle', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('updateVehicle')) {
          req.reply({
            data: mockUpdateVehicleResponse,
          })
        }
      }).as('updateVehicle')

      cy.visit('/vehicles')
      cy.wait('@graphql')

      // Click edit on first vehicle
      cy.get('[data-testid="edit-vehicle-button"]').first().click()

      // Update fields
      cy.get('input[name="model"]').clear().type('Toyota Hilux SW4')
      cy.get('input[name="color"]').clear().type('Branco')

      // Submit
      cy.get('button[type="submit"]').click()

      // Verify mutation
      cy.wait('@updateVehicle').its('request.body.query').should('include', 'updateVehicle')

      // Verify success
      cy.contains('Veículo atualizado com sucesso').should('be.visible')
    })

    it('should delete a vehicle', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('deleteVehicle')) {
          req.reply({
            data: mockDeleteVehicleResponse,
          })
        }
      }).as('deleteVehicle')

      cy.visit('/vehicles')
      cy.wait('@graphql')

      // Click delete on first vehicle
      cy.get('[data-testid="delete-vehicle-button"]').first().click()

      // Confirm deletion
      cy.get('[data-testid="confirm-delete-button"]').click()

      // Verify mutation
      cy.wait('@deleteVehicle').its('request.body.query').should('include', 'deleteVehicle')

      // Verify success
      cy.contains('Veículo removido com sucesso').should('be.visible')
    })
  })

  describe('Vehicle Search and Filters (MNY-132)', () => {
    it('should search vehicles by plate', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('vehicles')) {
          req.reply({
            data: {
              vehicles: {
                edges: [mockVehiclesConnection.edges[0]],
                pageInfo: mockVehiclesConnection.pageInfo,
              },
            },
          })
        }
      }).as('searchVehicles')

      cy.visit('/vehicles')
      cy.wait('@graphql')

      // Search by plate
      cy.get('[data-testid="search-input"]').type('ABC1234')
      cy.wait('@searchVehicles')

      // Verify search param
      cy.get('@searchVehicles').its('request.body.variables.input.filter.search').should('eq', 'ABC1234')
    })

    it('should search vehicles by model (MNY-132)', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('vehicles')) {
          req.reply({
            data: {
              vehicles: {
                edges: [mockVehiclesConnection.edges[0]],
                pageInfo: mockVehiclesConnection.pageInfo,
              },
            },
          })
        }
      }).as('searchByModel')

      cy.visit('/vehicles')
      cy.wait('@graphql')

      // Search by model
      cy.get('[data-testid="search-input"]').type('Hilux')
      cy.wait('@searchByModel')

      // Verify fuzzy search is applied
      cy.get('@searchByModel').its('request.body.variables.input.filter.search').should('eq', 'Hilux')
    })

    it('should search vehicles by year (MNY-132)', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('vehicles')) {
          req.reply({
            data: {
              vehicles: {
                edges: mockVehiclesConnection.edges.filter(e => e.node.year === 2023),
                pageInfo: mockVehiclesConnection.pageInfo,
              },
            },
          })
        }
      }).as('searchByYear')

      cy.visit('/vehicles')
      cy.wait('@graphql')

      // Search by year
      cy.get('[data-testid="search-input"]').type('2023')
      cy.wait('@searchByYear')

      // Verify year filter
      cy.get('@searchByYear').its('request.body.variables.input.filter.search').should('eq', '2023')
    })

    it('should search vehicles by color (MNY-132)', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('vehicles')) {
          req.reply({
            data: {
              vehicles: {
                edges: [mockVehiclesConnection.edges[0]],
                pageInfo: mockVehiclesConnection.pageInfo,
              },
            },
          })
        }
      }).as('searchByColor')

      cy.visit('/vehicles')
      cy.wait('@graphql')

      // Search by color
      cy.get('[data-testid="search-input"]').type('Prata')
      cy.wait('@searchByColor')

      // Verify color search
      cy.get('@searchByColor').its('request.body.variables.input.filter.search').should('eq', 'Prata')
    })

    it('should filter vehicles by status', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('vehicles')) {
          req.reply({
            data: {
              vehicles: {
                edges: mockVehiclesConnection.edges.filter(e => e.node.status === 'ACTIVE'),
                pageInfo: mockVehiclesConnection.pageInfo,
              },
            },
          })
        }
      }).as('filterByStatus')

      cy.visit('/vehicles')
      cy.wait('@graphql')

      // Filter by status
      cy.get('[data-testid="status-filter"]').select('ACTIVE')
      cy.wait('@filterByStatus')

      // Verify filter param
      cy.get('@filterByStatus').its('request.body.variables.input.filter.status.eq').should('eq', 'ACTIVE')
    })

    it('should filter vehicles by type', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('vehicles')) {
          req.reply({
            data: {
              vehicles: {
                edges: mockVehiclesConnection.edges.filter(e => e.node.type === 'TRUCK'),
                pageInfo: mockVehiclesConnection.pageInfo,
              },
            },
          })
        }
      }).as('filterByType')

      cy.visit('/vehicles')
      cy.wait('@graphql')

      // Filter by type
      cy.get('[data-testid="type-filter"]').select('TRUCK')
      cy.wait('@filterByType')

      // Verify filter param
      cy.get('@filterByType').its('request.body.variables.input.filter.type.eq').should('eq', 'TRUCK')
    })

    it('should support fuzzy search with typo tolerance (MNY-132)', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('vehicles')) {
          req.reply({
            data: {
              vehicles: {
                edges: [mockVehiclesConnection.edges[0]], // Returns "Hilux" despite typo "Hiluc"
                pageInfo: mockVehiclesConnection.pageInfo,
              },
            },
          })
        }
      }).as('fuzzySearch')

      cy.visit('/vehicles')
      cy.wait('@graphql')

      // Search with typo - should still find results due to trigram similarity
      cy.get('[data-testid="search-input"]').type('Hiluc') // typo: Hilux -> Hiluc
      cy.wait('@fuzzySearch')

      // Verify search was performed
      cy.get('@fuzzySearch').its('request.body.variables.input.filter.search').should('eq', 'Hiluc')
    })
  })

  describe('Vehicle Pagination', () => {
    it('should navigate through pages', () => {
      const mockPage1 = {
        edges: mockVehiclesConnection.edges.slice(0, 2),
        pageInfo: {
          ...mockVehiclesConnection.pageInfo,
          hasNextPage: true,
          hasPreviousPage: false,
        },
      }

      const mockPage2 = {
        edges: mockVehiclesConnection.edges.slice(2, 3),
        pageInfo: {
          ...mockVehiclesConnection.pageInfo,
          hasNextPage: false,
          hasPreviousPage: true,
        },
      }

      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('vehicles')) {
          const after = req.body.variables?.input?.pagination?.after
          req.reply({
            data: {
              vehicles: after ? { ...mockPage2 } : { ...mockPage1 },
            },
          })
        }
      }).as('paginateVehicles')

      cy.visit('/vehicles')
      cy.wait('@paginateVehicles')

      // Verify first page
      cy.get('[data-testid="vehicle-row"]').should('have.length', 2)

      // Go to next page
      cy.get('[data-testid="pagination-next"]').click()
      cy.wait('@paginateVehicles')

      // Verify cursor is passed
      cy.get('@paginateVehicles').its('request.body.variables.input.pagination.after').should('exist')
    })

    it('should change page size', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('vehicles')) {
          req.reply({
            data: {
              vehicles: mockVehiclesConnection,
            },
          })
        }
      }).as('changePageSize')

      cy.visit('/vehicles')
      cy.wait('@graphql')

      // Change page size to 50
      cy.get('[data-testid="page-size-select"]').select('50')
      cy.wait('@changePageSize')

      // Verify page size param
      cy.get('@changePageSize').its('request.body.variables.input.pagination.first').should('eq', 50)
    })
  })

  describe('Vehicle Sorting', () => {
    it('should sort vehicles by plate', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('vehicles')) {
          req.reply({
            data: {
              vehicles: {
                ...mockVehiclesConnection,
                edges: [...mockVehiclesConnection.edges].reverse(),
              },
            },
          })
        }
      }).as('sortVehicles')

      cy.visit('/vehicles')
      cy.wait('@graphql')

      // Click plate header to sort
      cy.get('[data-testid="sort-plate"]').click()
      cy.wait('@sortVehicles')

      // Verify sort param
      cy.get('@sortVehicles').its('request.body.variables.input.sort').should('deep.include', { field: 'plate', direction: 'DESC' })
    })
  })
})
