// Moon phase for a date, worked out from the average length of a lunar month.
// Accurate to within about a day, which is all a dive plan needs. Around new
// and full moon tides are bigger (spring tides), so currents tend to be
// stronger; around the quarters they are smaller (neap tides).

const SYNODIC_DAYS = 29.530588853;
const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14); // 6 Jan 2000, 18:14 UTC

const PHASES = [
  { upTo: 1.0, name: 'New moon', icon: '🌑' },
  { upTo: 6.4, name: 'Waxing crescent', icon: '🌒' },
  { upTo: 8.4, name: 'First quarter', icon: '🌓' },
  { upTo: 13.8, name: 'Waxing gibbous', icon: '🌔' },
  { upTo: 15.8, name: 'Full moon', icon: '🌕' },
  { upTo: 21.1, name: 'Waning gibbous', icon: '🌖' },
  { upTo: 23.1, name: 'Last quarter', icon: '🌗' },
  { upTo: 28.5, name: 'Waning crescent', icon: '🌘' },
  { upTo: Infinity, name: 'New moon', icon: '🌑' },
];

/**
 * @param date 'YYYY-MM-DD' (taken at midday UTC)
 * @returns { name, icon, illumination (0-100), ageDays, tides: 'spring' | 'neap' | null }
 */
export function moonPhase(date) {
  const t = Date.parse(`${date}T12:00:00Z`);
  const age = ((((t - KNOWN_NEW_MOON) / 86400000) % SYNODIC_DAYS) + SYNODIC_DAYS) % SYNODIC_DAYS;
  const phase = PHASES.find((p) => age < p.upTo);
  const illumination = Math.round(((1 - Math.cos((2 * Math.PI * age) / SYNODIC_DAYS)) / 2) * 100);

  // Days from the nearest new or full moon, and from the nearest quarter.
  const half = SYNODIC_DAYS / 2;
  const fromSyzygy = Math.min(age % half, half - (age % half));
  let tides = null;
  if (fromSyzygy <= 2) tides = 'spring';
  else if (fromSyzygy >= half / 2 - 2) tides = 'neap';

  return { name: phase.name, icon: phase.icon, illumination, ageDays: Math.round(age * 10) / 10, tides };
}
