import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

export function initMap() {
  const mapElement = document.getElementById('map');
  if (!mapElement) return;

  // Initialize map centered on Brno area with different zoom for mobile
  const isMobile = window.innerWidth < 768;
  const center = isMobile ? [49.2, 16.6] : [49.4, 17.2];
  // zoomSnap 0.25: fitBounds může přiblížit i mezi celé úrovně, aby oblast vyplnila mapu
  const map = L.map('map', { zoomSnap: 0.25 }).setView(center, 8);

  // Add OpenStreetMap tiles
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);

  // Declare geojsonLayer in outer scope
  let geojsonLayer;

  // Regionální web zvýrazní svůj okres (data-focus="Vyškov"), hlavní web ukáže všechny stejně
  const focus = mapElement.dataset.focus;

  // Style function for districts
  function style(feature) {
    if (focus) {
      const active = feature.properties.name === focus;
      return {
        fillColor: '#16a34a',
        weight: active ? 3 : 1.5,
        opacity: active ? 1 : 0.6,
        color: '#15803d',
        fillOpacity: active ? 0.25 : 0
      };
    }
    return {
      fillColor: 'transparent',
      weight: 3,
      opacity: 1,
      color: '#15803d',
      fillOpacity: 0
    };
  }

  // Highlight feature on hover
  function highlightFeature(e) {
    const layer = e.target;
    layer.setStyle({
      weight: 4,
      color: '#16a34a',
      fillOpacity: 0
    });
    layer.bringToFront();
  }

  // Reset highlight
  function resetHighlight(e) {
    geojsonLayer.resetStyle(e.target);
  }

  // Add popup on click
  function onEachFeature(feature, layer) {
    layer.on({
      mouseover: highlightFeature,
      mouseout: resetHighlight
    });

    if (feature.properties.name) {
      layer.bindPopup('<b>' + feature.properties.name + '</b><br>' +
        (feature.properties.covered ? 'Poskytujeme služby' : 'Neposkytujeme služby'));
    }
  }

  // Load GeoJSON data
  async function loadGeoJSON() {
    // import.meta.env.BASE_URL is set by Vite - works both in dev (/Projects_Vraky/) and production
    const url = `${import.meta.env.BASE_URL}okresy-brno.geojson?v=${Date.now()}`;
    
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      return data;
    } catch (e) {
      console.error('Chyba při načítání GeoJSON:', url, e);
      throw e;
    }
  }

  loadGeoJSON()
    .then(data => {
      geojsonLayer = L.geoJSON(data, { style, onEachFeature }).addTo(map);
      // Regionální web přiblíží svůj okres, hlavní web celou oblast působnosti (všech pět okresů)
      const target = focus
        ? geojsonLayer.getLayers().find(l => l.feature.properties.name === focus)
        : geojsonLayer;
      if (target) map.fitBounds(target.getBounds(), { padding: [20, 20] });
    })
    .catch(err => console.error('Error loading GeoJSON:', err));
}
