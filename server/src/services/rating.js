// Daily dive rating for a site: Easy / Moderate / Challenging dive, or Skip.
//
// Each site has limits for waves, current and wind. A site can set its own;
// otherwise defaults come from its level. A value above the limit makes the
// day Challenging, and one far above it (SKIP_SHARE) means Skip. A value above
// MODERATE_SHARE of the limit makes it Moderate; otherwise it's Easy.
// Only daytime dive hours count, and we use the worst value in that window.
// Thunderstorms during dive hours make a day at least Moderate.
//
// Each day also gets a best dive window: the longest run of dive hours with
// the best conditions of the day, preferring one that includes a tide turn
// (slack water is usually close to high and low tide).

import { findTides, minutesBetween } from './tides.js';
import { moonPhase } from './moon.js';

export const DEFAULT_LIMITS = {
  beginner: { waveM: 1.0, currentKn: 0.8, windKn: 15 },
  intermediate: { waveM: 1.5, currentKn: 1.2, windKn: 18 },
  advanced: { waveM: 2.0, currentKn: 2.0, windKn: 22 },
};

export const MODERATE_SHARE = 0.75; // above 75% of a limit: Moderate
export const SKIP_SHARE = 1.3; // above 130% of a limit: Skip
export const DIVE_HOURS = { from: 7, to: 16 }; // local time, inclusive
// Rain over the 3 days before a dive that may cloud the water near the coast.
// A rough rule of thumb, not a measured threshold.
export const RECENT_RAIN_MM = 25;
const RECENT_RAIN_DAYS = 3;
const SLACK_MARGIN_MIN = 30; // a tide turn this close to the window counts as inside it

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

/** Thunderstorm WMO weather codes (95, 96, 99). */
export const isStorm = (h) => h.weatherCode != null && h.weatherCode >= 95;

function hourRating(h, limits) {
  let rating = 'easy';
  let score = 0;
  for (const [key, limit] of [['waveM', limits.waveM], ['currentKn', limits.currentKn], ['windKn', limits.windKn]]) {
    if (h[key] == null || limit == null) continue;
    const ratio = h[key] / limit;
    score = Math.max(score, ratio);
    const status = ratio > SKIP_SHARE ? 'skip' : ratio > 1 ? 'challenging' : ratio > MODERATE_SHARE ? 'moderate' : 'easy';
    if (RANK[status] > RANK[rating]) rating = status;
  }
  return { rating, score };
}

const hourOf = (h) => Number(h.time.slice(11, 13));

/**
 * Best stretch of the day to dive. Returns null when no dive hour is usable
 * (all Skip or thunderstorms).
 */
export function bestWindow(daytime, limits, tides) {
  const rated = daytime.map((h) => ({ h, ...hourRating(h, limits), storm: isStorm(h) }));
  const usable = rated.filter((r) => !r.storm && r.rating !== 'skip');
  if (!usable.length) return null;
  const best = usable.reduce((b, r) => (RANK[r.rating] < RANK[b] ? r.rating : b), 'skip');

  // Runs of consecutive hours at the best rating.
  const runs = [];
  let run = [];
  for (const r of rated) {
    const ok = !r.storm && r.rating === best;
    const follows = run.length && minutesBetween(run[run.length - 1].h.time, r.h.time) === 60;
    if (ok && (follows || !run.length)) run.push(r);
    else {
      if (run.length) runs.push(run);
      run = ok ? [r] : [];
    }
  }
  if (run.length) runs.push(run);

  const describe = (rn) => {
    const from = rn[0].h.time.slice(0, 16);
    const to = rn[rn.length - 1].h.time.slice(0, 16);
    const turn = tides.find(
      (t) => minutesBetween(from, t.time) >= -SLACK_MARGIN_MIN && minutesBetween(to, t.time) <= SLACK_MARGIN_MIN
    );
    const avg = rn.reduce((a, r) => a + r.score, 0) / rn.length;
    return { from: from.slice(11), to: to.slice(11), hours: rn.length, rating: best, tideTurn: turn || null, avg };
  };
  const options = runs.map(describe);
  options.sort(
    (a, b) => Number(Boolean(b.tideTurn)) - Number(Boolean(a.tideTurn)) || b.hours - a.hours || a.avg - b.avg
  );
  const { avg, ...chosen } = options[0];
  return chosen;
}

function sumOf(hours, key) {
  const values = hours.map((h) => h[key]).filter((v) => v != null);
  return values.length ? values.reduce((a, b) => a + b, 0) : null;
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
export function rateDay(site, date, hours, { tides = [], dayInfo = {}, recentRainMm = null } = {}) {
  const daytime = hours.filter((h) => hourOf(h) >= DIVE_HOURS.from && hourOf(h) <= DIVE_HOURS.to);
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
  const storm = window.some(isStorm);
  const reasons = checks.filter((c) => c.reason).map((c) => c.reason);
  if (storm) {
    reasons.push('Thunderstorms possible during dive hours');
    if (RANK[rating] < RANK.moderate) rating = 'moderate';
  }
  if (window.every((h) => h.waveM == null && h.currentKn == null && h.windKn == null)) {
    rating = 'unknown';
  }

  const dayTides = tides.filter((t) => t.time.slice(0, 10) === date);
  const notes = [];
  if (recentRainMm != null && recentRainMm >= RECENT_RAIN_MM) {
    notes.push(`${round(recentRainMm)} mm of rain in the ${RECENT_RAIN_DAYS} days before: visibility near the coast may be reduced`);
  }

  return {
    date,
    rating,
    reasons,
    notes,
    waveM: round(worst.waveM),
    swellM: round(maxOf(window, 'swellM')),
    swellPeriodS: round(avgOf(window, 'swellPeriodS')),
    currentKn: round(worst.currentKn),
    windKn: round(worst.windKn),
    gustKn: round(worst.gustKn),
    waterTempC: round(avgOf(window, 'waterTempC')),
    airTempMinC: round(minOf(window, 'airTempC')),
    airTempMaxC: round(maxOf(window, 'airTempC')),
    rainMm: round(sumOf(window, 'precipMm')),
    rainChancePct: maxOf(window, 'precipProbPct'),
    cloudPct: avgOf(window, 'cloudPct') == null ? null : Math.round(avgOf(window, 'cloudPct')),
    storm,
    recentRainMm: round(recentRainMm),
    tides: dayTides,
    bestWindow: rating === 'unknown' ? null : bestWindow(daytime.length ? daytime : hours, limits, tides),
    sunrise: dayInfo.sunrise ?? null,
    sunset: dayInfo.sunset ?? null,
    moon: moonPhase(date),
  };
}

/** Rain over the RECENT_RAIN_DAYS days before `date`, or null without data for all of them. */
function rainBefore(date, dailyByDate) {
  let total = 0;
  for (let i = 1; i <= RECENT_RAIN_DAYS; i++) {
    const d = new Date(`${date}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - i);
    const precip = dailyByDate.get(d.toISOString().slice(0, 10))?.precipMm;
    if (precip == null) return null;
    total += precip;
  }
  return total;
}

/**
 * Group hourly rows by local date and rate each day.
 * `daily` rows ({ date, sunrise, sunset, precipMm }) can include past days,
 * which are used for the recent-rain note.
 */
export function rateDays(site, hours, daily = []) {
  const dailyByDate = new Map(daily.map((d) => [d.date, d]));
  const tides = findTides(hours);
  const byDate = new Map();
  for (const h of hours) {
    const date = h.time.slice(0, 10);
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date).push(h);
  }
  return [...byDate.entries()].map(([date, dayHours]) =>
    rateDay(site, date, dayHours, {
      tides,
      dayInfo: dailyByDate.get(date),
      recentRainMm: rainBefore(date, dailyByDate),
    })
  );
}
