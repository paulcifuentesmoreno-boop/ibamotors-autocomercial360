import { useEffect, useState } from 'react'
import type { jsPDF } from 'jspdf'
import { DEMO } from '../lib/supabase'
import { Modal } from './ui'

/** En la versión real descarga el PDF; en la vista previa lo muestra en pantalla (el visor no permite descargas). */
export function entregarPDF(doc: jsPDF, nombre: string) {
  if (!DEMO) { doc.save(nombre); return }
  window.dispatchEvent(new CustomEvent('ver-pdf', { detail: { url: String(doc.output('bloburl')), nombre } }))
}
export default function PdfVisor() {
  const [pdf, setPdf] = useState<{ url: string; nombre: string } | null>(null)
  useEffect(() => { const h = (e: Event) => setPdf((e as CustomEvent).detail); window.addEventListener('ver-pdf', h); return () => window.removeEventListener('ver-pdf', h) }, [])
  return <Modal abierto={!!pdf} onClose={() => setPdf(null)} titulo={pdf?.nombre ?? ''} ancho="max-w-4xl">
    {pdf && <><iframe src={pdf.url} title="Cotización PDF" className="h-[70vh] w-full rounded border" />
    <p className="mt-2 text-xs text-gray-500">Vista previa del PDF. En la versión publicada este botón descarga el archivo para enviarlo al cliente.</p></>}
  </Modal>
}
