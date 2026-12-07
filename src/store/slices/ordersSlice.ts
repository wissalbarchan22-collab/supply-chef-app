import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { OrderService, OrderWithDetails } from '../../lib/services/orders';

interface OrdersState {
  orders: OrderWithDetails[];
  currentOrder: OrderWithDetails | null;
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
  totalCount: number;
}

const initialState: OrdersState = {
  orders: [],
  currentOrder: null,
  status: 'idle',
  error: null,
  totalCount: 0
};

export const fetchOrders = createAsyncThunk(
  'orders/fetchOrders',
  async (params?: {
    businessId?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) => {
    // Get business ID from localStorage if not provided
    const businessId = params?.businessId || JSON.parse(localStorage.getItem('businessProfileData') || '{}').id;
    
    if (!businessId) {
      throw new Error('Business ID is required');
    }
    
    const { data, count } = await OrderService.getBusinessOrders(
      businessId,
      params?.status,
      'created_at',
      'desc',
      params?.page || 1,
      params?.limit || 10
    );
    
    return { orders: data, count };
  }
);

export const fetchOrderById = createAsyncThunk(
  'orders/fetchOrderById',
  async (orderId: string) => {
    return await OrderService.getOrderById(orderId);
  }
);

export const updateOrderStatus = createAsyncThunk(
  'orders/updateStatus',
  async ({ orderId, status }: { orderId: string; status: string }) => {
    return await OrderService.updateOrderStatus(orderId, status);
  }
);

export const createOrder = createAsyncThunk(
  'orders/createOrder',
  async (orderData: {
    businessId: string;
    supplierId: string;
    deliveryDate: string;
    deliveryTime: string;
    items: Array<{
      productId: string;
      quantity: number;
      unitPrice: number;
    }>;
    subtotal: number;
    vat: number;
    total: number;
    note?: string;
  }) => {
    return await OrderService.createOrder(
      orderData.businessId,
      orderData.supplierId,
      {
        deliveryDate: orderData.deliveryDate,
        deliveryTime: orderData.deliveryTime,
        items: orderData.items,
        subtotal: orderData.subtotal,
        vat: orderData.vat,
        total: orderData.total,
        note: orderData.note
      }
    );
  }
);

const ordersSlice = createSlice({
  name: 'orders',
  initialState,
  reducers: {
    setCurrentOrder: (state, action: PayloadAction<OrderWithDetails | null>) => {
      state.currentOrder = action.payload;
    },
    clearCurrentOrder: (state) => {
      state.currentOrder = null;
    },
    addOrder: (state, action: PayloadAction<OrderWithDetails>) => {
      state.orders.unshift(action.payload);
      state.totalCount += 1;
    },
    removeOrder: (state, action: PayloadAction<string>) => {
      state.orders = state.orders.filter(order => order.id !== action.payload);
      state.totalCount -= 1; // Assuming the removed order was part of the total count
    },
    modifyOrder: (state, action: PayloadAction<OrderWithDetails>) => {
      const index = state.orders.findIndex(order => order.id === action.payload.id);
      if (index !== -1) {
        state.orders[index] = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchOrders.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchOrders.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.orders = action.payload.orders;
        state.totalCount = action.payload.count;
      })
      .addCase(fetchOrders.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message || null;
      })
      .addCase(fetchOrderById.fulfilled, (state, action) => {
        state.currentOrder = action.payload;
      })
      .addCase(updateOrderStatus.fulfilled, (state, action) => {
        // Update the order in the list if it exists
        const index = state.orders.findIndex(order => order.id === action.payload.id);
        if (index !== -1) {
          state.orders[index] = { 
            ...state.orders[index], 
            status: action.payload.status 
          };
        }
        
        // Update current order if it's the same one
        if (state.currentOrder && state.currentOrder.id === action.payload.id) {
          state.currentOrder = {
            ...state.currentOrder,
            status: action.payload.status
          };
        }
      })
      .addCase(createOrder.fulfilled, (state, action) => {
        // Add the new order to the list if it's for the same business
        // This might be handled by the real-time subscription instead
        console.log('Order created:', action.payload);
        // Depending on your real-time setup, you might not need this here
        // as the subscription will pick up the new order.
      });
  }
});

export const { setCurrentOrder, clearCurrentOrder, addOrder, removeOrder, modifyOrder } = ordersSlice.actions;
export default ordersSlice.reducer;