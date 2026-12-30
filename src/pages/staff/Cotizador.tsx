import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useParametros, useQuery, VEH_SELECT } from '../../lib/data'
import type { Cliente, Cotizacion, Vehiculo } from '../../lib/types'
import { cuotaMensual } from '../../lib/finance'
import { usd, usd2, nombreVehiculo, errMsg } from '../../lib/format'
import { useToast } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { cotizacionPDF } from '../../lib/pdf'
import { entregarPDF } from '../../components/PdfVisor'
import { AVISO } from '../public/Simulador'

export default function Cotizador() {
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const toast = useToast()
  const { perfil } = useAuth()
  const p = useParametros()
  const vs = useQuery<Vehiculo[]>(() => supabase.from('vehiculos').select(VEH_SELECT).neq('disponibilidad', 'vendido').order('precio'))
  const cls = useQuery<Cliente[]>(() => supabase.from('clientes').select('*').order('created_at', { ascending: false }).limit(500))
  const accs = useQuery<{ id: string; nombre: string; precio: number }[]>(() => supabase.from('accesorios').select('*').eq('activo', true).order('nombre'))
  const [cliente, setCliente] = useState(sp.get('cliente') ?? '')
  const [vid, setVid] = useState(sp.get('vehiculo') ?? '')
  const [precio, setPrecio] = useState<number | ''>('')
  const [sel, setSel] = useState<string[]>([])
  const [desc, setDesc] = useState(0)
  const [seguro, setSeguro] = useState<number | ''>('')
  const [gastos, setGastos] = useState<number | ''>('')
  const [pago, setPago] = useState<'credito' | 'contado'>('credito')
  const [entrada, setEntrada] = useState<number | ''>('')
  const [plazo, setPlazo] = useState(48)
  const [tasa, setTasa] = useState<number | ''>('')
  const [cond, setCond] = useState('Precio incluye IVA. Entrega sujeta a disponibilidad. Reserva con el 10% del valor.')
  const [guardando, setGuardando] = useState(false)
  const v = vs.data?.find(x => x.id === vid)
  const base = precio === '' ? Number(v?.precio_promocion ?? v?.precio ?? 0) : Number(precio)
  const maxDesc = perfil?.rol === 'asesor' ? p.descuento_max_asesor_pct : perfil?.rol === 'supervisor' ? p.descuento_max_supervisor_pct : 100
  const calc = useMemo(() => {
    const acc = (accs.data ?? []).filter(a => sel.includes(a.id))
    const subtotal = base + acc.reduce((s, a) => s + Number(a.precio), 0)
    const d = subtotal * desc / 100
    const seg = seguro === '' ? Math.round(base * p.seguro_anual_pct / 100) : Number(seguro)
    const gas = gastos === '' ? Number(p.gastos_matricula) : Number(gastos)
    const total = subtotal - d + seg + gas
    const ent = entrada === '' ? Math.round(total * Math.max(p.entrada_minima_pct, 30) / 100) : Number(entrada)
    const t = tasa === '' ? Number(p.tasa_anual) : Number(tasa)
    return { acc, subtotal, d, seg, gas, total, ent, t, cuota: pago === 'credito' ? cuotaMensual(total - ent, t, plazo) : 0 }
  }, [accs.data, sel, base, desc, seguro, gastos, entrada, tasa, plazo, pago, p])

  async function guardar() {
    const cli = cls.data?.find(c => c.id === cliente)
    if (!cli || !v) return toast('Seleccione cliente y vehículo', 'error')
    if (!(base > 0)) return toast('Este vehículo aún no tiene precio. Ingrese el precio para cotizar.', 'error')
    if (desc > maxDesc) return toast(`Descuento máximo para su rol: ${maxDesc}%. Solicite aprobación a su supervisor.`, 'error')
    if (pago === 'credito' && calc.ent < calc.total * p.entrada_minima_pct / 100) return toast(`La entrada mínima es ${p.entrada_minima_pct}%`, 'error')
    setGuardando(true)
    let op = sp.get('op')
    if (!op) {
      const { data } = await supabase.from('oportunidades').select('id').eq('cliente_id', cli.id).not('etapa', 'in', '(ganado,perdido)').order('created_at', { ascending: false }).limit(1)
      op = data?.[0]?.id ?? null
    }
    const valida = new Date(Date.now() + p.validez_cotizacion_dias * 864e5).toISOString().slice(0, 10)
    const { data, error } = await supabase.from('cotizaciones').insert({
      oportunidad_id: op, cliente_id: cli.id, vehiculo_id: v.id, asesor_id: perfil?.id, precio_base: base,
      accesorios: calc.acc.map(a => ({ nombre: a.nombre, precio: a.precio })), descuento_pct: desc, seguro: calc.seg, gastos_adicionales: calc.gas,
      total: Math.round(calc.total * 100) / 100, forma_pago: pago, entrada: pago === 'credito' ? calc.ent : calc.total,
      plazo_meses: pago === 'credito' ? plazo : null, tasa_anual: pago === 'credito' ? calc.t : null, cuota_mensual: pago === 'credito' ? Math.round(calc.cuota * 100) / 100 : null,
      condiciones: cond, valida_hasta: valida,
    }).select().single()
    setGuardando(false)
    if (error) return toast(errMsg(error), 'error')
    if (op) {
      await supabase.from('oportunidades').update({ etapa: 'cotizado', vehiculo_id: v.id, valor_estimado: calc.total }).eq('id', op).in('etapa', ['nuevo', 'contactado', 'interesado'])
      await supabase.from('interacciones').insert({ cliente_id: cli.id, oportunidad_id: op, usuario_id: perfil?.id, tipo: 'sistema', detalle: `Cotización N.º ${data.numero} generada por ${usd(calc.total)}` })
    }
    entregarPDF(await cotizacionPDF(data as Cotizacion, cli, v, perfil), `Cotizacion-${data.numero}.pdf`)
    toast('Cotización guardada y PDF generado'); nav('/crm/cotizaciones')
  }
  const num = (set: (n: number | '') => void) => (e: { target: { value: string } }) => set(e.target.value === '' ? '' : Number(e.target.value))
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Generar cotización</h1>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card space-y-4 p-5 lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Cliente *</label><select className="input" value={cliente} onChange={e => setCliente(e.target.value)}><option value="">Seleccione…</option>{cls.data?.map(c => <option key={c.id} value={c.id}>{c.nombres} {c.apellidos} · {c.telefono}</option>)}</select></div>
            <div><label className="label">Vehículo y versión *</label><select className="input" value={vid} onChange={e => { setVid(e.target.value); setPrecio('') }}><option value="">Seleccione…</option>{vs.data?.map(x => <option key={x.id} value={x.id}>{nombreVehiculo(x)} · {usd(x.precio_promocion ?? x.precio)}{x.es_ejemplo ? ' (EJEMPLO)' : ''}</option>)}</select></div>
            <div><label className="label">Precio (USD)</label><input className="input" type="number" value={precio === '' ? base : precio} onChange={num(setPrecio)} /></div>
            <div><label className="label">Seguro primer año (USD)</label><input className="input" type="number" placeholder={String(Math.round(base * p.seguro_anual_pct / 100))} value={seguro} onChange={num(setSeguro)} /></div>
            <div><label className="label">Gastos adicionales (USD)</label><input className="input" type="number" placeholder={String(p.gastos_matricula)} value={gastos} onChange={num(setGastos)} /></div>
          </div>
          {(accs.data?.length ?? 0) > 0 && <div><div className="label">Accesorios</div><div className="flex flex-wrap gap-2">{accs.data!.map(a => <label key={a.id} className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs ${sel.includes(a.id) ? 'border-navy bg-navy/5' : ''}`}><input type="checkbox" className="mr-1" checked={sel.includes(a.id)} onChange={() => setSel(sel.includes(a.id) ? sel.filter(x => x !== a.id) : [...sel, a.id])} />{a.nombre} · {usd(a.precio)}</label>)}</div></div>}
          <div className="flex gap-2">{(['credito', 'contado'] as const).map(x => <button key={x} onClick={() => setPago(x)} className={pago === x ? 'btn-dark' : 'btn-outline'}>{x === 'credito' ? 'Crédito' : 'Contado'}</button>)}</div>
          {pago === 'credito' && <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="label">Entrada (USD)</label><input className="input" type="number" placeholder={String(calc.ent)} value={entrada} onChange={num(setEntrada)} /></div>
            <div><label className="label">Plazo</label><select className="input" value={plazo} onChange={e => setPlazo(Number(e.target.value))}>{p.plazos.map(m => <option key={m} value={m}>{m} meses</option>)}</select></div>
            <div><label className="label">Tasa anual %</label><input className="input" type="number" step={0.1} placeholder={String(p.tasa_anual)} value={tasa} onChange={num(setTasa)} /></div>
          </div>}
          <div><label className="label">Condiciones comerciales</label><textarea className="input" rows={3} value={cond} onChange={e => setCond(e.target.value)} /></div>
          <details className="group border-t pt-3 text-xs text-gray-400" open={desc > 0 || undefined}>
            <summary className="cursor-pointer select-none list-none hover:text-gray-600">⚙ Ajuste comercial interno</summary>
            <div className="mt-2 flex flex-wrap items-end gap-3 rounded-lg bg-gray-50 p-3">
              <div><label className="label !text-xs">Descuento %</label><input className="input !w-28 !py-1 text-ink" type="number" min={0} max={100} step={0.5} value={desc} onChange={e => setDesc(Number(e.target.value))} /></div>
              <p className="flex-1 text-[11px] text-gray-500">Uso interno. Su límite sin aprobación es {maxDesc}%. En el PDF del cliente aparece solo el valor, sin porcentaje.</p>
              {desc > maxDesc && <p className="w-full text-xs text-red-600">Supera su límite: requiere aprobación de un rol superior.</p>}
            </div>
          </details>
        </div>
        <div className="card h-fit space-y-2 p-5 text-sm">
          <h2 className="font-semibold">Resumen</h2>
          <div className="flex justify-between"><span>Vehículo</span><span>{usd2(base)}</span></div>
          {calc.acc.map(a => <div key={a.id} className="flex justify-between text-gray-600"><span>{a.nombre}</span><span>{usd2(a.precio)}</span></div>)}
          {calc.d > 0 && <div className="flex justify-between text-gray-600"><span>Descuento comercial</span><span>-{usd2(calc.d)}</span></div>}
          <div className="flex justify-between"><span>Seguro</span><span>{usd2(calc.seg)}</span></div>
          <div className="flex justify-between"><span>Gastos</span><span>{usd2(calc.gas)}</span></div>
          <div className="flex justify-between border-t pt-2 text-base font-bold"><span>Total</span><span>{usd2(calc.total)}</span></div>
          {pago === 'credito' && <><div className="flex justify-between"><span>Entrada</span><span>{usd2(calc.ent)}</span></div><div className="flex justify-between"><span>Financiado</span><span>{usd2(calc.total - calc.ent)}</span></div>
            <div className="rounded-lg bg-ink p-3 text-white"><div className="text-xs text-gray-400">Cuota estimada · {plazo} meses · {calc.t}%</div><div className="text-xl font-bold">{usd2(calc.cuota)}</div></div><p className="text-[11px] text-gray-500">{AVISO}</p></>}
          <button className="btn-primary w-full" disabled={guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar y generar PDF'}</button>
        </div>
      </div>
    </div>
  )
}
