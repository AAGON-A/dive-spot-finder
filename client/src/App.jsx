import { useEffect, useState } from 'react';
import { searchSites, getConditions, getSpecies } from './api';

function Gauge({ label, value, unit, warn }) {
  return (
    <div className="gauge">
      <p className="gauge__label">{label}</p>
      <p className={`gauge__value ${warn ? 'warn' : ''}`}>
        {value ?? '—'}
        {value != null && unit ? <span className="gauge__unit">{unit}</span> : null}
      </p>
    </div>
  );
}

function DetailPanel({ site }) {
  const [conditions, setConditions] = useState(null);
  const [species, setSpecies] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!site) return;
    setLoading(true);
    setConditions(null);
    setSpecies([]);

    Promise.all([
      getConditions(site.lat, site.lng),
      getSpecies(site.lat, site.lng),
    ])
      .then(([conditionsData, speciesData]) => {
        setConditions(conditionsData);
        setSpecies(speciesData);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [site]);

  if (!site) {
    return (
      <div className="detail-panel">
        <div className="detail-panel__empty">
          Pick a dive site on the left to see live conditions and marine life.
        </div>
      </div>
    );
  }

  return (
    <div className="detail-panel">
      <div className="detail-header">
        <h2>{site.name}</h2>
        <p>{site.location} · Max depth {site.maxDepthM}m</p>
      </div>

      {loading && <p className="status-text">Loading conditions…</p>}

      {conditions && (
        <>
          <p className="section-label">Conditions</p>
          <div className="gauge-row">
            <Gauge label="Water temp" value={conditions.waterTemperatureC} unit="°C" />
            <Gauge
              label="Visibility"
              value={conditions.visibilityM ?? 'Not forecast'}
              unit={conditions.visibilityM != null ? 'm' : null}
              warn={conditions.visibilityM != null && conditions.visibilityM < 5}
            />
            <Gauge
              label="Current"
              value={conditions.currentSpeedMs}
              unit="m/s"
              warn={conditions.currentSpeedMs != null && conditions.currentSpeedMs > 0.5}
            />
            <Gauge label="Wave height" value={conditions.waveHeightM} unit="m" />
          </div>
          {conditions.time && (
            <p className="status-text">
              Forecast for {new Date(conditions.time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
            </p>
          )}
        </>
      )}

      <p className="section-label">Possible sightings</p>
      {species.length > 0 ? (
        <ul className="species-list">
          {species.slice(0, 15).map((s) => (
            <li key={s.scientificName} className="species-chip">
              {s.commonName || s.scientificName}
            </li>
          ))}
        </ul>
      ) : (
        <p className="status-text">No species records found nearby yet.</p>
      )}

      <p className="note">
        {site.description}
        {conditions?.source === 'mock' && ' · Showing mock condition data — add a Stormglass API key to go live.'}
      </p>
    </div>
  );
}

export default function App() {
  const [query, setQuery] = useState('');
  const [sites, setSites] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    searchSites(query).then(setSites).catch((err) => console.error(err));
  }, [query]);

  const selectedSite = sites.find((s) => s.id === selectedId) || null;

  return (
    <div className="app">
      <header className="app__header">
        <div>
          <h1 className="app__title">
            Dive<span>Finder</span>
          </h1>
          <p className="app__tagline">Find where to dive, and what's waiting for you down there.</p>
        </div>
      </header>

      <div className="layout">
        <div>
          <input
            className="search-box"
            type="text"
            placeholder="Search dive sites…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <ul className="site-list">
            {sites.map((site) => (
              <li key={site.id}>
                <button
                  className={`site-card ${selectedId === site.id ? 'is-selected' : ''}`}
                  onClick={() => setSelectedId(site.id)}
                >
                  <p className="site-card__name">{site.name}</p>
                  <p className="site-card__location">{site.location}</p>
                </button>
              </li>
            ))}
            {sites.length === 0 && <p className="status-text">No sites found.</p>}
          </ul>
        </div>

        <DetailPanel site={selectedSite} />
      </div>
    </div>
  );
}
