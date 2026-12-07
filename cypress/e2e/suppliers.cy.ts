describe('Supplier Management', () => {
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
    
    // Mock business data
    cy.intercept('GET', '**/rest/v1/businesses*', {
      statusCode: 200,
      body: [{
        id: 'business-id',
        name: 'Test Business',
        address: '123 Test St',
        stock_location: 'business',
        type: 'restaurant',
        user_id: 'user-id'
      }]
    }).as('getBusinesses');
    
    // Mock suppliers data
    cy.intercept('GET', '**/rest/v1/suppliers*', {
      statusCode: 200,
      body: [
        {
          id: 'supplier-1',
          name: 'Farm Fresh',
          logo: 'https://images.unsplash.com/photo-1495147466023-ac5c588e2e94?w=100&h=100&fit=crop&crop=faces&auto=format&q=80',
          description: 'Fresh produce supplier',
          category: 'produce',
          business_id: 'business-id',
          is_internal: false,
          status: 'active'
        },
        {
          id: 'supplier-2',
          name: 'Seafood Direct',
          logo: 'https://images.unsplash.com/photo-1611601679655-7c8bc197f0c6?w=100&h=100&fit=crop&crop=faces&auto=format&q=80',
          description: 'Fresh seafood supplier',
          category: 'seafood',
          business_id: 'business-id',
          is_internal: false,
          status: 'active'
        }
      ]
    }).as('getSuppliers');
    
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
    
    // Visit suppliers page
    cy.visit('/restaurant/chat_screens/suppliers-category');
  });

  it('should display supplier categories', () => {
    cy.contains('Suppliers').should('be.visible');
    cy.contains('Seafood').should('be.visible');
    cy.contains('Meat & Poultry').should('be.visible');
    cy.contains('Fruits & Vegetables').should('be.visible');
  });

  it('should allow searching for suppliers', () => {
    cy.get('input[placeholder*="Search"]').type('seafood');
    cy.contains('Seafood').should('be.visible');
    cy.contains('Meat & Poultry').should('not.be.visible');
  });

  it('should navigate to add supplier page', () => {
    cy.contains('Add Supplier').click();
    cy.url().should('include', '/add-external-supplier');
    cy.contains('Add supplier').should('be.visible');
  });

  it('should navigate to supplier chat', () => {
    // Mock conversations data
    cy.intercept('GET', '**/rest/v1/conversations*', {
      statusCode: 200,
      body: [
        {
          id: 'conversation-1',
          business_id: 'business-id',
          supplier_id: 'supplier-1',
          last_message: 'Hello',
          last_message_time: new Date().toISOString(),
          unread_count: 0,
          suppliers: {
            id: 'supplier-1',
            name: 'Farm Fresh',
            logo: 'https://images.unsplash.com/photo-1495147466023-ac5c588e2e94?w=100&h=100&fit=crop&crop=faces&auto=format&q=80',
            preferred_contact: 'email'
          }
        }
      ]
    }).as('getConversations');
    
    // Navigate to chat tab
    cy.contains('Chat').click();
    cy.url().should('include', '/suppliers-chat');
    
    // Check supplier in chat list
    cy.contains('Farm Fresh').should('be.visible');
    
    // Click on supplier chat
    cy.contains('Farm Fresh').click();
    cy.url().should('include', '/supplier/');
  });
});