import { useRef, useState } from 'react'
import { buscarPorId, type DatosId, type Hallazgo } from '../lib/consultaId'
import { limpiarId, revisarId } from '../lib/validate'

/** Campo de cédula, RUC o pasaporte: revisa el número mientras se escribe y dice qué corregir.
 *  Con `onDatos` busca además a la persona o empresa (CRM y SRI) y entrega sus datos; entrega null cuando el número cambia. Con `clienteId` solo avisa si otro cliente ya lo tiene. */
export default function CampoIdentificacion({ id, value, onChange, pasaporte, onPasaporte, soloCedula, error, onDatos, clienteId }: {
  id: string; value: string; onChange: (v: string) => void; pasaporte: boolean; onPasaporte: (p: boolean) => void; soloCedula?: boolean; error?: string
  onDatos?: (d: DatosId | null, origen?: Hallazgo['origen']) => void; clienteId?: string
}) {
  const [foco, setFoco] = useState(false)
  const [busca, setBusca] = useState<'no' | 'si' | Hallazgo>('no')
  const turno = useRef(0)
  async function cambiar(v: string, pas: boolean) {
    const n = ++turno.current
    onChange(v); setBusca('no')
    if (!onDatos && !clienteId) return
    onDatos?.(null)
    if (pas || !['ok', 'aviso'].includes(revisarId(v).estado)) return
    setBusca('si')
    const h = await buscarPorId(v, clienteId).catch(() => null)
    if (n !== turno.current) return
    setBusca(h ?? 'no')
    if (h) onDatos?.(h.datos, h.origen)
  }
  const r = revisarId(value, { pasaporte, soloCedula })
  const mal = !!error && !foco || r.estado === 'error' || (r.estado === 'incompleto' && !foco)
  const msg = mal ? (r.estado === 'error' || r.estado === 'incompleto' ? r.msg : error) : r.msg
  const color = mal ? 'text-red-600' : r.estado === 'ok' ? 'text-emerald-700' : r.estado === 'aviso' ? 'text-amber-700' : 'text-gray-500'
  return (<>
    <input id={id} className={`input ${mal ? '!border-red-500' : r.estado === 'ok' ? '!border-emerald-500' : ''}`} inputMode={pasaporte ? 'text' : 'numeric'} autoComplete="off" value={value}
      placeholder={pasaporte ? 'Número de pasaporte' : soloCedula ? '10 dígitos' : '10 dígitos, o 13 si es RUC'} aria-invalid={mal} aria-describedby={`${id}-msg`}
      onChange={e => { const v = limpiarId(e.target.value); if (v !== value) cambiar(v, pasaporte) }} onFocus={() => setFoco(true)} onBlur={() => setFoco(false)} />
    <div className="mt-1 flex flex-wrap items-start justify-between gap-x-3 text-xs">
      <span id={`${id}-msg`} role="status" className={color}>{msg && (mal ? '✕ ' : r.estado === 'ok' ? '✓ ' : r.estado === 'aviso' ? '⚠ ' : '')}{msg}</span>
      <label className="ml-auto flex items-center gap-1 text-gray-500"><input type="checkbox" checked={pasaporte} onChange={e => onPasaporte(e.target.checked)} />Es pasaporte</label>
    </div>
    {!mal && busca !== 'no' && <div role="status" className={`mt-1 text-xs ${busca === 'si' ? 'text-gray-500' : busca.alerta ? 'text-amber-700' : 'text-emerald-700'}`}>{busca === 'si' ? 'Buscando datos…' : `${busca.alerta ? '⚠' : '⚡'} ${busca.msg}`}</div>}
  </>)
}
