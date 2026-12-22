import React, { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { styled } from '../../theme/stitches.config.js';
import SelectField from '../../components/SelectField.jsx';
import {
  fetchOrganizations,
  selectOrganizations,
  selectOrganizationsLoading,
} from './projectsSlice.js';
import { findSimilarOrganization } from './projectFormConfig.js';
import { projectFieldTooltips } from './projectFieldTooltips.jsx';

const Warning = styled('div', {
  fontSize: '$3',
  color: '$textMedium',
  marginTop: '$2',
  '& button': {
    background: 'none',
    border: 'none',
    padding: 0,
    color: '$blue500',
    cursor: 'pointer',
    textDecoration: 'underline',
    fontSize: 'inherit',
  },
});

// Organization picker that encourages re-using existing organization names
// (to avoid duplicates) while still allowing new ones to be added
const OrganizationField = ({ value, error, touched, setFieldValue, setFieldTouched }) => {
  const dispatch = useDispatch();
  const organizations = useSelector(selectOrganizations);
  const isLoading = useSelector(selectOrganizationsLoading);
  const organizationsError = useSelector((state) => state.projects.loadingStates.organizations.errors);

  useEffect(() => {
    dispatch(fetchOrganizations());
  }, [dispatch]);

  const options = useMemo(
    () => organizations.map((org) => ({ value: org, label: org })),
    [organizations],
  );

  const similarOrg = useMemo(
    () => findSimilarOrganization(value, organizations),
    [value, organizations],
  );

  return (
    <>
      {organizationsError && (
        <Warning role="alert">
          Could not load existing organizations. Similar-name suggestions may be unavailable.{' '}
          <button type="button" disabled={isLoading} onClick={() => dispatch(fetchOrganizations())}>
            Retry
          </button>
        </Warning>
      )}
      <SelectField
        name="organization"
        label="Organization"
        tooltip={projectFieldTooltips.organization}
        options={options}
        value={value ? { value, label: value } : null}
        touched={touched}
        error={error}
        onChange={(name, option) => setFieldValue(name, option?.value?.trim() ?? '')}
        onBlur={(name) => setFieldTouched(name, true)}
        isSearchable
        isCreatable
        isLoading={isLoading}
        placeholder="Search existing organizations or add a new one..."
        formatCreateLabel={(input) => `Add new organization "${input.trim()}"`}
        maxMenuHeight={300}
      />
      {similarOrg && (
        <Warning>
          A similar organization already exists: <strong>{similarOrg}</strong>.{' '}
          <button type="button" onClick={() => setFieldValue('organization', similarOrg)}>
            Use existing
          </button>
        </Warning>
      )}
    </>
  );
};

export default OrganizationField;
