import { useEffect } from 'react';
import { MapContainer, TileLayer, LayersControl, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

import { RATINGS, ratingInfo } from '../ratings';

// Default view: Coiba National Park.
const DEFAULT_CENTER = [7.6, -81.75];
const DEFAULT_ZOOM = 9;

/** Fits the map to all sites when the list changes, and pans to the selected one. */
function ViewController({ sites, selected }) {
  const map = useMap();
  const key = sites.map((s) => `${s.id}:${s.lat},${s.lng}`).join('|');

  useEffect(() => {
    if (!sites.length) return;
    map.fitBounds(sites.map((s) => [s.lat, s.lng]), { padding: [30, 30], maxZoom: 11 });
    // Only refit when the set of sites or their positions change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);

  useEffect(() => {
    if (selected) map.panTo([selected.lat, selected.lng]);
  }, [selected, map]);

  return null;
}

export default function SiteMap({ sites, selectedId, onSelect }) {
  const selected = sites.find((s) => s.id === selectedId) || null;

  return (
    <div className="site-map">
      <MapContainer center={DEFAULT_CENTER} zoom={DEFAULT_ZOOM} scrollWheelZoom className="site-map__leaflet">
        <LayersControl position="topright">
          <LayersControl.BaseLayer checked name="Satellite">
            <TileLayer
              attribution="Tiles &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              maxZoom={18}
              crossOrigin=""
            />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="Map">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              maxZoom={19}
              crossOrigin=""
            />
          </LayersControl.BaseLayer>
        </LayersControl>

        {sites.map((site) => {
          const rating = ratingInfo(site.today?.rating);
          const isSelected = site.id === selectedId;
          return (
            <CircleMarker
              key={site.id}
              center={[site.lat, site.lng]}
              radius={isSelected ? 11 : 8}
              pathOptions={{
                color: isSelected ? '#ffffff' : '#061620',
                weight: isSelected ? 3 : 1.5,
                fillColor: rating.color,
                fillOpacity: 0.95,
              }}
              eventHandlers={{ click: () => onSelect(site.id) }}
            >
              <Tooltip direction="top" offset={[0, -8]}>
                <strong>{site.name}</strong> · {rating.label}
                {site.coordsApprox ? ' · approx. position' : ''}
              </Tooltip>
            </CircleMarker>
          );
        })}

        <ViewController sites={sites} selected={selected} />
      </MapContainer>

      <div className="site-map__legend">
        {RATINGS.map((r) => (
          <span key={r.key}><i style={{ background: r.color }} /> {r.label}</span>
        ))}
        <span className="site-map__legend-note">Today's rating</span>
      </div>
    </div>
  );
}
