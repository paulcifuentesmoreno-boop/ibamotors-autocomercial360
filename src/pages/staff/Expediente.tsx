import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase, DEMO } from '../../lib/supabase'
import { useQuery } from '../../lib/data'
import { sincronizarHojas, autoguardarHoja, enviarHoja } from '../../lib/hojas'
import type { Cotizacion, Etapa, Oportunidad } from '../../lib/types'
import { ETAPAS } from '../../lib/types'
import { EtapaBadge, useCambioEtapa } from '../../components/crm'
import { NuevaActividad } from './Agenda'
import { datosConocidos, derivar, expedientesPrevios, soltarDerivados, type Fuentes } from '../../lib/autollenado'
import type { Perfil } from '../../lib/types'
import { OP_SELECT } from './Prospectos'
import { Cargando, useToast } from '../../components/ui'
import { entregarPDF } from '../../components/PdfVisor'
import CampoIdentificacion from '../../components/CampoIdentificacion'
import type { DatosId } from '../../lib/consultaId'
import { errorId, validarEmail } from '../../lib/validate'
import { usd2 } from '../../lib/format'
import { useAuth } from '../../lib/auth'
import Ubicacion from '../../components/Ubicacion'
import { CAMPOS_UBIC, type Ubic } from '../../lib/dpa'
import { CUMP_TXT, estadoCump, estadoFact } from '../../lib/cumplimiento'
import { SECCIONES, DOCUMENTOS, calculos, faltantes, aplicables, esPasaporte, expedientePDF, type Exp, type Documento, claveExp as clave, leerExp as leer } from '../../lib/expediente'

const EJEMPLO: Exp = {
  asesor_ci: '1700000001', jefe_agencia: 'JEFE DE AGENCIA (EJEMPLO)', canal: 'SHOWROOM', prueba_manejo: 'SI', entrada: '30000', forma_pago: 'CREDITO', financiera: 'BANCO (EJEMPLO)', plazo: '36 MESES', leyenda_financiera: 'ENDOSADO',
  seguro: '1800', dispositivo: 'SI', descuento_factura: '2000', detalle_pago: 'RESERVA $5.000 / TRANSFERENCIA $25.000 / SALDO CRÉDITO', ciudad_factura: 'QUITO',
  color: 'BLANCO', chasis: 'LZZEJEMPLO0000001', motor: 'MOTOREJEMPLO01', cilindraje: '12450', tonelaje: '48', ramv: 'EJEMPLO-001', homologacion: 'EJEMPLO-HOMOLOGACION', n_factura: '001-001-000000123',
  tipo_persona: 'NATURAL', cedula: '1712345675', estado_civil: 'CASADO/A', cargas: '2', sexo: 'MASCULINO', profesion: 'INGENIERO', ocupacion: 'TRANSPORTISTA', instruccion: 'SUPERIOR',
  provincia: 'PICHINCHA', canton: 'QUITO', parroquia: 'EJEMPLO', calle_principal: 'AV. EJEMPLO', calle_secundaria: 'CALLE DEMO', numero_casa: 'N10-01', referencia: 'FRENTE AL PARQUE',
  lugar_trabajo: 'TRANSPORTES EJEMPLO', actividad_economica: 'TRANSPORTE DE CARGA PESADA', cargo: 'PROPIETARIO', pep: 'NO',
  ingresos: '6500', egresos: '2500', activos: '180000', pasivos: '40000', anios_trabajo: '8', fondos_origen: 'AHORROS DE LA ACTIVIDAD DE TRANSPORTE', fondos_destino: 'COMPRA DE VEHÍCULO DE TRABAJO',
  medio_pago: 'TRANSFERENCIA', banco: 'BANCO (EJEMPLO)', tipo_cuenta: 'AHORROS', cy_cedula: '0600000004', cy_nombres: 'CÓNYUGE', cy_apellidos: 'EJEMPLO',
  r1_nombre: 'REFERENCIA UNO', r1_parentesco: 'HERMANO', r1_telefono: '0990000001', r1_ciudad: 'QUITO', r2_nombre: 'REFERENCIA DOS', r2_parentesco: 'AMIGO', r2_telefono: '0990000002', r2_ciudad: 'QUITO',
  chofer: 'CHOFER EJEMPLO', chofer_ci: '1700000001', destino: 'QUITO', carroceria: 'PLATAFORMA',
}

const leerFuentes = (d: Exp): Fuentes => { try { return JSON.parse(d._auto || '{}') } catch { return {} } }
/** Combina lo guardado con lo que el CRM ya sabe: nunca pisa lo que el asesor escribió. */
function combinar(base: Exp, extra: { datos: Exp; fuentes: Fuentes }): Exp {
  const f = leerFuentes(base), out: Exp = { ...base }
  for (const [k, v] of Object.entries(extra.datos)) if (!String(out[k] ?? '').trim() || (k === 'provincia' && extra.fuentes[k] === 'Calculado')) { out[k] = v; f[k] = extra.fuentes[k] }
  out._auto = JSON.stringify(f)
  return out
}

export default function Expediente() {
  const { id } = useParams()
  const { perfil } = useAuth()
  const toast = useToast()
  const op = useQuery<Oportunidad>(() => sincronizarHojas().then(() => supabase.from('oportunidades').select(OP_SELECT).eq('id', id!).single()), [id])
  const [d, setD] = useState<Exp | null>(null)
  const [pasoId, setPasoId] = useState('venta')
  const [sel, setSel] = useState<string[]>([])
  const cots = useQuery<Cotizacion[]>(() => supabase.from('cotizaciones').select('*').eq('oportunidad_id', id!).order('created_at', { ascending: false }), [id])
  const { mover, modal } = useCambioEtapa(() => op.recargar())
  const perfiles = useQuery<Perfil[]>(() => supabase.from('perfiles').select('*'))
  const ventas = useQuery<{ id: string; vin: string | null; fecha_entrega: string | null }[]>(() => supabase.from('ventas').select('id, vin, fecha_entrega').eq('oportunidad_id', id!), [id])
  useEffect(() => {
    if (!op.data || d || cots.cargando || perfiles.cargando || ventas.cargando) return
    const o = op.data, guardado = leer(id!) ?? {}
    const cot0 = cots.data?.find(q => q.estado === 'aceptada') ?? cots.data?.[0]
    const previos = expedientesPrevios(o.cliente_id, guardado.cedula ?? o.clientes?.identificacion ?? '', id!)
    let x = combinar({ ...guardado, _cliente_id: o.cliente_id }, datosConocidos(o, cot0, perfiles.data ?? [], previos, ventas.data?.[0]))
    x = combinar(x, derivar(x))
    setD(x)
  }, [op.data, d, id, cots.cargando, cots.data, perfiles.cargando, perfiles.data, ventas.cargando, ventas.data])
  useEffect(() => { if (d) { localStorage.setItem(clave(id!), JSON.stringify(d)); autoguardarHoja(id!, d) } }, [d, id])
  const secciones = useMemo(() => d ? SECCIONES.filter(s => !s.si || s.si(d)) : [], [d])
  if (op.cargando || !d) return <Cargando />
  if (!op.data) return <div>Oportunidad no encontrada o sin permiso.</div>
  const o = op.data
  const fuentes = leerFuentes(d)
  const setVarios = (u: Exp) => { const f = { ...fuentes }; for (const k of Object.keys(u)) delete f[k]; const x = { ...d, ...u, _auto: JSON.stringify(f), _actualizado: new Date().toISOString() }; setD(combinar(x, derivar(x))) }
  const set = (k: string, v: string) => { const f = { ...fuentes }; delete f[k]; const x = { ...soltarDerivados(d, fuentes, k), [k]: v, _auto: JSON.stringify(f), _actualizado: new Date().toISOString() }; setD(combinar(x, derivar(x))) }
  /** Datos de la consulta por cédula o RUC: quita lo que puso la consulta anterior y llena solo lo vacío. */
  const llenarPorId = (n: DatosId | null, origen?: string) => setD(cur => {
    const x = { ...cur! }, f = leerFuentes(x)
    for (const k of Object.keys(f)) if (f[k] === 'SRI' || f[k] === 'CRM') { delete x[k]; delete f[k] }
    const { telefono, ...resto } = n ?? {}, ubic: string[] = [...CAMPOS_UBIC], conUbic = ubic.some(k => x[k])
    // La ubicación va en bloque: no se mezcla el cantón de una fuente con la parroquia de otra.
    const datos = Object.fromEntries(Object.entries({ ...resto, celular: telefono }).filter(([k, v]) => v && !(conUbic && ubic.includes(k))).map(([k, v]) => [k, k === 'email' ? v! : v!.toUpperCase()]))
    const y = combinar({ ...x, _auto: JSON.stringify(f) }, { datos, fuentes: Object.fromEntries(Object.keys(datos).map(k => [k, origen!])) })
    return combinar(y, derivar(y))
  })
  const nAuto = Object.keys(fuentes).filter(k => String(d[k] ?? '').trim()).length
  const origenes = [...new Set(Object.values(fuentes))]
  const cot = cots.data?.find(q => q.estado === 'aceptada') ?? cots.data?.[0]
  const c = calculos(d)
  const falta = faltantes(d)
  const docs = aplicables(d)
  const idx = secciones.findIndex(s => s.id === pasoId)
  const paso = idx < 0 ? secciones.length : idx
  const setPaso = (i: number) => setPasoId(secciones[i]?.id ?? 'docs')
  const esDocs = paso === secciones.length
  const sec = secciones[paso]
  const errores: Record<string, string> = {}
  for (const f of secciones.flatMap(s => s.campos)) if (f.tipo === 'id' || f.tipo === 'cedula') {
    const e = errorId(d[f.k], { pasaporte: esPasaporte(d, f.k), soloCedula: f.tipo === 'cedula' })
    if (e) errores[f.k] = e
  }
  if (!errores.cedula && d.tipo_persona === 'JURIDICA' && d.cedula?.length === 10) errores.cedula = 'Una persona jurídica se registra con RUC (13 dígitos)'
  if (d.email && !validarEmail(d.email)) errores.email = 'Correo no válido'
  if (d.chasis && d.chasis.length !== 17) errores.chasis = 'El VIN debe tener 17 caracteres'

  function generar(lista: Documento[]) {
    const malos = lista.filter(x => faltantes(d!, x).length)
    if (malos.length) return toast(`Complete los datos de: ${malos.map(x => x.titulo).join(', ')}`, 'error')
    if (Object.keys(errores).length) return toast(`Corrija antes de generar: ${secciones.flatMap(s => s.campos).filter(f => errores[f.k]).map(f => f.l).join(', ')}`, 'error')
    setD({ ...d!, _generado: new Date().toISOString(), _docs: String(lista.length) })
    const cl = o.clientes
    if (cl && (!cl.identificacion || !cl.email)) supabase.from('clientes').update({ identificacion: cl.identificacion || d!.cedula, email: cl.email || d!.email }).eq('id', cl.id).then(() => {})
    const vt = ventas.data?.[0]
    if (vt && d!.chasis && !vt.vin) supabase.from('ventas').update({ vin: d!.chasis, fecha_entrega: vt.fecha_entrega || d!.fecha_entrega || null }).eq('id', vt.id).then(() => {})
    entregarPDF(expedientePDF(d!, lista), `Expediente_${d!.cedula}_${lista.length === 1 ? lista[0].id : 'completo'}.pdf`)
    supabase.from('interacciones').insert({ cliente_id: o.cliente_id, oportunidad_id: o.id, usuario_id: perfil?.id, tipo: 'nota', detalle: `Expediente generado: ${lista.map(x => x.titulo).join(', ')}` }).then(() => {})
  }

  return (
    <div className="space-y-5">
      <Link to="/crm/generador" className="text-sm text-gray-500">← Hoja de Negociación</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Hoja de Negociación</h1>
          <p className="text-sm text-gray-500">Reemplaza el Excel "Formato Generador". Se llena una sola vez y genera todos los documentos de cierre.</p></div>
        <div className="text-right text-sm"><div className="text-gray-500">Valor a facturar</div><div className="text-2xl font-bold text-navy">{usd2(c.aFacturar)}</div>
          {d.forma_pago === 'CREDITO' && <div className="text-xs text-gray-500">Financiado: {usd2(c.financiado)}</div>}</div>
      </div>

      <div className="card grid gap-3 p-4 text-sm md:grid-cols-4">
        <div><div className="text-xs font-medium uppercase text-gray-500">Embudo</div>
          <div className="mt-1 flex items-center gap-2"><EtapaBadge e={o.etapa} /><select className="input !w-auto !py-1 text-xs" value={o.etapa} onChange={e => mover(o, e.target.value as Etapa)}>{ETAPAS.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></div>
          {o.etapa === 'ganado' ? <div className="mt-2 text-xs font-medium text-emerald-700">✓ Venta registrada{d.n_factura ? ` · Factura ${d.n_factura}` : ''}</div>
            : estadoCump(d) === 'aprobado' ? <div className="mt-2 text-xs text-gray-600">{estadoFact(d) === 'facturado' ? '✓ Facturada' : 'En Facturación: al facturar pasa a Ganado'}</div>
            : <div className="mt-2 text-xs text-gray-500">Se registra como venta al facturar</div>}</div>
        <div><div className="text-xs font-medium uppercase text-gray-500">Cotización</div>
          {cot ? <><div className="mt-1">N.º {cot.numero} · {usd2(cot.total)} · <b>{cot.estado}</b></div>
            <button className="mt-1 text-xs font-medium text-navy" onClick={() => { const acc = cot.accesorios.reduce((a, x) => a + Number(x.precio), 0); setD({ ...d, precio: String(cot.precio_base), accesorio_valor: String(acc), accesorio_detalle: cot.accesorios.map(x => x.nombre).join(', '), descuento_factura: String(Math.round((Number(cot.precio_base) + acc) * Number(cot.descuento_pct)) / 100), forma_pago: cot.forma_pago === 'credito' ? 'CREDITO' : 'CONTADO', entrada: String(cot.entrada ?? ''), plazo: cot.plazo_meses ? `${cot.plazo_meses} MESES` : 'NO APLICA', seguro: String(cot.seguro ?? '') }); toast('Datos de la cotización cargados') }}>⇣ Usar datos de la cotización</button></>
            : <div className="mt-1 text-gray-500">Sin cotización</div>}
          <Link to={`/crm/cotizador?cliente=${o.cliente_id}&op=${o.id}${o.vehiculo_id ? `&vehiculo=${o.vehiculo_id}` : ''}`} className="mt-1 block text-xs text-navy">+ Nueva cotización</Link></div>
        <div><div className="text-xs font-medium uppercase text-gray-500">Agenda</div>
          <div className="mt-1 text-gray-600">Firma de documentos y entrega</div>
          <div className="mt-1"><NuevaActividad clienteId={o.cliente_id} oportunidadId={o.id} onOk={() => toast('Actividad agendada')} /></div></div>
        <div><div className="text-xs font-medium uppercase text-gray-500">Cliente</div>
          <Link to={`/crm/cliente/${o.cliente_id}`} className="mt-1 block font-medium text-navy">{o.clientes?.nombres} {o.clientes?.apellidos}</Link>
          <div className="text-xs text-gray-500">Asesor: {o.perfiles?.nombre ?? '—'}</div>
          {d._generado && <div className="text-xs text-emerald-700">Documentos generados: {new Date(d._generado).toLocaleString('es-EC')}</div>}</div>
      </div>

      <div className={`flex flex-wrap items-center gap-3 rounded-lg px-4 py-2.5 text-sm ${estadoCump(d) === 'observado' ? 'bg-red-50 text-red-800' : 'bg-gray-100 text-gray-700'}`}>
        <span className={`badge ${CUMP_TXT[estadoCump(d)].c}`}>{CUMP_TXT[estadoCump(d)].t}</span>
        <span className={`badge ${estadoFact(d) === 'facturado' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-700'}`}>{estadoFact(d) === 'facturado' ? `Facturado ${d.n_factura ?? ''}` : 'Sin facturar'}</span>
        {estadoCump(d) === 'observado' && <><span><b>Observación:</b> {d._cump_obs}</span>
          <button className="ml-auto text-xs font-semibold underline" onClick={() => { setD({ ...d, _cump_estado: 'pendiente', _cump_obs: '' }); enviarHoja(id!, { _cump_estado: 'pendiente', _cump_obs: '' }); toast('Reenviado a Cumplimiento para revisión') }}>Ya corregí: reenviar a Cumplimiento</button></>}
        {estadoCump(d) === 'pendiente' && <span className="text-xs">Flujo: asesor completa la hoja → Cumplimiento revisa → Facturación factura → entrega.</span>}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">
        <span>⚡ <b>{nAuto} datos se llenaron solos</b> desde {origenes.join(', ') || 'el CRM'}. El asesor solo completa lo que falta{falta.length ? `: ${falta.length} datos obligatorios` : ''}.</span>
        {falta.length > 0 && <button className="ml-auto text-xs font-semibold underline" onClick={() => { const s = secciones.findIndex(x => x.campos.some(c => c.req && !String(d[c.k] ?? '').trim())); setPaso(s < 0 ? secciones.length : s) }}>Ir al primer dato faltante →</button>}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {secciones.map((s, i) => { const f = s.campos.filter(x => x.req && !String(d[x.k] ?? '').trim()).length; return (
          <button key={s.id} onClick={() => setPaso(i)} className={`rounded-lg border px-3 py-1.5 text-xs ${paso === i ? 'marca-grad border-transparent text-white' : 'bg-white'}`}>
            {s.titulo} {f ? <span className={`ml-1 rounded-full px-1.5 ${paso === i ? 'bg-white/25' : 'bg-red-100 text-red-700'}`}>{f}</span> : <span className="ml-1">✓</span>}</button>) })}
        <button onClick={() => setPaso(secciones.length)} className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${esDocs ? 'marca-grad border-transparent text-white' : 'bg-white'}`}>📄 Documentos ({docs.length})</button>
      </div>

      {!esDocs && sec && <div className="card p-5">
        <h2 className="mb-4 font-semibold">{sec.titulo}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sec.campos.filter(f => f.tipo !== 'oculto').map(f => <div key={f.k} className={f.ancho === 2 ? 'sm:col-span-2 lg:col-span-3' : ''}>
            <label className="label flex items-center gap-1">{f.l}{f.req && <span className="text-red-600"> *</span>}{fuentes[f.k] && String(d[f.k] ?? '').trim() && <span className="ml-auto rounded bg-emerald-50 px-1.5 text-[10px] font-normal text-emerald-700" title="Llenado automáticamente; puede corregirlo">⚡ {fuentes[f.k]}</span>}</label>
            {f.tipo === 'ubicacion' ? <Ubicacion v={d as Ubic} onChange={u => setVarios(u as Exp)} req />
              : f.tipo === 'id' || f.tipo === 'cedula' ? <CampoIdentificacion id={`exp-${f.k}`} value={d[f.k] ?? ''} onChange={v => set(f.k, v)} soloCedula={f.tipo === 'cedula'} error={errores[f.k]} onDatos={f.k === 'cedula' ? llenarPorId : undefined}
                  pasaporte={esPasaporte(d, f.k)} onPasaporte={p => f.k === 'cedula' ? set('factura_con', p ? 'PASAPORTE' : '') : set(`${f.k}_pas`, p ? 'SI' : '')} />
              : f.tipo === 'select' ? <select className="input" value={d[f.k] ?? ''} onChange={e => set(f.k, e.target.value)}><option value="">—</option>{f.op!.map(x => <option key={x}>{x}</option>)}</select>
              : f.tipo === 'area' ? <textarea className="input" rows={2} value={d[f.k] ?? ''} onChange={e => set(f.k, e.target.value)} />
              : <input className={`input ${errores[f.k] ? '!border-red-500' : ''}`} type={f.tipo === 'numero' ? 'number' : f.tipo === 'fecha' ? 'date' : 'text'} value={d[f.k] ?? ''} onChange={e => set(f.k, f.tipo ? e.target.value : e.target.value.toUpperCase())} />}
            {errores[f.k] && f.tipo !== 'id' && f.tipo !== 'cedula' && <div className="mt-0.5 text-xs text-red-600">{errores[f.k]}</div>}
          </div>)}
        </div>
        {sec.id === 'venta' && <div className="mt-4 grid gap-2 rounded-lg bg-gray-50 p-3 text-sm sm:grid-cols-4">
          <div><span className="text-gray-500">PVP + accesorios</span><div className="font-semibold">{usd2(c.total)}</div></div>
          <div><span className="text-gray-500">Descuento total</span><div className="font-semibold">{(c.pctDscto * 100).toFixed(2)} %</div></div>
          <div><span className="text-gray-500">A facturar</span><div className="font-semibold">{usd2(c.aFacturar)}</div></div>
          <div><span className="text-gray-500">Financiado</span><div className="font-semibold">{usd2(c.financiado)}</div></div>
        </div>}
        <div className="mt-5 flex justify-between">
          <button className="btn-outline" disabled={paso === 0} onClick={() => setPaso(paso - 1)}>← Anterior</button>
          <span className="self-center text-xs text-gray-400">Se guarda automáticamente</span>
          <button className="btn-primary" onClick={() => setPaso(paso + 1)}>Siguiente →</button>
        </div>
      </div>}

      {esDocs && <div className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Documentos del expediente</h2>
          <div className="flex flex-wrap gap-2">
            {DEMO && <button className="btn-outline" onClick={() => { const f = { ...fuentes }; Object.keys(EJEMPLO).forEach(k => { if (!String(d[k] ?? '').trim()) delete f[k] }); setD({ ...d, ...Object.fromEntries(Object.entries(EJEMPLO).filter(([k]) => !String(d[k] ?? '').trim() || !fuentes[k])), email: d.email || 'cliente@ejemplo.com', _auto: JSON.stringify(f) }); toast('Expediente llenado con datos ficticios') }}>Completar lo que falta (ejemplo)</button>}
            <button className="btn-outline" disabled={!sel.length} onClick={() => generar(docs.filter(x => sel.includes(x.id)))}>Generar seleccionados ({sel.length})</button>
            <button className="btn-primary" onClick={() => generar(docs)}>Generar expediente completo</button>
          </div>
        </div>
        {falta.length > 0 && <div className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Faltan {falta.length} datos obligatorios: {falta.slice(0, 8).join(', ')}{falta.length > 8 ? '…' : ''}</div>}
        <div className="divide-y">
          {DOCUMENTOS.map(x => { const ap = docs.includes(x); const f = faltantes(d, x); return (
            <div key={x.id} className={`flex items-center gap-3 py-2.5 text-sm ${ap ? '' : 'opacity-40'}`}>
              <input type="checkbox" disabled={!ap} checked={sel.includes(x.id)} onChange={e => setSel(e.target.checked ? [...sel, x.id] : sel.filter(y => y !== x.id))} />
              <div className="flex-1"><div className="font-medium">{x.titulo} <span className="ml-1 rounded bg-gray-100 px-1.5 text-[10px] font-normal text-gray-500">Excel: {x.hoja}</span></div><div className="text-xs text-gray-500">{ap ? x.descripcion : 'No aplica a esta venta'}</div></div>
              {ap && (f.length ? <span className="badge bg-red-100 text-red-700" title={f.join(', ')}>Faltan {f.length}</span> : <span className="badge bg-emerald-100 text-emerald-800">Listo</span>)}
              {ap && <button className="text-xs text-navy disabled:text-gray-300" disabled={!!f.length} onClick={() => generar([x])}>Ver PDF</button>}
            </div>) })}
        </div>
        <p className="mt-4 text-xs text-gray-500">Los textos legales son referenciales y deben ser validados por Legal y el Oficial de Cumplimiento. Cada generación queda registrada en el historial del cliente.</p>
      </div>}
      {modal}
    </div>
  )
}
