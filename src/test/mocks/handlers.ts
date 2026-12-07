import { http, HttpResponse } from 'msw';

export const handlers = [
  // Auth handlers
  http.post('*/auth/v1/token*', () => {
    return HttpResponse.json({
      access_token: 'fake-token',
      token_type: 'bearer',
      expires_in: 3600,
      refresh_token: 'fake-refresh-token',
      user: {
        id: 'user-id',
        email: 'test@example.com',
        user_metadata: {
          full_name: 'Test User'
        }
      }
    });
  }),
  
  // Suppliers handlers
  http.get('*/rest/v1/suppliers*', () => {
    return HttpResponse.json([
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
    ]);
  }),
  
  // Products handlers
  http.get('*/rest/v1/items*', () => {
    return HttpResponse.json([
      {
        id: 'product-1',
        name: 'Organic Olive Oil',
        description: 'Premium organic olive oil',
        unit: 'liter',
        price: 15.00,
        category: 'produce',
        image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=120&h=100&fit=crop&auto=format&q=80',
        supplier_id: 'supplier-1',
        is_external: false,
        status: 'available'
      },
      {
        id: 'product-2',
        name: 'Fresh Salmon',
        description: 'Wild-caught salmon',
        unit: 'kg',
        price: 25.00,
        category: 'seafood',
        image: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=120&h=100&fit=crop&auto=format&q=80',
        supplier_id: 'supplier-2',
        is_external: false,
        status: 'available'
      }
    ]);
  }),
  
  // Orders handlers
  http.get('*/rest/v1/orders*', () => {
    return HttpResponse.json([
      {
        id: 'order-1',
        business_id: 'business-id',
        supplier_id: 'supplier-1',
        status: 'confirmed',
        delivery_date: '2024-08-20T00:00:00.000Z',
        delivery_time: '16:00PM',
        subtotal: 300,
        vat: 15,
        total: 315,
        created_at: '2024-08-15T00:00:00.000Z',
        supplier: {
          name: 'Farm Fresh',
          logo: 'https://images.unsplash.com/photo-1495147466023-ac5c588e2e94?w=40&h=40&fit=crop&crop=faces&auto=format&q=80'
        },
        order_items: [
          {
            id: 'order-item-1',
            order_id: 'order-1',
            product_id: 'product-1',
            quantity: 10,
            unit_price: 15,
            total_price: 150
          },
          {
            id: 'order-item-2',
            order_id: 'order-1',
            product_id: 'product-2',
            quantity: 6,
            unit_price: 25,
            total_price: 150
          }
        ]
      }
    ]);
  }),
  
  // Inventory handlers
  http.get('*/rest/v1/inventory_items*', () => {
    return HttpResponse.json([
      {
        id: 'inventory-1',
        business_id: 'business-id',
        name: 'Milk',
        quantity: 10,
        unit: 'Liter',
        threshold: 5,
        value: 5,
        category: 'dairy',
        image: null,
        status: 'available'
      },
      {
        id: 'inventory-2',
        business_id: 'business-id',
        name: 'Eggs',
        quantity: 7,
        unit: 'Dozen',
        threshold: 5,
        value: 5,
        category: 'dairy',
        image: null,
        status: 'available'
      }
    ]);
  })
];