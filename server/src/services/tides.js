// High and low tides from Open-Meteo's hourly sea level height.
//
// The forecast only has one value per hour, so each turning point is refined
// by fitting a parabola through the three hours around it. That puts the tide
// times within roughly a quarter of an hour, which is good enough to plan
// around. Slack water usually comes close to (but not exactly at) high and low
// tide, and can lag it by up to an hour or so at some sites.

/** 'YYYY-MM-DDTHH:MM' (local, no offset) shifted by `minutes`. */
export function addMinutes(localIso, minutes) {
  const d = new Date(`${localIso.slice(0, 16)}:00Z`);
  d.setUTCMinutes(d.getUTCMinutes() + Math.round(minutes));
  return d.toISOString().slice(0, 16);
}

/** Minutes between two local ISO times (b - a). */
export function minutesBetween(a, b) {
  return (Date.parse(`${b.slice(0, 16)}:00Z`) - Date.parse(`${a.slice(0, 16)}:00Z`)) / 60000;
}

/**
 * Find high and low tides in an hourly series.
 * @param hours rows with { time, seaLevelM }, sorted by time
 * @returns [{ time, type: 'high' | 'low', heightM }]
 */
export function findTides(hours) {
  const series = hours.filter((h) => h.seaLevelM != null);
  const tides = [];
  for (let i = 1; i < series.length - 1; i++) {
    const [a, b, c] = [series[i - 1].seaLevelM, series[i].seaLevelM, series[i + 1].seaLevelM];
    // Skip gaps in the series (rows must be one hour apart).
    if (minutesBetween(series[i - 1].time, series[i].time) !== 60) continue;
    if (minutesBetween(series[i].time, series[i + 1].time) !== 60) continue;

    const isHigh = b > a && b >= c;
    const isLow = b < a && b <= c;
    if (!isHigh && !isLow) continue;

    const curve = a - 2 * b + c;
    const offset = curve === 0 ? 0 : (0.5 * (a - c)) / curve; // in hours, between -0.5 and 0.5
    const height = b - 0.25 * (a - c) * offset;
    tides.push({
      time: addMinutes(series[i].time, offset * 60),
      type: isHigh ? 'high' : 'low',
      heightM: Math.round(height * 100) / 100,
    });
  }
  return tides;
}
