import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Oportunidad, Perfil } from '../lib/types'
import { ETAPAS } from '../lib/types'
import { usd, nombreVehiculo, fecha } from '../lib/format'
import { Modal } from './ui'
import { obtenerIA } from '../lib/ia'

/** Pasos del avance de una negociación (perdido y seguimiento futuro quedan fuera del camino). */
const PASOS = ['nuevo', 'contactado', 'interesado', 'cotizado', 'negociacion', 'financiamiento', 'reservado', 'ganado'] as const
const NOMBRE = (id: string) => ETAPAS.find(e => e.id === id)?.nombre ?? id

type Estado = 'critico' | 'atencion' | 'al_dia'
const EST: Record<Estado, { t: string; icono: string; color: string; fondo: string; texto: string }> = {
  critico: { t: 'Crítico', icono: '✕', color: '#b91c1c', fondo: 'bg-red-50', texto: 'text-red-800' },
  atencion: { t: 'Atención', icono: '!', color: '#c2700a', fondo: 'bg-amber-50', texto: 'text-amber-800' },
  al_dia: { t: 'Al día', icono: '✓', color: '#15803d', fondo: 'bg-emerald-50', texto: 'text-emerald-800' },
}
const ORDEN: Estado[] = ['critico', 'atencion', 'al_dia']

export function diagnostico(o: Oportunidad): { estado: Estado; motivo: string; dias: number } {
  const dias = Math.floor((Date.now() - new Date(o.updated_at).getTime()) / 864e5)
  const vencida = o.proxima_actividad && new Date(o.proxima_actividad) < new Date()
  if (o.etapa === 'seguimiento_futuro') {
    if (o.fecha_recontacto && new Date(o.fecha_recontacto) <= new Date()) return { estado: 'atencion', motivo: 'Toca recontactar', dias }
    return { estado: 'al_dia', motivo: `Recontacto ${fecha(o.fecha_recontacto)}`, dias }
  }
  if (vencida) return { estado: 'critico', motivo: 'Actividad vencida', dias }
  if (o.etapa === 'nuevo' && dias >= 1) return { estado: 'critico', motivo: 'Sin contactar > 24 h', dias }
  if (dias >= 7) return { estado: 'critico', motivo: `${dias} días sin seguimiento`, dias }
  if (dias >= 3) return { estado: 'atencion', motivo: `${dias} días sin seguimiento`, dias }
  if (!o.proxima_actividad) return { estado: 'atencion', motivo: 'Sin próxima actividad', dias }
  return { estado: 'al_dia', motivo: `Próxima: ${fecha(o.proxima_actividad)}`, dias }
}

function Pasos({ etapa }: { etapa: string }) {
  const i = PASOS.indexOf(etapa as typeof PASOS[number])
  return (
    <div>
      <div className="flex gap-0.5" role="img" aria-label={`Paso ${i + 1} de ${PASOS.length}: ${NOMBRE(etapa)}`}>
        {PASOS.map((p, j) => <div key={p} title={`${j + 1}. ${NOMBRE(p)}`}
          className={`h-2.5 flex-1 first:rounded-l last:rounded-r ${i < 0 ? 'bg-gray-200' : j < i ? 'bg-gray-400' : j === i ? 'bg-ink' : 'bg-gray-200'}`} />)}
      </div>
      <div className="mt-0.5 text-[11px] text-gray-600">{i < 0 ? NOMBRE(etapa) : `Paso ${i + 1} de ${PASOS.length} · ${NOMBRE(etapa)}`}</div>
    </div>
  )
}

function Insignia({ e, motivo }: { e: Estado; motivo: string }) {
  const s = EST[e]
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${s.fondo} ${s.texto}`}>
    <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full text-[9px] text-white" style={{ background: s.color }}>{s.icono}</span>{motivo}</span>
}

type Item = { o: Oportunidad; d: ReturnType<typeof diagnostico> }
const ACCION: Record<string, string> = {
  nuevo: 'Llamar hoy y registrar el primer contacto', contactado: 'Agendar visita o prueba de manejo', interesado: 'Enviar cotización formal esta semana',
  cotizado: 'Llamar para resolver objeciones y negociar', negociacion: 'Cerrar condiciones y pedir reserva', financiamiento: 'Dar seguimiento a la aprobación del crédito con la financiera',
  reservado: 'Completar la Hoja de Negociación y coordinar facturación', seguimiento_futuro: 'Recontactar en la fecha acordada',
}
function resumen(items: Item[]) {
  return items.map(({ o, d }) => ({ cliente: `${o.clientes?.nombres ?? ''} ${o.clientes?.apellidos ?? ''}`.trim(), asesor: o.perfiles?.nombre ?? '', vehiculo: o.vehiculos ? nombreVehiculo(o.vehiculos) : o.tipo_solicitud, valor_usd: Number(o.valor_estimado ?? 0), etapa: NOMBRE(o.etapa), dias_sin_seguimiento: d.dias, situacion: EST[d.estado].t, motivo: d.motivo, proxima_actividad: o.proxima_actividad ? fecha(o.proxima_actividad) : 'ninguna' }))
}
/** Respaldo sin IA: mismas secciones con reglas fijas. */
function porAsesor(items: Item[]) {
  const m: Record<string, Item[]> = {}
  items.forEach(x => { const k = x.o.perfiles?.nombre ?? 'Sin asignar'; (m[k] ??= []).push(x) })
  return Object.entries(m)
}
function analisisLocal(quien: string, items: Item[]): string {
  const equipo = porAsesor(items).length > 1
  const n = { critico: 0, atencion: 0, al_dia: 0 } as Record<Estado, number>; items.forEach(x => n[x.d.estado]++)
  const riesgo = items.filter(x => x.d.estado !== 'al_dia')
  const top = [...riesgo].sort((a, b) => ORDEN.indexOf(a.d.estado) - ORDEN.indexOf(b.d.estado) || Number(b.o.valor_estimado ?? 0) - Number(a.o.valor_estimado ?? 0)).slice(0, 5)
  const pct = items.length ? Math.round(riesgo.length / items.length * 100) : 0
  return [`DIAGNÓSTICO\n${equipo ? 'El equipo' : quien} tiene ${items.length} clientes abiertos: ${n.critico} críticos, ${n.atencion} en atención y ${n.al_dia} al día (${pct}% necesita acción).`,
    `CLIENTES PRIORITARIOS HOY\n${top.length ? top.map((x, i) => `${i + 1}. [Asesor: ${x.o.perfiles?.nombre ?? 'Sin asignar'}] ${x.o.clientes?.nombres} ${x.o.clientes?.apellidos} (${NOMBRE(x.o.etapa)}, ${usd(x.o.valor_estimado)}): ${x.d.motivo}. Acción: ${ACCION[x.o.etapa] ?? 'Contactar hoy'}.`).join('\n') : 'Ninguno: la cartera está al día.'}`,
    `CARTERA EN RIESGO\n${usd(riesgo.reduce((s, x) => s + Number(x.o.valor_estimado ?? 0), 0))} en clientes con alertas.`,
    ...(equipo ? [`POR ASESOR\n${porAsesor(items).map(([a, xs]) => { const c = xs.filter(x => x.d.estado === 'critico').length, t = xs.filter(x => x.d.estado === 'atencion').length; return `• ${a}: ${xs.length} clientes, ${c} críticos, ${t} en atención. ${c >= 3 ? 'Reunión 1 a 1 hoy.' : c ? 'Revisar sus críticos hoy.' : t ? 'Agendar próximas actividades esta semana.' : 'Seguimiento al día.'}` }).join('\n')}`] : []),
    `ACCIÓN DEL JEFE DE AGENCIA\n${equipo ? porAsesor(items).map(([a, xs]) => { const c = xs.filter(x => x.d.estado === 'critico').length; return c ? `${a}: revisar hoy sus ${c} clientes críticos y dejar agendada la próxima actividad.` : `${a}: mantener el ritmo; revisar de nuevo en 3 días.` }).join('\n') : n.critico >= 3 ? 'Reunión 1 a 1 hoy para revisar cada cliente crítico y dejar agendada la próxima actividad de todos.' : n.critico ? 'Revisar con el asesor los clientes críticos antes del cierre del día.' : n.atencion ? 'Pedir que cada cliente quede con próxima actividad agendada esta semana.' : 'Reconocer el buen seguimiento y revisar de nuevo en 3 días.'}`].join('\n\n')
}
function AnalisisIA({ quien, items, etiqueta, grande }: { quien: string; items: Item[]; etiqueta: string; grande?: boolean }) {
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState('')
  const [modo, setModo] = useState<'ia' | 'local' | 'cargando'>('cargando')
  async function analizar() {
    setAbierto(true); setTexto(''); setModo('cargando')
    const ia = await obtenerIA()
    if (!ia) { setModo('local'); setTexto(analisisLocal(quien, items)); return }
    setModo('ia')
    const prompt = `Eres gerente comercial experto en venta de camiones, camionetas y SUV Sinotruk en Ecuador (IBAMOTORS). Hoy es ${new Date().toLocaleDateString('es-EC', { dateStyle: 'full' })}.
Analiza el seguimiento de clientes de ${quien} para que el JEFE DE AGENCIA tome acción. Datos (JSON):
${JSON.stringify(resumen(items))}
Responde en español, texto plano sin asteriscos ni tablas, máximo 260 palabras, con estos títulos en mayúsculas:
DIAGNÓSTICO (2-3 líneas sobre la disciplina de seguimiento${items.some(x => x.o.perfiles?.nombre !== items[0]?.o.perfiles?.nombre) ? ' y comparación entre asesores' : ''}).
CLIENTES PRIORITARIOS HOY (máximo 5, numerados; cada línea empieza con [Asesor: nombre del asesor responsable], luego cliente, por qué y la acción concreta con plazo).${items.some(x => x.o.perfiles?.nombre !== items[0]?.o.perfiles?.nombre) ? '\nPOR ASESOR (una línea por asesor con viñeta: nombre, cuántos críticos y en atención, y la acción específica para ese asesor).' : ''}
CARTERA EN RIESGO (monto en USD y oportunidad de cierre más cercana).
ACCIÓN DEL JEFE DE AGENCIA (nombrando a cada asesor, qué hacer con él: reunión, acompañamiento, metas de seguimiento para los próximos 3 días).`
    try { const r = await ia(prompt, { modelTier: 'default', onText: ({ text }) => setTexto(text) }); setTexto(r.text) }
    catch { setModo('local'); setTexto(analisisLocal(quien, items)) }
  }
  return <>
    <button onClick={analizar} disabled={!items.length} className={grande ? 'btn-primary !py-1.5 text-xs' : 'rounded-lg border border-navy/30 px-2.5 py-1 text-xs font-medium text-navy hover:bg-red-50 disabled:opacity-40'}>✨ {etiqueta}</button>
    <Modal abierto={abierto} onClose={() => setAbierto(false)} titulo={quien === 'todo el equipo' ? 'Análisis IA · Todo el equipo' : `Análisis IA · Asesor: ${quien}`} ancho="max-w-2xl">
      <div className="mb-2 flex flex-wrap gap-2 text-sm">{porAsesor(items).map(([a, xs]) => <span key={a} className="rounded-full bg-ink px-3 py-1 text-white">👤 Asesor: <b>{a}</b> · {xs.length} clientes</span>)}</div>
      <div className="mb-3 text-xs text-gray-500">{modo === 'ia' ? 'Generado por Claude con los datos actuales del CRM.' : modo === 'local' ? 'Análisis automático por reglas (la IA no está disponible en esta copia; en la versión publicada se conecta a Claude).' : 'Analizando…'}</div>
      <div className="whitespace-pre-wrap rounded-lg bg-gray-50 p-4 text-sm leading-relaxed">{texto.replace(/\*\*/g, '') || 'Analizando la cartera…'}</div>
      <p className="mt-3 text-[11px] text-gray-500">Sugerencias para apoyar la decisión del jefe de agencia; verifique antes de actuar.</p>
    </Modal>
  </>
}

export default function SeguimientoAsesores({ ops, asesores }: { ops: Oportunidad[]; asesores: Perfil[] }) {
  const [abierto, setAbierto] = useState<string | null>(null)
  const [soloAlertas, setSoloAlertas] = useState(false)
  const activos = ops.filter(o => !['ganado', 'perdido'].includes(o.etapa)).map(o => ({ o, d: diagnostico(o) }))
  const grupos = asesores.map(a => {
    const mios = activos.filter(x => x.o.asesor_id === a.id).sort((x, y) => ORDEN.indexOf(x.d.estado) - ORDEN.indexOf(y.d.estado) || y.d.dias - x.d.dias)
    const n = { critico: 0, atencion: 0, al_dia: 0 } as Record<Estado, number>
    mios.forEach(x => n[x.d.estado]++)
    const ganados = ops.filter(o => o.asesor_id === a.id && o.etapa === 'ganado').length
    return { a, mios, n, ganados, cartera: mios.reduce((s, x) => s + Number(x.o.valor_estimado ?? 0), 0) }
  }).filter(g => g.mios.length || g.ganados).sort((x, y) => y.n.critico - x.n.critico || y.n.atencion - x.n.atencion)
  const tot = { critico: 0, atencion: 0, al_dia: 0 } as Record<Estado, number>
  activos.forEach(x => tot[x.d.estado]++)

  return (
    <div className="card p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div><h3 className="font-semibold">Seguimiento de clientes por asesor</h3>
          <p className="text-xs text-gray-500">Avance de cada cliente en la negociación y alertas de clientes olvidados. Todos los clientes abiertos, sin importar la fecha de ingreso.</p></div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {ORDEN.map(e => <span key={e} className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: EST[e].color }} />{EST[e].t}: <b>{tot[e]}</b></span>)}
          <AnalisisIA quien="todo el equipo" items={activos} etiqueta="Análisis IA del equipo" grande />
          <label className="inline-flex items-center gap-1"><input type="checkbox" checked={soloAlertas} onChange={e => setSoloAlertas(e.target.checked)} />Solo con alertas</label>
        </div>
      </div>
      <p className="mb-3 text-[11px] text-gray-500">Crítico: actividad vencida, 7 o más días sin seguimiento, o lead nuevo sin contactar en 24 h. Atención: de 3 a 6 días sin seguimiento o sin próxima actividad agendada.</p>
      <div className="space-y-3">
        {grupos.map(({ a, mios, n, ganados, cartera }) => {
          const total = mios.length || 1
          const filas = mios.filter(x => !soloAlertas || x.d.estado !== 'al_dia')
          const ver = abierto === a.id ? filas : filas.slice(0, 5)
          return (
            <div key={a.id} className="rounded-xl border p-3">
              <div className="grid items-center gap-3 md:grid-cols-[220px_1fr_auto]">
                <div><div className="font-semibold">{a.nombre}</div>
                  <div className="text-xs text-gray-500">{mios.length} clientes abiertos · {usd(cartera)} en cartera · {ganados} ganados</div></div>
                <div>
                  <div className="flex h-4 gap-0.5 overflow-hidden rounded" role="img" aria-label={ORDEN.map(e => `${EST[e].t} ${n[e]}`).join(', ')}>
                    {ORDEN.filter(e => n[e]).map(e => <div key={e} title={`${EST[e].t}: ${n[e]} de ${mios.length}`} style={{ width: `${n[e] / total * 100}%`, background: EST[e].color }} />)}
                    {!mios.length && <div className="w-full bg-gray-100" />}
                  </div>
                  <div className="mt-1 flex gap-3 text-[11px] text-gray-600">{ORDEN.map(e => <span key={e}>{EST[e].icono} {EST[e].t} {n[e]}</span>)}</div>
                </div>
                <div className="flex flex-col items-end gap-1 text-sm">{n.critico ? <span className="font-semibold text-red-700">{n.critico} por rescatar</span> : <span className="text-emerald-700">Sin críticos</span>}<AnalisisIA quien={a.nombre} items={mios} etiqueta="Análisis IA" /></div>
              </div>
              {filas.length > 0 && <div className="mt-3 overflow-x-auto"><table className="w-full text-sm">
                <thead className="text-left text-[11px] uppercase text-gray-500"><tr><th className="py-1 pr-2">Cliente</th><th className="py-1 pr-2">Avance de la negociación</th><th className="py-1 pr-2">Último contacto</th><th className="py-1">Situación</th></tr></thead>
                <tbody>{ver.map(({ o, d }) => (
                  <tr key={o.id} className="border-t">
                    <td className="py-2 pr-2"><Link to={`/crm/cliente/${o.cliente_id}`} className="font-medium hover:text-navy">{o.clientes?.nombres} {o.clientes?.apellidos}</Link>
                      <div className="text-xs text-gray-500">{o.vehiculos ? nombreVehiculo(o.vehiculos) : o.tipo_solicitud} · {usd(o.valor_estimado)}</div></td>
                    <td className="w-72 py-2 pr-2"><Pasos etapa={o.etapa} /></td>
                    <td className="py-2 pr-2 text-xs">{d.dias === 0 ? 'Hoy' : d.dias === 1 ? 'Ayer' : `Hace ${d.dias} días`}</td>
                    <td className="py-2"><Insignia e={d.estado} motivo={d.motivo} /></td>
                  </tr>))}</tbody>
              </table>
              {filas.length > 5 && <button className="mt-1 text-xs font-medium text-navy" onClick={() => setAbierto(abierto === a.id ? null : a.id)}>{abierto === a.id ? 'Ver menos' : `Ver los ${filas.length} clientes`}</button>}</div>}
            </div>)
        })}
        {!grupos.length && <p className="p-6 text-center text-sm text-gray-400">No hay clientes abiertos.</p>}
      </div>
    </div>
  )
}
