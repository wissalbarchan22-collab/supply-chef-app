
describe('Business Management', () => {
  beforeEach(() => {
    // Clear local storage to ensure a clean state for each test
    cy.clearLocalStorage();
  });

  it('should allow a user to sign up, create two businesses, and switch between them', () => {
    // 1. Navigate to account setup and create a user
    cy.visit('/account-setup');
    cy.get('input[placeholder="Enter your full name"]').type('Test User');
    cy.get('input[placeholder="Enter your email"]').type(`test-${Date.now()}@example.com`);
    cy.get('input[placeholder="Enter your phone number"]').type('1234567890');
    cy.get('input[type="checkbox"]').check();
    cy.contains('Continue').click();

    // 2. Select business type
    cy.url().should('include', '/business-type');
    cy.contains('Restaurant').click();

    // 3. Setup first business
    cy.url().should('include', '/business-setup');
    cy.contains('Create a new business').click();
    cy.contains('Continue').click();
    cy.url().should('include', '/restaurant/business-profile');
    cy.get('input[placeholder="Enter business name"]').type('Test Restaurant 1');
    cy.get('input[placeholder="Enter business address"]').type('123 Main St');
    cy.contains('Continue').click();

    // 4. Verify that the first business is the active business
    cy.url().should('include', '/dashboard');
    cy.window().its('localStorage.activeBusiness').should('exist');
    cy.window().then((win) => {
      const activeBusiness = JSON.parse(win.localStorage.getItem('activeBusiness'));
      expect(activeBusiness.name).to.equal('Test Restaurant 1');
    });

    // 5. Add a second business
    cy.get('[data-testid="switch-business-button"]').click();
    cy.contains('Add a new business').click();
    cy.url().should('include', '/business-type');
    cy.contains('Supplier').click();
    cy.url().should('include', '/business-setup');
    cy.contains('Create a new business').click();
    cy.contains('Continue').click();
    cy.url().should('include', '/supplier/business-profile');
    cy.get('input[placeholder="Enter business name"]').type('Test Supplier 1');
    cy.get('input[placeholder="Enter business address"]').type('456 Oak Ave');
    cy.contains('Continue').click();

    // 6. Verify that the second business is now the active business
    cy.url().should('include', '/dashboard');
    cy.window().its('localStorage.activeBusiness').should('exist');
    cy.window().then((win) => {
      const activeBusiness = JSON.parse(win.localStorage.getItem('activeBusiness'));
      expect(activeBusiness.name).to.equal('Test Supplier 1');
    });

    // 7. Switch back to the first business
    cy.get('[data-testid="switch-business-button"]').click();
    cy.contains('Test Restaurant 1').click();

    // 8. Verify that the first business is active again
    cy.window().then((win) => {
      const activeBusiness = JSON.parse(win.localStorage.getItem('activeBusiness'));
      expect(activeBusiness.name).to.equal('Test Restaurant 1');
    });
  });
});
