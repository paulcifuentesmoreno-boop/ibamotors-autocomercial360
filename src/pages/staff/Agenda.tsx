import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery } from '../../lib/data'
import type { Actividad } from '../../lib/types'
import { Modal, useToast, Cargando } from '../../components/ui'
import { errMsg, waLink } from '../../lib/format'
import { useAuth } from '../../lib/auth'

const TIPOS: Record<string, string> = { prueba_manejo: 'Prueba de manejo', visita: 'Visita', reunion: 'Reunión', videollamada: 'Videollamada', seguimiento: 'Seguimiento', llamada: 'Llamada' }
const COLOR: Record<string, string> = { prueba_manejo: 'bg-navy text-white', visita: 'bg-emerald-600 text-white', reunion: 'bg-violet-600 text-white', videollamada: 'bg-cyan-600 text-white', seguimiento: 'bg-amber-500 text-white', llamada: 'bg-gray-600 text-white' }
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16)

export function NuevaActividad({ clienteId, oportunidadId, onOk, editar, onClose }: { clienteId?: string; oportunidadId?: string; onOk: () => void; editar?: Actividad; onClose?: () => void }) {
  const { perfil } = useAuth()
  const toast = useToast()
  const [abierto, setAbierto] = useState(!!editar)
  const [f, setF] = useState({ tipo: editar?.tipo ?? 'seguimiento', titulo: editar?.titulo ?? '', inicio: editar ? local(new Date(editar.inicio)) : local(new Date(Date.now() + 864e5)), notas: editar?.notas ?? '' })
  const cerrar = () => { setAbierto(false); onClose?.() }
  return (<>
    {!editar && <button className="btn-outline" onClick={() => setAbierto(true)}>📅 Programar actividad</button>}
    <Modal abierto={abierto} onClose={cerrar} titulo={editar ? 'Reprogramar actividad' : 'Programar actividad'}>
      <form className="space-y-3" onSubmit={async e => {
        e.preventDefault()
        if (new Date(f.inicio) < new Date()) return toast('La fecha debe ser futura', 'error')
        const inicio = new Date(f.inicio).toISOString()
        const r = editar
          ? await supabase.from('actividades').update({ inicio, notas: f.notas, tipo: f.tipo, titulo: f.titulo || TIPOS[f.tipo], estado: 'programada', recordatorio_enviado: false }).eq('id', editar.id)
          : await supabase.from('actividades').insert({ cliente_id: clienteId, oportunidad_id: oportunidadId, asesor_id: perfil?.id, sucursal_id: perfil?.sucursal_id, tipo: f.tipo, titulo: f.titulo || TIPOS[f.tipo], inicio, notas: f.notas })
        if (r.error) return toast(errMsg(r.error), 'error')
        if (oportunidadId || editar?.oportunidad_id) await supabase.from('oportunidades').update({ proxima_actividad: inicio }).eq('id', (oportunidadId || editar?.oportunidad_id)!)
        if (editar) await supabase.from('interacciones').insert({ cliente_id: editar.cliente_id, oportunidad_id: editar.oportunidad_id, usuario_id: perfil?.id, tipo: 'nota', detalle: `Actividad reprogramada a ${new Date(f.inicio).toLocaleString('es-EC')}` })
        toast(editar ? 'Actividad reprogramada' : 'Actividad programada'); cerrar(); onOk()
      }}>
        <div><label className="label">Tipo</label><select className="input" value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label className="label">Título</label><input className="input" value={f.titulo} placeholder={TIPOS[f.tipo]} onChange={e => setF({ ...f, titulo: e.target.value })} /></div>
        <div><label className="label">Fecha y hora</label><input className="input" type="datetime-local" value={f.inicio} onChange={e => setF({ ...f, inicio: e.target.value })} /></div>
        <div><label className="label">Notas</label><textarea className="input" rows={2} value={f.notas} onChange={e => setF({ ...f, notas: e.target.value })} /></div>
        <button className="btn-primary w-full">Guardar</button>
      </form>
    </Modal>
  </>)
}

export default function Agenda() {
  const toast = useToast()
  const [semana, setSemana] = useState(0)
  const [repro, setRepro] = useState<Actividad | null>(null)
  const inicioSemana = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + semana * 7); return d }, [semana])
  const fin = new Date(inicioSemana.getTime() + 7 * 864e5)
  const q = useQuery<Actividad[]>(() => supabase.from('actividades').select('*, clientes(*)').gte('inicio', inicioSemana.toISOString()).lt('inicio', fin.toISOString()).order('inicio'), [inicioSemana.getTime()])
  const vencidas = useQuery<Actividad[]>(() => supabase.from('actividades').select('*, clientes(*)').eq('estado', 'programada').lt('inicio', new Date().toISOString()).order('inicio'))
  const dias = Array.from({ length: 7 }, (_, i) => new Date(inicioSemana.getTime() + i * 864e5))
  async function estado(a: Actividad, estado: string) {
    const { error } = await supabase.from('actividades').update({ estado }).eq('id', a.id)
    if (error) return toast(errMsg(error), 'error')
    if (a.cliente_id) await supabase.from('interacciones').insert({ cliente_id: a.cliente_id, oportunidad_id: a.oportunidad_id, tipo: 'reunion', detalle: `${a.titulo}: ${estado}` })
    toast('Actividad actualizada'); q.recargar(); vencidas.recargar()
  }
  const Tarjeta = ({ a }: { a: Actividad }) => (
    <div className={`rounded-lg p-2 text-xs ${a.estado === 'programada' ? COLOR[a.tipo] : 'bg-gray-200 text-gray-500 line-through'}`}>
      <div className="font-semibold">{new Date(a.inicio).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })} · {a.titulo}</div>
      {a.clientes && <Link to={`/crm/cliente/${a.cliente_id}`} className="underline">{a.clientes.nombres} {a.clientes.apellidos}</Link>}
      {a.estado === 'programada' && <div className="mt-1 flex flex-wrap gap-1">
        <button onClick={() => estado(a, 'completada')} className="rounded bg-white/20 px-1.5">✓</button>
        <button onClick={() => setRepro(a)} className="rounded bg-white/20 px-1.5">Reprogramar</button>
        <button onClick={() => estado(a, 'no_asistio')} className="rounded bg-white/20 px-1.5">No asistió</button>
        {a.clientes && <a target="_blank" rel="noreferrer" href={waLink(a.clientes.telefono, `Hola ${a.clientes.nombres}, le recordamos su ${a.titulo.toLowerCase()} en Ibamotors el ${new Date(a.inicio).toLocaleString('es-EC')}.`)} className="rounded bg-white/20 px-1.5">Recordar</a>}
      </div>}
    </div>)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Agenda comercial</h1>
        <div className="flex gap-2"><button className="btn-outline" onClick={() => setSemana(semana - 1)}>←</button><button className="btn-outline" onClick={() => setSemana(0)}>Hoy</button><button className="btn-outline" onClick={() => setSemana(semana + 1)}>→</button><NuevaActividad onOk={q.recargar} /></div>
      </div>
      {(vencidas.data?.length ?? 0) > 0 && <div className="card border-red-200 bg-red-50 p-3"><div className="mb-2 text-sm font-semibold text-red-700">⚠ {vencidas.data!.length} actividad(es) vencida(s) sin cerrar</div><div className="grid gap-2 sm:grid-cols-3">{vencidas.data!.slice(0, 6).map(a => <Tarjeta key={a.id} a={a} />)}</div></div>}
      {q.cargando ? <Cargando /> : (
        <div className="grid gap-2 md:grid-cols-7">
          {dias.map(d => { const hoy = d.toDateString() === new Date().toDateString(); return (
            <div key={d.toISOString()} className={`min-h-[140px] rounded-xl border bg-white p-2 ${hoy ? 'border-navy' : ''}`}>
              <div className={`mb-2 text-xs font-semibold ${hoy ? 'text-navy' : 'text-gray-500'}`}>{d.toLocaleDateString('es-EC', { weekday: 'short', day: 'numeric', month: 'short' })}</div>
              <div className="space-y-1.5">{q.data?.filter(a => new Date(a.inicio).toDateString() === d.toDateString()).map(a => <Tarjeta key={a.id} a={a} />)}</div>
            </div>) })}
        </div>
      )}
      <p className="text-xs text-gray-400">Recordatorios: botón “Recordar” abre WhatsApp con el mensaje listo. El envío automático queda preparado para cuando se conecte WhatsApp Business API.</p>
      {repro && <NuevaActividad editar={repro} onClose={() => setRepro(null)} onOk={() => { q.recargar(); vencidas.recargar() }} />}
    </div>
  )
}
