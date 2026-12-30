// Arma dist-demo/IBAMOTORS_Prueba.html: la versión demo (sin base real) en un solo archivo que se abre con doble clic.
// Desde file:// el navegador no puede pedir archivos vecinos, así que el lector de PDF y el OCR van dentro en base64.
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs'
execSync('npm run lector && vite build -c vite.demo.config.ts', { stdio: 'inherit', env: { ...process.env, VITE_DEMO: '1' } })
const l = 'dist-demo/lector', b64 = f => readFileSync(`${l}/${f}`).toString('base64')
const archivos = { worker: b64('worker.min.js'), nucleo: b64('tesseract-core-simd-lstm.wasm.js'), idioma: b64('spa.traineddata.gz') }
for (const d of ['wasm', 'standard_fonts']) for (const f of readdirSync(`${l}/${d}`)) if (!f.startsWith('LICENSE')) archivos[`${d}/${f}`] = b64(`${d}/${f}`)
const arranque = `(() => {
  const A = ${JSON.stringify(archivos)}, urls = {}
  const bytes = n => Uint8Array.from(atob(A[n]), c => c.charCodeAt(0))
  const url = n => urls[n] ??= URL.createObjectURL(new Blob([bytes(n)]))
  // Un worker abierto desde file:// no puede cargar nada más: núcleo e idioma van en el mismo script.
  window.__lectorLocal = () => ({
    workerBlobURL: false,
    workerPath: urls.ocr ??= URL.createObjectURL(new Blob([bytes('nucleo'), '\\n;self.TesseractCore = TesseractCore; { const idioma = "', A.idioma, '", pedir = self.fetch.bind(self); self.fetch = async (u, o) => String(u).endsWith("/spa.traineddata.gz") ? new Response(Uint8Array.from(atob(idioma), c => c.charCodeAt(0))) : pedir(u, o) }\\n', bytes('worker')], { type: 'text/javascript' })),
  })
  const abrir = XMLHttpRequest.prototype.open
  XMLHttpRequest.prototype.open = function (m, u, ...r) { const n = String(u).split('/lector/')[1]; return abrir.call(this, m, n && A[n] ? url(n) : u, ...(r.length ? r : [true])) }
})()`
const html = readFileSync('dist-demo/index.html', 'utf8')
writeFileSync('dist-demo/IBAMOTORS_Prueba.html', html.replace('<head>', () => `<head>\n    <meta charset="UTF-8" />\n    <script>${arranque}</script>`))
rmSync(l, { recursive: true })
