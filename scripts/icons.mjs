// Generátor jednotné sady ikon. Zdroj: Tabler Icons (MIT), případně jiné sady
// z Iconify s licencí bez povinného uvedení autora (MIT / Apache-2.0 / CC0).
// Ikony se nekreslí ručně: stáhne se originální SVG a jen se mu sjednotí barva,
// tloušťka čáry a případně podkladový kruh. Stažené zdroje leží ve scripts/icon-sources/.
//
//   node scripts/icons.mjs   -> schválené ikony do src/assets/images/icons/svg/
//
// Výběr nové ikony: vyplň REVIEW (kandidáti) a skript vygeneruje i pracovní náhled
// public/icon-preview.html. Po schválení přesuň ikonu do APPROVED, vrať REVIEW = null
// a smaž public/icon-preview* (jinak by se dostal do buildu).
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'fs'

const TABLER = 'https://unpkg.com/@tabler/icons@3.31.0/icons/outline/'
const ICONIFY = 'https://api.iconify.design/'
const CACHE = 'scripts/icon-sources'
// Povolené sady z Iconify a jejich licence (ověřeno přes api.iconify.design/collections)
const LICENSES = { tabler: 'MIT', uix: 'MIT', iconoven: 'MIT', hugeicons: 'MIT', iconmind: 'MIT', mdi: 'Apache-2.0', 'material-symbols': 'Apache-2.0', pinhead: 'CC0-1.0' }

export const STYLE = {
  green: '#16a34a',   // Tailwind green-600 – nadpisy karet ve světlém režimu
  yellow: '#eab308',  // Tailwind yellow-500 – žlutá z loga, ztmavená kvůli čitelnosti ve světlém režimu
  stroke: 1.75,
  bgOpacity: 0.12,
}

// ---- Schválené ikony (výstup do src/assets/images/icons/svg/) ----------------
// name: výsledný soubor, tabler: zdrojová ikona, accent: indexy cest ve žluté
export const APPROVED = [
  { name: 'telefon', tabler: 'phone-call', accent: [1, 2], bg: true },   // 1. Zavolate
  { name: 'odtahovka', icon: 'iconoven:tow-truck', bg: true },              // 2. postaramese
  { name: 'protokol', tabler: 'clipboard-check', accent: [2], bg: true },  // 3. Hotovo
  { name: 'doklady', tabler: 'license', bg: true },                         // 4. Certifikat
  { name: 'odtah', icon: 'hugeicons:tow-truck', bg: true },                // 5. Odtah
  { name: 'vyplata', tabler: 'cash-banknote', drop: [0], bg: true,          // 6. Vyplata
    inset: { icon: 'currency-dollar', scale: 0.5, accent: true } },
  { name: 'ekologie', tabler: 'recycle', bg: true },                        // 7. Ekologicka
  { name: 'termin', tabler: 'calendar-time', accent: [1, 5], bg: true },   // 8. Flexibilita
  { name: 'komplet', tabler: 'list-check', accent: [0, 1, 2], bg: true },  // 9. Komplet
  { name: 'havarie', tabler: 'car-crash', accent: [2, 3, 4, 5], bg: true }, // 10. havarovaná auta
  { name: 'praxe', tabler: 'history', drop: [0], bg: true,                  // 11. Přes 10 let praxe
    inset: { icon: 'number-10-small', scale: 0.6, dx: -0.6, accent: true } },
  // Kontakty – malé ikony v řádku textu, bez kruhu
  { name: 'kontakt-telefon', tabler: 'phone' },
  { name: 'kontakt-email', tabler: 'mail' },
  { name: 'kontakt-adresa', tabler: 'map-pin' },
  // Stránka O nás (schváleno 2026-12-07)
  { name: 'varovani', tabler: 'alert-triangle', accent: [0, 2], bg: true },  // callout „U nás nezůstanete bez dokladu“
  { name: 'spokojenost', tabler: 'thumb-up', bg: true },                    // Tisíce spokojených klientů
  { name: 'razitko', tabler: 'rubber-stamp', bg: true },                    // Zánik vozidla vyřídíme zdarma
]

// ---- Kandidáti právě posuzované ikony (null = nic se neposuzuje) -------------
// { title, old: 'Stara.webp' | null, heading, candidates: [{ id, label, tabler | icon, accent, bg, ... }] }
const REVIEW = null

// icon: 'prefix:name' (Iconify) nebo jen 'name' (Tabler outline)
async function source(icon) {
  const [prefix, name] = icon.includes(':') ? icon.split(':') : ['tabler', icon]
  if (!LICENSES[prefix]) throw new Error(`Sada "${prefix}" nemá ověřenou licenci`)
  const file = `${CACHE}/${prefix}-${name}.svg`
  if (existsSync(file)) return readFileSync(file, 'utf8')
  const url = prefix === 'tabler' ? TABLER + name + '.svg' : `${ICONIFY}${prefix}/${name}.svg`
  const res = await fetch(url)
  const svg = await res.text()
  if (!res.ok || !svg.startsWith('<svg')) throw new Error(`Ikona "${icon}" neexistuje (${res.status})`)
  mkdirSync(CACHE, { recursive: true })
  writeFileSync(file, svg)
  return svg
}

// Vytáhne kreslicí prvky (bez neviditelného rámečku <path stroke="none" .../>)
// Pozn.: sjednocuje stroke-width, takže zdrojové tloušťky (1.5, 2) se přepíšou na STYLE.stroke
function shapes(svg) {
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  return inner.match(/<(path|circle|rect|line|polyline|polygon|ellipse)\b[^>]*\/>/g)
    .filter(el => !/stroke="none"/.test(el))
    .map(el => el.replace(/\s(stroke-width|stroke-linecap|stroke-linejoin|stroke|fill)="[^"]*"/g, ''))
}

// split: rozdělí d existující cesty na víc cest v místě daného podpříkazu (např. 'M2.75 9'),
// aby šlo obarvit jen jednu část. Nic se nepřikresluje.
function splitPaths(els, at = []) {
  return els.flatMap(el => {
    const d = el.match(/\sd="([^"]*)"/)?.[1]
    const cut = at.find(a => d?.includes(a))
    if (!cut) return [el]
    const i = d.indexOf(cut)
    return [el.replace(d, d.slice(0, i)), el.replace(d, d.slice(i))]
  })
}

// drop: indexy prvků zdrojové ikony, které se vynechají
// inset: { icon, scale, accent } – druhá knihovní ikona zmenšená doprostřed (např. „Kč“ do bankovky);
//        tloušťka čáry se kompenzuje, aby byla stejná jako u zbytku sady
export async function build({ icon, tabler, accent = [], bg = false, split, drop = [], inset }) {
  const id = icon ?? tabler
  const prefix = id.includes(':') ? id.split(':')[0] : 'tabler'
  const els = splitPaths(shapes(await source(id)), split).map((el, i) =>
    accent.includes(i) ? el.replace(/\s*\/>$/, ` stroke="${STYLE.yellow}" />`) : el)
    .filter((_, i) => !drop.includes(i))
  if (inset) {
    const k = inset.scale, t = +(12 - 12 * k).toFixed(3), tx = +(t + (inset.dx ?? 0)).toFixed(3)  // dx: optické dorovnání
    const color = inset.accent ? ` stroke="${STYLE.yellow}"` : ''
    els.push(`<!-- + ${inset.icon} -->`,
      `<g transform="translate(${tx} ${t}) scale(${k})" stroke-width="${+(STYLE.stroke / k).toFixed(3)}"${color}>`,
      ...shapes(await source(inset.icon)).map(el => '  ' + el), '</g>')
  }
  const box = bg ? '-6 -6 36 36' : '0 0 24 24'
  const circle = bg
    ? `<circle cx="12" cy="12" r="18" fill="${STYLE.green}" fill-opacity="${STYLE.bgOpacity}" stroke="none" />\n  `
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" fill="none" stroke="${STYLE.green}" stroke-width="${STYLE.stroke}" stroke-linecap="round" stroke-linejoin="round">
  <!-- ${id.includes(':') ? id : 'tabler:' + id} (${LICENSES[prefix]}) -->
  ${circle}${els.join('\n  ')}
</svg>
`
}

// ---- Výstup ------------------------------------------------------------------
mkdirSync('src/assets/images/icons/svg', { recursive: true })
for (const icon of APPROVED) {
  writeFileSync(`src/assets/images/icons/svg/${icon.name}.svg`, await build(icon))
}

if (REVIEW) {
rmSync('public/icon-preview', { recursive: true, force: true })
mkdirSync('public/icon-preview', { recursive: true })
const SIZES = [48, 80, 96, 120]
const variants = []
for (const c of REVIEW.candidates) {
  for (const bg of [c.bg ?? true]) {
    const file = `${c.id}${bg ? '-kruh' : ''}.svg`
    writeFileSync(`public/icon-preview/${file}`, await build({ ...c, bg }))
    variants.push({ ...c, bg, src: `/icon-preview/${file}` })
  }
}

const card = (src, size, label) => `
        <div class="card"><img src="${src}" width="${size}" height="${size}" alt="" />
          <h3>${REVIEW.heading}</h3><p>${label}</p></div>`
const row = (src, label) => `
      <div class="row"><div class="lbl">${label}</div>${SIZES.map(s => card(src, s, `${s} px`)).join('')}</div>`
const theme = mode => `
    <section class="${mode}"><h2>${mode === 'light' ? 'Světlý režim' : 'Tmavý režim'}</h2>
      ${REVIEW.old ? row(`/src/assets/images/icons/${REVIEW.old}`, `STARÁ<br>${REVIEW.old}`) : ''}
      ${APPROVED.map(a => row(`/src/assets/images/icons/svg/${a.name}.svg`, `SCHVÁLENO<br>${a.name}.svg (pro srovnání stylu)`)).join('')}
      ${variants.map(v => row(v.src, `<b>${v.id}${v.bg ? ' s kruhem' : ''}</b><br>${v.label}`)).join('')}
    </section>`

writeFileSync('public/icon-preview.html', `<!doctype html>
<html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Náhled ikon</title>
<style>
  body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #111; color: #eee; }
  header { padding: 16px 24px; } h1 { font-size: 20px; margin: 0; }
  section { padding: 16px 24px 32px; } section.light { background: #e5e7eb; color: #111; }
  section.dark { background: #1a1a1a; }
  h2 { font-size: 16px; margin: 0 0 12px; }
  .row { display: flex; gap: 16px; align-items: stretch; margin-bottom: 16px; overflow-x: auto; }
  .lbl { width: 150px; flex-shrink: 0; font-size: 13px; align-self: center; }
  /* stejná karta jako na webu: bg-gray-100 / dark:bg-grayish-800, p-4, rounded-xl */
  .card { width: 190px; flex-shrink: 0; padding: 16px; border-radius: 12px; text-align: center; }
  .card img { display: block; margin: 0 auto 12px; }
  .card h3 { font-size: 18px; font-weight: 600; margin: 0 0 8px; }
  .card p { font-size: 13px; margin: 0; }
  .light .card { background: #f3f4f6; } .light .card h3 { color: #16a34a; } .light .card p { color: #4b5563; }
  .dark .card { background: #2e2f33; } .dark .card h3 { color: #86efac; } .dark .card p { color: #9ca3af; }
</style></head><body>
<header><h1>${REVIEW.title}</h1></header>
${theme('dark')}
${theme('light')}
</body></html>
`)
console.log(`Náhled: /icon-preview.html (${variants.length} variant)`)
}
console.log(`Schválených ikon: ${APPROVED.length}`)
