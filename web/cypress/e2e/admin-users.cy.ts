/// <reference types="cypress" />

import { mockUsers } from '../support/admin-helpers';

describe('MNY-159: Admin Panel - Users CRUD E2E Tests', () => {
  beforeEach(() => {
    cy.mockAdminGraphQL();
    cy.loginAsOwner();
    cy.visit('/admin/users');
    cy.waitForTable();
  });

  describe('List Users', () => {
    it('should display users list page', () => {
      cy.contains('Usuários').should('be.visible');
      cy.contains('Gerencie os usuários do sistema').should('be.visible');
    });

    it('should display users in table', () => {
      cy.get('table tbody tr').should('have.length.at.least', 1);
      cy.contains(mockUsers[0].name).should('be.visible');
      cy.contains(mockUsers[0].email).should('be.visible');
    });

    it('should display user role badges', () => {
      cy.contains('Proprietário').should('be.visible');
      cy.contains('Administrador').should('be.visible');
    });

    it('should display user status badges correctly', () => {
      cy.contains('Ativo').should('be.visible');
      cy.contains('Convidado').should('be.visible');
    });

    it('should display user avatars with initials', () => {
      cy.get('table tbody tr').first().within(() => {
        cy.contains(mockUsers[0].name.charAt(0)).should('be.visible');
      });
    });

    it('should show tenant name for each user', () => {
      mockUsers.forEach(user => {
        if (user.tenant) {
          cy.contains(user.tenant.name).should('exist');
        }
      });
    });
  });

  describe('Search and Filter Users', () => {
    it('should filter users by search term', () => {
      cy.get('input[placeholder="Buscar usuários..."]').type('João');
      cy.get('table tbody tr').should('have.length', 1);
      cy.contains('João Silva').should('be.visible');
    });

    it('should filter users by role', () => {
      cy.get('select').eq(0).select('owner');
      cy.wait('@adminGraphql');
      cy.get('table tbody tr').each(($row) => {
        cy.wrap($row).contains('Proprietário');
      });
    });

    it('should filter users by status', () => {
      cy.get('select').eq(1).select('active');
      cy.wait('@adminGraphql');
      cy.get('table tbody tr').each(($row) => {
        cy.wrap($row).contains('Ativo');
      });
    });

    it('should combine role and status filters', () => {
      cy.get('select').eq(0).select('admin');
      cy.get('select').eq(1).select('active');
      cy.wait('@adminGraphql');
      cy.contains('Administrador').should('be.visible');
      cy.contains('Ativo').should('be.visible');
    });

    it('should clear all filters', () => {
      cy.get('input[placeholder="Buscar usuários..."]').type('test');
      cy.get('select').eq(0).select('owner');
      
      cy.get('input[placeholder="Buscar usuários..."]').clear();
      cy.get('select').eq(0).select('');
      cy.get('select').eq(1).select('');
      
      cy.get('table tbody tr').should('have.length.at.least', 2);
    });
  });

  describe('Invite User', () => {
    it('should open invite user modal', () => {
      cy.contains('Convidar Usuário').click();
      cy.contains('Convidar Usuário').should('be.visible');
    });

    it('should invite user successfully', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          inviteUser: {
            id: '999',
            email: 'novo.usuario@teste.com',
            status: 'invited',
          },
        },
      }).as('inviteUser');

      cy.contains('Convidar Usuário').click();
      cy.get('input[name="email"]').type('novo.usuario@teste.com');
      cy.get('select[name="role"]').select('operator');
      cy.contains('Enviar Convite').click();
      
      cy.wait('@inviteUser');
      cy.contains('Convite enviado com sucesso').should('be.visible');
    });

    it('should validate email format', () => {
      cy.contains('Convidar Usuário').click();
      cy.get('input[name="email"]').type('email-invalido');
      cy.contains('Enviar Convite').click();
      
      cy.contains('Email inválido').should('be.visible');
    });

    it('should require email field', () => {
      cy.contains('Convidar Usuário').click();
      cy.contains('Enviar Convite').click();
      
      cy.contains('Email é obrigatório').should('be.visible');
    });

    it('should navigate to invite page', () => {
      cy.contains('Convidar Usuário').click();
      cy.contains('Ir para página de convite').click();
      cy.url().should('include', '/admin/users/invite');
    });
  });

  describe('Edit User', () => {
    it('should open edit action menu', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').should('be.visible');
    });

    it('should navigate to edit user page', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      cy.url().should('include', '/admin/users/');
      cy.url().should('include', '/edit');
    });

    it('should update user successfully', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          updateUser: {
            id: '1',
            name: 'João Silva Atualizado',
            role: 'admin',
          },
        },
      }).as('updateUser');

      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('input[name="name"]').clear().type('João Silva Atualizado');
      cy.get('button[type="submit"]').click();
      
      cy.wait('@updateUser');
      cy.url().should('include', '/admin/users');
    });

    it('should pre-fill edit form with user data', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('input[name="name"]').should('have.value', mockUsers[0].name);
      cy.get('input[name="email"]').should('have.value', mockUsers[0].email);
    });

    it('should change user role', () => {
      cy.openActionMenu(0);
      cy.contains('Editar').click();
      
      cy.get('select[name="role"]').select('viewer');
      cy.get('button[type="submit"]').click();
      
      cy.wait('@adminGraphql');
    });
  });

  describe('Reset Password', () => {
    it('should show reset password option', () => {
      cy.openActionMenu(0);
      cy.contains('Resetar Senha').should('be.visible');
    });

    it('should open reset password modal', () => {
      cy.openActionMenu(0);
      cy.contains('Resetar Senha').click();
      cy.contains('Resetar Senha').should('be.visible');
    });

    it('should send password reset email', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          resetUserPassword: {
            success: true,
          },
        },
      }).as('resetPassword');

      cy.openActionMenu(0);
      cy.contains('Resetar Senha').click();
      cy.contains('Enviar email de reset').click();
      
      cy.wait('@resetPassword');
      cy.contains('Email enviado').should('be.visible');
    });
  });

  describe('Deactivate User', () => {
    it('should show deactivate option for active user', () => {
      cy.contains('Ativo').first().parent('tr').within(() => {
        cy.get('button').first().click();
      });
      cy.contains('Desativar').should('be.visible');
    });

    it('should deactivate user after confirmation', () => {
      cy.intercept('POST', '/graphql', {
        data: {
          deactivateUser: {
            success: true,
          },
        },
      }).as('deactivateUser');

      cy.contains('Ativo').first().parent('tr').within(() => {
        cy.get('button').first().click();
      });
      cy.contains('Desativar').click();
      cy.on('window:confirm', () => true);
      
      cy.wait('@deactivateUser');
    });

    it('should not show deactivate option for inactive user', () => {
      cy.contains('Inativo').parent('tr').within(() => {
        cy.get('button').first().click();
      });
      cy.contains('Desativar').should('not.exist');
    });
  });

  describe('User Detail View', () => {
    it('should navigate to user detail on name click', () => {
      cy.contains(mockUsers[0].name).click();
      cy.url().should('include', `/admin/users/${mockUsers[0].id}`);
    });

    it('should display user details', () => {
      cy.visit(`/admin/users/${mockUsers[0].id}`);
      cy.contains(mockUsers[0].name).should('be.visible');
      cy.contains(mockUsers[0].email).should('be.visible');
      cy.contains(mockUsers[0].role).should('exist');
    });
  });

  describe('Bulk Actions', () => {
    it('should select multiple users with checkboxes', () => {
      cy.get('table tbody tr').eq(0).find('input[type="checkbox"]').check();
      cy.get('table tbody tr').eq(1).find('input[type="checkbox"]').check();
      
      cy.contains('2 usuário(s) selecionado(s)').should('be.visible');
    });

    it('should select all users', () => {
      cy.get('table thead tr').find('input[type="checkbox"]').check();
      cy.contains('selecionado(s)').should('be.visible');
    });
  });

  describe('Responsive Design', () => {
    it('should display correctly on mobile', () => {
      cy.checkMobileViewport();
      cy.contains('Usuários').should('be.visible');
      cy.get('table').should('be.visible');
    });

    it('should display invite button on mobile', () => {
      cy.checkMobileViewport();
      cy.contains('Convidar Usuário').should('be.visible');
    });

    it('should adapt table for small screens', () => {
      cy.checkMobileViewport();
      cy.get('table').should('exist');
      cy.contains(mockUsers[0].name).should('be.visible');
    });
  });

  describe('Accessibility', () => {
    it('should have accessible search input', () => {
      cy.get('input[placeholder="Buscar usuários..."]').should('exist');
    });

    it('should support keyboard navigation in table', () => {
      cy.get('body').tab();
      cy.focused().should('exist');
    });

    it('should announce filter changes', () => {
      cy.get('select').eq(0).select('admin');
      cy.get('table').should('be.visible');
    });
  });
});
