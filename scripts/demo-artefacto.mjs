// Arma dist-artefacto: la versión demo (sin base real) para publicarla como artefacto de Claude.
// El visor de artefactos usa rutas relativas y no admite .gz, .mjs ni .pfb.
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs'
const out = 'dist-artefacto'
execSync(`npm run lector && vite build -c vite.artefacto.config.ts --outDir ${out} --emptyOutDir`, { stdio: 'inherit', env: { ...process.env, VITE_DEMO: '1' } })
const l = `${out}/lector`
writeFileSync(`${l}/spa.json`, JSON.stringify({ b64: readFileSync(`${l}/spa.traineddata.gz`).toString('base64') }))
rmSync(`${l}/spa.traineddata.gz`); rmSync(`${l}/standard_fonts`, { recursive: true })
for (const f of readdirSync(`${l}/wasm`)) if (f.startsWith('LICENSE')) rmSync(`${l}/wasm/${f}`)
const w = `${l}/worker.min.js`
writeFileSync(w, `/* El idioma del OCR viaja como JSON en base64 */
{ const pedir = self.fetch.bind(self); self.fetch = async (u, o) => { if (!String(u).endsWith('/spa.traineddata.gz')) return pedir(u, o); const r = await pedir(String(u).replace('spa.traineddata.gz', 'spa.json')); return new Response(Uint8Array.from(atob((await r.json()).b64), c => c.charCodeAt(0))) } }
` + readFileSync(w, 'utf8'))
const h = `${out}/index.html`
writeFileSync(h, readFileSync(h, 'utf8').replace(/<title>.*?<\/title>/, `<title>Prueba importador de catálogos IBAMOTORS</title>
    <meta name="claude:search" content="Versión de prueba de la plataforma IBAMOTORS con el importador de catálogos en PDF. Se ingresa al CRM, se suben catálogos PDF de vehículos, se revisan modelo, ficha técnica y fotos detectadas, y se aprueban para guardarlos en un inventario de demostración. También carga precios y stock desde Excel. Diseño claro con menú oscuro y acentos rojo y naranja.">`))
