import { green, orange, slate } from '@radix-ui/colors';
import { useCaseOptions } from '../projects/projectFormConfig.js';

export const ALL_USE_CASES = useCaseOptions.map(({ value }) => value);
const USE_CASE_LABELS = Object.fromEntries(
  useCaseOptions.map(({ value, label }) => [value, label]),
);

export const STAGE_COLORS = {
  production: green.green9,
  demo: orange.orange9,
};
export const UNSET_STAGE_COLOR = slate.slate9;

export const formatNumber = (n) => {
  if (n == null) return '—';
  return n.toLocaleString('en-US');
};

export const capitalize = (str) => {
  if (!str) return '—';
  return str.charAt(0).toUpperCase() + str.slice(1);
};

export const formatUseCase = (useCase) => USE_CASE_LABELS[useCase] ?? useCase;

export const formatUseCases = (useCases) => (useCases || []).map(formatUseCase).join(', ');

export const formatPointOfContact = (poc) => {
  if (!poc?.name && !poc?.email) return '';
  if (!poc.email) return poc.name;
  if (!poc.name) return poc.email;
  return `${poc.name} (${poc.email})`;
};

export const formatLocationName = (project) =>
  [project.state_province, project.country].filter(Boolean).join(', ');

export const getCoordinates = (project) => {
  const coords = project.location?.geometry?.coordinates;
  return coords?.length === 2 ? coords : null;
};

// Admin metadata that hasn't been filled in yet for legacy Projects
export const getMissingMetadata = (project) => {
  const missing = [];
  if (!project.internalDescription?.trim()) missing.push('internal description');
  if (!project.organization?.trim()) missing.push('organization');
  if (!project.country?.trim()) missing.push('country');
  if (!getCoordinates(project)) missing.push('location');
  if (!project.pointOfContact?.name || !project.pointOfContact?.email) {
    missing.push('point of contact');
  }
  if (!project.useCases?.length) missing.push('use cases');
  return missing;
};

export const projectUrl = (projectId) =>
  `${window.location.origin}/app/${encodeURIComponent(projectId)}`;

export const projectRowId = (projectId) => `admin-project-row-${projectId}`;

const csvCell = (value) => {
  if (value == null) return '';
  let str = String(value);
  // neutralize spreadsheet formula injection from user-provided text
  if (typeof value === 'string' && /^[=+\-@\t\r\n]/.test(str)) str = `'${str}`;
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

// columns: [{ header, value: (row) => any }]
export const toCsv = (columns, rows) =>
  [
    columns.map(({ header }) => csvCell(header)).join(','),
    ...rows.map((row) => columns.map(({ value }) => csvCell(value(row))).join(',')),
  ].join('\r\n');

export const downloadCsv = (filename, csv) => {
  // BOM so Excel opens UTF-8 (e.g. accented names) correctly
  const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
