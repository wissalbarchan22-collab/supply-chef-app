import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { InventoryService, InventoryItem, WasteLog } from '../../lib/services/inventory';

interface InventoryState {
  lowStockItems: InventoryItem[];
  wasteLogs: WasteLog[];
  wasteSpend: { date: string; totalCost: number }[];
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
}

const initialState: InventoryState = {
  lowStockItems: [],
  wasteLogs: [],
  wasteSpend: [],
  status: 'idle',
  error: null
};

export const fetchLowStockItems = createAsyncThunk(
  'inventory/fetchLowStock',
  async (businessId: string) => {
    return await InventoryService.getLowStockItems(businessId);
  }
);

export const fetchWasteLogs = createAsyncThunk(
  'inventory/fetchWaste',
  async ({ businessId, startDate, endDate }: { 
    businessId: string;
    startDate: Date;
    endDate: Date;
  }) => {
    return await InventoryService.getWasteLogs(businessId, startDate, endDate);
  }
);

export const fetchWasteSpend = createAsyncThunk(
  'inventory/fetchWasteSpend',
  async ({ businessId, startDate, endDate }: {
    businessId: string;
    startDate: Date;
    endDate: Date;
  }) => {
    return await InventoryService.getWasteSpend(businessId, startDate, endDate);
  }
);

const inventorySlice = createSlice({
  name: 'inventory',
  initialState,
  reducers: {
    updateLowStockItem: (state, action) => {
      const index = state.lowStockItems.findIndex(item => item.id === action.payload.id);
      if (index !== -1) {
        state.lowStockItems[index] = action.payload;
      }
    },
    addWasteLog: (state, action) => {
      state.wasteLogs.unshift(action.payload);
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLowStockItems.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(fetchLowStockItems.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.lowStockItems = action.payload;
      })
      .addCase(fetchLowStockItems.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message || null;
      })
      .addCase(fetchWasteLogs.fulfilled, (state, action) => {
        state.wasteLogs = action.payload;
      })
      .addCase(fetchWasteSpend.fulfilled, (state, action) => {
        state.wasteSpend = action.payload;
      });
  }
});

export const { updateLowStockItem, addWasteLog } = inventorySlice.actions;
export default inventorySlice.reducer;