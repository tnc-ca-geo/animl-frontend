import { createSlice } from '@reduxjs/toolkit';
import { Auth } from 'aws-amplify';
import { call } from '../../api';
import { ALL_USE_CASES } from './adminUtils.js';

const DEFAULT_HISTORY_DAYS = 180;

// used to discard responses superseded by a newer request (e.g. rapid filter toggling)
let latestRequestSeq = 0;
let historyRequestSeq = 0;

const initialState = {
  latestSnapshot: null,
  history: [],
  historyRange: {
    start: new Date(Date.now() - DEFAULT_HISTORY_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    end: new Date().toISOString(),
  },
  filter: {
    types: ['external'],
    stages: ['production', 'demo'],
    useCases: ALL_USE_CASES,
    includeUnspecifiedUseCases: true,
  },
  loadingStates: {
    fetchLatest: {
      isLoading: false,
      errors: null,
    },
    fetchHistory: {
      isLoading: false,
      errors: null,
    },
  },
};

export const adminSlice = createSlice({
  name: 'admin',
  initialState,
  reducers: {
    fetchLatestStart: (state) => {
      state.loadingStates.fetchLatest.isLoading = true;
      state.loadingStates.fetchLatest.errors = null;
    },
    fetchLatestSuccess: (state, { payload }) => {
      state.latestSnapshot = payload;
      state.loadingStates.fetchLatest.isLoading = false;
    },
    fetchLatestFailure: (state, { payload }) => {
      state.loadingStates.fetchLatest.isLoading = false;
      state.loadingStates.fetchLatest.errors = payload;
    },
    fetchHistoryStart: (state) => {
      state.loadingStates.fetchHistory.isLoading = true;
      state.loadingStates.fetchHistory.errors = null;
    },
    fetchHistorySuccess: (state, { payload }) => {
      state.history = payload;
      state.loadingStates.fetchHistory.isLoading = false;
    },
    fetchHistoryFailure: (state, { payload }) => {
      state.loadingStates.fetchHistory.isLoading = false;
      state.loadingStates.fetchHistory.errors = payload;
    },
    setHistoryRange: (state, { payload }) => {
      state.historyRange = payload;
    },
    setFilter: (state, { payload }) => {
      state.filter = payload;
    },
  },
});

export const {
  fetchLatestStart,
  fetchLatestSuccess,
  fetchLatestFailure,
  fetchHistoryStart,
  fetchHistorySuccess,
  fetchHistoryFailure,
  setHistoryRange,
  setFilter,
} = adminSlice.actions;

// Thunks
export const fetchPlatformStats = (filter) => async (dispatch) => {
  const seq = ++latestRequestSeq;
  try {
    await Auth.currentAuthenticatedUser();
    if (seq !== latestRequestSeq) return;
    dispatch(fetchLatestStart());
    const input = filter ? { filter } : undefined;
    const res = await call({ request: 'getPlatformStats', input });
    if (seq !== latestRequestSeq) return;
    dispatch(fetchLatestSuccess(res.platformStats));
  } catch (err) {
    if (seq !== latestRequestSeq) return;
    console.error('Error fetching platform stats:', err);
    dispatch(fetchLatestFailure(err.message || 'Unknown error'));
  }
};

export const fetchPlatformStatsHistory =
  ({ filter }) =>
  async (dispatch, getState) => {
    const seq = ++historyRequestSeq;
    try {
      await Auth.currentAuthenticatedUser();
      if (seq !== historyRequestSeq) return;
      dispatch(fetchHistoryStart());
      const historyRange = getState().admin.historyRange;
      const input = { start: historyRange.start, end: historyRange.end };
      if (filter) input.filter = filter;
      const res = await call({ request: 'getPlatformStatsHistory', input });
      if (seq !== historyRequestSeq) return;
      dispatch(fetchHistorySuccess(res.platformStatsHistory));
    } catch (err) {
      if (seq !== historyRequestSeq) return;
      console.error('Error fetching platform stats history:', err);
      dispatch(fetchHistoryFailure(err.message || 'Unknown error'));
    }
  };

// Selectors
export const selectLatestSnapshot = (state) => state.admin.latestSnapshot;
export const selectHistory = (state) => state.admin.history;
export const selectHistoryRange = (state) => state.admin.historyRange;
export const selectLatestSnapshotLoading = (state) => state.admin.loadingStates.fetchLatest;
export const selectHistoryLoading = (state) => state.admin.loadingStates.fetchHistory;
export const selectAdminFilter = (state) => state.admin.filter;

export default adminSlice.reducer;
