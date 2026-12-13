import RatingBadge from './RatingBadge';

const fmt = (v, unit) => (v == null ? '—' : `${v} ${unit}`);

const tideLabel = (t) => `${t.type === 'high' ? 'High' : 'Low'} ${t.time.slice(11, 16)}`;

function windowLabel(w) {
  if (!w) return 'None';
  const span = w.from === w.to ? `around ${w.from}` : `${w.from}–${w.to}`;
  return w.tideTurn ? `${span} (${w.tideTurn.type} tide ${w.tideTurn.time.slice(11, 16)})` : span;
}

function rainLabel(d) {
  if (d.rainMm == null && d.rainChancePct == null) return '—';
  const parts = [`${d.rainMm ?? 0} mm`];
  if (d.rainChancePct != null) parts.push(`${d.rainChancePct}%`);
  return parts.join(' · ');
}

function dayLabel(date) {
  const d = new Date(`${date}T12:00:00`);
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function ForecastTable({ forecast }) {
  const { days, limits } = forecast;
  if (!days.length) return <p className="status-text">No forecast available.</p>;

  return (
    <>
      <div className="forecast-table-wrap">
        <table className="forecast-table">
          <thead>
            <tr>
              <th>Day</th>
              <th>Rating</th>
              <th>Best time</th>
              <th>Waves</th>
              <th>Swell</th>
              <th>Current</th>
              <th>Wind (gust)</th>
              <th>Water</th>
              <th>Air</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date} title={d.reasons.join('\n')}>
                <td>{dayLabel(d.date)}</td>
                <td><RatingBadge rating={d.rating} small /></td>
                <td title={d.bestWindow ? `${d.bestWindow.hours} h of ${d.bestWindow.rating} conditions` : ''}>
                  {windowLabel(d.bestWindow)}
                </td>
                <td>{fmt(d.waveM, 'm')}</td>
                <td>{d.swellM == null ? '—' : `${d.swellM} m @ ${d.swellPeriodS ?? '?'} s`}</td>
                <td>{fmt(d.currentKn, 'kn')}</td>
                <td>{d.windKn == null ? '—' : `${d.windKn} (${d.gustKn ?? '?'}) kn`}</td>
                <td>{fmt(d.waterTempC, '°C')}</td>
                <td>{d.airTempMaxC == null ? '—' : `${d.airTempMinC}–${d.airTempMaxC} °C`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {days.some((d) => d.reasons.length || d.notes?.length) && (
        <ul className="reasons">
          {days.filter((d) => d.reasons.length || d.notes?.length).map((d) => (
            <li key={d.date}><strong>{dayLabel(d.date)}:</strong> {[...d.reasons, ...(d.notes || [])].join('; ')}</li>
          ))}
        </ul>
      )}

      <h4 className="subhead">Tides, rain, sun and moon</h4>
      <div className="forecast-table-wrap">
        <table className="forecast-table">
          <thead>
            <tr>
              <th>Day</th>
              <th>Tides</th>
              <th>Rain (chance)</th>
              <th>Clouds</th>
              <th>Sunrise–sunset</th>
              <th>Moon</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date}>
                <td>{dayLabel(d.date)}</td>
                <td title={d.tides?.map((t) => `${tideLabel(t)}: ${t.heightM} m`).join('\n')}>
                  {d.tides?.length ? d.tides.map(tideLabel).join(' · ') : '—'}
                </td>
                <td>{rainLabel(d)}{d.storm && ' ⚡ storms'}</td>
                <td>{fmt(d.cloudPct, '%')}</td>
                <td>{d.sunrise && d.sunset ? `${d.sunrise}–${d.sunset}` : '—'}</td>
                <td title={`${d.moon.illumination}% lit`}>
                  {d.moon.icon} {d.moon.name}
                  {d.moon.tides === 'spring' && ' · spring tides'}
                  {d.moon.tides === 'neap' && ' · neap tides'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">
        Worst values between 07:00 and 16:00 local time. This site's limits: waves {limits.waveM} m,
        current {limits.currentKn} kn, wind {limits.windKn} kn. Easy: everything under 75% of the limits. Moderate: something at 75–100%. Challenging: over a limit. Skip: more than 30% over a limit.
        Forecast from Open-Meteo{forecast.fetchedAt ? `, updated ${new Date(forecast.fetchedAt).toLocaleString()}` : ''}.
        {forecast.stale && ' Could not refresh just now, showing the last saved forecast.'} Ocean
        current comes from a coarse global model, so treat it as a rough guide. Water temperature is at the surface and can be cooler at depth. Air temperature is the range over the same hours. Underwater visibility is not forecast;
        a note appears when more than {forecast.recentRainThresholdMm ?? 25} mm of rain fell in the 3 days before, which can cloud the water near the coast.
        Best time: the longest stretch of dive hours with the day's best conditions and no thunderstorms, preferring one that includes high or low tide.
        Tide times come from a global ocean model's hourly sea level, so expect them to be off by up to half an hour. Slack water is usually near high and low tide but can lag it at some sites.
        Spring tides (around new and full moon) bring stronger currents; neap tides (around the quarters) bring weaker ones. Times are local to the site.
      </p>
    </>
  );
}
