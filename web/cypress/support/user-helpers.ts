/// <reference types="cypress" />

/**
 * Mock user data for E2E testing
 * MNY-135: Test data for User GraphQL CRUD operations
 */

export const mockUser = {
  id: '1',
  name: 'João Silva',
  email: 'joao@example.com',
  role: 'ADMIN',
  status: 'ACTIVE',
  phone: '(31) 99999-9999',
  avatar: null,
  tenantId: '1',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

export const mockUser2 = {
  id: '2',
  name: 'Maria Santos',
  email: 'maria@example.com',
  role: 'OPERATOR',
  status: 'ACTIVE',
  phone: '(31) 98888-8888',
  avatar: null,
  tenantId: '1',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

export const mockUser3 = {
  id: '3',
  name: 'Pedro Oliveira',
  email: 'pedro@example.com',
  role: 'VIEWER',
  status: 'INACTIVE',
  phone: null,
  avatar: null,
  tenantId: '1',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

export const mockUserOwner = {
  id: '4',
  name: 'Ana Costa',
  email: 'ana@example.com',
  role: 'OWNER',
  status: 'ACTIVE',
  phone: '(31) 97777-7777',
  avatar: null,
  tenantId: '1',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

export const mockUsersList = [mockUser, mockUser2, mockUser3, mockUserOwner]

export const mockInviteUserResponse = {
  inviteUser: {
    id: '5',
    name: 'Maria Santos',
    email: 'maria@example.com',
    role: 'OPERATOR',
    status: 'PENDING',
    phone: '(31) 99999-8888',
    avatar: null,
    tenantId: '1',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
}

export const mockUpdateUserResponse = {
  updateUser: {
    ...mockUser,
    name: 'João Silva Updated',
    phone: '(31) 98888-7777',
    updatedAt: new Date().toISOString(),
  },
}

export const mockDeactivateUserResponse = {
  deactivateUser: {
    ...mockUser,
    status: 'INACTIVE',
    updatedAt: new Date().toISOString(),
  },
}

export const mockAssignOperationsResponse = {
  assignOperationsToUser: {
    ...mockUser,
    operations: [
      { id: '1', name: 'Operação Norte' },
      { id: '2', name: 'Operação Sul' },
    ],
    updatedAt: new Date().toISOString(),
  },
}

/**
 * GraphQL queries for users
 */
export const GET_USERS_QUERY = `
  query GetUsers($filter: UserFilter) {
    users(filter: $filter) {
      id
      name
      email
      role
      status
      phone
      avatar
      tenantId
      createdAt
      updatedAt
    }
  }
`

export const GET_USER_QUERY = `
  query GetUser($id: ID!) {
    user(id: $id) {
      id
      name
      email
      role
      status
      phone
      avatar
      tenantId
      operations {
        id
        name
      }
      createdAt
      updatedAt
    }
  }
`

export const INVITE_USER_MUTATION = `
  mutation InviteUser($input: InviteUserInput!) {
    inviteUser(input: $input) {
      id
      name
      email
      role
      status
      phone
      avatar
      tenantId
      createdAt
      updatedAt
    }
  }
`

export const UPDATE_USER_MUTATION = `
  mutation UpdateUser($id: ID!, $input: UpdateUserInput!) {
    updateUser(id: $id, input: $input) {
      id
      name
      email
      role
      status
      phone
      avatar
      updatedAt
    }
  }
`

export const DEACTIVATE_USER_MUTATION = `
  mutation DeactivateUser($id: ID!) {
    deactivateUser(id: $id) {
      id
      name
      email
      status
      updatedAt
    }
  }
`

export const ASSIGN_OPERATIONS_MUTATION = `
  mutation AssignOperationsToUser($input: AssignOperationsToUserInput!) {
    assignOperationsToUser(input: $input) {
      id
      name
      operations {
        id
        name
      }
    }
  }
`

/**
 * User roles for testing
 */
export const USER_ROLES = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  OPERATOR: 'OPERATOR',
  VIEWER: 'VIEWER',
  SUPER_ADMIN: 'SUPER_ADMIN',
} as const

/**
 * User statuses for testing
 */
export const USER_STATUSES = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  PENDING: 'PENDING',
} as const

/**
 * Intercept user GraphQL operations
 */
export const interceptUserOperations = () => {
  cy.intercept('POST', '/graphql', (req) => {
    if (req.body.query?.includes('users(')) {
      req.reply({
        data: {
          users: mockUsersList,
        },
      })
    }
    if (req.body.query?.includes('inviteUser')) {
      req.reply({
        data: mockInviteUserResponse,
      })
    }
    if (req.body.query?.includes('updateUser')) {
      req.reply({
        data: mockUpdateUserResponse,
      })
    }
    if (req.body.query?.includes('deactivateUser')) {
      req.reply({
        data: mockDeactivateUserResponse,
      })
    }
    if (req.body.query?.includes('assignOperationsToUser')) {
      req.reply({
        data: mockAssignOperationsResponse,
      })
    }
  }).as('userOperations')
}
