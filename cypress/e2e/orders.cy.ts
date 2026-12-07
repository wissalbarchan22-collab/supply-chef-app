describe('Order Management', () => {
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
    
    // Mock orders data
    cy.intercept('GET', '**/rest/v1/orders*', {
      statusCode: 200,
      body: [
        {
          id: 'order-1',
          orderNumber: '#78901',
          supplier: {
            name: 'Farm Fresh',
            logo: 'https://images.unsplash.com/photo-1495147466023-ac5c588e2e94?w=40&h=40&fit=crop&crop=faces&auto=format&q=80'
          },
          status: 'Confirmed',
          date: 'August 20, 2024',
          time: '16:00PM',
          itemCount: 3,
          total: 450.00
        },
        {
          id: 'order-2',
          orderNumber: '#78902',
          supplier: {
            name: 'Ecofood',
            logo: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=40&h=40&fit=crop&crop=faces&auto=format&q=80'
          },
          status: 'Pending',
          date: 'August 21, 2024',
          time: '14:00PM',
          itemCount: 5,
          total: 320.00
        }
      ]
    }).as('getOrders');
    
    // Visit orders page
    cy.visit('/orders');
  });

  it('should display upcoming orders', () => {
    cy.contains('Track Orders').should('be.visible');
    cy.contains('Farm Fresh').should('be.visible');
    cy.contains('Confirmed').should('be.visible');
    cy.contains('$450.00').should('be.visible');
  });

  it('should allow filtering orders', () => {
    cy.get('button').contains('Filter').click();
    cy.url().should('include', '/filter');
    
    // Select filter options
    cy.contains('Sort by').should('be.visible');
    cy.contains('Requested delivery').click();
    cy.contains('Apply Filter').click();
    
    // Should return to orders page
    cy.url().should('include', '/orders');
  });

  it('should navigate to order details', () => {
    // Mock order details
    cy.intercept('GET', '**/rest/v1/orders/*', {
      statusCode: 200,
      body: {
        id: 'order-1',
        number: '#78901',
        status: 'Confirmed',
        supplier: {
          name: 'Farm Fresh',
          logo: 'https://images.unsplash.com/photo-1495147466023-ac5c588e2e94?w=40&h=40&fit=crop&crop=faces&auto=format&q=80'
        },
        placedBy: {
          name: 'Mikel Smith',
          role: 'Staff',
          timeAgo: '30min ago'
        },
        items: [
          { quantity: '10', unit: 'kg', name: 'Chicken Breasts', price: 100 },
          { quantity: '15', unit: 'liter', name: 'Olive Oil Bottles', price: 150 },
          { quantity: '5', unit: 'kg', name: 'Bags of Rice', price: 50 }
        ],
        summary: {
          subtotal: 300,
          vat: 15,
          total: 315
        },
        delivery: {
          address: '123 Restaurant St., City, Country',
          date: 'August 15, 2024',
          estimatedArrival: '14:00 - 14:30'
        },
        note: 'Ensure the chicken is stored at the correct temperature during transport.'
      }
    }).as('getOrderDetails');
    
    // Click on first order
    cy.contains('Farm Fresh').click();
    
    // Check order details
    cy.contains('Order details').should('be.visible');
    cy.contains('Chicken Breasts').should('be.visible');
    cy.contains('$315').should('be.visible');
  });

  it('should navigate to past orders', () => {
    cy.contains('Past').click();
    cy.url().should('include', '/orders/past');
  });

  it('should navigate to order guide', () => {
    cy.contains('New Order').click();
    cy.url().should('include', '/orders/guide');
  });
});