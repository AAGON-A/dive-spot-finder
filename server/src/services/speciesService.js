import fetch from 'node-fetch';

/**
 * Look up species occurrence records near a coordinate using OBIS
 * (Ocean Biodiversity Information System). Free, no API key required.
 * Docs: https://api.obis.org/
 */
export async function getNearbySpecies({ lat, lng, radiusDeg = 0.5 }) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error('lat and lng are required');
  }

  // OBIS doesn't do simple radius search directly on /occurrence, so we
  // build a small bounding-box WKT polygon around the point.
  const d = Number(radiusDeg);
  const minLng = lng - d;
  const maxLng = lng + d;
  const minLat = lat - d;
  const maxLat = lat + d;
  const wkt = `POLYGON((${minLng} ${minLat}, ${maxLng} ${minLat}, ${maxLng} ${maxLat}, ${minLng} ${maxLat}, ${minLng} ${minLat}))`;

  const url = `https://api.obis.org/v3/occurrence?geometry=${encodeURIComponent(wkt)}&size=50`;
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`OBIS API error: ${res.status}`);
  }

  const data = await res.json();

  // Reduce to a de-duplicated list of species names/common info.
  const seen = new Map();
  for (const record of data.results || []) {
    const key = record.scientificName;
    if (key && !seen.has(key)) {
      seen.set(key, {
        scientificName: record.scientificName,
        commonName: record.vernacularName || null,
        class: record.class || null,
      });
    }
  }

  return Array.from(seen.values());
}
