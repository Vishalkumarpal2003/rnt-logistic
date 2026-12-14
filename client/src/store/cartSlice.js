import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosClient from '../api/axiosClient';

export const fetchCart = createAsyncThunk('cart/fetchCart', async () => {
  const { data } = await axiosClient.get('/cart');
  return data.data;
});

export const addToCart = createAsyncThunk('cart/addToCart', async (payload) => {
  const { data } = await axiosClient.post('/cart/items', payload);
  return data.data;
});

export const updateCartItem = createAsyncThunk('cart/updateCartItem', async ({ itemId, ...payload }) => {
  const { data } = await axiosClient.put(`/cart/items/${itemId}`, payload);
  return data.data;
});

export const removeCartItem = createAsyncThunk('cart/removeCartItem', async (itemId) => {
  const { data } = await axiosClient.delete(`/cart/items/${itemId}`);
  return data.data;
});

export const clearCart = createAsyncThunk('cart/clearCart', async () => {
  const { data } = await axiosClient.delete('/cart');
  return data.data;
});

export const reorderToCart = createAsyncThunk('cart/reorder', async (orderId) => {
  const { data } = await axiosClient.post(`/cart/reorder/${orderId}`);
  return data.data;
});

const emptySummary = {
  itemsCount: 0,
  totalBaseUnits: 0,
  subtotal: 0,
  discountTotal: 0,
  taxableTotal: 0,
  cgstTotal: 0,
  sgstTotal: 0,
  igstTotal: 0,
  totalGst: 0,
  totalAmount: 0,
  minOrderValue: 5000,
  meetsMinOrderValue: true,
};

const cartSlice = createSlice({
  name: 'cart',
  initialState: {
    items: [],
    summary: emptySummary,
    loading: false,
  },
  reducers: {
    resetCartState(state) {
      state.items = [];
      state.summary = emptySummary;
    },
  },
  extraReducers: (builder) => {
    const applyCart = (state, action) => {
      state.loading = false;
      state.items = action.payload?.items || [];
      state.summary = action.payload?.summary || emptySummary;
    };
    builder
      .addCase(fetchCart.fulfilled, applyCart)
      .addCase(addToCart.fulfilled, applyCart)
      .addCase(updateCartItem.fulfilled, applyCart)
      .addCase(removeCartItem.fulfilled, applyCart)
      .addCase(clearCart.fulfilled, applyCart)
      .addCase(reorderToCart.fulfilled, applyCart);
  },
});

export const { resetCartState } = cartSlice.actions;
export default cartSlice.reducer;
