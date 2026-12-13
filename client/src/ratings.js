// Daily dive ratings, shared by the badges, the map and the legend.
export const RATINGS = [
  { key: 'easy', label: 'Easy dive', color: '#2dd4c8' },
  { key: 'moderate', label: 'Moderate dive', color: '#f2c14e' },
  { key: 'challenging', label: 'Challenging dive', color: '#ff8a3d' },
  { key: 'skip', label: 'Skip', color: '#e5484d' },
];

const UNKNOWN = { key: 'unknown', label: 'No data', color: '#9fb9c9' };

export function ratingInfo(key) {
  return RATINGS.find((r) => r.key === key) || UNKNOWN;
}
