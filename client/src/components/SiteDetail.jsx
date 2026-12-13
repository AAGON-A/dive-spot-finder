import { useEffect, useState } from 'react';
import { getForecast, getSpecies } from '../api';
import ForecastTable from './ForecastTable';
import RatingBadge from './RatingBadge';
import { formatSavedAt } from '../offline';

function Info({ label, value }) {
  if (!value) return null;
  return (
    <div className="info">
      <p className="info__label">{label}</p>
      <p className="info__value">{value}</p>
    </div>
  );
}

export default function SiteDetail({ site, onEdit }) {
  const [forecast, setForecast] = useState(null);
  // Set when the forecast is a saved copy: { at, earlierDay }.
  const [forecastSaved, setForecastSaved] = useState(null);
  const [forecastError, setForecastError] = useState(null);
  const [species, setSpecies] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setForecast(null);
    setForecastError(null);
    setSpecies(null);
    setForecastSaved(null);
    getForecast(site.id)
      .then(({ data, savedAt }) => {
        if (cancelled) return;
        setForecast(data);
        setForecastSaved(
          savedAt && { at: savedAt, earlierDay: new Date(savedAt).toDateString() !== new Date().toDateString() },
        );
      })
      .catch((err) => !cancelled && setForecastError(err.message));
    getSpecies(site.id)
      .then(({ data }) => !cancelled && setSpecies(data))
      .catch(() => !cancelled && setSpecies([]));
    return () => {
      cancelled = true;
    };
  }, [site.id, site.lat, site.lng, site.level, site.maxWaveM, site.maxCurrentKn, site.maxWindKn]);

  const depth = site.minDepthM != null || site.maxDepthM != null
    ? `${site.minDepthM ?? '?'}–${site.maxDepthM ?? '?'} m`
    : null;

  return (
    <div className="detail-panel">
      <div className="detail-header">
        <div>
          <h2>{site.name}</h2>
          <p>
            {[site.area, site.region].filter(Boolean).join(', ')} · {site.lat.toFixed(3)}, {site.lng.toFixed(3)}
            {site.coordsApprox && ' (approximate)'}
          </p>
        </div>
        <div className="detail-header__actions">
          {forecast?.days[0] && <RatingBadge rating={forecast.days[0].rating} />}
          <button className="btn" onClick={onEdit}>Edit</button>
        </div>
      </div>

      <div className="info-grid">
        <Info label="Type" value={site.siteType} />
        <Info label="Entry" value={site.entry} />
        <Info label="Level" value={site.level} />
        <Info label="Depth" value={depth} />
        <Info label="Currents" value={site.currents} />
        <Info label="Hazards" value={site.hazards} />
        <Info label="Marine life" value={site.marineLife} />
        <Info label="Best season" value={site.bestSeason} />
        <Info label="Notes" value={site.notes} />
      </div>

      <p className="section-label">7-day outlook</p>
      {forecastSaved && (
        <p className="offline-note">
          Offline: showing the forecast saved on {formatSavedAt(forecastSaved.at)}.
          {forecastSaved.earlierDay && ' Days before today are already past.'}
        </p>
      )}
      {forecastError && <p className="error-text">Forecast unavailable: {forecastError}</p>}
      {!forecast && !forecastError && <p className="status-text">Loading forecast…</p>}
      {forecast && <ForecastTable forecast={forecast} />}

      <p className="section-label">Recorded marine life nearby (OBIS)</p>
      {species == null && <p className="status-text">Loading…</p>}
      {species?.length > 0 && (
        <ul className="species-list">
          {species.slice(0, 15).map((s) => (
            <li key={s.scientificName} className="species-chip">{s.commonName || s.scientificName}</li>
          ))}
        </ul>
      )}
      {species?.length === 0 && <p className="status-text">No records found nearby.</p>}
    </div>
  );
}
