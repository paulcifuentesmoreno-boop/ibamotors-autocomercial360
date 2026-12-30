import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery } from '../../lib/data'
import type { MotivoPerdida, Oportunidad } from '../../lib/types'
import { MOTIVOS } from '../../lib/types'
import { EtapaBadge } from '../../components/crm'
import { Cargando, Kpi, Modal, useToast } from '../../components/ui'
import { fecha, usd, nombreVehiculo, waLink, errMsg } from '../../lib/format'
import { useAuth } from '../../lib/auth'
import { OP_SELECT } from './Prospectos'

const SUGERENCIA: Record<MotivoPerdida, string> = {
  precio: 'Ofrecer versión de menor costo, usado certificado o promoción vigente.',
  financiamiento: 'Presentar nueva entidad financiera, mayor plazo o entrada menor.',
  disponibilidad: 'Avisar cuando llegue el color/versión; ofrecer reserva bajo pedido.',
  competencia: 'Contactar en 60-90 días: posventa, valor de reventa, beneficios propios.',
  decision_personal: 'Recontacto suave en la fecha acordada, sin presión.',
  otro: 'Revisar notas del asesor antes de contactar.',
}

export default function Recuperacion() {
  const { perfil, tiene } = useAuth()
  const toast = useToast()
  const q = useQuery<Oportunidad[]>(() => supabase.from('oportunidades').select(OP_SELECT).in('etapa', ['perdido', 'seguimiento_futuro']).order('fecha_recontacto', { ascending: true, nullsFirst: false }))
  const [motivo, setMotivo] = useState<string>('')
  const [solo, setSolo] = useState(false)
  const [camp, setCamp] = useState(false)
  const [msg, setMsg] = useState('Hola {nombre}, en Ibamotors tenemos nuevas opciones de {vehiculo} que podrían interesarle. ¿Le gustaría que le enviemos una propuesta actualizada?')
  const ops = q.data ?? []
  const hoy = new Date().toISOString().slice(0, 10)
  const lista = useMemo(() => ops.filter(o => (!motivo || o.motivo_perdida === motivo) && (!solo || o.clientes?.acepta_marketing)), [ops, motivo, solo])
  const autorizados = lista.filter(o => o.clientes?.acepta_marketing)
  async function reactivar(o: Oportunidad) {
    const { error } = await supabase.from('oportunidades').update({ etapa: 'contactado', motivo_perdida: o.motivo_perdida }).eq('id', o.id)
    if (error) return toast(errMsg(error), 'error'); toast('Oportunidad reactivada'); q.recargar()
  }
  async function crearCampana() {
    const { error } = await supabase.from('campanas').insert({ nombre: `Recuperación ${motivo || 'general'} ${hoy}`, tipo: 'recuperacion', segmento: { motivo: motivo || null, ids: autorizados.map(o => o.cliente_id) }, mensaje: msg, canal: 'whatsapp', creada_por: perfil?.id })
    if (error) return toast(errMsg(error), 'error')
    toast(`Campaña guardada con ${autorizados.length} cliente(s) autorizados`); setCamp(false)
  }
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Seguimiento y recuperación</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {MOTIVOS.map(m => <button key={m.id} onClick={() => setMotivo(motivo === m.id ? '' : m.id)} className={`text-left ${motivo === m.id ? 'ring-2 ring-navy rounded-xl' : ''}`}><Kpi titulo={m.nombre} valor={ops.filter(o => o.motivo_perdida === m.id).length} /></button>)}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={solo} onChange={e => setSolo(e.target.checked)} />Solo con autorización de marketing</label>
        <span className="text-sm text-gray-500">{lista.length} cliente(s) · {ops.filter(o => o.fecha_recontacto && o.fecha_recontacto <= hoy).length} para recontactar hoy</span>
        {tiene('supervisor', 'gerente', 'admin') && <button className="btn-primary ml-auto" onClick={() => setCamp(true)}>Crear campaña de recuperación</button>}
      </div>
      {q.cargando ? <Cargando /> : <div className="card overflow-x-auto"><table className="w-full min-w-[900px]">
        <thead className="bg-gray-50"><tr><th className="th">Cliente</th><th className="th">Vehículo</th><th className="th">Estado</th><th className="th">Motivo</th><th className="th">Recontacto</th><th className="th">Acción sugerida</th><th className="th" /></tr></thead>
        <tbody>{lista.map(o => (
          <tr key={o.id} className={o.fecha_recontacto && o.fecha_recontacto <= hoy ? 'bg-amber-50' : ''}>
            <td className="td"><Link to={`/crm/cliente/${o.cliente_id}`} className="font-medium text-navy">{o.clientes?.nombres} {o.clientes?.apellidos}</Link><div className="text-xs text-gray-500">{o.clientes?.acepta_marketing ? '✓ acepta campañas' : '✕ sin autorización'}</div></td>
            <td className="td text-xs">{o.vehiculos ? nombreVehiculo(o.vehiculos) : '—'}<div>{usd(o.valor_estimado)}</div></td>
            <td className="td"><EtapaBadge e={o.etapa} /></td>
            <td className="td text-xs">{MOTIVOS.find(m => m.id === o.motivo_perdida)?.nombre ?? '—'}{o.detalle_perdida && <div className="text-gray-500">{o.detalle_perdida}</div>}</td>
            <td className="td text-xs">{fecha(o.fecha_recontacto)}</td>
            <td className="td max-w-[240px] text-xs text-gray-600">{o.motivo_perdida ? SUGERENCIA[o.motivo_perdida] : ''}</td>
            <td className="td"><div className="flex gap-1"><a className="btn-outline !px-2 !py-1 text-xs" target="_blank" rel="noreferrer" href={waLink(o.clientes?.telefono, `Hola ${o.clientes?.nombres}, le saluda ${perfil?.nombre ?? ''} de Ibamotors.`)}>WhatsApp</a><button className="btn-dark !px-2 !py-1 text-xs" onClick={() => reactivar(o)}>Reactivar</button></div></td>
          </tr>))}</tbody>
      </table></div>}
      <Modal abierto={camp} onClose={() => setCamp(false)} titulo="Nueva campaña de recuperación">
        <div className="space-y-3 text-sm">
          <p>Segmento: <b>{motivo ? MOTIVOS.find(m => m.id === motivo)?.nombre : 'Todos los motivos'}</b> · <b>{autorizados.length}</b> cliente(s) con autorización (los demás se excluyen).</p>
          <div><label className="label">Mensaje (use {'{nombre}'} y {'{vehiculo}'})</label><textarea className="input" rows={4} value={msg} onChange={e => setMsg(e.target.value)} /></div>
          <p className="text-xs text-gray-500">La campaña queda guardada en borrador. El envío masivo requiere WhatsApp Business API (pendiente de conexión) y aprobación de un supervisor.</p>
          <button className="btn-primary w-full" disabled={!autorizados.length} onClick={crearCampana}>Guardar campaña</button>
        </div>
      </Modal>
    </div>
  )
}
