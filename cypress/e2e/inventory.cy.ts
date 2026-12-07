describe('Inventory Management', () => {
  beforeEach(() => {
    // Mock authentication
    cy.intercept('POST', '**/auth/v1/token?grant_type=password', {
      statusCode: 200,
      body: {
        access_token: 'fake-token',
        token_type: 'bearer',
        expires_in: 3600,
        refresh_token: 'fake-refresh-token',
        user: {
          id: 'user-id',
          email: 'test@example.com'
        }
      }
    }).as('loginRequest');
    
    // Set up local storage
    cy.window().then(win => {
      win.localStorage.setItem('businessProfileData', JSON.stringify({
        id: 'business-id',
        name: 'Test Business',
        address: '123 Test St',
        stockLocation: 'business',
        type: 'restaurant'
      }));
    });
    
    // Mock storage areas data
    cy.intercept('GET', '**/rest/v1/storage_areas*', {
      statusCode: 200,
      body: [
        {
          id: 'storage-1',
          name: 'Freezer',
          itemCount: 30,
          totalValue: 500
        },
        {
          id: 'storage-2',
          name: 'Dry Storage',
          comment: 'Comment',
          itemCount: 30,
          totalValue: 500
        }
      ]
    }).as('getStorageAreas');
    
    // Visit inventory page
    cy.visit('/restaurant/inventory_screens/inventory-stock');
  });

  it('should display storage areas', () => {
    cy.contains('Inventory').should('be.visible');
    cy.contains('Freezer').should('be.visible');
    cy.contains('Dry Storage').should('be.visible');
  });

  it('should navigate to add storage area', () => {
    cy.contains('Create New Storage Area').click();
    cy.url().should('include', '/add-storage');
    
    // Fill form
    cy.get('input[placeholder="Enter storage area name"]').type('Cold Storage');
    cy.contains('Save').click();
    
    // Should return to inventory page
    cy.url().should('include', '/inventory-stock');
  });

  it('should navigate to storage area details', () => {
    // Mock storage area details
    cy.intercept('GET', '**/rest/v1/storage_areas/*', {
      statusCode: 200,
      body: {
        id: 'storage-1',
        name: 'Freezer',
        itemCount: 30,
        totalValue: 500
      }
    }).as('getStorageArea');
    
    // Mock inventory items
    cy.intercept('GET', '**/rest/v1/inventory_items*', {
      statusCode: 200,
      body: [
        {
          id: 'item-1',
          name: 'Milk',
          supplier: 'Seafood Direct',
          quantity: 10,
          unit: 'Liter',
          price: 5,
          stockPercentage: 70,
          recentChange: 6
        },
        {
          id: 'item-2',
          name: 'Eggs',
          supplier: 'Farm Fresh',
          quantity: 7,
          unit: 'Dozen',
          price: 5,
          stockPercentage: 40,
          recentChange: -3
        }
      ]
    }).as('getInventoryItems');
    
    // Click on storage area
    cy.contains('Freezer').click();
    
    // Check storage area details
    cy.url().should('include', '/storage/');
    cy.contains('Milk').should('be.visible');
    cy.contains('Eggs').should('be.visible');
  });

  it('should navigate to waste logging', () => {
    cy.contains('Waste logging').click();
    cy.url().should('include', '/waste-logging');
  });

  it('should navigate to stock history', () => {
    // Mock storage area details
    cy.intercept('GET', '**/rest/v1/storage_areas/*', {
      statusCode: 200,
      body: {
        id: 'storage-1',
        name: 'Freezer',
        itemCount: 30,
        totalValue: 500
      }
    }).as('getStorageArea');
    
    // Mock inventory items
    cy.intercept('GET', '**/rest/v1/inventory_items*', {
      statusCode: 200,
      body: [
        {
          id: 'item-1',
          name: 'Milk',
          supplier: 'Seafood Direct',
          quantity: 10,
          unit: 'Liter',
          price: 5,
          stockPercentage: 70,
          recentChange: 6
        }
      ]
    }).as('getInventoryItems');
    
    // Click on storage area
    cy.contains('Freezer').click();
    
    // Click on history icon
    cy.get('button').find('svg').filter(':contains("Clock")').click();
    
    // Check stock history page
    cy.url().should('include', '/stock-history');
    cy.contains('Stock history').should('be.visible');
  });
});