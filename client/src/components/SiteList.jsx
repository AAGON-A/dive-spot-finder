import RatingBadge from './RatingBadge';

export default function SiteList({ sites, selectedId, onSelect, loading }) {
  if (loading && sites.length === 0) return <p className="status-text">Loading sites and forecasts…</p>;
  if (sites.length === 0) return <p className="status-text">No sites found.</p>;

  return (
    <ul className="site-list">
      {sites.map((site) => (
        <li key={site.id}>
          <button
            className={`site-card ${selectedId === site.id ? 'is-selected' : ''}`}
            onClick={() => onSelect(site.id)}
          >
            <div className="site-card__top">
              <p className="site-card__name">{site.name}</p>
              <RatingBadge rating={site.today?.rating} small />
            </div>
            <p className="site-card__location">
              {site.area} · {site.level} · {site.minDepthM ?? '?'}–{site.maxDepthM ?? '?'} m
            </p>
          </button>
        </li>
      ))}
    </ul>
  );
}
