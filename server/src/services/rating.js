// Daily dive rating for a site: Easy / Moderate / Challenging dive, or Skip.
//
// Each site has limits for waves, current and wind. A site can set its own;
// otherwise defaults come from its level. A value above the limit makes the
// day Challenging, and one far above it (SKIP_SHARE) means Skip. A value above
// MODERATE_SHARE of the limit makes it Moderate; otherwise it's Easy.
// Only daytime dive hours count, and we use the worst value in that window.

export const DEFAULT_LIMITS = {
  beginner: { waveM: 1.0, currentKn: 0.8, windKn: 15 },
  intermediate: { waveM: 1.5, currentKn: 1.2, windKn: 18 },
  advanced: { waveM: 2.0, currentKn: 2.0, windKn: 22 },
};

export const MODERATE_SHARE = 0.75; // above 75% of a limit: Moderate
export const SKIP_SHARE = 1.3; // above 130% of a limit: Skip
export const DIVE_HOURS = { from: 7, to: 16 }; // local time, inclusive

export const RATINGS = ['easy', 'moderate', 'challenging', 'skip'];
const RANK = Object.fromEntries(RATINGS.map((r, i) => [r, i]));

export function limitsFor(site) {
  const base = DEFAULT_LIMITS[site.level] || DEFAULT_LIMITS.intermediate;
  return {
    waveM: site.maxWaveM ?? base.waveM,
    currentKn: site.maxCurrentKn ?? base.currentKn,
    windKn: site.maxWindKn ?? base.windKn,
  };
}

function check(label, value, limit, unit) {
  if (value == null || limit == null) return { status: 'easy', reason: null };
  const shown = `${label} ${round(value)} ${unit} (limit ${limit} ${unit})`;
  if (value > limit * SKIP_SHARE) return { status: 'skip', reason: shown };
  if (value > limit) return { status: 'challenging', reason: shown };
  if (value > limit * MODERATE_SHARE) return { status: 'moderate', reason: shown };
  return { status: 'easy', reason: null };
}

function maxOf(hours, key) {
  const values = hours.map((h) => h[key]).filter((v) => v != null);
  return values.length ? Math.max(...values) : null;
}

function minOf(hours, key) {
  const values = hours.map((h) => h[key]).filter((v) => v != null);
  return values.length ? Math.min(...values) : null;
}

function avgOf(hours, key) {
  const values = hours.map((h) => h[key]).filter((v) => v != null);
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

const round = (v) => (v == null ? null : Math.round(v * 10) / 10);

/**
 * Rate one day. `hours` are that day's forecast hours (local time).
 */
export function rateDay(site, date, hours) {
  const daytime = hours.filter((h) => {
    const hour = Number(h.time.slice(11, 13));
    return hour >= DIVE_HOURS.from && hour <= DIVE_HOURS.to;
  });
  const window = daytime.length ? daytime : hours;
  const limits = limitsFor(site);

  const worst = {
    waveM: maxOf(window, 'waveM'),
    currentKn: maxOf(window, 'currentKn'),
    windKn: maxOf(window, 'windKn'),
    gustKn: maxOf(window, 'gustKn'),
  };

  const checks = [
    check('Waves', worst.waveM, limits.waveM, 'm'),
    check('Current', worst.currentKn, limits.currentKn, 'kn'),
    check('Wind', worst.windKn, limits.windKn, 'kn'),
  ];

  let rating = 'easy';
  for (const c of checks) if (RANK[c.status] > RANK[rating]) rating = c.status;
  if (window.every((h) => h.waveM == null && h.currentKn == null && h.windKn == null)) {
    rating = 'unknown';
  }

  return {
    date,
    rating,
    reasons: checks.filter((c) => c.reason).map((c) => c.reason),
    waveM: round(worst.waveM),
    swellM: round(maxOf(window, 'swellM')),
    swellPeriodS: round(avgOf(window, 'swellPeriodS')),
    currentKn: round(worst.currentKn),
    windKn: round(worst.windKn),
    gustKn: round(worst.gustKn),
    waterTempC: round(avgOf(window, 'waterTempC')),
    airTempMinC: round(minOf(window, 'airTempC')),
    airTempMaxC: round(maxOf(window, 'airTempC')),
  };
}

/** Group hourly rows by local date and rate each day. */
export function rateDays(site, hours) {
  const byDate = new Map();
  for (const h of hours) {
    const date = h.time.slice(0, 10);
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date).push(h);
  }
  return [...byDate.entries()].map(([date, dayHours]) => rateDay(site, date, dayHours));
}
