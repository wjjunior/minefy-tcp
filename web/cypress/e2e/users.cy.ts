/// <reference types="cypress" />

import { 
  mockUser, 
  mockUsersList, 
  mockInviteUserResponse, 
  mockUpdateUserResponse, 
  mockDeactivateUserResponse,
  mockAssignOperationsResponse 
} from '../support/user-helpers'

describe('User GraphQL E2E Tests', () => {
  beforeEach(() => {
    cy.mockGraphQL()
    cy.login()
  })

  describe('User CRUD Operations', () => {
    it('should list users', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('users(')) {
          req.reply({
            data: {
              users: mockUsersList,
            },
          })
        }
      }).as('getUsers')

      cy.visit('/settings/users')
      cy.wait('@getUsers')

      // Verify users are displayed
      cy.get('[data-testid="user-row"]').should('have.length.at.least', 1)
      cy.contains('João Silva').should('be.visible')
      cy.contains('joao@example.com').should('be.visible')
    })

    it('should get user by id', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('user(')) {
          req.reply({
            data: {
              user: mockUser,
            },
          })
        }
      }).as('getUser')

      cy.visit('/settings/users/1')
      cy.wait('@getUser')

      // Verify user details
      cy.contains('João Silva').should('be.visible')
      cy.contains('joao@example.com').should('be.visible')
      cy.contains('ADMIN').should('be.visible')
    })

    it('should invite a new user', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('inviteUser')) {
          req.reply({
            data: mockInviteUserResponse,
          })
        }
      }).as('inviteUser')

      cy.visit('/settings/users')
      cy.wait('@graphql')

      // Click invite button
      cy.get('[data-testid="invite-user-button"]').click()

      // Fill form
      cy.get('input[name="name"]').type('Maria Santos')
      cy.get('input[name="email"]').type('maria@example.com')
      cy.get('select[name="role"]').select('OPERATOR')
      cy.get('input[name="phone"]').type('(31) 99999-8888')

      // Submit form
      cy.get('button[type="submit"]').click()

      // Verify mutation was called with correct params
      cy.wait('@inviteUser').then((interception) => {
        expect(interception.request.body.query).to.include('inviteUser')
        expect(interception.request.body.variables.input.name).to.eq('Maria Santos')
        expect(interception.request.body.variables.input.email).to.eq('maria@example.com')
        expect(interception.request.body.variables.input.role).to.eq('OPERATOR')
      })

      // Verify success message
      cy.contains('Usuário convidado com sucesso').should('be.visible')
    })

    it('should update user details', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('updateUser')) {
          req.reply({
            data: mockUpdateUserResponse,
          })
        }
      }).as('updateUser')

      cy.visit('/settings/users')
      cy.wait('@graphql')

      // Click edit on first user
      cy.get('[data-testid="edit-user-button"]').first().click()

      // Update fields
      cy.get('input[name="name"]').clear().type('João Silva Updated')
      cy.get('input[name="phone"]').clear().type('(31) 98888-7777')

      // Submit
      cy.get('button[type="submit"]').click()

      // Verify mutation
      cy.wait('@updateUser').then((interception) => {
        expect(interception.request.body.query).to.include('updateUser')
        expect(interception.request.body.variables.input.name).to.eq('João Silva Updated')
      })

      // Verify success
      cy.contains('Usuário atualizado com sucesso').should('be.visible')
    })

    it('should deactivate a user (soft delete)', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('deactivateUser')) {
          req.reply({
            data: mockDeactivateUserResponse,
          })
        }
      }).as('deactivateUser')

      cy.visit('/settings/users')
      cy.wait('@graphql')

      // Click deactivate on first user
      cy.get('[data-testid="deactivate-user-button"]').first().click()

      // Confirm deactivation
      cy.get('[data-testid="confirm-deactivate-button"]').click()

      // Verify mutation
      cy.wait('@deactivateUser').its('request.body.query').should('include', 'deactivateUser')

      // Verify success
      cy.contains('Usuário desativado com sucesso').should('be.visible')
    })
  })

  describe('User Roles Management', () => {
    it('should assign OWNER role to user', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('updateUser')) {
          req.reply({
            data: {
              updateUser: {
                ...mockUser,
                role: 'OWNER',
              },
            },
          })
        }
      }).as('assignOwnerRole')

      cy.visit('/settings/users')
      cy.wait('@graphql')

      // Edit user
      cy.get('[data-testid="edit-user-button"]').first().click()

      // Change role to OWNER
      cy.get('select[name="role"]').select('OWNER')
      cy.get('button[type="submit"]').click()

      // Verify role assignment
      cy.wait('@assignOwnerRole').its('request.body.variables.input.role').should('eq', 'OWNER')
    })

    it('should assign ADMIN role to user', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('updateUser')) {
          req.reply({
            data: {
              updateUser: {
                ...mockUser,
                role: 'ADMIN',
              },
            },
          })
        }
      }).as('assignAdminRole')

      cy.visit('/settings/users')
      cy.wait('@graphql')

      // Edit user
      cy.get('[data-testid="edit-user-button"]').first().click()

      // Change role to ADMIN
      cy.get('select[name="role"]').select('ADMIN')
      cy.get('button[type="submit"]').click()

      // Verify role assignment
      cy.wait('@assignAdminRole').its('request.body.variables.input.role').should('eq', 'ADMIN')
    })

    it('should assign OPERATOR role to user', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('updateUser')) {
          req.reply({
            data: {
              updateUser: {
                ...mockUser,
                role: 'OPERATOR',
              },
            },
          })
        }
      }).as('assignOperatorRole')

      cy.visit('/settings/users')
      cy.wait('@graphql')

      // Edit user
      cy.get('[data-testid="edit-user-button"]').first().click()

      // Change role to OPERATOR
      cy.get('select[name="role"]').select('OPERATOR')
      cy.get('button[type="submit"]').click()

      // Verify role assignment
      cy.wait('@assignOperatorRole').its('request.body.variables.input.role').should('eq', 'OPERATOR')
    })

    it('should assign VIEWER role to user', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('updateUser')) {
          req.reply({
            data: {
              updateUser: {
                ...mockUser,
                role: 'VIEWER',
              },
            },
          })
        }
      }).as('assignViewerRole')

      cy.visit('/settings/users')
      cy.wait('@graphql')

      // Edit user
      cy.get('[data-testid="edit-user-button"]').first().click()

      // Change role to VIEWER
      cy.get('select[name="role"]').select('VIEWER')
      cy.get('button[type="submit"]').click()

      // Verify role assignment
      cy.wait('@assignViewerRole').its('request.body.variables.input.role').should('eq', 'VIEWER')
    })

    it('should filter users by role', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('users(')) {
          req.reply({
            data: {
              users: mockUsersList.filter(u => u.role === 'ADMIN'),
            },
          })
        }
      }).as('filterByRole')

      cy.visit('/settings/users')
      cy.wait('@graphql')

      // Filter by role
      cy.get('[data-testid="role-filter"]').select('ADMIN')
      cy.wait('@filterByRole')

      // Verify filter param
      cy.get('@filterByRole').its('request.body.variables.filter.role').should('eq', 'ADMIN')
    })

    it('should filter users by status', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('users(')) {
          req.reply({
            data: {
              users: mockUsersList.filter(u => u.status === 'ACTIVE'),
            },
          })
        }
      }).as('filterByStatus')

      cy.visit('/settings/users')
      cy.wait('@graphql')

      // Filter by status
      cy.get('[data-testid="status-filter"]').select('ACTIVE')
      cy.wait('@filterByStatus')

      // Verify filter param
      cy.get('@filterByStatus').its('request.body.variables.filter.status').should('eq', 'ACTIVE')
    })
  })

  describe('User Invite Flow', () => {
    it('should complete full invite flow with all fields', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('inviteUser')) {
          req.reply({
            data: {
              inviteUser: {
                id: '10',
                name: 'Carlos Mendes',
                email: 'carlos.mendes@example.com',
                role: 'OPERATOR',
                phone: '(11) 98888-7777',
                status: 'PENDING',
                avatar: null,
                tenantId: '1',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            },
          })
        }
      }).as('fullInvite')

      cy.visit('/settings/users')
      cy.get('[data-testid="invite-user-button"]').click()

      // Fill all fields
      cy.get('input[name="name"]').type('Carlos Mendes')
      cy.get('input[name="email"]').type('carlos.mendes@example.com')
      cy.get('select[name="role"]').select('OPERATOR')
      cy.get('input[name="phone"]').type('(11) 98888-7777')

      // Submit
      cy.get('button[type="submit"]').click()

      // Verify complete payload
      cy.wait('@fullInvite').then((interception) => {
        const input = interception.request.body.variables.input
        expect(input.name).to.eq('Carlos Mendes')
        expect(input.email).to.eq('carlos.mendes@example.com')
        expect(input.role).to.eq('OPERATOR')
        expect(input.phone).to.eq('(11) 98888-7777')
      })
    })

    it('should validate email format on invite', () => {
      cy.visit('/settings/users')
      cy.get('[data-testid="invite-user-button"]').click()

      // Try invalid email
      cy.get('input[name="email"]').type('invalid-email')
      cy.get('input[name="name"]').type('Test User')
      cy.get('select[name="role"]').select('OPERATOR')

      // Submit should show validation error
      cy.get('button[type="submit"]').click()
      cy.get('[data-testid="email-error"]').should('be.visible')
    })

    it('should require name and email for invite', () => {
      cy.visit('/settings/users')
      cy.get('[data-testid="invite-user-button"]').click()

      // Try submit without filling required fields
      cy.get('button[type="submit"]').click()

      // Should show validation errors
      cy.get('[data-testid="name-error"]').should('be.visible')
      cy.get('[data-testid="email-error"]').should('be.visible')
    })
  })

  describe('Assign Operations to User', () => {
    it('should assign operations to user', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('assignOperationsToUser')) {
          req.reply({
            data: mockAssignOperationsResponse,
          })
        }
      }).as('assignOperations')

      cy.visit('/settings/users')
      cy.wait('@graphql')

      // Click manage operations
      cy.get('[data-testid="manage-operations-button"]').first().click()

      // Select operations
      cy.get('[data-testid="operation-checkbox"]').first().check()
      cy.get('[data-testid="operation-checkbox"]').eq(1).check()

      // Save
      cy.get('[data-testid="save-operations-button"]').click()

      // Verify mutation
      cy.wait('@assignOperations').then((interception) => {
        expect(interception.request.body.query).to.include('assignOperationsToUser')
        expect(interception.request.body.variables.input.userId).to.exist
        expect(interception.request.body.variables.input.operationIds).to.be.an('array')
      })
    })
  })

  describe('User Search', () => {
    it('should search users by name', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('users(')) {
          req.reply({
            data: {
              users: mockUsersList.filter(u => u.name.includes('João')),
            },
          })
        }
      }).as('searchUsers')

      cy.visit('/settings/users')
      cy.wait('@graphql')

      // Search by name
      cy.get('[data-testid="search-input"]').type('João')
      cy.wait('@searchUsers')

      // Verify search param
      cy.get('@searchUsers').its('request.body.variables.filter.search').should('eq', 'João')
    })

    it('should search users by email', () => {
      cy.intercept('POST', '/graphql', (req) => {
        if (req.body.query?.includes('users(')) {
          req.reply({
            data: {
              users: mockUsersList.filter(u => u.email.includes('joao')),
            },
          })
        }
      }).as('searchByEmail')

      cy.visit('/settings/users')
      cy.wait('@graphql')

      // Search by email
      cy.get('[data-testid="search-input"]').type('joao@example.com')
      cy.wait('@searchByEmail')

      // Verify search param
      cy.get('@searchByEmail').its('request.body.variables.filter.search').should('eq', 'joao@example.com')
    })
  })
})
