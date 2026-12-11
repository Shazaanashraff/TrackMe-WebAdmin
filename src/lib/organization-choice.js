// The organization a vehicle serves, as the forms hold it: a category ('' for
// none) and an organization id. The vehicle is the one place this is set; its
// service type follows from it (Public with none) and its driver takes a copy.
// See backend src/utils/vehicleOrganization.js.

export const ORG_CATEGORIES = [
  { value: 'SCHOOL', label: 'School' },
  { value: 'UNIVERSITY', label: 'University' },
  { value: 'OFFICE', label: 'Office' },
];

export const categoryLabel = (value) =>
  ORG_CATEGORIES.find((c) => c.value === value)?.label || 'Public';

// What the backend will store as the vehicle's service type for this choice.
export const serviceTypeForCategory = (category) => category || 'PUBLIC';

// A category on its own is not a choice the backend accepts.
export function organizationError({ organizationCategory, organizationId }) {
  if (organizationCategory && !organizationId) {
    return 'Choose an organization, or set the category to None.';
  }
  return null;
}
