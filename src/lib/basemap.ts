// Shared basemap for all Leaflet maps: the calm OpenFreeMap "Liberty" vector style, with OSM Standard raster
// tiles as fallback. MapLibre (~280 KB gzipped) is only loaded once a map scrolls into view, so pages whose map
// stays off-screen (or hidden behind the list/map toggle) do not pay for it.
import L from 'leaflet';

const LIBERTY = 'https://tiles.openfreemap.org/styles/liberty';
const LIBERTY_ATTR =
  '<a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const hasWebGL = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
};

/** style JSON, fetched once per page; rejects if OpenFreeMap is unreachable */
let styleRequest: Promise<object> | undefined;
const loadStyle = () =>
  (styleRequest ??= fetch(LIBERTY).then((r) => {
    if (!r.ok) throw new Error(`style ${r.status}`);
    return r.json();
  }));

async function addLiberty(map: L.Map) {
  try {
    if (!hasWebGL()) throw new Error('no WebGL');
    const [style, { maplibreGL }] = await Promise.all([
      loadStyle(),
      import('@maplibre/maplibre-gl-leaflet'),
      import('maplibre-gl/dist/maplibre-gl.css'),
    ]);
    maplibreGL({ style: style as never, attributionControl: false }).addTo(map);
    map.attributionControl.addAttribution(LIBERTY_ATTR);
  } catch {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: OSM_ATTR }).addTo(map);
  }
}

/** add the basemap to a map as soon as its container is (nearly) visible */
export function addBasemap(map: L.Map) {
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      void addLiberty(map);
    },
    { rootMargin: '300px' },
  );
  io.observe(map.getContainer());
}
