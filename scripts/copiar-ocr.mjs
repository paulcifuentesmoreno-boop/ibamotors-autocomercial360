// Copia a public/lector los archivos del lector de PDF y del OCR, para no depender de servidores externos.
import { cpSync, mkdirSync } from 'node:fs'
const nm = 'node_modules', out = 'public/lector'
mkdirSync(out, { recursive: true })
cpSync(`${nm}/tesseract.js/dist/worker.min.js`, `${out}/worker.min.js`)
for (const v of ['', '-simd', '-relaxedsimd']) cpSync(`${nm}/tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `${out}/tesseract-core${v}-lstm.wasm.js`)
cpSync(`${nm}/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz`, `${out}/spa.traineddata.gz`)
cpSync(`${nm}/pdfjs-dist/wasm`, `${out}/wasm`, { recursive: true })
cpSync(`${nm}/pdfjs-dist/standard_fonts`, `${out}/standard_fonts`, { recursive: true })
