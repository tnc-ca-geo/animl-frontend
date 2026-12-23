import React, { useState, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { styled } from '../../theme/stitches.config.js';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { indigo, green, orange, cyan, crimson } from '@radix-ui/colors';
import { selectHistory, selectHistoryRange, setHistoryRange } from './adminSlice';

const Section = styled('div', {
  background: '$loContrast',
  border: '1px solid $border',
  borderRadius: '$2',
  padding: '$4',
  marginBottom: '$4',
});

const SectionHeader = styled('div', {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '$2',
  marginBottom: '$4',
});

const SectionTitle = styled('h3', {
  fontSize: '$5',
  fontWeight: '$5',
  color: '$textDark',
  margin: 0,
});

const RangeControls = styled('div', {
  display: 'flex',
  gap: '$1',
  flexWrap: 'wrap',
});

const RangeButton = styled('button', {
  padding: '$1 $3',
  fontSize: '$3',
  fontFamily: '$roboto',
  border: '1px solid $border',
  borderRadius: '$2',
  cursor: 'pointer',
  backgroundColor: '$loContrast',
  color: '$textMedium',
  transition: 'all 0.15s ease',
  '&:hover': {
    backgroundColor: '$backgroundDark',
    color: '$textDark',
  },
  variants: {
    active: {
      true: {
        backgroundColor: '$blue200',
        borderColor: '$blue500',
        color: '$textDark',
        fontWeight: '$4',
      },
    },
  },
});

const CustomDateInputs = styled('div', {
  display: 'flex',
  gap: '$2',
  alignItems: 'center',
  marginTop: '$2',
});

const DateInput = styled('input', {
  padding: '$1 $2',
  fontSize: '$3',
  fontFamily: '$roboto',
  border: '1px solid $border',
  borderRadius: '$2',
  color: '$textDark',
  backgroundColor: '$loContrast',
  '&:focus': {
    outline: 'none',
    borderColor: '$blue500',
  },
});

const ApplyButton = styled('button', {
  padding: '$1 $3',
  fontSize: '$3',
  fontFamily: '$roboto',
  border: '1px solid $blue500',
  borderRadius: '$2',
  cursor: 'pointer',
  backgroundColor: '$blue200',
  color: '$textDark',
  '&:hover': {
    backgroundColor: '$blue300',
  },
});

const ChartControls = styled('div', {
  display: 'flex',
  gap: '$5',
  alignItems: 'center',
  flexWrap: 'wrap',
});

const MetricToggles = styled('div', {
  display: 'flex',
  gap: '$2',
  flexWrap: 'wrap',
});

const MetricToggleButton = styled('button', {
  display: 'flex',
  alignItems: 'center',
  gap: '$2',
  padding: '$1 $3',
  fontSize: '$3',
  fontFamily: '$roboto',
  border: '1px solid $border',
  borderRadius: '$2',
  cursor: 'pointer',
  backgroundColor: '$loContrast',
  color: '$textMedium',
  transition: 'all 0.15s ease',
  '&:hover': {
    backgroundColor: '$backgroundDark',
    color: '$textDark',
  },
  variants: {
    active: {
      true: {
        backgroundColor: '$loContrast',
        color: '$textDark',
        borderColor: '$border',
      },
      false: {
        backgroundColor: '$backgroundDark',
        color: '$textLight',
        borderColor: '$border',
        opacity: 0.6,
      },
    },
  },
});

const MetricColorDot = styled('span', {
  display: 'inline-block',
  width: '10px',
  height: '10px',
  borderRadius: '$round',
  flexShrink: 0,
});

const ChartTooltipWrapper = styled('div', {
  backgroundColor: '$backgroundLight',
  borderRadius: '$1',
  padding: '$2 $3',
  boxShadow: '0 2px 10px rgba(0, 0, 0, 0.1)',
  color: '$textDark',
  fontSize: '$3',
  lineHeight: '1.8',
});

const TooltipLabel = styled('p', {
  margin: 0,
  fontWeight: '$5',
  marginBottom: '$1',
  borderBottom: '1px solid $border',
  paddingBottom: '$1',
});

const TooltipItem = styled('div', {
  display: 'flex',
  alignItems: 'center',
  gap: '$1',
});

const TooltipDot = styled('span', {
  display: 'inline-block',
  width: '10px',
  height: '10px',
  borderRadius: '$round',
});

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <ChartTooltipWrapper>
      <TooltipLabel>{label}</TooltipLabel>
      {payload.map((entry) => (
        <TooltipItem key={entry.dataKey}>
          <TooltipDot css={{ backgroundColor: entry.color }} />
          <span>
            {entry.name}: {entry.value.toLocaleString('en-US')}
          </span>
        </TooltipItem>
      ))}
    </ChartTooltipWrapper>
  );
};

const RANGE_PRESETS = [
  { label: '30d', days: 30 },
  { label: '3mo', days: 90 },
  { label: '6mo', days: 180 },
  { label: '1y', days: 365 },
  { label: '18mo', days: 548 },
];

const getPresetRange = (days) => {
  const end = new Date().toISOString();
  const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  return { start, end };
};

const detectActivePreset = (range) => {
  if (!range.start || !range.end) return null;
  const endMs = new Date(range.end).getTime();
  const startMs = new Date(range.start).getTime();
  const diffDays = Math.round((endMs - startMs) / (24 * 60 * 60 * 1000));
  for (const preset of RANGE_PRESETS) {
    if (Math.abs(diffDays - preset.days) <= 2) return preset.label;
  }
  return null;
};

const formatDate = (isoStr) => {
  const d = new Date(isoStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const toInputDate = (isoStr) => {
  if (!isoStr) return '';
  return new Date(isoStr).toISOString().split('T')[0];
};

// Images are plotted on the left axis; the much smaller counts share the right axis
const METRICS = [
  { key: 'Total Images', field: 'totalImages', color: indigo.indigo11, axis: 'left' },
  { key: 'Total Projects', field: 'totalProjects', color: green.green11, axis: 'right' },
  { key: 'Total Users', field: 'totalUsers', color: orange.orange11, axis: 'right' },
  {
    key: 'Total Organizations',
    field: 'totalOrganizations',
    color: cyan.cyan11,
    axis: 'right',
  },
  { key: 'Total Countries', field: 'totalCountries', color: crimson.crimson11, axis: 'right' },
];

const getAxisDomain = (data, metrics) => {
  const max = data.reduce((acc, row) => Math.max(acc, ...metrics.map((m) => row[m.key] ?? 0)), 0);
  return [0, Math.max(1, Math.ceil(max * 1.1))];
};

const GrowthTrends = () => {
  const dispatch = useDispatch();
  const history = useSelector(selectHistory);
  const historyRange = useSelector(selectHistoryRange);
  const activePreset = detectActivePreset(historyRange);

  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showCustom, setShowCustom] = useState(false);
  const [visibleMetrics, setVisibleMetrics] = useState(() => new Set(METRICS.map((m) => m.key)));

  const handlePresetClick = useCallback(
    (days) => {
      setShowCustom(false);
      const range = getPresetRange(days);
      dispatch(setHistoryRange({ ...range }));
    },
    [dispatch],
  );

  const handleCustomApply = useCallback(() => {
    if (customStart && customEnd) {
      dispatch(
        setHistoryRange({
          start: new Date(customStart).toISOString(),
          end: new Date(customEnd).toISOString(),
        }),
      );
    }
  }, [dispatch, customStart, customEnd]);

  const handleToggleMetric = useCallback((key) => {
    setVisibleMetrics((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }, []);

  const data = history.map((snapshot) => ({
    date: formatDate(snapshot.snapshotDate),
    ...Object.fromEntries(METRICS.map(({ key, field }) => [key, snapshot.platform[field]])),
  }));

  const visibleByAxis = (axis) =>
    METRICS.filter((m) => m.axis === axis && visibleMetrics.has(m.key));
  const leftMetrics = visibleByAxis('left');
  const rightMetrics = visibleByAxis('right');

  return (
    <Section>
      <SectionHeader>
        <SectionTitle>Growth Trends</SectionTitle>
        <ChartControls>
          <MetricToggles>
            {METRICS.map((metric) => (
              <MetricToggleButton
                key={metric.key}
                active={visibleMetrics.has(metric.key)}
                onClick={() => handleToggleMetric(metric.key)}
              >
                <MetricColorDot css={{ backgroundColor: metric.color }} />
                {metric.key}
              </MetricToggleButton>
            ))}
          </MetricToggles>
          <RangeControls>
            {RANGE_PRESETS.map((preset) => (
              <RangeButton
                key={preset.label}
                active={!showCustom && activePreset === preset.label}
                onClick={() => handlePresetClick(preset.days)}
              >
                {preset.label}
              </RangeButton>
            ))}
            {/* <RangeButton active={showCustom} onClick={() => setShowCustom(true)}>
            Custom
          </RangeButton> */}
          </RangeControls>
        </ChartControls>
      </SectionHeader>
      {showCustom && (
        <CustomDateInputs>
          <DateInput
            type="date"
            value={customStart || toInputDate(historyRange.start)}
            onChange={(e) => setCustomStart(e.target.value)}
          />
          <span>to</span>
          <DateInput
            type="date"
            value={customEnd || toInputDate(historyRange.end)}
            onChange={(e) => setCustomEnd(e.target.value)}
          />
          <ApplyButton onClick={handleCustomApply}>Apply</ApplyButton>
        </CustomDateInputs>
      )}
      {data.length > 0 ? (
        <ResponsiveContainer width="100%" height={350}>
          <LineChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" />
            <XAxis dataKey="date" tick={{ fontSize: 12 }} interval="preserveStartEnd" />
            <YAxis
              yAxisId="left"
              hide={leftMetrics.length === 0}
              tick={{ fontSize: 12 }}
              tickFormatter={(tick) => tick.toLocaleString('en-US')}
              domain={getAxisDomain(data, leftMetrics)}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              hide={rightMetrics.length === 0}
              allowDecimals={false}
              tick={{ fontSize: 12 }}
              tickFormatter={(tick) => tick.toLocaleString('en-US')}
              domain={getAxisDomain(data, rightMetrics)}
            />
            <Tooltip content={<ChartTooltip />} />
            {METRICS.map((metric) =>
              visibleMetrics.has(metric.key) ? (
                <Line
                  key={metric.key}
                  yAxisId={metric.axis}
                  type="monotone"
                  dataKey={metric.key}
                  stroke={metric.color}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              ) : null,
            )}
          </LineChart>
        </ResponsiveContainer>
      ) : (
        <p style={{ color: 'var(--colors-textLight)', textAlign: 'center', padding: '40px 0' }}>
          No history data available for the selected range.
        </p>
      )}
    </Section>
  );
};

export default GrowthTrends;
