import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { styled } from '../../theme/stitches.config.js';
import {
  fetchPlatformStats,
  fetchPlatformStatsHistory,
  selectLatestSnapshotLoading,
  selectHistoryLoading,
  selectAdminFilter,
  selectHistoryRange,
  selectLatestSnapshot,
} from './adminSlice';
import KPISummary from './KPISummary';
import GrowthTrends from './GrowthTrends';
import ProjectsSection from './ProjectsSection';
import DashboardFilters from './DashboardFilters';
import { SimpleSpinner } from '../../components/Spinner';
import Callout from '../../components/Callout';

const DashboardContainer = styled('div', {
  width: '100%',
  maxWidth: '1200px',
  margin: '0 auto',
  padding: '$4',
  '@bp1': {
    padding: '$4 $5',
  },
});

const DashboardHeader = styled('div', {
  marginBottom: '$4',
});

const Title = styled('h1', {
  fontSize: '$7',
  fontWeight: '$5',
  color: '$textDark',
  margin: '0 0 $1 0',
});

const Subtitle = styled('p', {
  fontSize: '$3',
  fontWeight: '$2',
  color: '$textMedium',
});

const ContentWrapper = styled('div', {
  position: 'relative',
});

// shown over existing content while refetching, so the map and its UI state stay mounted
const LoadingOverlay = styled('div', {
  position: 'absolute',
  inset: 0,
  zIndex: 10,
  backgroundColor: 'rgba(255, 255, 255, 0.6)',
});

const StickySpinner = styled('div', {
  position: 'sticky',
  top: '45vh',
  display: 'flex',
  justifyContent: 'center',
  paddingTop: '$8',
});

const SpinnerWrapper = styled('div', {
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  padding: '$8 0',
});

const AdminDashboard = () => {
  const dispatch = useDispatch();
  const latestLoading = useSelector(selectLatestSnapshotLoading);
  const historyLoading = useSelector(selectHistoryLoading);
  const filter = useSelector(selectAdminFilter);
  const historyRange = useSelector(selectHistoryRange);
  const snapshot = useSelector(selectLatestSnapshot);

  useEffect(() => {
    dispatch(fetchPlatformStats(filter));
  }, [filter, dispatch]);

  useEffect(() => {
    dispatch(fetchPlatformStatsHistory({ filter }));
  }, [filter, historyRange, dispatch]);

  const isLoading = latestLoading.isLoading || historyLoading.isLoading;
  const errors = latestLoading.errors || historyLoading.errors;

  return (
    <DashboardContainer>
      <DashboardHeader>
        <Title>Admin Dashboard</Title>
        <Subtitle>
          <span style={{ fontWeight: '600' }}>Last snapshot:</span>{' '}
          {snapshot ? new Date(snapshot.snapshotDate).toLocaleString() : 'N/A'}
        </Subtitle>
      </DashboardHeader>
      <DashboardFilters />
      {errors && (
        <Callout type="error" title="Failed to load platform stats">
          <p>
            {typeof errors === 'string'
              ? errors
              : 'An error occurred while fetching platform statistics. Please try again.'}
          </p>
        </Callout>
      )}
      {!snapshot && isLoading && !errors ? (
        <SpinnerWrapper>
          <SimpleSpinner />
        </SpinnerWrapper>
      ) : (
        <ContentWrapper>
          {isLoading && !errors && (
            <LoadingOverlay>
              <StickySpinner>
                <SimpleSpinner />
              </StickySpinner>
            </LoadingOverlay>
          )}
          <KPISummary />
          <GrowthTrends />
          <ProjectsSection />
        </ContentWrapper>
      )}
    </DashboardContainer>
  );
};

export default AdminDashboard;
