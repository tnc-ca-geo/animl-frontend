import { iso31661 } from 'iso-3166';

// Project.country values are the common English names for ISO-3166 countries
// (e.g. "United States", "Bolivia"), which closely match Mapbox's naming.
// Must match CANONICAL_COUNTRY_NAMES in animl-api's src/scripts/operations.js
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

export const countryOptions = iso31661
  .map(({ alpha2 }) => {
    const name = regionNames.of(alpha2);
    return { value: name, label: name };
  })
  .sort((a, b) => a.label.localeCompare(b.label));

export const countryNames = countryOptions.map(({ value }) => value);

// Returns the canonical country name for an ISO-3166 alpha-2 code (any case)
export const countryNameFromCode = (alpha2) => {
  const code = alpha2?.toUpperCase();
  return iso31661.some((c) => c.alpha2 === code) ? regionNames.of(code) : null;
};

// Select option for a stored country, surfacing legacy values that aren't in the list
export const getCountryOption = (country) => {
  if (!country) return null;
  return (
    countryOptions.find(({ value }) => value === country) ?? {
      value: country,
      label: `${country} (not a recognized country, please re-select)`,
    }
  );
};
