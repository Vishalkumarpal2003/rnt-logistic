import { createSlice } from '@reduxjs/toolkit';

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    toasts: [],
  },
  reducers: {
    pushToast(state, action) {
      const id = Date.now() + Math.random();
      state.toasts.push({
        id,
        type: action.payload.type || 'info',
        title: action.payload.title || '',
        message: action.payload.message || '',
      });
    },
    dismissToast(state, action) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const { pushToast, dismissToast } = uiSlice.actions;
export default uiSlice.reducer;
