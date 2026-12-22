import * as Yup from 'yup';
import { countryNames } from '../../app/countries.js';

// values must match the ProjectUseCase enum in animl-api
export const useCaseOptions = [
  { value: 'biosecurity', label: 'Biosecurity' },
  { value: 'research', label: 'Research' },
  {
    value: 'monitoring_conservation_interventions',
    label: 'Monitoring conservation interventions',
  },
  { value: 'human_wildlife_conflict_mitigation', label: 'Human-wildlife conflict mitigation' },
  { value: 'other', label: 'Other' },
];

// Yup validators for the Project metadata fields shared by the create & edit forms
export const projectMetadataSchemaFields = {
  internalDescription: Yup.string().trim().required('Enter an internal description'),
  organization: Yup.string().trim().required('Select or add an organization'),
  country: Yup.string()
    .required('Select a country')
    .oneOf(countryNames, 'Select a country from the list'),
  useCases: Yup.array()
    .min(1, 'Select at least one use case')
    .required('Select at least one use case'),
  pointOfContactName: Yup.string().trim().required('Enter a point of contact name'),
  pointOfContactEmail: Yup.string()
    .trim()
    .email('Enter a valid email address')
    .required('Enter a point of contact email'),
};

export const emptyProjectMetadataValues = {
  internalDescription: '',
  organization: '',
  useCases: [],
  pointOfContactName: '',
  pointOfContactEmail: '',
};

export const buildPointOfContact = (values) => ({
  name: values.pointOfContactName.trim(),
  email: values.pointOfContactEmail.trim(),
});

// Loose comparison key used to detect likely-duplicate organization names.
// Keep in sync with normalizeNameKey in animl-api's src/scripts/operations.js
export const normalizeOrgKey = (name) =>
  name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|inc|incorporated|llc|ltd|corp|corporation)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Returns an existing organization that looks like a duplicate of `name`, if any
export const findSimilarOrganization = (name, organizations) => {
  const trimmed = name?.trim();
  if (!trimmed || organizations.includes(trimmed)) return null;
  const key = normalizeOrgKey(trimmed);
  if (!key) return null;
  return organizations.find((org) => normalizeOrgKey(org) === key) ?? null;
};
