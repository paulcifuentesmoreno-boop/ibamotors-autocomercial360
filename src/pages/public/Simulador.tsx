import { useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useParametros, useQuery, VEH_SELECT } from '../../lib/data'
import type { Vehiculo } from '../../lib/types'
import { simular } from '../../lib/finance'
import { usd, usd2, nombreVehiculo } from '../../lib/format'
import { Modal } from '../../components/ui'
import { SolicitudForm } from '../../components/SolicitudForm'

export const AVISO = 'Resultados referenciales de simulación. No constituyen aprobación de crédito; la tasa, el plazo y la cuota final dependen de la evaluación de la entidad financiera.'

export function SimuladorBox({ precio, compacto = false, onSolicitar }: { precio: number; compacto?: boolean; onSolicitar?: () => void }) {
  const p = useParametros()
  const [entradaPct, setEntradaPct] = useState(Math.max(p.entrada_minima_pct, 30))
  const [plazo, setPlazo] = useState(48)
  const entrada = Math.round(precio * entradaPct / 100)
  const s = useMemo(() => simular(precio, entrada, p.tasa_anual, plazo, p.seguro_anual_pct), [precio, entrada, p.tasa_anual, plazo, p.seguro_anual_pct])
  return (
    <div className="space-y-3 text-sm">
      <div><div className="flex justify-between"><label className="label">Entrada: {entradaPct}%</label><span className="font-medium">{usd(entrada)}</span></div>
        <input type="range" min={p.entrada_minima_pct} max={90} step={5} value={entradaPct} onChange={e => setEntradaPct(Number(e.target.value))} className="w-full accent-navy" /></div>
      <div><label className="label">Plazo</label><div className="flex flex-wrap gap-1.5">{p.plazos.map(m => <button key={m} type="button" onClick={() => setPlazo(m)} className={`rounded-lg border px-2.5 py-1 text-xs ${plazo === m ? 'border-navy bg-navy text-white' : 'border-gray-300'}`}>{m} m</button>)}</div></div>
      <div className="rounded-xl bg-gray-50 p-3">
        <div className="flex justify-between"><span className="text-gray-500">Cuota mensual estimada</span><b className="text-lg text-navy">{usd2(s.cuota)}</b></div>
        {!compacto && <>
          <div className="flex justify-between"><span className="text-gray-500">Monto a financiar</span><span>{usd(s.financiado)}</span></div>
          <div className="flex justify-between"><span className="text-gray-500">Intereses estimados</span><span>{usd(s.intereses)}</span></div>
          <div className="flex justify-between"><span className="text-gray-500">Valor total estimado</span><span>{usd(s.costoTotal)}</span></div>
        </>}
        <div className="mt-1 text-xs text-gray-500">Tasa referencial {p.tasa_anual}% anual · incluye seguro estimado {p.seguro_anual_pct}% anual</div>
      </div>
      {onSolicitar && <button type="button" onClick={onSolicitar} className="btn-dark w-full">Solicitar evaluación de crédito</button>}
      <p className="text-[11px] leading-snug text-gray-500">{AVISO}</p>
    </div>
  )
}

export default function Simulador() {
  const vs = useQuery<Vehiculo[]>(() => supabase.from('vehiculos').select(VEH_SELECT).eq('publicado', true).neq('disponibilidad', 'vendido').order('precio'))
  const [vid, setVid] = useState('')
  const [manual, setManual] = useState(25000)
  const [modal, setModal] = useState(false)
  const v = vs.data?.find(x => x.id === vid)
  const precio = v ? (v.precio_promocion ?? v.precio) : manual
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold">Simulador de financiamiento</h1>
      <p className="mt-1 text-gray-600">Calcula una cuota mensual estimada.</p>
      <div className="card mt-6 grid gap-5 p-5 sm:grid-cols-2">
        <div className="space-y-3">
          <div><label className="label">Vehículo</label>
            <select className="input" value={vid} onChange={e => setVid(e.target.value)}><option value="">Ingresar valor manualmente</option>{vs.data?.map(x => <option key={x.id} value={x.id}>{nombreVehiculo(x)} · {usd(x.precio_promocion ?? x.precio)}</option>)}</select></div>
          {!v && <div><label className="label">Valor del vehículo (USD)</label><input className="input" type="number" min={1000} value={manual} onChange={e => setManual(Number(e.target.value))} /></div>}
          <div className="marca-grad rounded-xl p-4 text-white"><div className="text-xs text-white/80">Precio considerado</div><div className="text-2xl font-bold">{usd(precio)}</div></div>
        </div>
        <SimuladorBox key={precio} precio={precio} onSolicitar={() => setModal(true)} />
      </div>
      <Modal abierto={modal} onClose={() => setModal(false)} titulo="Solicitar evaluación de crédito" ancho="max-w-2xl"><SolicitudForm tipo="credito" vehiculoId={v?.id} extra={{ presupuesto: String(precio), forma_pago: 'credito' }} /></Modal>
    </div>
  )
}
