// Leaflet map of the events that are currently visible in a filterable list (start page and /map.html).
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { SITE } from './site';

const BLUE = '#3f59ff';
/** distance rings around the centre: the two radius filters plus the 50 km listing radius */
const RINGS = [10, 20, 50];

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** point on a ring to the north-east of the centre, where its label sits (fewer races there than on the Bergstraße) */
const labelPoint = (km: number): L.LatLngExpression => {
  const [lat, lon] = SITE.center;
  const d = (km / 111.2) * Math.SQRT1_2;
  return [lat + d, lon + d / Math.cos((lat * Math.PI) / 180)];
};

/** polygon approximating a ring, used as the hole of the outside tint */
const ringPoints = (km: number, n = 120): L.LatLngExpression[] => {
  const [lat, lon] = SITE.center;
  const k = Math.cos((lat * Math.PI) / 180);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI;
    return [lat + (km / 111.2) * Math.cos(a), lon + (km / (111.2 * k)) * Math.sin(a)] as L.LatLngExpression;
  });
};
const WORLD: L.LatLngExpression[] = [[85, -180], [85, 180], [-85, 180], [-85, -180]];

export function createEventMap(mapEl: HTMLElement, list: HTMLElement) {
  let map: L.Map | undefined;
  let layer: L.FeatureGroup | undefined;
  let rings: L.LayerGroup | undefined;

  /** active radius filter from the URL (?r=10), or undefined */
  const activeRadius = () => {
    const r = Number(new URLSearchParams(location.search).get('r'));
    return RINGS.includes(r) ? r : undefined;
  };

  const drawRings = () => {
    if (!rings) return;
    rings.clearLayers();
    const active = activeRadius(); // the ring of an active radius filter is drawn solid
    // light tint outside the active radius, or outside the 50 km listing radius
    L.polygon([WORLD, ringPoints(active ?? RINGS[RINGS.length - 1])], {
      stroke: false, fillColor: '#1b2140', fillOpacity: 0.12, interactive: false,
    }).addTo(rings);
    for (const km of RINGS) {
      const on = km === active;
      L.circle(SITE.center, {
        radius: km * 1000, fill: false, interactive: false,
        color: BLUE, weight: on ? 2.5 : 1.5, opacity: on ? 0.9 : 0.55, dashArray: on ? undefined : '5 6',
      }).addTo(rings);
      L.marker(labelPoint(km), {
        interactive: false, keyboard: false,
        icon: L.divIcon({ className: 'ring-label', html: `<span>${km} km</span>`, iconSize: [0, 0] }),
      }).addTo(rings);
    }
  };

  const draw = () => {
    if (!map || !layer) return;
    drawRings();
    layer.clearLayers();
    for (const el of list.querySelectorAll<HTMLElement>('[data-tags]:not([hidden])')) {
      const { lat, lon, name, href, day } = el.dataset;
      if (!lat || !lon) continue;
      L.circleMarker([Number(lat), Number(lon)], { radius: 8, color: '#fff', weight: 2, fillColor: BLUE, fillOpacity: 0.95 })
        .bindPopup(`<strong><a href="${esc(href!)}">${esc(name!)}</a></strong><br>${esc(day!)}`)
        .addTo(layer);
    }
    if (layer.getLayers().length) map.fitBounds(layer.getBounds(), { padding: [24, 24], maxZoom: 12 });
  };

  /** create the map on first use (it needs a visible container), then redraw */
  const show = () => {
    if (!map) {
      map = L.map(mapEl, { scrollWheelZoom: false }).setView(SITE.center, 10);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      rings = L.layerGroup().addTo(map);
      layer = L.featureGroup().addTo(map);
    }
    map.invalidateSize();
    draw();
  };

  return { show, draw };
}
