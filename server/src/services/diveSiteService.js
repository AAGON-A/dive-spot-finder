import { config } from '../config.js';

// Small local fallback dataset so the app works end-to-end before you
// wire up a real dive-site API key. Replace/extend freely.
const MOCK_SITES = [
  {
    id: 'blue-hole-dahab',
    name: 'Blue Hole',
    location: 'Dahab, Egypt',
    lat: 28.5806,
    lng: 34.5372,
    maxDepthM: 130,
    description: 'Famous sinkhole reef dive, known for "The Arch" swim-through.',
    features: ['reef', 'sinkhole'],
  },
  {
    id: 'ssrmp-thistlegorm',
    name: 'SS Thistlegorm',
    location: 'Red Sea, Egypt',
    lat: 27.8167,
    lng: 33.9167,
    maxDepthM: 30,
    description: 'WWII wreck carrying motorcycles, trucks, and railway cars.',
    features: ['wreck'],
  },
  {
    id: 'point-lobos',
    name: 'Point Lobos',
    location: 'Monterey, California, USA',
    lat: 36.5155,
    lng: -121.9403,
    maxDepthM: 25,
    description: 'Protected kelp forest dive, generally calm conditions.',
    features: ['kelp-forest', 'shore-dive'],
  },
];

/**
 * Fetch dive sites, optionally filtered by a text query.
 * TODO: swap this for a real call to thediveapi.com (or another provider)
 * once DIVE_SITE_API_KEY is set. Keeping the mock fallback lets the rest
 * of the app be built and tested without a key.
 */
export async function searchDiveSites({ query } = {}) {
  if (!config.diveSiteApiKey) {
    const q = (query || '').toLowerCase();
    return MOCK_SITES.filter(
      (site) =>
        !q ||
        site.name.toLowerCase().includes(q) ||
        site.location.toLowerCase().includes(q)
    );
  }

  // Example shape for a real integration (adjust to the actual API docs):
  //
  // const res = await fetch(
  //   `https://api.thediveapi.com/sites?query=${encodeURIComponent(query || '')}`,
  //   { headers: { Authorization: `Bearer ${config.diveSiteApiKey}` } }
  // );
  // if (!res.ok) throw new Error(`Dive site API error: ${res.status}`);
  // return res.json();

  throw new Error('Real dive site API integration not implemented yet.');
}

export async function getDiveSiteById(id) {
  if (!config.diveSiteApiKey) {
    return MOCK_SITES.find((site) => site.id === id) || null;
  }
  throw new Error('Real dive site API integration not implemented yet.');
}
