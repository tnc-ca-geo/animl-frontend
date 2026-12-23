import React, { useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { styled } from '../../theme/stitches.config.js';
import Checkbox from '../../components/Checkbox';
import { CheckboxLabel } from '../../components/CheckboxLabel';
import { selectAdminFilter, setFilter } from './adminSlice';
import { useCaseOptions } from '../projects/projectFormConfig.js';

const PROJECT_TYPES = [
  { value: 'external', label: 'External' },
  { value: 'internal', label: 'Internal' },
];

const PROJECT_STAGES = [
  { value: 'production', label: 'Production' },
  { value: 'demo', label: 'Demo' },
];

const FilterBar = styled('div', {
  display: 'flex',
  alignItems: 'center',
  gap: '$3 $9',
  flexWrap: 'wrap',
  padding: '$2 $3',
  marginBottom: '$4',
  background: '$loContrast',
  border: '1px solid $border',
  borderRadius: '$2',
});

const FilterGroup = styled('div', {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '$3',
});

const GroupLabel = styled('span', {
  fontSize: '$2',
  fontWeight: '$4',
  color: '$textDark',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  marginRight: '$1',
});

const CheckboxItem = styled('label', {
  display: 'flex',
  alignItems: 'center',
  cursor: 'pointer',
});

const CheckboxLabelStyled = styled(CheckboxLabel, {
  fontSize: '$3',
  fontFamily: '$Roboto',
  fontWeight: '$2',
});

const FilterCheckbox = ({ label, checked, onChange }) => (
  <CheckboxItem>
    <Checkbox checked={checked} active={true} indeterminate={false} onChange={onChange} />
    <CheckboxLabelStyled checked={checked} active={true}>
      {label}
    </CheckboxLabelStyled>
  </CheckboxItem>
);

const toggleValue = (values, value) =>
  values.includes(value) ? values.filter((v) => v !== value) : [...values, value];

const DashboardFilters = () => {
  const dispatch = useDispatch();
  const filter = useSelector(selectAdminFilter);

  const handleToggle = useCallback(
    (key, value) => {
      dispatch(setFilter({ ...filter, [key]: toggleValue(filter[key] || [], value) }));
    },
    [dispatch, filter],
  );

  return (
    <FilterBar>
      <FilterGroup>
        <GroupLabel>Project Type:</GroupLabel>
        {PROJECT_TYPES.map(({ value, label }) => (
          <FilterCheckbox
            key={value}
            label={label}
            checked={(filter.types || []).includes(value)}
            onChange={() => handleToggle('types', value)}
          />
        ))}
      </FilterGroup>
      <FilterGroup>
        <GroupLabel>Project Stage:</GroupLabel>
        {PROJECT_STAGES.map(({ value, label }) => (
          <FilterCheckbox
            key={value}
            label={label}
            checked={(filter.stages || []).includes(value)}
            onChange={() => handleToggle('stages', value)}
          />
        ))}
      </FilterGroup>
      <FilterGroup>
        <GroupLabel>Use Cases:</GroupLabel>
        {useCaseOptions.map(({ value, label }) => (
          <FilterCheckbox
            key={value}
            label={label}
            checked={(filter.useCases || []).includes(value)}
            onChange={() => handleToggle('useCases', value)}
          />
        ))}
        <FilterCheckbox
          label="Unspecified"
          checked={!!filter.includeUnspecifiedUseCases}
          onChange={() =>
            dispatch(
              setFilter({
                ...filter,
                includeUnspecifiedUseCases: !filter.includeUnspecifiedUseCases,
              }),
            )
          }
        />
      </FilterGroup>
    </FilterBar>
  );
};

export default DashboardFilters;
