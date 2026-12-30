import { useState } from 'react'
import { limpiarId, revisarId } from '../lib/validate'

/** Campo de cédula, RUC o pasaporte: revisa el número mientras se escribe y dice qué corregir. */
export default function CampoIdentificacion({ id, value, onChange, pasaporte, onPasaporte, soloCedula, error }: {
  id: string; value: string; onChange: (v: string) => void; pasaporte: boolean; onPasaporte: (p: boolean) => void; soloCedula?: boolean; error?: string
}) {
  const [foco, setFoco] = useState(false)
  const r = revisarId(value, { pasaporte, soloCedula })
  const mal = !!error && !foco || r.estado === 'error' || (r.estado === 'incompleto' && !foco)
  const msg = mal ? (r.estado === 'error' || r.estado === 'incompleto' ? r.msg : error) : r.msg
  const color = mal ? 'text-red-600' : r.estado === 'ok' ? 'text-emerald-700' : r.estado === 'aviso' ? 'text-amber-700' : 'text-gray-500'
  return (<>
    <input id={id} className={`input ${mal ? '!border-red-500' : r.estado === 'ok' ? '!border-emerald-500' : ''}`} inputMode={pasaporte ? 'text' : 'numeric'} autoComplete="off" value={value}
      placeholder={pasaporte ? 'Número de pasaporte' : soloCedula ? '10 dígitos' : '10 dígitos, o 13 si es RUC'} aria-invalid={mal} aria-describedby={`${id}-msg`}
      onChange={e => onChange(limpiarId(e.target.value))} onFocus={() => setFoco(true)} onBlur={() => setFoco(false)} />
    <div className="mt-1 flex flex-wrap items-start justify-between gap-x-3 text-xs">
      <span id={`${id}-msg`} role="status" className={color}>{msg && (mal ? '✕ ' : r.estado === 'ok' ? '✓ ' : r.estado === 'aviso' ? '⚠ ' : '')}{msg}</span>
      <label className="ml-auto flex items-center gap-1 text-gray-500"><input type="checkbox" checked={pasaporte} onChange={e => onPasaporte(e.target.checked)} />Es pasaporte</label>
    </div>
  </>)
}
