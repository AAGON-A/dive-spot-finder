import { ratingInfo } from '../ratings';

export default function RatingBadge({ rating, small = false }) {
  const info = ratingInfo(rating);
  return (
    <span className={`rating rating--${info.key} ${small ? 'rating--small' : ''}`}>
      {info.label}
    </span>
  );
}
