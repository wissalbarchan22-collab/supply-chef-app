describe('Authentication', () => {
  beforeEach(() => {
    cy.visit('/');
  });

  it('should navigate through onboarding slides', () => {
    // Check first slide
    cy.contains('Receive & Track Orders Easily').should('be.visible');
    cy.contains('Next').click();

    // Check second slide
    cy.contains('Stay on Top of Your Stock').should('be.visible');
    cy.contains('Next').click();

    // Check third slide
    cy.contains('Find the Best Suppliers').should('be.visible');
    cy.contains('Next').click();

    // Check fourth slide
    cy.contains('Order Smarter, Not Harder').should('be.visible');
    cy.contains('Get Started').click();

    // Should navigate to account setup
    cy.url().should('include', '/account-setup');
  });

  it('should show validation errors on account setup form', () => {
    cy.visit('/account-setup');
    
    // Try to submit empty form
    cy.contains('Continue').click();
    
    // Check for validation errors
    cy.contains('Full name is required').should('be.visible');
    cy.contains('Email is required').should('be.visible');
    cy.contains('Phone number is required').should('be.visible');
    cy.contains('You must accept the terms and conditions').should('be.visible');
  });

  it('should allow country selection', () => {
    cy.visit('/account-setup');
    
    // Click on country selector
    cy.contains('+1').click();
    
    // Should navigate to country selector
    cy.url().should('include', '/country-selector');
    
    // Select a country
    cy.contains('United Kingdom').click();
    
    // Should navigate back to account setup with selected country
    cy.url().should('include', '/account-setup');
    cy.contains('+44').should('be.visible');
  });
});