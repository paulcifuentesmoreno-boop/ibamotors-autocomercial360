import { useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useQuery } from '../../lib/data'
import { sincronizarHojas } from '../../lib/hojas'
import type { Cotizacion, Oportunidad, Perfil } from '../../lib/types'
import { OP_SELECT } from './Prospectos'
import { Cargando, Kpi, Modal, useToast } from '../../components/ui'
import { entregarPDF } from '../../components/PdfVisor'
import { usd2, nombreVehiculo, fecha } from '../../lib/format'
import { useAuth } from '../../lib/auth'
import { DOCUMENTOS, calculos, expedientePDF, type Exp } from '../../lib/expediente'
import { expCompleto, estadoCump, estadoFact, guardarExp, pagos, type Pago } from '../../lib/cumplimiento'

type Fila = { o: Oportunidad; d: Exp }
const resumen = (d: Exp) => { const c = calculos(d), pg = pagos(d).reduce((s, p) => s + p.monto, 0), cliente = c.aFacturar - c.financiado - c.usadoNeto; return { ...c, pagado: pg, cliente, saldo: cliente - pg } }

/** Bandeja de Facturación / Caja: solo ventas aprobadas por Cumplimiento. */
export default function Facturacion() {
  const { perfil, tiene } = useAuth()
  const toast = useToast()
  const q = useQuery<Oportunidad[]>(() => sincronizarHojas().then(() => supabase.from('oportunidades').select(OP_SELECT).in('etapa', ['negociacion', 'financiamiento', 'reservado', 'ganado'])))
  const cots = useQuery<Cotizacion[]>(() => supabase.from('cotizaciones').select('*'))
  const perf = useQuery<Perfil[]>(() => supabase.from('perfiles').select('*'))
  const [ver, setVer] = useState(0)
  const [filtro, setFiltro] = useState<'pendiente' | 'facturado'>('pendiente')
  const [sel, setSel] = useState<Fila | null>(null)
  const [f, setF] = useState<Record<string, string>>({})
  const [pago, setPago] = useState({ fecha: new Date().toISOString().slice(0, 10), concepto: 'ENTRADA', medio: 'TRANSFERENCIA', monto: '' })
  const filas: Fila[] = useMemo(() => (q.data ?? []).map(o => ({ o, d: expCompleto(o, cots.data ?? [], perf.data ?? []) })).filter((x): x is Fila => !!x.d && estadoCump(x.d) === 'aprobado'), [q.data, cots.data, perf.data, ver]) // eslint-disable-line react-hooks/exhaustive-deps
  const puede = tiene('facturacion', 'admin')
  if (q.cargando || cots.cargando || perf.cargando) return <Cargando />
  const vis = filas.filter(x => estadoFact(x.d) === filtro)
  const abrir = (x: Fila) => { setSel(x); setF({ n_factura: x.d.n_factura ?? '', fecha_factura: x.d.fecha_factura ?? new Date().toISOString().slice(0, 10), chasis: x.d.chasis ?? '', motor: x.d.motor ?? '', ramv: x.d.ramv ?? '' }) }
  const refrescar = (d: Exp) => { setSel(s => s && { ...s, d }); setVer(v => v + 1) }

  function agregarPago() {
    if (!sel || !Number(pago.monto)) return toast('Ingrese el monto', 'error')
    const lista: Pago[] = [...pagos(sel.d), { fecha: pago.fecha, concepto: pago.concepto, medio: pago.medio, monto: Number(pago.monto) }]
    const c = { _pagos: JSON.stringify(lista) }; guardarExp(sel.o.id, c); refrescar({ ...sel.d, ...c }); setPago({ ...pago, monto: '' }); toast('Pago registrado')
  }
  async function facturar() {
    if (!sel) return
    if (!f.n_factura?.trim()) return toast('Ingrese el número de factura', 'error')
    if ((f.chasis ?? '').trim().length !== 17) return toast('El chasis (VIN) debe tener 17 caracteres', 'error')
    if (!f.motor?.trim()) return toast('Ingrese el número de motor', 'error')
    const cambios: Exp = { ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim().toUpperCase()])), fecha_factura: f.fecha_factura, _fact_estado: 'facturado', _fact_por: perfil?.nombre ?? '', _fact_fecha: new Date().toISOString() }
    guardarExp(sel.o.id, cambios); const d: Exp = { ...sel.d, ...cambios }
    const valor = calculos(d).aFacturar
    if (sel.o.etapa !== 'ganado') {
      await supabase.from('oportunidades').update({ etapa: 'ganado', valor_venta: valor }).eq('id', sel.o.id)
      await supabase.from('ventas').insert({ oportunidad_id: sel.o.id, cliente_id: sel.o.cliente_id, vehiculo_id: sel.o.vehiculo_id, asesor_id: sel.o.asesor_id, sucursal_id: sel.o.sucursal_id, valor, vin: d.chasis, fecha_venta: d.fecha_factura })
    }
    supabase.from('interacciones').insert({ cliente_id: sel.o.cliente_id, oportunidad_id: sel.o.id, usuario_id: perfil?.id, tipo: 'nota', detalle: `Facturado: factura ${d.n_factura} por ${usd2(valor)}` }).then(() => {})
    toast('Venta facturada y registrada como ganada'); setSel(null); q.recargar(); setVer(ver + 1)
  }
  const pendientes = filas.filter(x => estadoFact(x.d) === 'pendiente')

  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-bold">Facturación</h1>
        <p className="text-sm text-gray-500">Ventas aprobadas por Cumplimiento. Registre la factura, el chasis, el motor y los pagos del cliente; con eso se completan los documentos de salida.</p></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi titulo="Por facturar" valor={pendientes.length} />
        <Kpi titulo="Valor por facturar" valor={usd2(pendientes.reduce((s, x) => s + calculos(x.d).aFacturar, 0))} />
        <Kpi titulo="Saldo por cobrar a clientes" valor={usd2(pendientes.reduce((s, x) => s + Math.max(0, resumen(x.d).saldo), 0))} sub="Entradas pendientes" />
        <Kpi titulo="Facturadas" valor={filas.length - pendientes.length} />
      </div>
      <div className="card overflow-x-auto">
        <div className="flex gap-2 border-b p-3">{(['pendiente', 'facturado'] as const).map(k => <button key={k} onClick={() => setFiltro(k)} className={`rounded-lg border px-3 py-1 text-xs ${filtro === k ? 'marca-grad border-transparent text-white' : ''}`}>{k === 'pendiente' ? 'Por facturar' : 'Facturadas'}</button>)}</div>
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="p-3">Cliente</th><th className="p-3">Vehículo</th><th className="p-3">Asesor</th><th className="p-3">A facturar</th><th className="p-3">Financiado</th><th className="p-3">Pagado / debe pagar</th><th className="p-3">Factura</th><th className="p-3"></th></tr></thead>
          <tbody>{vis.map(x => { const r = resumen(x.d); return (
            <tr key={x.o.id} className="border-t">
              <td className="p-3 font-medium">{x.d.nombres} {x.d.apellidos}<div className="text-xs font-normal text-gray-500">{x.d.factura_con}: {x.d.cedula}</div></td>
              <td className="p-3">{x.o.vehiculos ? nombreVehiculo(x.o.vehiculos) : x.d.modelo}</td>
              <td className="p-3">{x.o.perfiles?.nombre ?? '—'}</td>
              <td className="p-3 font-semibold">{usd2(r.aFacturar)}</td>
              <td className="p-3">{r.financiado ? <>{usd2(r.financiado)}<div className="text-xs text-gray-500">{x.d.financiera}</div></> : 'Contado'}</td>
              <td className="p-3">{usd2(r.pagado)} / {usd2(r.cliente)}{r.saldo > 0.5 ? <div className="text-xs text-amber-700">Saldo {usd2(r.saldo)}</div> : <div className="text-xs text-emerald-700">✓ Pagado</div>}</td>
              <td className="p-3 text-xs">{x.d._fact_estado === 'facturado' ? <>{x.d.n_factura}<div className="text-gray-500">{fecha(x.d.fecha_factura)}</div></> : <span className="badge bg-amber-100 text-amber-800">Pendiente</span>}</td>
              <td className="p-3 text-right"><button className="btn-outline !py-1 text-xs" onClick={() => abrir(x)}>{x.d._fact_estado === 'facturado' ? 'Ver' : 'Facturar'}</button></td>
            </tr>) })}
            {!vis.length && <tr><td colSpan={8} className="p-8 text-center text-gray-500">{filtro === 'pendiente' ? 'No hay ventas aprobadas por Cumplimiento pendientes de facturar.' : 'Aún no hay ventas facturadas.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <Modal abierto={!!sel} onClose={() => setSel(null)} titulo={sel ? `Facturación · ${sel.d.nombres ?? ''} ${sel.d.apellidos ?? ''}` : ''} ancho="max-w-3xl">
        {sel && (() => { const r = resumen(sel.d), hecho = sel.d._fact_estado === 'facturado'; return <div className="space-y-4 text-sm">
          <div className="grid gap-2 rounded-lg bg-gray-50 p-3 sm:grid-cols-4">
            <div><div className="text-xs text-gray-500">A facturar</div><b>{usd2(r.aFacturar)}</b></div>
            <div><div className="text-xs text-gray-500">Financiado ({sel.d.financiera || '—'})</div><b>{usd2(r.financiado)}</b></div>
            <div><div className="text-xs text-gray-500">Usado en parte de pago</div><b>{usd2(r.usadoNeto)}</b></div>
            <div><div className="text-xs text-gray-500">Paga el cliente</div><b>{usd2(r.cliente)}</b></div>
          </div>
          <div className="flex flex-wrap gap-2">{DOCUMENTOS.filter(x => ['orden_facturacion', 'facturacion', 'aut_electronica'].includes(x.id)).map(x => <button key={x.id} className="btn-outline !py-1 text-xs" onClick={() => entregarPDF(expedientePDF(sel.d, [x]), `${x.id}.pdf`)}>📄 {x.titulo}</button>)}</div>
          <div><h3 className="mb-2 font-semibold">Datos de la factura y la unidad</h3>
            <div className="grid gap-3 sm:grid-cols-3">{[['n_factura', 'N.º de factura'], ['fecha_factura', 'Fecha de factura'], ['chasis', 'Chasis (VIN, 17)'], ['motor', 'N.º de motor'], ['ramv', 'RAMV']].map(([k, l]) =>
              <div key={k}><label className="label">{l}</label><input disabled={hecho || !puede} className="input" type={k === 'fecha_factura' ? 'date' : 'text'} value={f[k] ?? ''} onChange={e => setF({ ...f, [k]: e.target.value })} /></div>)}</div></div>
          <div><h3 className="mb-2 font-semibold">Pagos del cliente</h3>
            <table className="w-full text-xs"><tbody>{pagos(sel.d).map((p, i) => <tr key={i} className="border-t"><td className="py-1">{fecha(p.fecha)}</td><td>{p.concepto}</td><td>{p.medio}</td><td className="text-right">{usd2(p.monto)}</td></tr>)}
              {!pagos(sel.d).length && <tr><td className="py-2 text-gray-500">Sin pagos registrados.</td></tr>}
              <tr className="border-t font-semibold"><td className="py-1" colSpan={3}>Saldo pendiente</td><td className={`text-right ${r.saldo > 0.5 ? 'text-amber-700' : 'text-emerald-700'}`}>{usd2(Math.max(0, r.saldo))}</td></tr></tbody></table>
            {puede && <div className="mt-2 grid gap-2 sm:grid-cols-5">
              <input className="input" type="date" value={pago.fecha} onChange={e => setPago({ ...pago, fecha: e.target.value })} />
              <select className="input" value={pago.concepto} onChange={e => setPago({ ...pago, concepto: e.target.value })}>{['RESERVA', 'ENTRADA', 'ABONO', 'SALDO'].map(x => <option key={x}>{x}</option>)}</select>
              <select className="input" value={pago.medio} onChange={e => setPago({ ...pago, medio: e.target.value })}>{['TRANSFERENCIA', 'DEPÓSITO', 'CHEQUE', 'EFECTIVO', 'TARJETA'].map(x => <option key={x}>{x}</option>)}</select>
              <input className="input" type="number" placeholder="Monto" value={pago.monto} onChange={e => setPago({ ...pago, monto: e.target.value })} />
              <button className="btn-outline" onClick={agregarPago}>+ Registrar pago</button></div>}</div>
          {hecho ? <p className="rounded-lg bg-emerald-50 p-3 text-emerald-800">✓ Facturada {sel.d.n_factura} por {sel.d._fact_por}. La venta quedó como Ganada.</p>
            : puede ? <button className="btn-primary w-full" onClick={facturar}>Marcar como facturada (la venta pasa a Ganado)</button>
            : <p className="text-xs text-gray-500">Solo Facturación o el administrador pueden facturar.</p>}
        </div> })()}
      </Modal>
    </div>
  )
}
