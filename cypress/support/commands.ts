/// <reference types="cypress" />

// ***********************************************
// This example commands.ts shows you how to
// create various custom commands and overwrite
// existing commands.
//
// For more comprehensive examples of custom
// commands please read more here:
// https://on.cypress.io/custom-commands
// ***********************************************

// -- This is a parent command --
Cypress.Commands.add('login', (email, password) => {
  cy.visit('/');
  cy.get('input[type="email"]').type(email);
  cy.get('input[type="password"]').type(password);
  cy.get('button[type="submit"]').click();
});

// -- This is a child command --
Cypress.Commands.add('selectSupplier', { prevSubject: 'element' }, (subject, supplierName) => {
  cy.wrap(subject).contains(supplierName).click();
});

// -- This is a dual command --
Cypress.Commands.add('addToCart', (productName, quantity = 1) => {
  cy.contains(productName).parent().within(() => {
    for (let i = 0; i < quantity; i++) {
      cy.get('button').contains('+').click();
    }
  });
});

// -- This will overwrite an existing command --
// Cypress.Commands.overwrite('visit', (originalFn, url, options) => { ... })

declare global {
  namespace Cypress {
    interface Chainable {
      login(email: string, password: string): Chainable<void>;
      selectSupplier(supplierName: string): Chainable<Element>;
      addToCart(productName: string, quantity?: number): Chainable<void>;
    }
  }
}

export {};