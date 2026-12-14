import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axiosClient from '../api/axiosClient';
import {
  FALLBACK_BRANDS,
  FALLBACK_CATEGORIES,
  filterFallbackProducts,
} from '../data/catalogFallback';

export const fetchBrands = createAsyncThunk('catalog/fetchBrands', async () => {
  try {
    const { data } = await axiosClient.get('/catalog/brands');
    if (Array.isArray(data?.data) && data.data.length > 0) return data.data;
    return FALLBACK_BRANDS;
  } catch {
    return FALLBACK_BRANDS;
  }
});

export const fetchCategories = createAsyncThunk('catalog/fetchCategories', async () => {
  try {
    const { data } = await axiosClient.get('/catalog/categories');
    if (Array.isArray(data?.data) && data.data.length > 0) return data.data;
    return FALLBACK_CATEGORIES;
  } catch {
    return FALLBACK_CATEGORIES;
  }
});

export const fetchProducts = createAsyncThunk('catalog/fetchProducts', async (params = {}) => {
  try {
    const { data } = await axiosClient.get('/catalog/products', { params });
    if (Array.isArray(data?.data)) return data;
    return filterFallbackProducts(params);
  } catch {
    return filterFallbackProducts(params);
  }
});

const catalogSlice = createSlice({
  name: 'catalog',
  initialState: {
    brands: [],
    categories: [],
    products: [],
    pagination: { total: 0, page: 1, limit: 24, pages: 1 },
    loading: false,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchBrands.fulfilled, (state, action) => {
        state.brands = action.payload;
      })
      .addCase(fetchCategories.fulfilled, (state, action) => {
        state.categories = action.payload;
      })
      .addCase(fetchProducts.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.products = action.payload.data || [];
        state.pagination = action.payload.pagination || state.pagination;
      })
      .addCase(fetchProducts.rejected, (state) => {
        state.loading = false;
      });
  },
});

export default catalogSlice.reducer;
