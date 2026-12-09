// Leaflet map of the events that are currently visible in a filterable list (start page and /map.html).
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function createEventMap(mapEl: HTMLElement, list: HTMLElement) {
  let map: L.Map | undefined;
  let layer: L.FeatureGroup | undefined;

  const draw = () => {
    if (!map || !layer) return;
    layer.clearLayers();
    for (const el of list.querySelectorAll<HTMLElement>('[data-tags]:not([hidden])')) {
      const { lat, lon, name, href, day } = el.dataset;
      if (!lat || !lon) continue;
      L.circleMarker([Number(lat), Number(lon)], { radius: 8, color: '#fff', weight: 2, fillColor: '#3f59ff', fillOpacity: 0.95 })
        .bindPopup(`<strong><a href="${esc(href!)}">${esc(name!)}</a></strong><br>${esc(day!)}`)
        .addTo(layer);
    }
    if (layer.getLayers().length) map.fitBounds(layer.getBounds(), { padding: [24, 24], maxZoom: 12 });
  };

  /** create the map on first use (it needs a visible container), then redraw */
  const show = () => {
    if (!map) {
      map = L.map(mapEl, { scrollWheelZoom: false }).setView([49.3988, 8.6724], 10);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      layer = L.featureGroup().addTo(map);
    }
    map.invalidateSize();
    draw();
  };

  return { show, draw };
}
