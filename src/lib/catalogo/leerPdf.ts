/* Lee un PDF de catálogo en el navegador: texto con posición, fotos y, si el texto viene dibujado, OCR local. No usa IA ni servicios externos. */
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { Worker as OcrWorker } from 'tesseract.js'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
/** Solo en la demo de un archivo (scripts/demo-html.mjs): el OCR viene incrustado en la página. */
const lectorLocal = (window as unknown as { __lectorLocal?: () => object }).__lectorLocal
const LECTOR = new URL(`${import.meta.env.BASE_URL}lector/`, document.baseURI).href

/** Fragmento de texto. Coordenadas en puntos, `y` es la línea base medida desde arriba. */
export interface Tramo { x: number; y: number; w: number; h: number; t: string; f?: string }
export interface Pagina { ancho: number; alto: number; tramos: Tramo[]; ocr: boolean; marcado?: (x: number, y: number) => boolean; medidas?: string[] }
export interface Lectura { paginas: Pagina[]; portada: string; fotos: Blob[] }

let ocr: Promise<OcrWorker> | null = null
function obtenerOcr() {
  ocr ??= import('tesseract.js').then(async T => {
    const w = await T.createWorker('spa', 1, { workerPath: `${LECTOR}worker.min.js`, corePath: LECTOR.replace(/\/$/, ''), langPath: LECTOR.replace(/\/$/, ''), ...lectorLocal?.() })
    await w.setParameters({ tessedit_pageseg_mode: T.PSM.SPARSE_TEXT, user_defined_dpi: '216' })
    return w
  }).catch(e => { ocr = null; throw e })
  return ocr
}
/** Libera la memoria del OCR al terminar un lote. */
export async function cerrarOcr() { const w = ocr; ocr = null; if (w) await (await w).terminate() }

async function pintar(pag: pdfjs.PDFPageProxy, escala: number) {
  const vp = pag.getViewport({ scale: escala })
  const canvas = document.createElement('canvas'); canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height)
  await pag.render({ canvas, viewport: vp }).promise
  return canvas
}

async function leerOcr(canvas: HTMLCanvasElement, escala: number, minimo = 35): Promise<Tramo[]> {
  const w = await obtenerOcr()
  const { data } = await w.recognize(canvas, {}, { blocks: true })
  const out: Tramo[] = []
  for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const x of l.words) {
    if (x.confidence < minimo || !/[\p{L}\d]/u.test(x.text)) continue
    out.push({ x: x.bbox.x0 / escala, y: x.bbox.y1 / escala, w: (x.bbox.x1 - x.bbox.x0) / escala, h: (x.bbox.y1 - x.bbox.y0) / escala, t: x.text.trim() })
  }
  return out
}

/** Las portadas rotulan modelo y año en letras blancas sobre la foto: se aíslan para que el OCR no lea el paisaje. */
function soloBlanco(c: HTMLCanvasElement) {
  const r = document.createElement('canvas'); r.width = c.width; r.height = c.height
  const g = r.getContext('2d')!; g.drawImage(c, 0, 0)
  const im = g.getImageData(0, 0, r.width, r.height), d = im.data
  for (let i = 0; i < d.length; i += 4) { const v = Math.min(d[i], d[i + 1], d[i + 2]) > 225 ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v }
  g.putImageData(im, 0, 0)
  return r
}

/** Cuadro de medidas: si los valores son texto y sus rótulos (WB, OL…) un dibujo, lee solo esa franja con OCR. */
async function rotulosDeMedidas(pag: pdfjs.PDFPageProxy, tramos: Tramo[]) {
  const mm = tramos.filter(t => /^\d[\d.,]*\s*mm$/i.test(t.t.trim())).sort((a, b) => a.x - b.x)
  const fila = mm.filter(t => Math.abs(t.y - mm[0].y) < 3)
  if (fila.length < 3 || tramos.some(t => t.y < fila[0].y && t.y > fila[0].y - 30 && /^(WB|OL)$/.test(t.t.trim()))) return undefined
  const e = 5, x0 = fila[0].x - 6, x1 = fila[fila.length - 1].x + 50, y0 = fila[0].y - 27, alto = 17
  const todo = await pintar(pag, e), c = document.createElement('canvas'); c.width = (x1 - x0) * e; c.height = alto * e
  const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(todo, -x0 * e, -y0 * e)
  const leidos = (await leerOcr(c, e, 0)).map(t => ({ ...t, t: t.t.toUpperCase().replace(/[^A-Z]/g, '') })).filter(t => /^(WB|OL|OH|OW|CL)$/.test(t.t))
  return fila.map(f => leidos.find(l => Math.abs(l.x + x0 + l.w / 2 - (f.x + f.w / 2)) < 20)?.t ?? '')
}

/** Dice si hay una viñeta (punto oscuro) alrededor de una posición; sirve para las columnas 4x2 / 4x4. */
function detectorDeMarcas(canvas: HTMLCanvasElement, escala: number) {
  const { data, width, height } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
  return (x: number, y: number) => {
    const r = Math.round(2.5 * escala), cx = Math.round(x * escala), cy = Math.round(y * escala)
    let n = 0
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const px = cx + i, py = cy + j
      if (px < 0 || py < 0 || px >= width || py >= height) continue
      const k = (py * width + px) * 4
      if (data[k] + data[k + 1] + data[k + 2] < 300) n++
    }
    return n >= 3 * escala * escala
  }
}

type ImgPdf = { width: number; height: number; bitmap?: ImageBitmap; data?: Uint8ClampedArray; kind?: number }
async function fotosDe(pag: pdfjs.PDFPageProxy): Promise<{ area: number; blob: Blob }[]> {
  const ops = await pag.getOperatorList()
  const nombres = new Set<string>()
  ops.fnArray.forEach((f, i) => { if (f === pdfjs.OPS.paintImageXObject) nombres.add(ops.argsArray[i][0]) })
  const out: { area: number; blob: Blob }[] = []
  for (const n of nombres) {
    const im = await new Promise<ImgPdf | null>(ok => {
      const t = setTimeout(() => ok(null), 8000)
      ;(n.startsWith('g_') ? pag.commonObjs : pag.objs).get(n, (o: ImgPdf) => { clearTimeout(t); ok(o) })
    })
    if (!im || im.width < 400 || im.height < 280 || im.width / im.height > 2.6 || im.height / im.width > 1.6) continue
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height
    const g = c.getContext('2d', { willReadFrequently: true })!
    if (im.bitmap) g.drawImage(im.bitmap, 0, 0)
    else if (im.data) {
      const px = g.createImageData(im.width, im.height), paso = im.data.length / (im.width * im.height)
      if (paso !== 3 && paso !== 4) continue
      for (let i = 0, j = 0; j < px.data.length; i += paso, j += 4) { px.data[j] = im.data[i]; px.data[j + 1] = im.data[i + 1]; px.data[j + 2] = im.data[i + 2]; px.data[j + 3] = paso === 4 ? im.data[i + 3] : 255 }
      g.putImageData(px, 0, 0)
    } else continue
    const d = g.getImageData(0, 0, c.width, c.height).data
    // Logos, sellos y dibujos traen fondo transparente: no son fotografías
    let trans = 0, total = 0
    for (let i = 3; i < d.length; i += 4 * 97) { total++; if (d[i] < 250) trans++ }
    if (trans / total > 0.01) continue
    out.push({ area: im.width * im.height, blob: await aJpeg(recortarBlanco(c, d)) })
  }
  return out
}

function recortarBlanco(c: HTMLCanvasElement, d: Uint8ClampedArray) {
  const { width: w, height: h } = c
  const blanco = (x: number, y: number) => { const k = (y * w + x) * 4; return d[k] > 244 && d[k + 1] > 244 && d[k + 2] > 244 }
  const fila = (y: number) => { let n = 0; for (let x = 0; x < w; x += 4) if (blanco(x, y)) n++; return n / (w / 4) > 0.97 }
  const col = (x: number) => { let n = 0; for (let y = 0; y < h; y += 4) if (blanco(x, y)) n++; return n / (h / 4) > 0.97 }
  let a = 0, b = h - 1, i = 0, j = w - 1
  while (a < h * 0.25 && fila(a)) a++
  while (b > h * 0.75 && fila(b)) b--
  while (i < w * 0.25 && col(i)) i++
  while (j > w * 0.75 && col(j)) j--
  if (!a && !i && b === h - 1 && j === w - 1) return c
  const r = document.createElement('canvas'); r.width = j - i + 1; r.height = b - a + 1
  r.getContext('2d')!.drawImage(c, -i, -a)
  return r
}

function aJpeg(c: HTMLCanvasElement): Promise<Blob> {
  const e = Math.min(1, 1600 / Math.max(c.width, c.height))
  const r = document.createElement('canvas'); r.width = Math.round(c.width * e); r.height = Math.round(c.height * e)
  r.getContext('2d')!.drawImage(c, 0, 0, r.width, r.height)
  return new Promise((ok, ko) => r.toBlob(b => (b ? ok(b) : ko(new Error('No se pudo convertir la imagen'))), 'image/jpeg', 0.84))
}

export async function leerPdf(archivo: Blob, avance: (t: string) => void = () => {}): Promise<Lectura> {
  const tarea = pdfjs.getDocument({ data: await archivo.arrayBuffer(), wasmUrl: `${LECTOR}wasm/`, standardFontDataUrl: `${LECTOR}standard_fonts/` })
  const doc = await tarea.promise
  try {
    const paginas: Pagina[] = []; const fotos: { area: number; blob: Blob }[] = []
    let portada = ''
    for (let n = 1; n <= Math.min(doc.numPages, 12); n++) {
      avance(`Leyendo página ${n} de ${doc.numPages}`)
      const pag = await doc.getPage(n), vp = pag.getViewport({ scale: 1 })
      const { items } = await pag.getTextContent()
      const tramos: Tramo[] = []
      for (const it of items) {
        if (!('str' in it) || !it.str.trim()) continue
        const m = pdfjs.Util.transform(vp.transform, it.transform)
        tramos.push({ x: m[4], y: m[5], w: it.width, h: Math.hypot(m[2], m[3]), t: it.str, f: it.fontName })
      }
      const p: Pagina = { ancho: vp.width, alto: vp.height, tramos, ocr: false }
      // Portada (página 1): el modelo y el año suelen estar dentro de la imagen. Ficha: si el texto está dibujado, se lee con OCR.
      const letras = tramos.reduce((s, t) => s + t.t.length, 0)
      if (n === 1 || letras < 300) {
        avance(n === 1 ? 'Leyendo la portada' : `Reconociendo el texto de la página ${n}`)
        const escala = n === 1 ? 2 : 3
        const lienzo = await pintar(pag, escala)
        let leidos: Tramo[] = []
        if (n > 1 || doc.numPages === 1) leidos = await leerOcr(lienzo, escala)
        if (n === 1) portada = [...tramos, ...(await leerOcr(soloBlanco(lienzo), escala, 60))].map(t => t.t).join(' ')
        if (letras < 300 && leidos.length) { p.tramos = leidos; p.ocr = true; p.marcado = detectorDeMarcas(lienzo, escala) }
      }
      if (!p.marcado && tramos.some(t => /^4\s*x\s*2$/i.test(t.t.trim())) && tramos.some(t => /^4\s*x\s*4$/i.test(t.t.trim()))) p.marcado = detectorDeMarcas(await pintar(pag, 3), 3)
      p.medidas = await rotulosDeMedidas(pag, tramos)
      paginas.push(p)
      const fs = await fotosDe(pag)
      fotos.push(...fs.sort((a, b) => b.area - a.area))
      pag.cleanup()
    }
    return { paginas, portada, fotos: fotos.slice(0, 8).map(f => f.blob) }
  } finally { await tarea.destroy() }
}
