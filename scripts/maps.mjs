// Generátor SVG map působnosti ze skutečných hranic (nic se nekreslí ručně):
//   - okresy: public/okresy-brno.geojson (stejná data jako interaktivní mapa)
//   - obrys ČR: Natural Earth 1:50m (public domain), npm balíček world-atlas
//   - obrys Jihomoravského kraje: Natural Earth 1:10m admin-1 v5.1.2 (public domain),
//     vyříznutý do scripts/map-sources/jihomoravsky-kraj.geojson
//
//   node scripts/maps.mjs  ->  src/assets/images/maps/okresy-<varianta>.svg
import { readFileSync, writeFileSync, mkdirSync } from 'fs'
import { createRequire } from 'module'
import { feature } from 'topojson-client'

const require = createRequire(import.meta.url)
const world = require('world-atlas/countries-50m.json')
const okresy = JSON.parse(readFileSync('public/okresy-brno.geojson', 'utf8'))

// frame: 'cz' = celá ČR, 'vychod' = pravá polovina ČR (výřez od 15,3° v. d.), 'jmk' = Jihomoravský kraj
const BRNO = ['Brno-město', 'Brno-venkov', 'Vyškov', 'Břeclav', 'Blansko']
export const VARIANTS = {
  'brno':    { frame: 'cz', names: BRNO },
  'vyskov':  { frame: 'cz', names: ['Vyškov'] },
  'blansko': { frame: 'cz', names: ['Blansko'] },
  'breclav': { frame: 'cz', names: ['Břeclav'] },
}

const STYLE = {
  green: '#16a34a',
  country: { fill: '#9ca3af', fillOpacity: 0.18, stroke: '#9ca3af', width: 1.5 },
  district: { fillOpacity: 0.85, stroke: '#ffffff', width: 0.8 },
}

// Projekce: jednoduchá válcová s korekcí cos(φ) pro střed ČR – na území státu bez viditelného zkreslení
const czechia = feature(world, world.objects.countries).features.find(f => f.id === '203')
const jmk = JSON.parse(readFileSync('scripts/map-sources/jihomoravsky-kraj.geojson', 'utf8')).features[0]
const FRAMES = { cz: czechia.geometry, vychod: czechia.geometry, jmk: jmk.geometry }
const EAST_LON = 15.3
const LAT0 = 49.8 * Math.PI / 180
const project = ([lon, lat]) => [lon * Math.cos(LAT0), -lat]
const rings = geom => geom.type === 'Polygon' ? geom.coordinates : geom.coordinates.flat()

// Zjednodušení Douglas–Peucker (tolerance v px výsledného SVG), ať soubory nejsou zbytečně velké
function simplify(pts, tol = 0.35) {
  if (pts.length < 3) return pts
  const [a, b] = [pts[0], pts.at(-1)]
  let max = 0, idx = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], dx = b[0] - a[0], dy = b[1] - a[1]
    const d = Math.abs(dy * x - dx * y + b[0] * a[1] - b[1] * a[0]) / (Math.hypot(dx, dy) || 1)
    if (d > max) { max = d; idx = i }
  }
  if (max <= tol) return [a, b]
  return [...simplify(pts.slice(0, idx + 1), tol).slice(0, -1), ...simplify(pts.slice(idx), tol)]
}
// Uzavřený prstenec (první bod = poslední) se zjednodušuje po polovinách, jinak by DP neměl úsečku
const simplifyRing = pts => {
  const mid = Math.floor(pts.length / 2)
  return [...simplify(pts.slice(0, mid + 1)).slice(0, -1), ...simplify(pts.slice(mid))]
}

const W = 400, PAD = 4
function render(frame, names) {
  const districts = names.map(n => {
    const f = okresy.features.find(f => f.properties.name === n)
    if (!f) throw new Error(`Okres "${n}" není v okresy-brno.geojson`)
    return f
  })
  // Rozměry podle obrysu (u kraje i podle okresů, ať se nic neořízne)
  // u 'vychod' se počítají jen body východně od EAST_LON – zbytek ČR ořízne viewBox
  const pts = [FRAMES[frame], ...(frame === 'jmk' ? districts.map(d => d.geometry) : [])]
    .flatMap(g => rings(g).flat()).filter(([lon]) => frame !== 'vychod' || lon >= EAST_LON).map(project)
  const minX = Math.min(...pts.map(p => p[0])), maxX = Math.max(...pts.map(p => p[0]))
  const minY = Math.min(...pts.map(p => p[1])), maxY = Math.max(...pts.map(p => p[1]))
  const k = (W - 2 * PAD) / (maxX - minX)
  const H = Math.round((maxY - minY) * k + 2 * PAD)
  const toSvg = p => { const [x, y] = project(p); return [(x - minX) * k + PAD, (y - minY) * k + PAD] }
  const pathD = geom => rings(geom).map(ring =>
    'M' + simplifyRing(ring.map(toSvg)).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z').join('')

  const label = { cz: 'Česká republika', vychod: 'Východ České republiky', jmk: 'Jihomoravský kraj' }[frame]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label} – okresy: ${names.join(', ')}">
  <!-- Generováno scripts/maps.mjs. Obrys: Natural Earth (public domain), okresy: public/okresy-brno.geojson -->
  <path d="${pathD(FRAMES[frame])}" fill="${STYLE.country.fill}" fill-opacity="${STYLE.country.fillOpacity}" stroke="${STYLE.country.stroke}" stroke-width="${STYLE.country.width}" stroke-linejoin="round" />
  <g fill="${STYLE.green}" fill-opacity="${STYLE.district.fillOpacity}" stroke="${STYLE.district.stroke}" stroke-width="${STYLE.district.width}" stroke-linejoin="round">
${districts.map(d => `  <path d="${pathD(d.geometry)}"><title>${d.properties.name}</title></path>`).join('\n')}
  </g>
</svg>
`
}

mkdirSync('src/assets/images/maps', { recursive: true })
for (const [id, { frame, names }] of Object.entries(VARIANTS)) {
  const svg = render(frame, names)
  writeFileSync(`src/assets/images/maps/okresy-${id}.svg`, svg)
  console.log(`okresy-${id}.svg  ${frame}  ${(svg.length / 1024).toFixed(1)} kB`)
}
