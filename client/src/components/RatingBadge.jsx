const LABELS = { go: 'Go', marginal: 'Marginal', 'no-go': 'No-go', unknown: 'No data' };

export default function RatingBadge({ rating, small = false }) {
  const key = rating || 'unknown';
  return (
    <span className={`rating rating--${key} ${small ? 'rating--small' : ''}`}>
      {LABELS[key] || key}
    </span>
  );
}
