// Podklad pro ilustrovanou mapu působnosti (PNG 1600×1067, bez textu).
// Data (nic se nekreslí ručně):
//   - 5 okresů působnosti: public/okresy-brno.geojson (stejná data jako Leaflet mapa)
//   - okolní kraje ČR + regiony AT/SK: Natural Earth 10m admin-1 (public domain),
//     vyříznuté do scripts/map-sources/okoli-jmk.geojson
//
//   node scripts/map-podklad.mjs  ->  src/assets/images/services/mapa_podklad.png
import { readFileSync } from 'fs'
import sharp from 'sharp'

const W = 1600, H = 1067
const COLORS = { bg: '#2b2d31', context: '#3a3d42', contextStroke: '#55595f', green: '#22c55e', greenStroke: '#14532d' }
// Pořadí: Brno-venkov dřív než Brno-město, aby Brno-město mělo vlastní hranici uvnitř
const ORDER = ['Blansko', 'Vyškov', 'Břeclav', 'Brno-venkov', 'Brno-město']

const okresy = JSON.parse(readFileSync('public/okresy-brno.geojson', 'utf8')).features
const okoli = JSON.parse(readFileSync('scripts/map-sources/okoli-jmk.geojson', 'utf8')).features

const LAT0 = 49.2 * Math.PI / 180
const project = ([lon, lat]) => [lon * Math.cos(LAT0), -lat]
const rings = g => g.type === 'Polygon' ? g.coordinates : g.coordinates.flat()

// Výřez: 5 okresů + okraj, dorovnaný na poměr 3:2
const pts = okresy.flatMap(f => rings(f.geometry).flat()).map(project)
let [x0, x1] = [Math.min(...pts.map(p => p[0])), Math.max(...pts.map(p => p[0]))]
let [y0, y1] = [Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[1]))]
const MARGIN = 0.35
let w = (x1 - x0) * (1 + 2 * MARGIN), h = (y1 - y0) * (1 + 2 * MARGIN)
if (w / h < W / H) w = h * W / H; else h = w * H / W
const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
x0 = cx - w / 2; y0 = cy - h / 2
const k = W / w
const toPx = p => { const [x, y] = project(p); return [(x - x0) * k, (y - y0) * k] }
const d = g => rings(g).map(r => 'M' + r.map(toPx).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z').join('')

const context = okoli.map(f => `<path d="${d(f.geometry)}"/>`).join('')
const districts = ORDER.map(n => {
  const f = okresy.find(f => f.properties.name === n)
  if (!f) throw new Error(`Okres "${n}" chybí`)
  return `<path d="${d(f.geometry)}"/>`
}).join('')

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${COLORS.bg}"/>
  <g fill="${COLORS.context}" stroke="${COLORS.contextStroke}" stroke-width="2" stroke-linejoin="round">${context}</g>
  <g fill="${COLORS.green}" stroke="${COLORS.greenStroke}" stroke-width="3" stroke-linejoin="round">${districts}</g>
</svg>`

await sharp(Buffer.from(svg)).png().toFile('src/assets/images/services/mapa_podklad.png')
console.log('src/assets/images/services/mapa_podklad.png')
