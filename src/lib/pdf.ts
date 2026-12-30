import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { Cotizacion, Cliente, Vehiculo, Perfil } from './types'
import { usd2, fecha, nombreVehiculo } from './format'
import iconoUrl from '../assets/icono.png'

let iconoData: string | null = null
fetch(iconoUrl).then(r => r.blob()).then(b => new Promise<string>(ok => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.readAsDataURL(b) })).then(d => { iconoData = d }).catch(() => {})

/** Convierte cualquier imagen (foto o ilustración SVG) a JPEG para poder insertarla en el PDF. */
function aJPEG(url: string): Promise<{ data: string; w: number; h: number } | null> {
  return new Promise(ok => {
    const im = new Image()
    im.onload = () => {
      const w = im.naturalWidth || 800, h = im.naturalHeight || 500, k = Math.min(1, 1400 / w)
      const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k)
      const g = cv.getContext('2d'); if (!g) return ok(null)
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height)
      try { ok({ data: cv.toDataURL('image/jpeg', 0.88), w: cv.width, h: cv.height }) } catch { ok(null) }
    }
    im.onerror = () => ok(null)
    im.src = url
  })
}

export async function cotizacionPDF(c: Cotizacion, cli: Cliente, v: Vehiculo, asesor: Perfil | null): Promise<jsPDF> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  doc.setFillColor(11, 13, 18); doc.rect(0, 0, W, 80, 'F')
  doc.setFillColor(217, 22, 31); doc.rect(0, 78, W, 4, 'F')
  if (iconoData) doc.addImage(iconoData, 'PNG', 40, 16, 52, 48)
  doc.setTextColor(255).setFont('helvetica', 'bold').setFontSize(22).text('IBAMOTORS', iconoData ? 102 : 40, 48)
  doc.setFontSize(10).setFont('helvetica', 'normal').text(`Cotización N.º ${String(c.numero).padStart(6, '0')}`, W - 40, 38, { align: 'right' })
  doc.text(`Fecha: ${fecha(c.created_at)} · Válida hasta: ${fecha(c.valida_hasta)}`, W - 40, 54, { align: 'right' })
  doc.setTextColor(20)
  let y = 110
  doc.setFont('helvetica', 'bold').setFontSize(11).text('Cliente', 40, y); doc.text('Asesor', W / 2, y)
  doc.setFont('helvetica', 'normal').setFontSize(10)
  doc.text([`${cli.nombres} ${cli.apellidos}`, `Id: ${cli.identificacion ?? '—'}`, `Tel: ${cli.telefono}`, cli.email ?? ''], 40, y + 16)
  doc.text([asesor?.nombre ?? '—', asesor?.email ?? '', asesor?.telefono ?? ''], W / 2, y + 16)
  y += 80
  doc.setFont('helvetica', 'bold').setFontSize(13).text(nombreVehiculo(v), 40, y)
  doc.setFont('helvetica', 'normal').setFontSize(9).text(`${v.condicion === 'usado' ? 'Usado' : 'Nuevo'} · ${v.motor ?? ''} ${v.transmision ?? ''} ${v.color ? '· ' + v.color : ''}`, 40, y + 14)
  const acc = c.accesorios.reduce((s, a) => s + Number(a.precio), 0)
  const desc = (Number(c.precio_base) + acc) * Number(c.descuento_pct) / 100
  autoTable(doc, {
    startY: y + 26, theme: 'plain', styles: { fontSize: 10 }, headStyles: { fillColor: [217, 22, 31], textColor: 255 },
    head: [['Concepto', 'Valor']], columnStyles: { 1: { halign: 'right' } },
    body: [
      ['Precio del vehículo', usd2(c.precio_base)],
      ...c.accesorios.map(a => [`Accesorio: ${a.nombre}`, usd2(a.precio)]),
      ...(desc > 0 ? [['Descuento comercial', `- ${usd2(desc)}`]] : []),
      ...(Number(c.seguro) > 0 ? [['Seguro (primer año)', usd2(c.seguro)]] : []),
      ...(Number(c.gastos_adicionales) > 0 ? [['Gastos adicionales (matrícula, trámites)', usd2(c.gastos_adicionales)]] : []),
      [{ content: 'TOTAL', styles: { fontStyle: 'bold' } }, { content: usd2(c.total), styles: { fontStyle: 'bold' } }],
    ],
  })
  // @ts-expect-error lastAutoTable lo añade el plugin
  y = doc.lastAutoTable.finalY + 20
  if (c.forma_pago === 'credito') {
    autoTable(doc, {
      startY: y, theme: 'striped', styles: { fontSize: 10 }, headStyles: { fillColor: [217, 22, 31] }, columnStyles: { 1: { halign: 'right' } },
      head: [['Financiamiento estimado', '']],
      body: [['Entrada', usd2(c.entrada)], ['Monto a financiar', usd2(Number(c.total) - Number(c.entrada))], ['Plazo', `${c.plazo_meses} meses`], ['Tasa referencial anual', `${c.tasa_anual}%`], ['Cuota mensual estimada', usd2(c.cuota_mensual)]],
    })
    // @ts-expect-error plugin
    y = doc.lastAutoTable.finalY + 14
    doc.setFontSize(8).setTextColor(110).text(doc.splitTextToSize('Valores de financiamiento referenciales. No constituyen aprobación de crédito; están sujetos a evaluación de la entidad financiera.', W - 80), 40, y)
    y += 24
  } else { doc.setFontSize(10).text('Forma de pago: contado', 40, y); y += 20 }
  if (c.condiciones) { doc.setTextColor(20).setFontSize(10).setFont('helvetica', 'bold').text('Condiciones comerciales', 40, y); doc.setFont('helvetica', 'normal').text(doc.splitTextToSize(c.condiciones, W - 80), 40, y + 14) }
  if (c.condiciones) y += 14 + doc.splitTextToSize(c.condiciones, W - 80).length * 12 + 10
  // Imagen del vehículo cotizado, al final del detalle
  const foto = v.imagenes?.[0] ? await aJPEG(v.imagenes[0]) : null
  if (foto) {
    const H = doc.internal.pageSize.getHeight(), ancho = W - 80
    let alto = ancho * foto.h / foto.w, an = ancho
    const libre = H - 60 - (y + 36)
    if (libre < 170) { doc.addPage(); y = 50 }
    const tope = Math.min(300, libre < 170 ? 300 : libre)
    if (alto > tope) { alto = tope; an = alto * foto.w / foto.h }
    doc.setTextColor(20).setFont('helvetica', 'bold').setFontSize(11).text('Vehículo cotizado', 40, y + 6)
    doc.setFillColor(217, 22, 31); doc.rect(40, y + 12, 60, 2, 'F')
    const x = 40 + (ancho - an) / 2
    doc.addImage(foto.data, 'JPEG', x, y + 22, an, alto)
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(110).text(`${nombreVehiculo(v)} · Imagen referencial; colores y equipamiento pueden variar.`, W / 2, y + 22 + alto + 12, { align: 'center' })
  }
  const nPag = doc.getNumberOfPages()
  for (let i = 1; i <= nPag; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(130).text('Precios en USD. Oferta sujeta a disponibilidad de inventario al momento de la reserva.', 40, doc.internal.pageSize.getHeight() - 30) }
  return doc
}
