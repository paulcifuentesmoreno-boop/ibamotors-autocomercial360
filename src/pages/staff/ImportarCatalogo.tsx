import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useQuery, VEH_SELECT } from '../../lib/data'
import type { Categoria, Marca, Modelo, Sucursal, Vehiculo } from '../../lib/types'
import { useToast } from '../../components/ui'
import { errMsg, nombreVehiculo } from '../../lib/format'
import { clave, interpretar, type Borrador } from '../../lib/catalogo/interpretar'
import { cerrarOcr, leerPdf } from '../../lib/catalogo/leerPdf'

interface Foto { blob: Blob; url: string; usar: boolean }
interface Ficha { id: string; archivo: string; b: Borrador; fotos: Foto[]; precio: string; publicar: boolean; destino: 'auto' | 'nuevo' | string; estado: 'revisar' | 'guardando' | 'guardado'; error?: string; vehiculoId?: string }

const CARPETA = 'catalogo/'
const lineasAFicha = (t: string) => Object.fromEntries(t.split('\n').map(l => l.split(':')).filter(p => p.length > 1 && p[0].trim()).map(([k, ...v]) => [k.trim(), v.join(':').trim()]))
const fichaALineas = (f: Record<string, string>) => Object.entries(f).map(([k, v]) => `${k}: ${v}`).join('\n')

export default function ImportarCatalogo({ alGuardar }: { alGuardar?: () => void }) {
  const toast = useToast()
  const vehiculos = useQuery<Vehiculo[]>(() => supabase.from('vehiculos').select(VEH_SELECT))
  const sucs = useQuery<Sucursal[]>(() => supabase.from('sucursales').select('*')).data ?? []
  const [fichas, setFichas] = useState<Ficha[]>([])
  const [avance, setAvance] = useState<string | null>(null)
  const [fallidos, setFallidos] = useState<string[]>([])
  const [arrastrando, setArrastrando] = useState(false)
  const [anioTodos, setAnioTodos] = useState('')
  const [guardandoTodo, setGuardandoTodo] = useState(false)
  const urls = useRef<string[]>([])
  useEffect(() => () => { urls.current.forEach(u => URL.revokeObjectURL(u)); cerrarOcr() }, [])

  const cambiar = (id: string, d: Partial<Ficha>) => setFichas(l => l.map(f => (f.id === id ? { ...f, ...d } : f)))
  const editar = (id: string, d: Partial<Borrador>) => setFichas(l => l.map(f => (f.id === id ? { ...f, b: { ...f.b, ...d } } : f)))

  /** Mismo modelo, versión y año ya cargado: se actualiza en vez de duplicarse. */
  function existente(f: Ficha): Vehiculo | undefined {
    const l = vehiculos.data ?? []
    if (f.destino === 'nuevo') return undefined
    if (f.destino !== 'auto') return l.find(v => v.id === f.destino)
    return l.find(v => v.condicion === 'nuevo' && v.anio === f.b.anio && clave(v.modelos?.marcas?.nombre ?? '') === clave(f.b.marca) && clave(v.modelos?.nombre ?? '') === clave(f.b.modelo) && clave(v.version) === clave(f.b.version))
  }
  const faltan = (f: Ficha) => [!f.b.marca.trim() && 'marca', !f.b.modelo.trim() && 'modelo', !f.b.categoria && 'tipo', !f.b.version.trim() && 'versión', !(f.b.anio && f.b.anio >= 1980 && f.b.anio <= 2100) && 'año'].filter(Boolean) as string[]

  async function leer(files: File[]) {
    const pdfs = files.filter(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name))
    if (!pdfs.length) return toast('Seleccione archivos PDF', 'error')
    setFallidos([])
    const conocidos = [...new Set((vehiculos.data ?? []).map(v => v.modelos?.nombre ?? '').filter(Boolean))]
    let n = 0
    for (const f of pdfs) {
      n++
      const pre = pdfs.length > 1 ? `PDF ${n} de ${pdfs.length} · ` : ''
      setAvance(`${pre}${f.name}`)
      try {
        const l = await leerPdf(f, t => setAvance(`${pre}${f.name}: ${t.toLowerCase()}`))
        const nuevas = interpretar(l, conocidos).map((b): Ficha => ({
          id: crypto.randomUUID(), archivo: f.name, b: { ...b, anio: b.anio ?? (Number(anioTodos) || null) }, precio: '', publicar: true, destino: 'auto', estado: 'revisar',
          fotos: l.fotos.map(blob => { const url = URL.createObjectURL(blob); urls.current.push(url); return { blob, url, usar: true } }),
        }))
        setFichas(x => [...x, ...nuevas])
      } catch (e) { console.error(e); setFallidos(x => [...x, `${f.name}: ${errMsg(e)}`]) }
    }
    setAvance(null); cerrarOcr()
  }

  async function idModelo(b: Borrador) {
    const { data: ms, error: e1 } = await supabase.from('marcas').select('*'); if (e1) throw e1
    let marca = (ms as Marca[]).find(m => clave(m.nombre) === clave(b.marca))
    if (!marca) { const r = await supabase.from('marcas').insert({ nombre: b.marca.trim(), activa: true }).select().single(); if (r.error) throw r.error; marca = r.data as Marca }
    const { data: mo, error: e2 } = await supabase.from('modelos').select('*').eq('marca_id', marca.id); if (e2) throw e2
    const modelo = (mo as Modelo[]).find(m => clave(m.nombre) === clave(b.modelo))
    if (modelo) return modelo.id
    const r = await supabase.from('modelos').insert({ marca_id: marca.id, nombre: b.modelo.trim(), categoria: b.categoria }).select().single()
    if (r.error) throw r.error
    return (r.data as Modelo).id
  }

  async function guardar(f: Ficha): Promise<boolean> {
    const falta = faltan(f)
    if (falta.length) { cambiar(f.id, { error: `Complete: ${falta.join(', ')}` }); return false }
    cambiar(f.id, { estado: 'guardando', error: undefined })
    const almacen = supabase.storage.from('vehiculos'), subidas: string[] = []
    try {
      const b = f.b, previo = existente(f), modelo_id = await idModelo(b), nuevas: string[] = []
      let vehiculoId = previo?.id
      for (const foto of f.fotos.filter(x => x.usar)) {
        const ruta = `${CARPETA}${crypto.randomUUID()}.jpg`
        const { error } = await almacen.upload(ruta, foto.blob, { contentType: 'image/jpeg' })
        if (error) throw error
        subidas.push(ruta); nuevas.push(almacen.getPublicUrl(ruta).data.publicUrl)
      }
      const tecnicos = {
        modelo_id, version: b.version.trim(), anio: b.anio, motor: b.motor || null, potencia: b.potencia || null, transmision: b.transmision || null, traccion: b.traccion || null,
        combustible: b.combustible || null, pasajeros: b.pasajeros, capacidad_carga: b.capacidad_carga || null, descripcion: b.descripcion || null,
        beneficios: b.beneficios.map(x => x.trim()).filter(Boolean), ficha_tecnica: b.ficha_tecnica, updated_at: new Date().toISOString(),
      }
      const precio = Number(f.precio) || 0
      let viejas: string[] = []
      if (previo) {
        // Precio, stock, publicación y fotos subidas a mano no se tocan
        const deCatalogo = (u: string) => u.includes(`/${CARPETA}`)
        if (nuevas.length) viejas = previo.imagenes.filter(deCatalogo)
        const imagenes = nuevas.length ? [...nuevas, ...previo.imagenes.filter(u => !deCatalogo(u))] : previo.imagenes
        const { data, error } = await supabase.from('vehiculos').update({ ...tecnicos, imagenes, ...(precio > 0 ? { precio } : {}) }).eq('id', previo.id).select('id')
        if (error) throw error
        if (!data?.length) throw new Error('Su perfil no permite modificar el inventario')
      } else {
        const activas = sucs.filter(s => s.activa)
        const { data, error } = await supabase.from('vehiculos').insert({
          ...tecnicos, imagenes: nuevas, condicion: 'nuevo', precio, precio_promocion: null, stock: 0, disponibilidad: 'bajo_pedido', kilometraje: null, color: null,
          sucursal_id: activas.length === 1 ? activas[0].id : null, publicado: precio > 0 && f.publicar, destacado: false, es_ejemplo: false,
        }).select('id').single()
        if (error) throw error
        vehiculoId = (data as { id: string }).id
      }
      if (viejas.length) await almacen.remove(viejas.map(u => decodeURIComponent(u.slice(u.indexOf(`/${CARPETA}`) + 1)))).catch(() => {})
      cambiar(f.id, { estado: 'guardado', vehiculoId })
      return true
    } catch (e) {
      if (subidas.length) await almacen.remove(subidas).catch(() => {})
      cambiar(f.id, { estado: 'revisar', error: errMsg(e) }); return false
    }
  }
  async function aprobar(f: Ficha) { if (await guardar(f)) { toast(`${f.b.modelo} ${f.b.version} guardado en el inventario`); await vehiculos.recargar(); alGuardar?.() } }
  async function aprobarTodos() {
    setGuardandoTodo(true)
    const lista = fichas.filter(f => f.estado === 'revisar'); let ok = 0
    for (const f of lista) if (await guardar(f)) ok++
    await vehiculos.recargar(); alGuardar?.(); setGuardandoTodo(false)
    toast(ok === lista.length ? `${ok} vehículos guardados` : `${ok} de ${lista.length} guardados. Revise los que tienen avisos en rojo.`, ok === lista.length ? 'ok' : 'error')
  }
  const pendientes = fichas.filter(f => f.estado !== 'guardado')

  return (
    <div className="space-y-4">
      <label onDragOver={e => { e.preventDefault(); setArrastrando(true) }} onDragLeave={() => setArrastrando(false)} onDrop={e => { e.preventDefault(); setArrastrando(false); if (!avance) leer(Array.from(e.dataTransfer.files)) }}
        className={`card flex cursor-pointer flex-col items-center gap-1 border-2 border-dashed p-8 text-center ${arrastrando ? 'border-navy bg-red-50' : 'border-gray-300'} ${avance ? 'pointer-events-none opacity-60' : ''}`}>
        <span className="font-semibold">Arrastre aquí los catálogos en PDF o haga clic para elegirlos</span>
        <span className="text-sm text-gray-500">Puede subir varios a la vez. El sistema llena modelo, descripción, ficha técnica, equipamiento y fotos. Usted revisa y aprueba.</span>
        <input type="file" accept="application/pdf,.pdf" multiple className="sr-only" disabled={!!avance} onChange={e => { const l = Array.from(e.target.files ?? []); e.target.value = ''; if (l.length) leer(l) }} />
      </label>
      {avance && <div role="status" className="flex items-center gap-3 rounded-lg bg-gray-100 p-3 text-sm"><span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-navy border-t-transparent" />{avance}</div>}
      {fallidos.map(x => <div key={x} className="rounded-lg bg-red-50 p-3 text-sm text-red-700">No se pudo leer {x}</div>)}

      {pendientes.length > 0 && <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-end gap-2">
          <div><label className="label" htmlFor="anio-todos">Año para los que no lo indican</label><input id="anio-todos" className="input !w-32" type="number" placeholder="Ej. 2026" value={anioTodos} onChange={e => setAnioTodos(e.target.value)} /></div>
          <button className="btn-outline" disabled={!anioTodos} onClick={() => setFichas(l => l.map(f => (f.estado === 'revisar' && !f.b.anio ? { ...f, b: { ...f.b, anio: Number(anioTodos) } } : f)))}>Aplicar</button>
        </div>
        <button className="btn-primary" disabled={guardandoTodo || !!avance || vehiculos.cargando} onClick={aprobarTodos}>{guardandoTodo ? 'Guardando…' : `Aprobar los ${pendientes.length} y guardar`}</button>
      </div>}

      {fichas.map(f => {
        const previo = existente(f), falta = faltan(f), b = f.b, ocupado = f.estado === 'guardando'
        const txt = (k: 'marca' | 'modelo' | 'version' | 'motor' | 'potencia' | 'transmision' | 'traccion' | 'combustible' | 'capacidad_carga', l: string, ancho = '') => <div className={ancho}><label className="label" htmlFor={`${f.id}-${k}`}>{l}</label><input id={`${f.id}-${k}`} className="input" value={b[k]} onChange={e => editar(f.id, { [k]: e.target.value })} /></div>
        if (f.estado === 'guardado') return <div key={f.id} className="card flex items-center justify-between p-4 text-sm"><span><b>{b.marca} {b.modelo} {b.version} {b.anio}</b> guardado en el inventario{!(Number(f.precio) > 0) && !(previo && Number(previo.precio) > 0) && '. Falta el precio para publicarlo'}.</span><span className="flex items-center gap-3"><Link className="font-medium text-navy" to={`/vehiculo/${f.vehiculoId}`}>Ver ficha</Link><span className="badge bg-emerald-100 text-emerald-800">Guardado</span></span></div>
        return (
          <fieldset key={f.id} disabled={ocupado || guardandoTodo} className="card space-y-4 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><div className="text-lg font-semibold">{`${b.marca} ${b.modelo} ${b.version}`.trim() || 'Modelo sin identificar'}</div><div className="text-xs text-gray-500">{f.archivo}</div></div>
              <span className={`badge ${previo ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'}`}>{previo ? `Actualiza: ${nombreVehiculo(previo)}` : 'Vehículo nuevo'}</span>
            </div>
            {b.avisos.length > 0 && <ul className="space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{b.avisos.map(a => <li key={a}>{a}</li>)}</ul>}
            {f.fotos.length > 0 && <div><div className="label">Fotos (clic para incluir o quitar; la primera es la principal)</div>
              <div className="flex flex-wrap gap-2">{f.fotos.map((x, i) => <button key={x.url} type="button" aria-pressed={x.usar} aria-label={`Foto ${i + 1}`} onClick={() => cambiar(f.id, { fotos: f.fotos.map((y, j) => (j === i ? { ...y, usar: !y.usar } : y)) })} className={`overflow-hidden rounded-lg border-2 ${x.usar ? 'border-navy' : 'border-transparent opacity-40 grayscale'}`}><img src={x.url} alt="" className="h-24 w-36 object-cover" /></button>)}</div></div>}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {txt('marca', 'Marca *')}{txt('modelo', 'Modelo *')}{txt('version', 'Versión *')}
              <div><label className="label" htmlFor={`${f.id}-anio`}>Año *</label><input id={`${f.id}-anio`} className={`input ${b.anio ? '' : '!border-red-500'}`} type="number" value={b.anio ?? ''} onChange={e => editar(f.id, { anio: Number(e.target.value) || null })} /></div>
              <div><label className="label" htmlFor={`${f.id}-cat`}>Tipo *</label><select id={`${f.id}-cat`} className="input" value={b.categoria} onChange={e => editar(f.id, { categoria: e.target.value as Categoria })}><option value="">Seleccione…</option><option value="auto">Auto</option><option value="suv">SUV</option><option value="camioneta">Camioneta</option><option value="camion">Camión</option></select></div>
              {txt('motor', 'Motor', 'lg:col-span-2')}{txt('potencia', 'Potencia')}{txt('transmision', 'Transmisión')}{txt('traccion', 'Tracción')}{txt('combustible', 'Combustible')}{txt('capacidad_carga', 'Capacidad de carga')}
              <div><label className="label" htmlFor={`${f.id}-pas`}>Pasajeros</label><input id={`${f.id}-pas`} className="input" type="number" value={b.pasajeros ?? ''} onChange={e => editar(f.id, { pasajeros: Number(e.target.value) || null })} /></div>
              <div><label className="label" htmlFor={`${f.id}-precio`}>Precio USD</label><input id={`${f.id}-precio`} className="input" type="number" min="0" placeholder={previo && Number(previo.precio) > 0 ? `Se mantiene ${previo.precio}` : 'Pendiente'} value={f.precio} onChange={e => cambiar(f.id, { precio: e.target.value })} /></div>
              <div className="lg:col-span-2"><label className="label" htmlFor={`${f.id}-dest`}>Guardar como</label><select id={`${f.id}-dest`} className="input" value={f.destino} onChange={e => cambiar(f.id, { destino: e.target.value })}><option value="auto">Automático ({previo && f.destino === 'auto' ? 'actualiza el existente' : 'nuevo si no existe'})</option><option value="nuevo">Vehículo nuevo</option>{vehiculos.data?.filter(v => v.condicion === 'nuevo').map(v => <option key={v.id} value={v.id}>Actualizar {nombreVehiculo(v)}</option>)}</select></div>
            </div>
            <div><label className="label" htmlFor={`${f.id}-desc`}>Descripción</label><textarea id={`${f.id}-desc`} className="input" rows={2} value={b.descripcion} onChange={e => editar(f.id, { descripcion: e.target.value })} /></div>
            <details><summary className="cursor-pointer text-sm font-medium text-navy">Ver y corregir ficha técnica ({Object.keys(b.ficha_tecnica).length} datos) y equipamiento ({b.beneficios.length})</summary>
              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                <div><label className="label" htmlFor={`${f.id}-ft`}>Ficha técnica (Sección · Dato: valor)</label><textarea id={`${f.id}-ft`} className="input font-mono text-xs" rows={14} defaultValue={fichaALineas(b.ficha_tecnica)} onBlur={e => editar(f.id, { ficha_tecnica: lineasAFicha(e.target.value) })} /></div>
                <div><label className="label" htmlFor={`${f.id}-eq`}>Equipamiento (uno por línea)</label><textarea id={`${f.id}-eq`} className="input text-xs" rows={14} value={b.beneficios.join('\n')} onChange={e => editar(f.id, { beneficios: e.target.value.split('\n') })} /></div>
              </div>
            </details>
            {f.error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{f.error}</div>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-gray-600">{previo ? 'No cambia stock ni publicación.' : Number(f.precio) > 0 ? <label className="flex items-center gap-2"><input type="checkbox" checked={f.publicar} onChange={e => cambiar(f.id, { publicar: e.target.checked })} />Publicar en el sitio al guardar</label> : 'Sin precio se guarda en el inventario, pero no se publica en el sitio.'}</div>
              <div className="flex gap-2"><button type="button" className="btn-outline" onClick={() => setFichas(l => l.filter(x => x.id !== f.id))}>Descartar</button><button type="button" className="btn-primary" disabled={falta.length > 0 || vehiculos.cargando} title={falta.length ? `Falta: ${falta.join(', ')}` : undefined} onClick={() => aprobar(f)}>{ocupado ? 'Guardando…' : falta.length ? `Falta ${falta.join(', ')}` : 'Aprobar y guardar'}</button></div>
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}
