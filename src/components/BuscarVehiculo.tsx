import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { nombreVehiculo, usd } from '../lib/format'
import type { Vehiculo } from '../lib/types'

const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const junto = (s: string) => plano(s).replace(/[^a-z0-9]/g, '')
const precioDe = (v: Vehiculo) => Number(v.precio_promocion ?? v.precio) > 0 ? usd(v.precio_promocion ?? v.precio) : 'Precio pendiente'

/** Vehículos que contienen todo lo escrito, en cualquier orden y sin importar tildes, guiones ni mayúsculas. Primero los que empiezan por esas letras. */
function filtrar(vs: Vehiculo[], q: string) {
  const partes = q.split(/\s+/).map(junto).filter(Boolean)
  if (!partes.length) return vs
  return vs.map(v => {
    const nombre = nombreVehiculo(v)
    const todo = junto([nombre, v.modelos?.categoria, v.motor, v.traccion, v.color].filter(Boolean).join(' '))
    const palabras = plano(nombre).split(/\s+/).map(junto)
    if (!partes.every(p => todo.includes(p)) && !todo.includes(partes.join(''))) return null
    return { v, puntos: partes.filter(p => palabras.some(w => w.startsWith(p))).length * 2 + partes.filter(p => junto(nombre).includes(p)).length }
  }).filter(x => x !== null).sort((a, b) => b.puntos - a.puntos).map(x => x.v)
}

/** Selector de vehículo: se escriben unas letras y la lista se filtra. Funciona con mouse, flechas, Enter y Escape. */
export default function BuscarVehiculo({ id, vehiculos, value, onChange }: { id: string; vehiculos: Vehiculo[]; value: string; onChange: (id: string) => void }) {
  const [q, setQ] = useState<string | null>(null) // null: cerrado, muestra el vehículo elegido
  const [i, setI] = useState(0)
  const lista = useRef<HTMLUListElement>(null)
  const idLista = useId()
  const elegido = vehiculos.find(v => v.id === value)
  const abierto = q !== null
  const res = abierto ? filtrar(vehiculos, q) : []
  useEffect(() => { lista.current?.children[i]?.scrollIntoView({ block: 'nearest' }) }, [i, q])
  const abrir = () => { if (!abierto) { setQ(''); setI(0) } }
  const elegir = (v: Vehiculo) => { if (v.id !== value) onChange(v.id); setQ(null) }
  const tecla = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!abierto) return abrir()
      setI(Math.max(0, Math.min(res.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))))
    } else if (e.key === 'Enter' && abierto) { e.preventDefault(); if (res[i]) elegir(res[i]) }
    else if (e.key === 'Escape') setQ(null)
  }
  return (
    <div className="relative">
      <input id={id} className="input pr-9" role="combobox" aria-expanded={abierto} aria-controls={idLista} aria-autocomplete="list" aria-activedescendant={res[i] ? `${idLista}-${i}` : undefined} autoComplete="off"
        placeholder={elegido ? nombreVehiculo(elegido) : 'Escriba marca, modelo o versión…'}
        value={q ?? (elegido ? `${nombreVehiculo(elegido)} · ${precioDe(elegido)}` : '')}
        onChange={e => { setQ(abierto || !elegido ? e.target.value : (e.nativeEvent as InputEvent).data ?? ''); setI(0) }}
        onFocus={abrir} onClick={abrir} onBlur={() => setQ(null)} onKeyDown={tecla} />
      {elegido && !abierto
        ? <button type="button" aria-label="Quitar vehículo" className="absolute inset-y-0 right-0 px-3 text-gray-400 hover:text-ink" onClick={() => onChange('')}>✕</button>
        : <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-gray-400">▾</span>}
      {abierto && <ul ref={lista} id={idLista} role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border bg-white shadow-lg" onMouseDown={e => e.preventDefault()}>
        {res.map((v, n) => <li key={v.id} id={`${idLista}-${n}`} role="option" aria-selected={v.id === value} onMouseMove={() => { if (n !== i) setI(n) }} onClick={() => elegir(v)}
          className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm ${n === i ? 'bg-gray-100' : ''} ${v.id === value ? 'font-semibold' : ''}`}>
          <span>{nombreVehiculo(v)}{v.es_ejemplo && <span className="text-xs text-gray-500"> (EJEMPLO)</span>}</span>
          <span className="shrink-0 text-xs text-gray-500">{precioDe(v)}</span></li>)}
        {!res.length && <li className="px-3 py-2 text-sm text-gray-500">{q.trim() ? `Ningún vehículo coincide con “${q.trim()}”.` : 'No hay vehículos disponibles.'}</li>}
      </ul>}
    </div>
  )
}
