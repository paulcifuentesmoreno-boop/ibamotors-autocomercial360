import { useState } from 'react'
import { PROVINCIAS, buscarParroquia, cantonesDe, desdeParroquia, esUrbana, parroquiasDe, titulo, type Ubic } from '../lib/dpa'

/** Ubicación del cliente: un buscador de parroquia que llena provincia, cantón, parroquia y códigos INEC; listas en cascada de respaldo y dirección corta. */
export default function Ubicacion({ v, onChange, direccion = true, req = false }: { v: Ubic; onChange: (u: Ubic) => void; direccion?: boolean; req?: boolean }) {
  const [q, setQ] = useState('')
  const [abierto, setAbierto] = useState(false)
  const res = buscarParroquia(q)
  const set = (u: Ubic) => onChange({ ...v, ...u })
  const elegir = (cod: string) => { set(desdeParroquia(cod)); setQ(''); setAbierto(false) }
  return (
    <div className="space-y-3 rounded-lg border bg-gray-50/60 p-3">
      <div className="relative">
        <label className="label">📍 Buscar parroquia o cantón{req && ' *'}</label>
        <input className="input" placeholder="Escriba 3 letras, ej.: calder, manta, cumbay…" value={q} onChange={e => { setQ(e.target.value); setAbierto(true) }} onFocus={() => setAbierto(true)} onBlur={() => setTimeout(() => setAbierto(false), 150)} />
        {abierto && res.length > 0 && <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border bg-white shadow-lg">
          {res.map(cod => { const u = desdeParroquia(cod); return (
            <li key={cod}><button type="button" className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-gray-100" onMouseDown={e => e.preventDefault()} onClick={() => elegir(cod)}>
              <span><b>{titulo(u.parroquia!)}</b>{esUrbana(cod) && <span className="text-xs text-gray-500"> (urbana)</span>} <span className="text-gray-500">· {titulo(u.canton!)} · {titulo(u.provincia!)}</span></span>
              <span className="font-mono text-xs text-gray-400">{cod}</span></button></li>) })}
        </ul>}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <div><label className="label">Provincia</label>
          <select className="input" value={v.provincia_cod ?? ''} onChange={e => { const pr = e.target.value; set({ provincia_cod: pr, provincia: PROVINCIAS[pr] ?? '', canton: '', canton_cod: '', parroquia: '', parroquia_cod: '' }) }}>
            <option value="">—</option>{Object.entries(PROVINCIAS).sort((a, b) => a[1].localeCompare(b[1])).map(([c, n]) => <option key={c} value={c}>{titulo(n)}</option>)}</select></div>
        <div><label className="label">Cantón</label>
          <select className="input" disabled={!v.provincia_cod} value={v.canton_cod ?? ''} onChange={e => { const c = e.target.value; const urb = parroquiasDe(c).find(([p]) => esUrbana(p)); set(urb ? desdeParroquia(urb[0]) : { canton_cod: c }) }}>
            <option value="">—</option>{cantonesDe(v.provincia_cod ?? '').map(([c, n]) => <option key={c} value={c}>{titulo(n)}</option>)}</select></div>
        <div><label className="label">Parroquia</label>
          <select className="input" disabled={!v.canton_cod} value={v.parroquia_cod ?? ''} onChange={e => set(desdeParroquia(e.target.value))}>
            <option value="">—</option>{parroquiasDe(v.canton_cod ?? '').map(([c, n]) => <option key={c} value={c}>{titulo(n)}{esUrbana(c) ? ' (urbana)' : ''}</option>)}</select></div>
      </div>
      {v.parroquia_cod
        ? <div className="flex flex-wrap gap-2 text-xs"><span className="text-gray-500">Códigos INEC:</span>
            <span className="badge bg-white">Provincia {v.provincia_cod}</span><span className="badge bg-white">Cantón {v.canton_cod}</span><span className="badge bg-white">Parroquia {v.parroquia_cod}</span></div>
        : <p className="text-xs text-gray-500">Los códigos se llenan solos al elegir la parroquia.</p>}
      {direccion && <div className="grid gap-2 sm:grid-cols-4">
        <div className="sm:col-span-2"><label className="label">Calle principal{req && ' *'}</label><input className="input" value={v.calle_principal ?? ''} onChange={e => set({ calle_principal: e.target.value.toUpperCase() })} /></div>
        <div><label className="label">Número</label><input className="input" placeholder="N36-99 / S/N" value={v.numero_casa ?? ''} onChange={e => set({ numero_casa: e.target.value.toUpperCase() })} /></div>
        <div><label className="label">Calle secundaria</label><input className="input" value={v.calle_secundaria ?? ''} onChange={e => set({ calle_secundaria: e.target.value.toUpperCase() })} /></div>
        <div className="sm:col-span-2"><label className="label">Sector / barrio</label><input className="input" value={v.sector ?? ''} onChange={e => set({ sector: e.target.value.toUpperCase() })} /></div>
        <div className="sm:col-span-2"><label className="label">Referencia</label><input className="input" placeholder="Junto a…, edificio…, color de casa" value={v.referencia ?? ''} onChange={e => set({ referencia: e.target.value.toUpperCase() })} /></div>
      </div>}
    </div>
  )
}
