import RatingBadge from './RatingBadge';

const fmt = (v, unit) => (v == null ? '—' : `${v} ${unit}`);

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
      {days.some((d) => d.reasons.length) && (
        <ul className="reasons">
          {days.filter((d) => d.reasons.length).map((d) => (
            <li key={d.date}><strong>{dayLabel(d.date)}:</strong> {d.reasons.join('; ')}</li>
          ))}
        </ul>
      )}
      <p className="note">
        Worst values between 07:00 and 16:00 local time. This site's limits: waves {limits.waveM} m,
        current {limits.currentKn} kn, wind {limits.windKn} kn. Easy: everything under 75% of the limits. Moderate: something at 75–100%. Challenging: over a limit. Skip: more than 30% over a limit.
        Forecast from Open-Meteo{forecast.fetchedAt ? `, updated ${new Date(forecast.fetchedAt).toLocaleString()}` : ''}.
        {forecast.stale && ' Could not refresh just now, showing the last saved forecast.'} Ocean
        current comes from a coarse global model, so treat it as a rough guide. Water temperature is at the surface and can be cooler at depth. Air temperature is the range over the same hours. Underwater visibility is not forecast.
      </p>
    </>
  );
}
