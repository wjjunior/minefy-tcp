/// <reference types="cypress" />
/// <reference types="@testing-library/cypress" />

declare global {
  namespace Cypress {
    interface Chainable {
      /**
       * Tab to next focusable element
       */
      tab(): Chainable<JQuery<HTMLElement>>
      
      /**
       * Chainable or assertion
       */
      or(assertion: string, value?: any): Chainable<JQuery<HTMLElement>>
    }
  }
}

export {}
