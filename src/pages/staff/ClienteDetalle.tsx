import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery } from '../../lib/data'
import type { Actividad, Cliente, Cotizacion, Etapa, Interaccion, Oportunidad } from '../../lib/types'
import { ETAPAS, MOTIVOS } from '../../lib/types'
import { EtapaBadge, alerta, useCambioEtapa } from '../../components/crm'
import { Cargando, useToast, Modal } from '../../components/ui'
import { usd, fecha, fechaHora, nombreVehiculo, waLink, errMsg } from '../../lib/format'
import { useAuth } from '../../lib/auth'
import { OP_SELECT } from './Prospectos'
import CampoIdentificacion from '../../components/CampoIdentificacion'
import { errorId } from '../../lib/validate'
import Ubicacion from '../../components/Ubicacion'
import { CAMPOS_UBIC, direccionCorta, textoUbic, titulo, type Ubic } from '../../lib/dpa'
import { NuevaActividad } from './Agenda'

const ICONO: Record<string, string> = { llamada: '📞', reunion: '🤝', mensaje: '💬', correo: '✉️', whatsapp: '🟢', nota: '📝', cambio_etapa: '➜', sistema: '⚙️' }

export default function ClienteDetalle() {
  const { id } = useParams()
  const { perfil } = useAuth()
  const toast = useToast()
  const cli = useQuery<Cliente>(() => supabase.from('clientes').select('*').eq('id', id!).single(), [id])
  const ops = useQuery<Oportunidad[]>(() => supabase.from('oportunidades').select(OP_SELECT).eq('cliente_id', id!).order('created_at', { ascending: false }), [id])
  const ints = useQuery<Interaccion[]>(() => supabase.from('interacciones').select('*, perfiles(nombre)').eq('cliente_id', id!).order('created_at', { ascending: false }), [id])
  const acts = useQuery<Actividad[]>(() => supabase.from('actividades').select('*').eq('cliente_id', id!).order('inicio', { ascending: false }), [id])
  const cots = useQuery<Cotizacion[]>(() => supabase.from('cotizaciones').select('*, vehiculos(*, modelos(*, marcas(*)))').eq('cliente_id', id!).order('created_at', { ascending: false }), [id])
  const recargar = () => { ops.recargar(); ints.recargar(); acts.recargar() }
  const { mover, modal } = useCambioEtapa(recargar)
  const [tipo, setTipo] = useState('llamada'), [det, setDet] = useState('')
  const [editar, setEditar] = useState(false)
  const c = cli.data
  if (cli.cargando) return <Cargando />
  if (!c) return <div>Cliente no encontrado o sin permiso.</div>
  const op = ops.data?.[0]

  async function registrar() {
    if (!det.trim()) return toast('Escriba el detalle', 'error')
    const { error } = await supabase.from('interacciones').insert({ cliente_id: c!.id, oportunidad_id: op?.id, usuario_id: perfil?.id, tipo, detalle: det })
    if (error) return toast(errMsg(error), 'error')
    if (op && op.etapa === 'nuevo' && ['llamada', 'mensaje', 'whatsapp', 'correo', 'reunion'].includes(tipo)) await supabase.from('oportunidades').update({ etapa: 'contactado' }).eq('id', op.id)
    else if (op) await supabase.from('oportunidades').update({ updated_at: new Date().toISOString() }).eq('id', op.id)
    setDet(''); toast('Interacción registrada'); recargar()
  }
  return (
    <div className="space-y-5">
      <Link to="/crm" className="text-sm text-gray-500">← Prospectos</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{c.nombres} {c.apellidos}</h1><div className="text-sm text-gray-500">{c.identificacion ?? 'Sin identificación'} · {c.ciudad ?? '—'} · Cliente desde {fecha(c.created_at)}</div></div>
        <div className="flex flex-wrap gap-2">
          <a className="btn-outline" href={`tel:${c.telefono}`}>📞 Llamar</a>
          <a className="btn bg-[#25D366] text-white" target="_blank" rel="noreferrer" href={waLink(c.telefono, `Hola ${c.nombres}, le saluda ${perfil?.nombre ?? ''} de Ibamotors.`)}>WhatsApp</a>
          {c.email && <a className="btn-outline" href={`mailto:${c.email}`}>✉️ Correo</a>}
          <Link className="btn-primary" to={`/crm/cotizador?cliente=${c.id}${op ? `&op=${op.id}` : ''}${op?.vehiculo_id ? `&vehiculo=${op.vehiculo_id}` : ''}`}>Nueva cotización</Link>
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5">
          <div className="card p-4 text-sm">
            <div className="mb-2 flex justify-between"><h2 className="font-semibold">Ficha del cliente</h2><button className="text-xs text-navy" onClick={() => setEditar(true)}>Editar</button></div>
            {[['Teléfono', c.telefono], ['Correo', c.email], ['Interés', c.tipo_vehiculo_interes], ['Presupuesto', c.presupuesto ? usd(c.presupuesto) : null], ['Forma de pago', c.forma_pago], ['Plazo de compra', c.plazo_compra], ['Origen', c.origen], ['Contacto preferido', c.preferencia_contacto?.join(', ')], ['Acepta marketing', c.acepta_marketing ? 'Sí' : 'No']].map(([k, v]) => <div key={k} className="flex justify-between border-t py-1.5"><span className="text-gray-500">{k}</span><span>{v || '—'}</span></div>)}
            <div className="mt-2 border-t pt-2"><div className="text-gray-500">📍 Domicilio</div>
              {c.parroquia_cod ? <><div>{textoUbic(c as Ubic)}</div><div className="text-xs text-gray-600">{direccionCorta(c as Ubic)}{c.referencia ? ` · Ref.: ${c.referencia}` : ''}</div></>
                : <button className="text-xs font-medium text-red-700" onClick={() => setEditar(true)}>⚠ Falta la ubicación con códigos (requerida UAFE). Completar →</button>}</div>
          </div>
          <div className="card p-4 text-sm"><h2 className="mb-2 font-semibold">Oportunidades</h2>
            {ops.data?.map(o => (
              <div key={o.id} className="border-t py-2">
                <div className="flex items-center justify-between"><EtapaBadge e={o.etapa} /><span className="text-xs text-gray-500">{fecha(o.created_at)}</span></div>
                <div className="mt-1">{o.vehiculos ? nombreVehiculo(o.vehiculos) : o.tipo_solicitud} · {usd(o.valor_venta ?? o.valor_estimado)}</div>
                {o.mensaje && <div className="text-xs text-gray-500">“{o.mensaje}”</div>}
                {o.motivo_perdida && <div className="text-xs text-red-600">Motivo: {MOTIVOS.find(m => m.id === o.motivo_perdida)?.nombre} {o.detalle_perdida && `· ${o.detalle_perdida}`}</div>}
                {o.fecha_recontacto && <div className="text-xs">Recontacto: {fecha(o.fecha_recontacto)}</div>}
                {['negociacion', 'financiamiento', 'reservado', 'ganado'].includes(o.etapa) && <Link to={`/crm/expediente/${o.id}`} className="btn-primary mt-2 w-full !py-1.5 text-xs">📄 Hoja de Negociación</Link>}
                {alerta(o) && <div className="text-xs font-medium text-red-600">⚠ {alerta(o)}</div>}
                <select className="input mt-2 !py-1 text-xs" value={o.etapa} onChange={e => mover(o, e.target.value as Etapa)}>{ETAPAS.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
              </div>))}
          </div>
        </div>
        <div className="space-y-5 lg:col-span-2">
          <div className="card p-4">
            <h2 className="mb-2 font-semibold">Registrar interacción</h2>
            <div className="flex flex-wrap gap-2">{['llamada', 'reunion', 'mensaje', 'whatsapp', 'correo', 'nota'].map(t => <button key={t} onClick={() => setTipo(t)} className={`rounded-lg border px-2.5 py-1 text-xs ${tipo === t ? 'border-navy bg-navy text-white' : ''}`}>{ICONO[t]} {t}</button>)}</div>
            <textarea className="input mt-2" rows={2} placeholder="Resumen de la conversación, acuerdos, objeciones…" value={det} onChange={e => setDet(e.target.value)} />
            <div className="mt-2 flex flex-wrap gap-2"><button className="btn-primary" onClick={registrar}>Guardar</button><NuevaActividad clienteId={c.id} oportunidadId={op?.id} onOk={recargar} /></div>
          </div>
          <div className="card p-4"><h2 className="mb-2 font-semibold">Próximas actividades</h2>
            {acts.data?.filter(a => a.estado === 'programada').map(a => <div key={a.id} className="flex justify-between border-t py-1.5 text-sm"><span>{a.titulo}</span><span className="text-gray-500">{fechaHora(a.inicio)}</span></div>)}
            {!acts.data?.some(a => a.estado === 'programada') && <p className="text-sm text-gray-500">Sin actividades programadas.</p>}
          </div>
          <div className="card p-4"><h2 className="mb-2 font-semibold">Cotizaciones</h2>
            {cots.data?.map(q => <div key={q.id} className="flex justify-between border-t py-1.5 text-sm"><span>N.º {q.numero} · {nombreVehiculo(q.vehiculos)}</span><span>{usd(q.total)} · <b>{q.estado}</b></span></div>)}
            {!cots.data?.length && <p className="text-sm text-gray-500">Sin cotizaciones.</p>}
          </div>
          <div className="card p-4"><h2 className="mb-2 font-semibold">Historial</h2>
            <ol className="space-y-2">{ints.data?.map(i => <li key={i.id} className="flex gap-3 text-sm"><span>{ICONO[i.tipo] ?? '•'}</span><div><div>{i.detalle}</div><div className="text-xs text-gray-400">{fechaHora(i.created_at)} · {i.perfiles?.nombre ?? 'Sistema'}</div></div></li>)}</ol>
          </div>
        </div>
      </div>
      {modal}
      <EditarCliente c={c} abierto={editar} onClose={() => setEditar(false)} onOk={cli.recargar} />
    </div>
  )
}

function EditarCliente({ c, abierto, onClose, onOk }: { c: Cliente; abierto: boolean; onClose: () => void; onOk: () => void }) {
  const toast = useToast()
  const [f, setF] = useState(c)
  const [pas, setPas] = useState(/[a-z]/i.test(c.identificacion ?? ''))
  const campos: [keyof Cliente, string][] = [['nombres', 'Nombres'], ['apellidos', 'Apellidos'], ['telefono', 'Teléfono'], ['email', 'Correo'], ['presupuesto', 'Presupuesto'], ['plazo_compra', 'Plazo de compra']]
  return <Modal abierto={abierto} onClose={onClose} titulo="Editar cliente" ancho="max-w-2xl">
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={async e => {
      e.preventDefault()
      const malId = (f.identificacion ?? '') !== (c.identificacion ?? '') && errorId(f.identificacion, { pasaporte: pas })
      if (malId) return toast(`Cédula / RUC: ${malId}`, 'error')
      const { error } = await supabase.from('clientes').update({ nombres: f.nombres, apellidos: f.apellidos, identificacion: f.identificacion || null, telefono: f.telefono, email: f.email || null, ciudad: f.canton ? titulo(f.canton) : f.ciudad, ...Object.fromEntries(CAMPOS_UBIC.map(k => [k, f[k] || null])), presupuesto: f.presupuesto || null, plazo_compra: f.plazo_compra, forma_pago: f.forma_pago || null, acepta_marketing: f.acepta_marketing }).eq('id', c.id)
      if (error) return toast(errMsg(error), 'error'); toast('Cliente actualizado'); onClose(); onOk()
    }}>
      {campos.map(([k, l]) => <div key={k}><label className="label">{l}</label><input className="input" value={String(f[k] ?? '')} onChange={e => setF({ ...f, [k]: e.target.value })} /></div>)}
      <div><label className="label" htmlFor="cli-id">Cédula / RUC</label><CampoIdentificacion id="cli-id" value={f.identificacion ?? ''} onChange={v => setF({ ...f, identificacion: v })} clienteId={c.id} pasaporte={pas} onPasaporte={setPas} /></div>
      <div><label className="label">Forma de pago</label><select className="input" value={f.forma_pago ?? ''} onChange={e => setF({ ...f, forma_pago: e.target.value })}><option value="">—</option><option value="contado">Contado</option><option value="credito">Crédito</option></select></div>
      <div className="sm:col-span-2"><div className="mb-1 text-sm font-semibold">Ubicación del domicilio</div><Ubicacion v={f as Ubic} onChange={u => setF({ ...f, ...u })} req /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.acepta_marketing} onChange={e => setF({ ...f, acepta_marketing: e.target.checked })} />Acepta campañas</label>
      <button className="btn-primary sm:col-span-2">Guardar</button>
    </form>
  </Modal>
}
