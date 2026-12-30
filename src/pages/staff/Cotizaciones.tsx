import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery, VEH_SELECT } from '../../lib/data'
import type { Cotizacion, Perfil } from '../../lib/types'
import { Cargando, useToast } from '../../components/ui'
import { usd, fecha, nombreVehiculo, waLink, errMsg } from '../../lib/format'
import { cotizacionPDF } from '../../lib/pdf'
import { entregarPDF } from '../../components/PdfVisor'

const COLOR: Record<string, string> = { emitida: 'bg-sky-100 text-sky-800', enviada: 'bg-indigo-100 text-indigo-800', aceptada: 'bg-emerald-100 text-emerald-800', rechazada: 'bg-red-100 text-red-700', vencida: 'bg-gray-200 text-gray-600', borrador: 'bg-gray-100' }

export default function Cotizaciones() {
  const toast = useToast()
  const q = useQuery<(Cotizacion & { perfiles: Perfil | null })[]>(() => supabase.from('cotizaciones').select(`*, clientes(*), vehiculos(${VEH_SELECT}), perfiles!cotizaciones_asesor_id_fkey(*)`).order('created_at', { ascending: false }).limit(300))
  async function estado(c: Cotizacion, estado: string) {
    const { error } = await supabase.from('cotizaciones').update({ estado }).eq('id', c.id)
    if (error) return toast(errMsg(error), 'error')
    await supabase.from('interacciones').insert({ cliente_id: c.cliente_id, oportunidad_id: c.oportunidad_id, tipo: 'sistema', detalle: `Cotización N.º ${c.numero} ${estado}` })
    if (estado === 'aceptada' && c.oportunidad_id) await supabase.from('oportunidades').update({ etapa: c.forma_pago === 'credito' ? 'financiamiento' : 'negociacion' }).eq('id', c.oportunidad_id)
    toast(`Cotización ${estado}`); q.recargar()
  }
  const hoy = new Date().toISOString().slice(0, 10)
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">Cotizaciones</h1><Link to="/crm/cotizador" className="btn-primary">+ Nueva cotización</Link></div>
      {q.cargando ? <Cargando /> : <div className="card overflow-x-auto"><table className="w-full min-w-[900px]">
        <thead className="bg-gray-50"><tr><th className="th">N.º</th><th className="th">Cliente</th><th className="th">Vehículo</th><th className="th">Total</th><th className="th">Validez</th><th className="th">Estado</th><th className="th">Acciones</th></tr></thead>
        <tbody>{q.data?.map(c => { const est = c.estado === 'emitida' || c.estado === 'enviada' ? (c.valida_hasta < hoy ? 'vencida' : c.estado) : c.estado; return (
          <tr key={c.id}>
            <td className="td">{c.numero}</td>
            <td className="td"><Link to={`/crm/cliente/${c.cliente_id}`} className="text-navy">{c.clientes?.nombres} {c.clientes?.apellidos}</Link></td>
            <td className="td">{nombreVehiculo(c.vehiculos)}</td>
            <td className="td font-semibold">{usd(c.total)}{c.cuota_mensual ? <div className="text-xs font-normal text-gray-500">{c.plazo_meses}m · {usd(c.cuota_mensual)}/mes</div> : null}</td>
            <td className="td text-xs">{fecha(c.valida_hasta)}</td>
            <td className="td"><span className={`badge ${COLOR[est]}`}>{est}</span></td>
            <td className="td"><div className="flex flex-wrap gap-1 text-xs">
              <button className="btn-outline !px-2 !py-1" onClick={async () => entregarPDF(await cotizacionPDF(c, c.clientes!, c.vehiculos!, c.perfiles), `Cotizacion-${c.numero}.pdf`)}>PDF</button>
              <a className="btn-outline !px-2 !py-1" target="_blank" rel="noreferrer" onClick={() => c.estado === 'emitida' && estado(c, 'enviada')} href={waLink(c.clientes?.telefono, `Hola ${c.clientes?.nombres}, le comparto la cotización N.º ${c.numero} del ${nombreVehiculo(c.vehiculos)} por ${usd(c.total)}${c.cuota_mensual ? `, cuota estimada ${usd(c.cuota_mensual)} en ${c.plazo_meses} meses` : ''}. Válida hasta ${fecha(c.valida_hasta)}. Le adjunto el PDF.`)}>WhatsApp</a>
              {c.clientes?.email && <a className="btn-outline !px-2 !py-1" onClick={() => c.estado === 'emitida' && estado(c, 'enviada')} href={`mailto:${c.clientes.email}?subject=${encodeURIComponent(`Cotización Ibamotors N.º ${c.numero}`)}&body=${encodeURIComponent(`Estimado/a ${c.clientes.nombres}:\n\nAdjunto la cotización del ${nombreVehiculo(c.vehiculos)} por ${usd(c.total)}.\n\nSaludos,\n${c.perfiles?.nombre ?? 'Ibamotors'}`)}`}>Correo</a>}
              {['emitida', 'enviada'].includes(c.estado) && <><button className="btn-outline !px-2 !py-1 !text-emerald-700" onClick={() => estado(c, 'aceptada')}>Aceptada</button><button className="btn-outline !px-2 !py-1 !text-red-600" onClick={() => estado(c, 'rechazada')}>Rechazada</button></>}
            </div></td>
          </tr>) })}</tbody>
      </table></div>}
      <p className="text-xs text-gray-400">El PDF se descarga para adjuntarlo. Envío automático por correo y WhatsApp Business: preparado, pendiente de conexión.</p>
    </div>
  )
}
