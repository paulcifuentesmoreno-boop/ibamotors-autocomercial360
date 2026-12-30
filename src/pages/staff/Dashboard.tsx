import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { supabase } from '../../lib/supabase'
import { useQuery } from '../../lib/data'
import type { Marca, Oportunidad, Perfil, Sucursal } from '../../lib/types'
import { ETAPAS, MOTIVOS } from '../../lib/types'
import { Cargando } from '../../components/ui'
import { EtapaBadge } from '../../components/crm'
import { usd, nombreVehiculo, fecha } from '../../lib/format'
import { OP_SELECT } from './Prospectos'
import SeguimientoAsesores from '../../components/SeguimientoAsesores'

/** Colores base de IBAMOTORS: rojo → naranja, con grafito para contraste. */
const ROJO = '#CB071D', NARANJA = '#F2611D'
const DONA = ['#CB071D', '#E2341E', '#F2611D', '#F79A6B', '#3A3F4B', '#8A909C']
const ABIERTA = (o: Oportunidad) => !['ganado', 'perdido'].includes(o.etapa)
const SIN_SEG = (o: Oportunidad) => ABIERTA(o) && (Date.now() - new Date(o.updated_at).getTime()) > 3 * 864e5

type Foco = 'prospectos' | 'nuevos' | 'contactados' | 'cotizaciones' | 'ventas' | 'conversion' | 'valor' | 'cumplimiento' | 'sinseg'
const FOCO_TXT: Record<Foco, string> = {
  prospectos: 'Todos los prospectos', nuevos: 'Prospectos nuevos sin contactar', contactados: 'Prospectos contactados', cotizaciones: 'Prospectos con cotización',
  ventas: 'Ventas cerradas', conversion: 'Negociaciones cerradas (ganadas y perdidas)', valor: 'Ventas cerradas por valor', cumplimiento: 'Ventas que suman a la meta', sinseg: 'Abiertos sin seguimiento hace más de 3 días',
}

function agrupar<T>(xs: T[], k: (x: T) => string, v: (x: T) => number = () => 1) {
  const m: Record<string, number> = {}
  for (const x of xs) { const kk = k(x); m[kk] = (m[kk] || 0) + v(x) }
  return Object.entries(m).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
}

export default function Dashboard() {
  const hace30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)
  const [desde, setDesde] = useState(hace30), [hasta, setHasta] = useState(new Date().toISOString().slice(0, 10))
  const [suc, setSuc] = useState(''), [ase, setAse] = useState(''), [mar, setMar] = useState(''), [cat, setCat] = useState('')
  const [foco, setFoco] = useState<Foco | null>(null)
  const [etapa, setEtapa] = useState(''), [motivo, setMotivo] = useState('')
  const q = useQuery<Oportunidad[]>(() => supabase.from('oportunidades').select(OP_SELECT).gte('created_at', desde).lte('created_at', hasta + 'T23:59:59').limit(5000), [desde, hasta])
  const cots = useQuery<{ id: string; created_at: string; asesor_id: string | null; oportunidad_id: string | null }[]>(() => supabase.from('cotizaciones').select('id, created_at, asesor_id, oportunidad_id').gte('created_at', desde).lte('created_at', hasta + 'T23:59:59'), [desde, hasta])
  const vistas = useQuery<{ id: string; vistas: number; anio: number; version: string; modelos: { nombre: string; marcas: { nombre: string } } }[]>(() => supabase.from('vehiculos').select('id, vistas, anio, version, modelos(nombre, marcas(nombre))').order('vistas', { ascending: false }).limit(6))
  const todas = useQuery<Oportunidad[]>(() => supabase.from('oportunidades').select(OP_SELECT).limit(5000))
  const sucs = useQuery<Sucursal[]>(() => supabase.from('sucursales').select('*')).data ?? []
  const ases = useQuery<Perfil[]>(() => supabase.from('perfiles').select('*').in('rol', ['asesor', 'supervisor'])).data ?? []
  const mars = useQuery<Marca[]>(() => supabase.from('marcas').select('*')).data ?? []

  // 1) Filtros generales (barra superior)
  const ops = useMemo(() => (q.data ?? []).filter(o => (!suc || o.sucursal_id === suc) && (!ase || o.asesor_id === ase) && (!mar || o.vehiculos?.modelos?.marca_id === mar) && (!cat || o.vehiculos?.modelos?.categoria === cat || o.clientes?.tipo_vehiculo_interes === cat)), [q.data, suc, ase, mar, cat])
  const cotsF = (cots.data ?? []).filter(c => !ase || c.asesor_id === ase)
  const conCot = new Set(cotsF.map(c => c.oportunidad_id))
  const nombreAse = (id: string | null) => ases.find(a => a.id === id)?.nombre || 'Sin asignar'
  const meta = ases.filter(a => !ase || a.id === ase).filter(a => !suc || a.sucursal_id === suc).reduce((s, a) => s + Number(a.meta_mensual || 0), 0)

  // 2) Indicadores (siempre sobre el total filtrado, para comparar)
  const ganadasT = ops.filter(o => o.etapa === 'ganado')
  const valorT = ganadasT.reduce((s, o) => s + Number(o.valor_venta ?? o.valor_estimado ?? 0), 0)
  const cerradasT = ops.filter(o => ['ganado', 'perdido'].includes(o.etapa)).length
  const pct = meta ? Math.round(valorT / meta * 100) : 0

  // 3) Foco: al hacer clic en un indicador o en una gráfica, todo lo de abajo muestra solo ese dato
  const reglaFoco: Record<Foco, (o: Oportunidad) => boolean> = {
    prospectos: () => true, nuevos: o => o.etapa === 'nuevo', contactados: o => o.etapa !== 'nuevo', cotizaciones: o => conCot.has(o.id),
    ventas: o => o.etapa === 'ganado', valor: o => o.etapa === 'ganado', cumplimiento: o => o.etapa === 'ganado', conversion: o => ['ganado', 'perdido'].includes(o.etapa), sinseg: SIN_SEG,
  }
  const vis = ops.filter(o => (!foco || reglaFoco[foco](o)) && (!etapa || o.etapa === etapa) && (!motivo || o.motivo_perdida === motivo))
  const ganadas = vis.filter(o => o.etapa === 'ganado')
  const embudo = ETAPAS.map(e => ({ id: e.id, name: e.nombre, value: vis.filter(o => o.etapa === e.id).length }))
  const porAsesor = agrupar(ganadas.length ? ganadas : vis, o => nombreAse(o.asesor_id), o => ganadas.length ? Number(o.valor_venta ?? 0) : 1).map(x => ({ ...x, id: ases.find(a => a.nombre === x.name)?.id ?? '' }))
  const perdidas = agrupar(vis.filter(o => o.motivo_perdida), o => o.motivo_perdida!).map(x => ({ ...x, id: x.name, name: MOTIVOS.find(m => m.id === x.name)!.nombre }))
  const masVendidos = agrupar(ganadas.filter(o => o.vehiculos), o => nombreVehiculo(o.vehiculos)).slice(0, 6)
  const dias = useMemo(() => {
    const out: { d: string; Prospectos: number; Ventas: number }[] = []
    for (let t = new Date(desde + 'T12:00:00'); t <= new Date(hasta + 'T12:00:00'); t = new Date(t.getTime() + 864e5)) {
      const k = t.toISOString().slice(0, 10)
      out.push({ d: k.slice(8) + '/' + k.slice(5, 7), Prospectos: vis.filter(o => o.created_at.slice(0, 10) === k).length, Ventas: vis.filter(o => o.etapa === 'ganado' && (o.cerrada_at ?? o.updated_at).slice(0, 10) === k).length })
    }
    return out
  }, [vis, desde, hasta])
  const hayFiltro = !!(foco || etapa || motivo)
  const limpiar = () => { setFoco(null); setEtapa(''); setMotivo('') }
  const alternar = (f: Foco) => { setFoco(foco === f ? null : f); setEtapa(''); setMotivo('') }

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div className="relative overflow-hidden rounded-2xl bg-ink p-5 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full opacity-40 blur-3xl" style={{ background: `radial-gradient(circle, ${NARANJA}, transparent 70%)` }} />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-96 rounded-full opacity-30 blur-3xl" style={{ background: `radial-gradient(circle, ${ROJO}, transparent 70%)` }} />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div><div className="text-xs font-semibold uppercase tracking-[.2em] text-orange-300">IBAMOTORS · Panel gerencial</div>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Dashboard comercial</h1>
            <p className="mt-1 text-sm text-gray-300">Del {fecha(desde)} al {fecha(hasta)} · Haga clic en cualquier indicador o gráfica para ver solo ese dato.</p></div>
          <div className="text-right"><div className="text-xs uppercase tracking-wide text-gray-400">Valor vendido</div>
            <div className="bg-gradient-to-r from-[#F79A6B] to-[#F2611D] bg-clip-text text-3xl font-extrabold text-transparent">{usd(valorT)}</div>
            {meta > 0 && <div className="mt-1 flex items-center justify-end gap-2 text-xs text-gray-300"><div className="h-1.5 w-32 overflow-hidden rounded-full bg-white/15"><div className="marca-grad h-full rounded-full" style={{ width: `${Math.min(100, pct)}%` }} /></div>{pct}% de la meta</div>}</div>
        </div>
        <div className="relative mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Filtro><input type="date" className="w-full bg-transparent outline-none [color-scheme:dark]" value={desde} onChange={e => setDesde(e.target.value)} /></Filtro>
          <Filtro><input type="date" className="w-full bg-transparent outline-none [color-scheme:dark]" value={hasta} onChange={e => setHasta(e.target.value)} /></Filtro>
          <Filtro><select className="w-full bg-transparent outline-none" value={ase} onChange={e => setAse(e.target.value)}><option className="text-ink" value="">Todos los asesores</option>{ases.map(s => <option className="text-ink" key={s.id} value={s.id}>{s.nombre || s.email}</option>)}</select></Filtro>
          <Filtro><select className="w-full bg-transparent outline-none" value={cat} onChange={e => setCat(e.target.value)}><option className="text-ink" value="">Todas las categorías</option><option className="text-ink" value="suv">SUV</option><option className="text-ink" value="camioneta">Camionetas</option><option className="text-ink" value="camion">Camiones</option></select></Filtro>
          <Filtro><select className="w-full bg-transparent outline-none" value={mar} onChange={e => setMar(e.target.value)}><option className="text-ink" value="">Todas las marcas</option>{mars.map(s => <option className="text-ink" key={s.id} value={s.id}>{s.nombre}</option>)}</select></Filtro>
          <Filtro><select className="w-full bg-transparent outline-none" value={suc} onChange={e => setSuc(e.target.value)}><option className="text-ink" value="">{sucs.length === 1 ? sucs[0].nombre : 'Todas las sucursales'}</option>{sucs.length > 1 && sucs.map(s => <option className="text-ink" key={s.id} value={s.id}>{s.nombre}</option>)}</select></Filtro>
        </div>
      </div>

      {q.cargando ? <Cargando /> : <>
        {/* Indicadores: cada uno filtra */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
          <Indicador icono="👥" titulo="Prospectos" valor={ops.length} activo={foco === 'prospectos'} onClick={() => alternar('prospectos')} />
          <Indicador icono="✨" titulo="Nuevos" valor={ops.filter(o => o.etapa === 'nuevo').length} sub="Sin contactar" activo={foco === 'nuevos'} onClick={() => alternar('nuevos')} />
          <Indicador icono="📞" titulo="Contactados" valor={ops.filter(o => o.etapa !== 'nuevo').length} activo={foco === 'contactados'} onClick={() => alternar('contactados')} />
          <Indicador icono="📄" titulo="Cotizaciones" valor={cotsF.length} sub={`${ops.filter(o => conCot.has(o.id)).length} clientes`} activo={foco === 'cotizaciones'} onClick={() => alternar('cotizaciones')} />
          <Indicador icono="🏁" titulo="Ventas" valor={ganadasT.length} activo={foco === 'ventas'} onClick={() => alternar('ventas')} />
          <Indicador icono="📈" titulo="Conversión" valor={ops.length ? `${(ganadasT.length / ops.length * 100).toFixed(1)}%` : '—'} sub={cerradasT ? `${(ganadasT.length / cerradasT * 100).toFixed(0)}% de cerradas` : ''} activo={foco === 'conversion'} onClick={() => alternar('conversion')} />
          <Indicador icono="💵" titulo="Valor vendido" valor={usd(valorT)} activo={foco === 'valor'} onClick={() => alternar('valor')} />
          <Indicador icono="🎯" titulo="Cumplimiento" valor={meta ? `${pct}%` : '—'} sub={meta ? `Meta ${usd(meta)}` : 'Defina metas'} barra={meta ? pct : undefined} activo={foco === 'cumplimiento'} onClick={() => alternar('cumplimiento')} />
        </div>
        {ops.filter(SIN_SEG).length > 0 && <button onClick={() => alternar('sinseg')} className={`flex w-full items-center gap-2 rounded-xl px-4 py-2.5 text-left text-sm transition ${foco === 'sinseg' ? 'marca-grad text-white shadow' : 'bg-gradient-to-r from-red-50 to-orange-50 text-red-800 hover:shadow'}`}>
          ⚠ <b>{ops.filter(SIN_SEG).length}</b> oportunidad(es) abiertas sin seguimiento hace más de 3 días <span className="ml-auto text-xs underline">{foco === 'sinseg' ? 'Quitar filtro' : 'Ver solo estas'}</span></button>}

        {/* Filtro activo */}
        {hayFiltro && <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-orange-200 bg-white/95 px-4 py-2 text-sm shadow-sm backdrop-blur">
          <span className="text-gray-500">Mostrando:</span>
          {foco && <Chip onX={() => setFoco(null)}>{FOCO_TXT[foco]}</Chip>}
          {etapa && <Chip onX={() => setEtapa('')}>Etapa: {ETAPAS.find(e => e.id === etapa)?.nombre}</Chip>}
          {motivo && <Chip onX={() => setMotivo('')}>Pérdida: {MOTIVOS.find(m => m.id === motivo)?.nombre}</Chip>}
          <span className="font-semibold">{vis.length} registro(s)</span>
          <button className="ml-auto text-xs font-medium text-navy" onClick={limpiar}>Quitar todos los filtros</button>
        </div>}

        {/* Gráficas */}
        <div className="grid gap-5 lg:grid-cols-2">
          <Tarjeta titulo="Embudo por etapa" ayuda="Clic en una barra para ver esa etapa">
            <ResponsiveContainer><BarChart data={embudo} layout="vertical" margin={{ left: 8, right: 24 }}>
              <defs><linearGradient id="gH" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={ROJO} /><stop offset="100%" stopColor={NARANJA} /></linearGradient></defs>
              <CartesianGrid stroke="#eef0f3" horizontal={false} /><XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: '#374151' }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: '#fff4ee' }} contentStyle={TT} />
              <Bar dataKey="value" name="Oportunidades" radius={[0, 6, 6, 0]} barSize={16} className="cursor-pointer" onClick={(x: { payload?: { id: string } }) => { const id = x.payload?.id ?? ''; setEtapa(etapa === id ? '' : id) }}>
                {embudo.map(e => <Cell key={e.id} fill="url(#gH)" opacity={!etapa || etapa === e.id ? 1 : 0.25} />)}
              </Bar></BarChart></ResponsiveContainer>
          </Tarjeta>
          <Tarjeta titulo="Evolución diaria" ayuda={<Leyenda items={[['Prospectos que ingresan', NARANJA], ['Ventas cerradas', ROJO]]} />}>
            <ResponsiveContainer><AreaChart data={dias} margin={{ left: -16, right: 8 }}>
              <defs>
                <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={NARANJA} stopOpacity={0.45} /><stop offset="100%" stopColor={NARANJA} stopOpacity={0} /></linearGradient>
                <linearGradient id="gV" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={ROJO} stopOpacity={0.55} /><stop offset="100%" stopColor={ROJO} stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid stroke="#eef0f3" vertical={false} /><XAxis dataKey="d" tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} /><Tooltip contentStyle={TT} />
              <Area type="monotone" dataKey="Prospectos" stroke={NARANJA} strokeWidth={2} fill="url(#gP)" />
              <Area type="monotone" dataKey="Ventas" stroke={ROJO} strokeWidth={2} fill="url(#gV)" />
            </AreaChart></ResponsiveContainer>
          </Tarjeta>
          <Tarjeta titulo={ganadas.length ? 'Ventas por asesor (USD)' : 'Oportunidades por asesor'} ayuda="Clic en una barra para ver solo ese asesor">
            {porAsesor.length ? <ResponsiveContainer><BarChart data={porAsesor} margin={{ left: -4, right: 8 }}>
              <defs><linearGradient id="gV2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={NARANJA} /><stop offset="100%" stopColor={ROJO} /></linearGradient></defs>
              <CartesianGrid stroke="#eef0f3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11, fill: '#374151' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={v => ganadas.length ? `$${Math.round(v / 1000)}k` : String(v)} tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip cursor={{ fill: '#fff4ee' }} contentStyle={TT} formatter={v => ganadas.length ? usd(Number(v)) : String(v)} />
              <Bar dataKey="value" name={ganadas.length ? 'Ventas' : 'Oportunidades'} radius={[6, 6, 0, 0]} barSize={42} className="cursor-pointer" onClick={(x: { payload?: { id: string } }) => { const id = x.payload?.id ?? ''; setAse(ase === id ? '' : id) }}>
                {porAsesor.map(a => <Cell key={a.name} fill="url(#gV2)" />)}
              </Bar></BarChart></ResponsiveContainer> : <SinDatos />}
          </Tarjeta>
          <Tarjeta titulo="Motivos de pérdida" ayuda="Clic en un segmento para ver esos casos">
            {perdidas.length ? <div className="flex h-full items-center gap-4">
              <div className="relative h-full flex-1"><ResponsiveContainer><PieChart>
                <Pie animationDuration={500} data={perdidas} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="88%" paddingAngle={2} stroke="#fff" strokeWidth={2} className="cursor-pointer" onClick={(x: { payload?: { id: string } }) => { const id = x.payload?.id ?? ''; setMotivo(motivo === id ? '' : id) }}>
                  {perdidas.map((p, i) => <Cell key={p.id} fill={DONA[i % DONA.length]} opacity={!motivo || motivo === p.id ? 1 : 0.3} />)}</Pie><Tooltip contentStyle={TT} /></PieChart></ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><div className="text-2xl font-bold">{perdidas.reduce((s, p) => s + p.value, 0)}</div><div className="text-[11px] text-gray-500">perdidas</div></div></div>
              <ul className="w-44 space-y-1.5 text-xs">{perdidas.map((p, i) => <li key={p.id}><button onClick={() => setMotivo(motivo === p.id ? '' : p.id)} className={`flex w-full items-center gap-2 rounded px-1 text-left hover:bg-gray-50 ${motivo === p.id ? 'font-semibold' : ''}`}><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: DONA[i % DONA.length] }} /><span className="flex-1">{p.name}</span><span className="text-gray-500">{p.value}</span></button></li>)}</ul>
            </div> : <SinDatos />}
          </Tarjeta>
          <Ranking titulo="Vehículos más vendidos" filas={masVendidos.map(v => [v.name, v.value])} sufijo="" vacio="Sin ventas con este filtro" />
          <Ranking titulo="Vehículos más consultados (web)" filas={(vistas.data ?? []).map(v => [`${v.modelos?.marcas?.nombre ?? ''} ${v.modelos?.nombre ?? ''} ${v.version}`, v.vistas])} sufijo=" vistas" vacio="Sin datos" />
        </div>

        {/* Detalle del dato seleccionado */}
        {hayFiltro && <div className="card overflow-hidden">
          <div className="marca-grad px-4 py-2.5 text-sm font-semibold text-white">Detalle · {foco ? FOCO_TXT[foco] : 'Selección'} ({vis.length})</div>
          <div className="max-h-[420px] overflow-auto"><table className="w-full min-w-[760px] text-sm">
            <thead className="sticky top-0 bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="p-2.5">Cliente</th><th className="p-2.5">Vehículo</th><th className="p-2.5">Asesor</th><th className="p-2.5">Etapa</th><th className="p-2.5 text-right">Valor</th><th className="p-2.5">Ingreso</th></tr></thead>
            <tbody>{vis.slice(0, 200).map(o => <tr key={o.id} className="border-t hover:bg-orange-50/40">
              <td className="p-2.5"><Link className="font-medium hover:text-navy" to={`/crm/cliente/${o.cliente_id}`}>{o.clientes?.nombres} {o.clientes?.apellidos}</Link></td>
              <td className="p-2.5">{o.vehiculos ? nombreVehiculo(o.vehiculos) : '—'}</td><td className="p-2.5">{nombreAse(o.asesor_id)}</td>
              <td className="p-2.5"><EtapaBadge e={o.etapa} /></td><td className="p-2.5 text-right">{usd(o.valor_venta ?? o.valor_estimado)}</td><td className="p-2.5 text-gray-500">{fecha(o.created_at)}</td></tr>)}
              {!vis.length && <tr><td colSpan={6} className="p-6 text-center text-gray-500">No hay registros con este filtro.</td></tr>}</tbody>
          </table></div>
        </div>}

        <SeguimientoAsesores ops={(todas.data ?? []).filter(o => (!suc || o.sucursal_id === suc) && (!ase || o.asesor_id === ase))} asesores={ases.filter(a => a.rol === 'asesor' && (!ase || a.id === ase))} />
      </>}
    </div>
  )
}

const TT = { borderRadius: 10, border: '1px solid #f1d5c8', boxShadow: '0 6px 20px rgba(0,0,0,.08)', fontSize: 12 }
function Filtro({ children }: { children: ReactNode }) { return <div className="rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-sm text-white backdrop-blur hover:bg-white/15">{children}</div> }
function Chip({ children, onX }: { children: ReactNode; onX: () => void }) { return <span className="marca-grad inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-medium text-white">{children}<button onClick={onX} aria-label="Quitar" className="opacity-80 hover:opacity-100">✕</button></span> }
function Indicador({ icono, titulo, valor, sub, barra, activo, onClick }: { icono: string; titulo: string; valor: ReactNode; sub?: string; barra?: number; activo: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} title="Clic para ver solo este dato" className={`group relative overflow-hidden rounded-2xl p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${activo ? 'marca-grad text-white ring-2 ring-orange-300' : 'border border-gray-100 bg-white'}`}>
      {!activo && <div className="marca-grad absolute inset-x-0 top-0 h-1" />}
      <div className="flex items-center justify-between gap-2"><span className={`text-[10.5px] font-semibold uppercase leading-tight tracking-wide ${activo ? 'text-white/85' : 'text-gray-500'}`}>{titulo}</span>
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs ${activo ? 'bg-white/20' : 'bg-gradient-to-br from-red-50 to-orange-100'}`}>{icono}</span></div>
      <div className={`mt-2 truncate font-extrabold ${String(valor).length > 7 ? 'text-xl' : 'text-2xl'} ${activo ? '' : 'bg-gradient-to-r from-[#CB071D] to-[#F2611D] bg-clip-text text-transparent'}`}>{valor}</div>
      {barra !== undefined && <div className={`mt-1.5 h-1.5 overflow-hidden rounded-full ${activo ? 'bg-white/25' : 'bg-gray-100'}`}><div className={`h-full rounded-full ${activo ? 'bg-white' : 'marca-grad'}`} style={{ width: `${Math.min(100, barra)}%` }} /></div>}
      {sub && <div className={`mt-1 text-xs ${activo ? 'text-white/80' : 'text-gray-500'}`}>{sub}</div>}
    </button>
  )
}
function Tarjeta({ titulo, ayuda, children }: { titulo: string; ayuda?: ReactNode; children: ReactNode }) {
  return <div className="card p-4"><div className="mb-2 flex items-baseline justify-between gap-2"><h3 className="font-semibold">{titulo}</h3>{ayuda && <span className="text-[11px] text-gray-400">{ayuda}</span>}</div><div className="h-64">{children}</div></div>
}
function Leyenda({ items }: { items: [string, string][] }) { return <div className="flex gap-3 text-[11px] text-gray-600">{items.map(([t, c]) => <span key={t} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{t}</span>)}</div> }
function Ranking({ titulo, filas, sufijo, vacio }: { titulo: string; filas: [string, number][]; sufijo: string; vacio: string }) {
  const max = Math.max(1, ...filas.map(f => f[1]))
  return <div className="card p-4"><h3 className="mb-3 font-semibold">{titulo}</h3>
    {filas.length ? <ul className="space-y-2.5">{filas.map(([n, v], i) => <li key={n} className="text-sm"><div className="mb-1 flex justify-between gap-3"><span className="truncate"><span className="mr-2 text-xs font-bold text-orange-500">{i + 1}</span>{n}</span><span className="shrink-0 font-semibold">{v}{sufijo}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="marca-grad h-full rounded-full" style={{ width: `${v / max * 100}%` }} /></div></li>)}</ul>
      : <p className="text-sm text-gray-400">{vacio}</p>}</div>
}
function SinDatos() { return <div className="flex h-full items-center justify-center text-sm text-gray-400">Sin datos con este filtro</div> }
