import { useRef, useState } from 'react'
import { mezclarDatos, type DatosId } from '../lib/consultaId'
import { supabase } from '../lib/supabase'
import { ETAPAS, MOTIVOS, type Etapa, type MotivoPerdida, type Oportunidad, type Perfil } from '../lib/types'
import { errMsg } from '../lib/format'
import { Modal, useToast } from './ui'
import CampoIdentificacion from './CampoIdentificacion'
import { errorId } from '../lib/validate'
import Ubicacion from './Ubicacion'
import { CAMPOS_UBIC, titulo, type Ubic } from '../lib/dpa'
import { useQuery } from '../lib/data'

export function EtapaBadge({ e }: { e: Etapa }) { const x = ETAPAS.find(y => y.id === e)!; return <span className={`badge ${x.color}`}>{x.nombre}</span> }

export function useAsesores() {
  return useQuery<Perfil[]>(() => supabase.from('perfiles').select('*').in('rol', ['asesor', 'supervisor']).eq('activo', true).order('nombre')).data ?? []
}

/** Cambia la etapa; si es "perdido" o "seguimiento_futuro" pide motivo / fecha. El historial lo registra la base de datos. */
export function useCambioEtapa(onOk: () => void) {
  const toast = useToast()
  const [pend, setPend] = useState<{ op: Oportunidad; etapa: Etapa } | null>(null)
  const [motivo, setMotivo] = useState<MotivoPerdida>('precio')
  const [detalle, setDetalle] = useState('')
  const [recontacto, setRecontacto] = useState('')
  const [valor, setValor] = useState('')

  async function guardar(op: Oportunidad, etapa: Etapa, extra: Partial<Oportunidad> = {}) {
    const { error } = await supabase.from('oportunidades').update({ etapa, ...extra }).eq('id', op.id)
    if (error) return toast(errMsg(error), 'error')
    toast(`Movido a ${ETAPAS.find(x => x.id === etapa)?.nombre}`); setPend(null); onOk()
  }
  function mover(op: Oportunidad, etapa: Etapa) {
    if (op.etapa === etapa) return
    if (etapa === 'perdido' || etapa === 'seguimiento_futuro' || etapa === 'ganado') { setPend({ op, etapa }); setValor(String(op.valor_estimado ?? '')); return }
    guardar(op, etapa)
  }
  const modal = (
    <Modal abierto={!!pend} onClose={() => setPend(null)} titulo={pend?.etapa === 'ganado' ? 'Registrar venta ganada' : pend?.etapa === 'perdido' ? 'Registrar motivo de pérdida' : 'Programar seguimiento futuro'}>
      {pend && <form className="space-y-3" onSubmit={async e => {
        e.preventDefault()
        if (pend.etapa === 'ganado') {
          if (!Number(valor)) return toast('Ingrese el valor de venta', 'error')
          await guardar(pend.op, 'ganado', { valor_venta: Number(valor) })
          await supabase.from('ventas').insert({ oportunidad_id: pend.op.id, cliente_id: pend.op.cliente_id, vehiculo_id: pend.op.vehiculo_id, asesor_id: pend.op.asesor_id, sucursal_id: pend.op.sucursal_id, valor: Number(valor) })
          return
        }
        if (pend.etapa === 'seguimiento_futuro' && !recontacto) return toast('Indique la fecha de nuevo contacto', 'error')
        await guardar(pend.op, pend.etapa, { motivo_perdida: motivo, detalle_perdida: detalle || null, fecha_recontacto: recontacto || null })
      }}>
        {pend.etapa === 'ganado' ? <div><label className="label">Valor de venta (USD)</label><input className="input" type="number" value={valor} onChange={e => setValor(e.target.value)} /></div> : <>
          <div><label className="label">Motivo de no compra</label><select className="input" value={motivo} onChange={e => setMotivo(e.target.value as MotivoPerdida)}>{MOTIVOS.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></div>
          <div><label className="label">Detalle (competidor, precio ofrecido, etc.)</label><textarea className="input" rows={2} value={detalle} onChange={e => setDetalle(e.target.value)} /></div>
          <div><label className="label">Fecha de nuevo contacto {pend.etapa === 'seguimiento_futuro' ? '*' : '(recomendado)'}</label><input className="input" type="date" value={recontacto} onChange={e => setRecontacto(e.target.value)} /></div>
          <p className="text-xs text-gray-500">El cliente no se elimina: queda en el módulo de Recuperación.</p>
        </>}
        <button className="btn-primary w-full">Guardar</button>
      </form>}
    </Modal>
  )
  return { mover, modal }
}

export function NuevoProspecto({ onOk }: { onOk: () => void }) {
  const toast = useToast()
  const [abierto, setAbierto] = useState(false)
  const [f, setF] = useState({ nombres: '', apellidos: '', identificacion: '', telefono: '', email: '', mensaje: '', origen: 'showroom' })
  const [pas, setPas] = useState(false)
  const auto = useRef<{ f: DatosId; u: Ubic }>({ f: {}, u: {} })
  function llenar(d: DatosId | null) {
    const propios: DatosId = d ? { nombres: d.nombres, apellidos: d.apellidos, telefono: d.telefono, email: d.email } : {}
    const ubic: Ubic = d ? Object.fromEntries(CAMPOS_UBIC.map(k => [k, d[k] ?? ''])) : {}
    const antes = auto.current
    setF(x => mezclarDatos(x, propios, antes.f))
    // La ubicación va en bloque: no se mezcla el cantón de una fuente con la parroquia de otra.
    setU(x => { const base = mezclarDatos(x, null, antes.u); return Object.values(base).some(Boolean) ? base : { ...base, ...ubic } })
    auto.current = { f: propios, u: ubic }
  }
  const [u, setU] = useState<Ubic>({})
  const [ok, setOk] = useState(false)
  return (<>
    <button className="btn-primary" onClick={() => setAbierto(true)}>+ Nuevo prospecto</button>
    <Modal abierto={abierto} onClose={() => setAbierto(false)} titulo="Registrar prospecto" ancho="max-w-2xl">
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={async e => {
        e.preventDefault()
        if (!f.nombres || !f.telefono) return toast('Nombres y teléfono son obligatorios', 'error')
        const malId = errorId(f.identificacion, { pasaporte: pas })
        if (malId) return toast(`Cédula / RUC: ${malId}`, 'error')
        if (!ok) return toast('Confirme la autorización de tratamiento de datos', 'error')
        if (!u.parroquia_cod) return toast('Elija la parroquia del domicilio (busque por nombre)', 'error')
        const { error } = await supabase.rpc('registrar_solicitud', { p: { ...f, ...u, ciudad: titulo(u.canton ?? ''), tipo_solicitud: 'informacion', acepta_tratamiento_datos: true } })
        if (error) return toast(errMsg(error), 'error')
        toast('Prospecto registrado'); setAbierto(false); setU({}); onOk()
      }}>
        {([['nombres', 'Nombres *'], ['apellidos', 'Apellidos'], ['telefono', 'Celular *'], ['email', 'Correo']] as const).map(([k, l]) => <div key={k}><label className="label">{l}</label><input className="input" value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></div>)}
        <div><label className="label" htmlFor="pro-id">Cédula / RUC</label><CampoIdentificacion id="pro-id" value={f.identificacion} onChange={v => setF(x => ({ ...x, identificacion: v }))} onDatos={llenar} pasaporte={pas} onPasaporte={setPas} /></div>
        <div><label className="label">Origen</label><select className="input" value={f.origen} onChange={e => setF({ ...f, origen: e.target.value })}>{['showroom', 'llamada', 'referido', 'redes', 'feria', 'web'].map(o => <option key={o}>{o}</option>)}</select></div>
        <div className="sm:col-span-2"><div className="mb-1 text-sm font-semibold">Ubicación del domicilio <span className="font-normal text-gray-500">(requerida para la UAFE)</span></div><Ubicacion v={u} onChange={setU} req /></div>
        <div className="sm:col-span-2"><label className="label">Nota</label><textarea className="input" rows={2} value={f.mensaje} onChange={e => setF({ ...f, mensaje: e.target.value })} /></div>
        <label className="flex gap-2 text-xs text-gray-600 sm:col-span-2"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} />El cliente autorizó el tratamiento de sus datos personales.</label>
        <button className="btn-primary sm:col-span-2">Guardar</button>
      </form>
    </Modal>
  </>)
}

/** Alerta: oportunidad abierta sin actividad hace más de N días o con próxima actividad vencida */
export function alerta(o: Oportunidad, dias = 3): string | null {
  if (['ganado', 'perdido'].includes(o.etapa)) return null
  if (o.proxima_actividad && new Date(o.proxima_actividad) < new Date()) return 'Actividad vencida'
  if (o.fecha_recontacto && new Date(o.fecha_recontacto) <= new Date()) return 'Recontactar hoy'
  const d = (Date.now() - new Date(o.updated_at).getTime()) / 864e5
  if (o.etapa === 'nuevo' && d > 1) return 'Sin contactar > 24 h'
  if (d > dias) return `Sin seguimiento ${Math.floor(d)} días`
  return null
}
