import React from 'react';
import { useSelector } from 'react-redux';
import { styled } from '../../theme/stitches.config.js';
import { selectLatestSnapshot } from './adminSlice';

const Grid = styled('div', {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
  gap: '$3',
  marginBottom: '$4',
});

const Card = styled('div', {
  background: '$loContrast',
  border: '1px solid $border',
  borderRadius: '$2',
  padding: '$3 $4',
  display: 'flex',
  flexDirection: 'column',
  gap: '$1',
});

const CardLabel = styled('span', {
  fontSize: '$3',
  fontWeight: '$3',
  color: '$textMedium',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
});

const CardValue = styled('span', {
  fontSize: '$7',
  fontWeight: '$5',
  color: '$textDark',
  lineHeight: '1.1',
});

const SubStat = styled('div', {
  fontSize: '$2',
  color: '$textLight',
  marginTop: '$1',
  display: 'flex',
  gap: '$2',
});

const SubStatItem = styled('span', {
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
});

const Dot = styled('span', {
  display: 'inline-block',
  width: '8px',
  height: '8px',
  borderRadius: '$round',
  variants: {
    color: {
      green: { backgroundColor: '$successBase' },
      orange: { backgroundColor: '$warningBase' },
      blue: { backgroundColor: '$infoBase' },
    },
  },
});

const DeltaText = styled('span', {
  fontSize: '$2',
  color: '$textLight',
  variants: {
    trend: {
      up: { color: '$successText' },
      down: { color: '$errorText' },
      flat: {},
    },
  },
});

const formatNumber = (n) => {
  if (n == null) return '—';
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  return n.toLocaleString('en-US');
};

const Delta = ({ current, previous }) => {
  if (current == null || previous == null) return null;
  const diff = current - previous;
  if (diff === 0) return <DeltaText trend="flat">No change since last snapshot</DeltaText>;
  return (
    <DeltaText trend={diff > 0 ? 'up' : 'down'}>
      {diff > 0 ? '+' : '−'}
      {formatNumber(Math.abs(diff))} since last snapshot
    </DeltaText>
  );
};

const KPI_CARDS = [
  { key: 'totalProjects', label: 'Total Projects' },
  { key: 'totalOrganizations', label: 'Total Organizations' },
  { key: 'totalCountries', label: 'Total Countries' },
  { key: 'totalUsers', label: 'Total Users' },
  {
    key: 'totalCameras',
    label: 'Total Cameras',
    subStat: { key: 'totalWirelessCameras', label: 'wireless', color: 'blue' },
  },
  {
    key: 'totalImages',
    label: 'Total Images',
    subStat: { key: 'totalImagesReviewed', label: 'reviewed', color: 'green' },
  },
];

const KPISummary = () => {
  const snapshot = useSelector(selectLatestSnapshot);

  if (!snapshot) return null;

  const { platform, previousPlatform } = snapshot;

  return (
    <Grid>
      {KPI_CARDS.map(({ key, label, subStat }) => (
        <Card key={key}>
          <CardLabel>{label}</CardLabel>
          <CardValue>{formatNumber(platform[key])}</CardValue>
          <Delta current={platform[key]} previous={previousPlatform?.[key]} />
          {subStat && (
            <SubStat>
              <SubStatItem>
                <Dot color={subStat.color} />
                {formatNumber(platform[subStat.key])} {subStat.label}
              </SubStatItem>
            </SubStat>
          )}
        </Card>
      ))}
    </Grid>
  );
};

export default KPISummary;
