import { lazy, Suspense, useState, type FormEvent } from 'react'
import { supabase, DEMO } from '../../lib/supabase'
import { useQuery, VEH_SELECT, PARAMS_DEFECTO } from '../../lib/data'
import type { Marca, Modelo, Parametros, Perfil, Rol, Sucursal, Vehiculo } from '../../lib/types'
import { DISPONIBILIDAD } from '../../lib/types'
import { Cargando, Modal, useToast } from '../../components/ui'
import { usd, nombreVehiculo, fechaHora, errMsg } from '../../lib/format'
import { useAuth } from '../../lib/auth'
import { generarClave, hashClave } from '../../lib/claves'
import PreciosExcel from '../../components/PreciosExcel'
import { MATRIZ, NIVEL, PERFILES, ROL_NOMBRE, ROLES_STAFF, type ColRol } from '../../lib/permisos'

const ImportarCatalogo = lazy(() => import('./ImportarCatalogo'))

const TABS = ['Usuarios', 'Perfiles y permisos', 'Inventario', 'Importar catálogo PDF', 'Marcas y modelos', 'Sucursales', 'Promociones', 'Accesorios', 'Parámetros', 'Integraciones', 'Auditoría'] as const

export default function Admin() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Usuarios')
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Administración</h1>
      <div className="flex gap-1 overflow-x-auto border-b">{TABS.map(t => <button key={t} onClick={() => setTab(t)} className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${tab === t ? 'border-navy font-semibold text-navy' : 'border-transparent text-gray-500'}`}>{t}</button>)}</div>
      {tab === 'Inventario' && <Inventario alImportar={() => setTab('Importar catálogo PDF')} />}
      {tab === 'Importar catálogo PDF' && <Suspense fallback={<Cargando />}><ImportarCatalogo /></Suspense>}
      {tab === 'Marcas y modelos' && <MarcasModelos />}
      {tab === 'Sucursales' && <Sucursales />}
      {tab === 'Usuarios' && <Usuarios />}
      {tab === 'Perfiles y permisos' && <Permisos />}
      {tab === 'Promociones' && <Promos />}
      {tab === 'Accesorios' && <Accesorios />}
      {tab === 'Parámetros' && <ParametrosForm />}
      {tab === 'Integraciones' && <Integraciones />}
      {tab === 'Auditoría' && <Auditoria />}
    </div>
  )
}

function useGuardar() {
  const toast = useToast()
  return async (p: PromiseLike<{ error: { message: string } | null }>, ok: string, after?: () => void) => {
    const { error } = await p
    if (error) { toast(errMsg(error), 'error'); return false }
    toast(ok); after?.(); return true
  }
}

function Inventario({ alImportar }: { alImportar: () => void }) {
  const q = useQuery<Vehiculo[]>(() => supabase.from('vehiculos').select(VEH_SELECT).order('created_at', { ascending: false }))
  const modelos = useQuery<Modelo[]>(() => supabase.from('modelos').select('*, marcas(*)').order('nombre')).data ?? []
  const sucs = useQuery<Sucursal[]>(() => supabase.from('sucursales').select('*')).data ?? []
  const [ed, setEd] = useState<Partial<Vehiculo> | null>(null)
  const [subiendo, setSubiendo] = useState(false)
  const guardar = useGuardar()
  const toast = useToast()
  async function subir(files: FileList | null) {
    if (!files || !ed) return
    setSubiendo(true)
    const urls: string[] = []
    for (const f of Array.from(files)) {
      if (f.size > 5e6) { toast(`${f.name} supera 5 MB`, 'error'); continue }
      const path = `${crypto.randomUUID()}-${f.name.replace(/[^\w.-]/g, '_')}`
      const { error } = await supabase.storage.from('vehiculos').upload(path, f)
      if (error) { toast(errMsg(error), 'error'); continue }
      urls.push(supabase.storage.from('vehiculos').getPublicUrl(path).data.publicUrl)
    }
    setEd({ ...ed, imagenes: [...(ed.imagenes ?? []), ...urls] }); setSubiendo(false)
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ed?.modelo_id || !ed.version || !ed.anio || ed.precio == null) return toast('Modelo, versión, año y precio son obligatorios', 'error')
    if (ed.publicado && !(Number(ed.precio) > 0)) return toast('Para publicar el vehículo ingrese un precio mayor a cero', 'error')
    const { modelos: _m, sucursales: _s, id, ...datos } = ed as Vehiculo
    void _m; void _s
    const row = { ...datos, beneficios: (datos.beneficios ?? []).filter(Boolean), precio_promocion: datos.precio_promocion || null, sucursal_id: datos.sucursal_id || null, updated_at: new Date().toISOString() }
    const ok = await guardar(id ? supabase.from('vehiculos').update(row).eq('id', id) : supabase.from('vehiculos').insert(row), 'Vehículo guardado', q.recargar)
    if (ok) setEd(null)
  }
  const n = (k: keyof Vehiculo) => (e: { target: { value: string } }) => setEd({ ...ed, [k]: e.target.value === '' ? null : Number(e.target.value) })
  const s = (k: keyof Vehiculo) => (e: { target: { value: string } }) => setEd({ ...ed, [k]: e.target.value })
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-gray-500">{q.data?.length ?? 0} vehículos. Los marcados EJEMPLO son de demostración.</p><div className="flex flex-wrap gap-2"><button className="btn-outline" onClick={alImportar}>Importar catálogo PDF</button><PreciosExcel vehiculos={q.data ?? []} alGuardar={q.recargar} /><button className="btn-primary" onClick={() => setEd({ anio: new Date().getFullYear(), condicion: 'nuevo', disponibilidad: 'disponible', stock: 1, publicado: true, imagenes: [], beneficios: [], ficha_tecnica: {} })}>+ Vehículo</button></div></div>
      {q.cargando ? <Cargando /> : <div className="card overflow-x-auto"><table className="w-full min-w-[800px]">
        <thead className="bg-gray-50"><tr><th className="th">Vehículo</th><th className="th">Precio</th><th className="th">Disponibilidad</th><th className="th">Stock</th><th className="th">Sucursal</th><th className="th">Publicado</th><th className="th" /></tr></thead>
        <tbody>{q.data?.map(v => <tr key={v.id}>
          <td className="td">{nombreVehiculo(v)} {v.es_ejemplo && <span className="badge bg-yellow-200">EJEMPLO</span>} {v.destacado && <span className="badge bg-navy text-white">Destacado</span>}</td>
          <td className="td">{Number(v.precio) > 0 ? usd(v.precio) : <span className="badge bg-amber-100 text-amber-800">Precio pendiente</span>}{v.precio_promocion && <div className="text-xs text-navy">Promo {usd(v.precio_promocion)}</div>}</td>
          <td className="td"><span className={`badge ${DISPONIBILIDAD[v.disponibilidad].color}`}>{DISPONIBILIDAD[v.disponibilidad].nombre}</span></td>
          <td className="td">{v.stock}</td><td className="td text-xs">{v.sucursales?.nombre ?? '—'}</td><td className="td">{v.publicado ? 'Sí' : 'No'}</td>
          <td className="td"><div className="flex gap-1"><button className="btn-outline !px-2 !py-1 text-xs" onClick={() => setEd(v)}>Editar</button><button className="btn-outline !px-2 !py-1 text-xs text-red-600" onClick={() => confirm('¿Eliminar vehículo?') && guardar(supabase.from('vehiculos').delete().eq('id', v.id), 'Eliminado', q.recargar)}>Eliminar</button></div></td>
        </tr>)}</tbody></table></div>}
      <Modal abierto={!!ed} onClose={() => setEd(null)} titulo={ed?.id ? 'Editar vehículo' : 'Nuevo vehículo'} ancho="max-w-3xl">
        {ed && <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2"><label className="label">Modelo *</label><select className="input" value={ed.modelo_id ?? ''} onChange={s('modelo_id')}><option value="">Seleccione (cree marcas y modelos primero)</option>{modelos.map(m => <option key={m.id} value={m.id}>{m.marcas?.nombre} {m.nombre} ({m.categoria})</option>)}</select></div>
          <div><label className="label">Versión *</label><input className="input" value={ed.version ?? ''} onChange={s('version')} /></div>
          <div><label className="label">Año *</label><input className="input" type="number" value={ed.anio ?? ''} onChange={n('anio')} /></div>
          <div><label className="label">Condición</label><select className="input" value={ed.condicion} onChange={s('condicion')}><option value="nuevo">Nuevo</option><option value="usado">Usado</option></select></div>
          <div><label className="label">Kilometraje</label><input className="input" type="number" value={ed.kilometraje ?? ''} onChange={n('kilometraje')} /></div>
          <div><label className="label">Precio USD *</label><input className="input" type="number" value={ed.precio ?? ''} onChange={n('precio')} /></div>
          <div><label className="label">Precio promoción</label><input className="input" type="number" value={ed.precio_promocion ?? ''} onChange={n('precio_promocion')} /></div>
          <div><label className="label">Stock</label><input className="input" type="number" value={ed.stock ?? 0} onChange={n('stock')} /></div>
          <div><label className="label">Disponibilidad</label><select className="input" value={ed.disponibilidad} onChange={s('disponibilidad')}>{Object.entries(DISPONIBILIDAD).map(([k, v]) => <option key={k} value={k}>{v.nombre}</option>)}</select></div>
          <div><label className="label">Sucursal</label><select className="input" value={ed.sucursal_id ?? ''} onChange={s('sucursal_id')}><option value="">—</option>{sucs.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></div>
          {(['color', 'motor', 'potencia', 'transmision', 'traccion', 'combustible', 'capacidad_carga'] as const).map(k => <div key={k}><label className="label capitalize">{k.replace('_', ' ')}</label><input className="input" value={(ed[k] as string) ?? ''} onChange={s(k)} /></div>)}
          <div><label className="label">Pasajeros</label><input className="input" type="number" value={ed.pasajeros ?? ''} onChange={n('pasajeros')} /></div>
          <div className="sm:col-span-3"><label className="label">Descripción comercial</label><textarea className="input" rows={3} value={ed.descripcion ?? ''} onChange={s('descripcion')} /></div>
          <div className="sm:col-span-3"><label className="label">Beneficios (uno por línea)</label><textarea className="input" rows={3} value={(ed.beneficios ?? []).join('\n')} onChange={e => setEd({ ...ed, beneficios: e.target.value.split('\n') })} /></div>
          <div className="sm:col-span-3"><label className="label">Ficha técnica adicional (Clave: valor, una por línea)</label><textarea className="input font-mono text-xs" rows={3} value={Object.entries(ed.ficha_tecnica ?? {}).map(([k, v]) => `${k}: ${v}`).join('\n')} onChange={e => setEd({ ...ed, ficha_tecnica: Object.fromEntries(e.target.value.split('\n').map(l => l.split(':')).filter(p => p.length > 1).map(([k, ...v]) => [k.trim(), v.join(':').trim()])) })} /></div>
          <div className="sm:col-span-3"><label className="label">Fotografías</label>
            <div className="flex flex-wrap gap-2">{ed.imagenes?.map(u => <div key={u} className="relative"><img src={u} alt="" className="h-16 w-24 rounded object-cover" /><button type="button" onClick={() => setEd({ ...ed, imagenes: ed.imagenes!.filter(x => x !== u) })} className="absolute -right-1 -top-1 h-5 w-5 rounded-full bg-red-600 text-xs text-white">✕</button></div>)}</div>
            <input type="file" accept="image/*" multiple className="mt-2 text-sm" onChange={e => subir(e.target.files)} disabled={subiendo} />{subiendo && <span className="text-xs"> Subiendo…</span>}</div>
          <div className="flex flex-wrap gap-4 text-sm sm:col-span-3">
            <label className="flex items-center gap-2"><input type="checkbox" checked={!!ed.publicado} onChange={e => setEd({ ...ed, publicado: e.target.checked })} />Publicado</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={!!ed.destacado} onChange={e => setEd({ ...ed, destacado: e.target.checked })} />Destacado en inicio</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={!!ed.es_ejemplo} onChange={e => setEd({ ...ed, es_ejemplo: e.target.checked })} />Es EJEMPLO (no real)</label>
          </div>
          <button className="btn-primary sm:col-span-3">Guardar</button>
        </form>}
      </Modal>
    </div>
  )
}

function MarcasModelos() {
  const marcas = useQuery<Marca[]>(() => supabase.from('marcas').select('*').order('nombre'))
  const modelos = useQuery<Modelo[]>(() => supabase.from('modelos').select('*, marcas(*)').order('nombre'))
  const guardar = useGuardar()
  const [m, setM] = useState(''), [mo, setMo] = useState({ marca_id: '', nombre: '', categoria: 'suv' })
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="card p-4"><h3 className="mb-2 font-semibold">Marcas</h3>
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (m.trim()) guardar(supabase.from('marcas').insert({ nombre: m.trim() }), 'Marca creada', () => { setM(''); marcas.recargar() }) }}><input className="input" placeholder="Nueva marca" value={m} onChange={e => setM(e.target.value)} /><button className="btn-primary">Agregar</button></form>
        {marcas.data?.map(x => <div key={x.id} className="flex items-center justify-between border-t py-1.5 text-sm"><span>{x.nombre}</span><label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={x.activa} onChange={e => guardar(supabase.from('marcas').update({ activa: e.target.checked }).eq('id', x.id), 'Actualizado', marcas.recargar)} />Activa</label></div>)}
      </div>
      <div className="card p-4"><h3 className="mb-2 font-semibold">Modelos</h3>
        <form className="grid grid-cols-2 gap-2" onSubmit={e => { e.preventDefault(); if (mo.marca_id && mo.nombre) guardar(supabase.from('modelos').insert(mo), 'Modelo creado', () => { setMo({ ...mo, nombre: '' }); modelos.recargar() }) }}>
          <select className="input" value={mo.marca_id} onChange={e => setMo({ ...mo, marca_id: e.target.value })}><option value="">Marca…</option>{marcas.data?.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
          <select className="input" value={mo.categoria} onChange={e => setMo({ ...mo, categoria: e.target.value })}><option value="auto">Auto</option><option value="suv">SUV</option><option value="camioneta">Camioneta</option><option value="camion">Camión</option></select>
          <input className="input" placeholder="Nombre del modelo" value={mo.nombre} onChange={e => setMo({ ...mo, nombre: e.target.value })} /><button className="btn-primary">Agregar</button>
        </form>
        {modelos.data?.map(x => <div key={x.id} className="flex justify-between border-t py-1.5 text-sm"><span>{x.marcas?.nombre} {x.nombre}</span><span className="text-xs text-gray-500">{x.categoria}</span></div>)}
      </div>
    </div>
  )
}

function Sucursales() {
  const q = useQuery<Sucursal[]>(() => supabase.from('sucursales').select('*').order('nombre'))
  const guardar = useGuardar()
  const vacio = { nombre: '', ciudad: '', direccion: '', telefono: '', whatsapp: '' }
  const [f, setF] = useState(vacio)
  return (
    <div className="card p-4">
      <form className="grid gap-2 sm:grid-cols-6" onSubmit={e => { e.preventDefault(); if (f.nombre && f.ciudad) guardar(supabase.from('sucursales').insert(f), 'Sucursal creada', () => { setF(vacio); q.recargar() }) }}>
        {(Object.keys(vacio) as (keyof typeof vacio)[]).map(k => <input key={k} className="input" placeholder={k} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} />)}<button className="btn-primary">Agregar</button>
      </form>
      <table className="mt-3 w-full"><tbody>{q.data?.map(s => <tr key={s.id}><td className="td font-medium">{s.nombre}</td><td className="td">{s.ciudad}</td><td className="td text-xs">{s.direccion}</td><td className="td text-xs">{s.telefono}</td><td className="td text-xs">{s.whatsapp}</td><td className="td"><label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={s.activa} onChange={e => guardar(supabase.from('sucursales').update({ activa: e.target.checked }).eq('id', s.id), 'Actualizado', q.recargar)} />Activa</label></td></tr>)}</tbody></table>
    </div>
  )
}

function Usuarios() {
  const { tiene, perfil: yo } = useAuth()
  const toast = useToast()
  const q = useQuery<Perfil[]>(() => supabase.from('perfiles').select('*').order('created_at'))
  const sucs = useQuery<Sucursal[]>(() => supabase.from('sucursales').select('*')).data ?? []
  const guardar = useGuardar()
  const admin = tiene('admin')
  const upd = (p: Perfil, d: Partial<Perfil>) => guardar(supabase.from('perfiles').update(d).eq('id', p.id), 'Usuario actualizado', q.recargar)
  const sups = (q.data ?? []).filter(p => p.rol === 'supervisor')
  const [nuevo, setNuevo] = useState(false)
  const [temp, setTemp] = useState<{ nombre: string; usuario: string; clave: string } | null>(null)
  const vacio = { nombre: '', usuario: '', email: '', rol: 'asesor' as Rol, sucursal_id: sucs[0]?.id ?? '', supervisor_id: '' }
  const [f, setF] = useState(vacio)
  async function restablecer(p: Perfil) {
    if (!DEMO) return toast('Por ahora los usuarios nuevos y los restablecimientos de contraseña los hace soporte técnico', 'error')
    const clave = generarClave()
    const { error } = await supabase.from('perfiles').update({ clave_hash: await hashClave(clave), debe_cambiar: true, bloqueado: false, intentos: 0 } as Partial<Perfil>).eq('id', p.id)
    if (error) return toast(errMsg(error), 'error')
    setTemp({ nombre: p.nombre, usuario: p.usuario ?? p.email ?? '', clave }); q.recargar()
  }
  async function crear(e: FormEvent) {
    e.preventDefault()
    if (!DEMO) return toast('Por ahora los usuarios nuevos y los restablecimientos de contraseña los hace soporte técnico', 'error')
    const usuario = f.usuario.trim().toLowerCase()
    if (!/^[a-z0-9._-]{4,30}$/.test(usuario)) return toast('Usuario: 4 a 30 letras minúsculas, números, punto o guion', 'error')
    if ((q.data ?? []).some(p => (p.usuario ?? '').toLowerCase() === usuario)) return toast('Ese usuario ya existe', 'error')
    const clave = generarClave()
    const { error } = await supabase.from('perfiles').insert({ nombre: f.nombre.trim(), usuario, email: f.email.trim() || null, telefono: null, rol: f.rol, sucursal_id: f.sucursal_id || null, supervisor_id: f.supervisor_id || null, activo: true, meta_mensual: f.rol === 'asesor' ? 100000 : 0, debe_cambiar: true, bloqueado: false, ultimo_acceso: null, clave_hash: await hashClave(clave) })
    if (error) return toast(errMsg(error), 'error')
    setNuevo(false); setF(vacio); setTemp({ nombre: f.nombre, usuario, clave }); q.recargar()
  }
  const staff = (q.data ?? []).filter(p => p.rol !== 'cliente')
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-500">{admin ? 'Cree usuarios, asigne perfil y restablezca contraseñas. Cada persona define su propia contraseña en el primer ingreso.' : 'Solo el administrador puede crear usuarios o cambiar perfiles.'}</p>
        {admin && <button className="btn-primary" onClick={() => setNuevo(true)}>+ Nuevo usuario</button>}
      </div>
      <div className="card overflow-x-auto"><table className="w-full min-w-[980px]">
        <thead className="bg-gray-50"><tr><th className="th">Nombre</th><th className="th">Usuario</th><th className="th">Perfil</th><th className="th">Sucursal</th><th className="th">Jefe directo</th><th className="th">Meta USD</th><th className="th">Estado</th><th className="th">Último ingreso</th>{admin && <th className="th"></th>}</tr></thead>
        <tbody>{staff.map(p => <tr key={p.id}>
          <td className="td font-medium">{p.nombre || '—'}<div className="text-xs font-normal text-gray-500">{p.email}</div></td>
          <td className="td font-mono text-xs">{p.usuario ?? '—'}</td>
          <td className="td"><select disabled={!admin || p.id === yo?.id} className="input !py-1" value={p.rol} onChange={e => upd(p, { rol: e.target.value as Rol })}>{ROLES_STAFF.map(r => <option key={r} value={r}>{ROL_NOMBRE[r]}</option>)}</select></td>
          <td className="td"><select disabled={!admin} className="input !py-1" value={p.sucursal_id ?? ''} onChange={e => upd(p, { sucursal_id: e.target.value || null })}><option value="">—</option>{sucs.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></td>
          <td className="td"><select disabled={!admin} className="input !py-1" value={p.supervisor_id ?? ''} onChange={e => upd(p, { supervisor_id: e.target.value || null })}><option value="">—</option>{sups.filter(s => s.id !== p.id).map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></td>
          <td className="td"><input disabled={!admin} className="input !w-28 !py-1" type="number" defaultValue={p.meta_mensual ?? 0} onBlur={e => Number(e.target.value) !== Number(p.meta_mensual) && upd(p, { meta_mensual: Number(e.target.value) })} /></td>
          <td className="td text-xs">{p.bloqueado ? <span className="badge bg-red-100 text-red-700">Bloqueado</span> : !p.activo ? <span className="badge bg-gray-200 text-gray-700">Inactivo</span> : p.debe_cambiar ? <span className="badge bg-amber-100 text-amber-800">Pendiente 1.er ingreso</span> : <span className="badge bg-emerald-100 text-emerald-800">Activo</span>}
            {admin && p.id !== yo?.id && <label className="mt-1 flex items-center gap-1"><input type="checkbox" checked={p.activo} onChange={e => upd(p, { activo: e.target.checked })} />Habilitado</label>}</td>
          <td className="td text-xs">{p.ultimo_acceso ? fechaHora(p.ultimo_acceso) : 'Nunca'}</td>
          {admin && <td className="td"><button className="text-xs font-medium text-navy" onClick={() => restablecer(p)}>Restablecer contraseña</button></td>}
        </tr>)}</tbody></table></div>
      <Modal abierto={nuevo} onClose={() => setNuevo(false)} titulo="Nuevo usuario">
        <form onSubmit={crear} className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">Nombre completo</label><input className="input" required value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></div>
          <div><label className="label">Usuario de ingreso</label><input className="input" required placeholder="ej. jperez" value={f.usuario} onChange={e => setF({ ...f, usuario: e.target.value })} /></div>
          <div><label className="label">Correo (opcional)</label><input className="input" type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></div>
          <div><label className="label">Perfil</label><select className="input" value={f.rol} onChange={e => setF({ ...f, rol: e.target.value as Rol })}>{ROLES_STAFF.map(r => <option key={r} value={r}>{ROL_NOMBRE[r]}</option>)}</select></div>
          <div><label className="label">Sucursal</label><select className="input" value={f.sucursal_id} onChange={e => setF({ ...f, sucursal_id: e.target.value })}><option value="">—</option>{sucs.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>
          {f.rol === 'asesor' && <div className="sm:col-span-2"><label className="label">Jefe de agencia</label><select className="input" value={f.supervisor_id} onChange={e => setF({ ...f, supervisor_id: e.target.value })}><option value="">—</option>{sups.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></div>}
          <p className="text-xs text-gray-500 sm:col-span-2">El sistema genera una contraseña temporal. La persona deberá cambiarla en su primer ingreso.</p>
          <button className="btn-primary sm:col-span-2">Crear usuario</button>
        </form>
      </Modal>
      <Modal abierto={!!temp} onClose={() => setTemp(null)} titulo="Contraseña temporal">
        {temp && <div className="space-y-3 text-sm">
          <p>Entregue estos datos a <b>{temp.nombre}</b> de forma privada. Se muestran <b>una sola vez</b>.</p>
          <div className="rounded-lg bg-gray-50 p-3 font-mono"><div>Usuario: {temp.usuario}</div><div>Contraseña temporal: {temp.clave}</div></div>
          <p className="text-xs text-gray-500">Al ingresar, el sistema le pedirá crear su propia contraseña.</p>
          <button className="btn-primary w-full" onClick={() => setTemp(null)}>Listo, ya la entregué</button>
        </div>}
      </Modal>
    </div>
  )
}

function Permisos() {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {PERFILES.map(p => <div key={p.rol} className="card p-4"><div className="text-xs font-medium uppercase text-gray-500">{ROL_NOMBRE[p.rol]}</div><div className="mt-1 font-semibold">{p.quien}</div><p className="mt-1 text-sm text-gray-600">{p.resumen}</p></div>)}
      </div>
      <div className="card overflow-x-auto"><table className="w-full min-w-[1000px] text-sm">
        <thead className="bg-gray-50"><tr><th className="th">Módulo</th>{PERFILES.map(p => <th key={p.rol} className="th text-center">{ROL_NOMBRE[p.rol]}</th>)}</tr></thead>
        <tbody>{MATRIZ.map(m => <tr key={m.modulo}>
          <td className="td">{m.modulo}{m.nota && <div className="text-xs text-gray-500">{m.nota}</div>}</td>
          {PERFILES.map(p => { const n = NIVEL[m[p.rol as ColRol]]; return <td key={p.rol} className="td text-center"><span className={`badge ${n.c}`}>{n.t}</span></td> })}
        </tr>)}</tbody></table></div>
      <p className="text-xs text-gray-500">"Su equipo" = los asesores que tienen a esa persona como jefe directo. En la versión real estas reglas se aplican en la base de datos (no solo en pantalla), así un asesor nunca puede ver clientes de otro.</p>
    </div>
  )
}

function Promos() {
  const q = useQuery<{ id: string; titulo: string; descripcion: string | null; inicio: string; fin: string | null; activa: boolean; vehiculo_id: string | null }[]>(() => supabase.from('promociones').select('*').order('inicio', { ascending: false }))
  const vs = useQuery<Vehiculo[]>(() => supabase.from('vehiculos').select(VEH_SELECT)).data ?? []
  const guardar = useGuardar()
  const vacio = { titulo: '', descripcion: '', inicio: new Date().toISOString().slice(0, 10), fin: '', vehiculo_id: '', imagen_url: '' }
  const [f, setF] = useState(vacio)
  return (
    <div className="card p-4">
      <form className="grid gap-2 sm:grid-cols-3" onSubmit={e => { e.preventDefault(); if (f.titulo) guardar(supabase.from('promociones').insert({ ...f, fin: f.fin || null, vehiculo_id: f.vehiculo_id || null, imagen_url: f.imagen_url || null }), 'Promoción creada', () => { setF(vacio); q.recargar() }) }}>
        <input className="input" placeholder="Título *" value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} />
        <input className="input sm:col-span-2" placeholder="Descripción" value={f.descripcion} onChange={e => setF({ ...f, descripcion: e.target.value })} />
        <div><label className="label">Inicio</label><input className="input" type="date" value={f.inicio} onChange={e => setF({ ...f, inicio: e.target.value })} /></div>
        <div><label className="label">Fin</label><input className="input" type="date" value={f.fin} onChange={e => setF({ ...f, fin: e.target.value })} /></div>
        <div><label className="label">Vehículo</label><select className="input" value={f.vehiculo_id} onChange={e => setF({ ...f, vehiculo_id: e.target.value })}><option value="">—</option>{vs.map(v => <option key={v.id} value={v.id}>{nombreVehiculo(v)}</option>)}</select></div>
        <input className="input sm:col-span-2" placeholder="URL de imagen (opcional)" value={f.imagen_url} onChange={e => setF({ ...f, imagen_url: e.target.value })} /><button className="btn-primary">Crear</button>
      </form>
      <table className="mt-3 w-full"><tbody>{q.data?.map(p => <tr key={p.id}><td className="td font-medium">{p.titulo}</td><td className="td text-xs">{p.inicio} → {p.fin ?? 'sin fin'}</td><td className="td"><label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={p.activa} onChange={e => guardar(supabase.from('promociones').update({ activa: e.target.checked }).eq('id', p.id), 'Actualizado', q.recargar)} />Activa</label></td></tr>)}</tbody></table>
    </div>
  )
}

function Accesorios() {
  const q = useQuery<{ id: string; nombre: string; precio: number; activo: boolean }[]>(() => supabase.from('accesorios').select('*').order('nombre'))
  const guardar = useGuardar()
  const [f, setF] = useState({ nombre: '', precio: '' })
  return (
    <div className="card max-w-xl p-4">
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (f.nombre) guardar(supabase.from('accesorios').insert({ nombre: f.nombre, precio: Number(f.precio || 0) }), 'Accesorio creado', () => { setF({ nombre: '', precio: '' }); q.recargar() }) }}>
        <input className="input" placeholder="Accesorio" value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /><input className="input w-32" type="number" placeholder="Precio" value={f.precio} onChange={e => setF({ ...f, precio: e.target.value })} /><button className="btn-primary">Agregar</button>
      </form>
      {q.data?.map(a => <div key={a.id} className="flex items-center justify-between border-t py-1.5 text-sm"><span>{a.nombre}</span><span>{usd(a.precio)} <input type="checkbox" className="ml-2" checked={a.activo} onChange={e => guardar(supabase.from('accesorios').update({ activo: e.target.checked }).eq('id', a.id), 'Actualizado', q.recargar)} /></span></div>)}
    </div>
  )
}

function ParametrosForm() {
  const { tiene } = useAuth()
  const q = useQuery<Parametros>(() => supabase.from('parametros_financieros').select('*').eq('id', 1).single())
  const guardar = useGuardar()
  if (q.cargando) return <Cargando />
  const p = q.data ?? PARAMS_DEFECTO
  const campos: [keyof Parametros, string][] = [['tasa_anual', 'Tasa referencial anual %'], ['entrada_minima_pct', 'Entrada mínima %'], ['seguro_anual_pct', 'Seguro anual % del valor'], ['gastos_matricula', 'Gastos de matrícula USD'], ['descuento_max_asesor_pct', 'Descuento máx. asesor %'], ['descuento_max_supervisor_pct', 'Descuento máx. supervisor %'], ['validez_cotizacion_dias', 'Validez cotización (días)']]
  return (
    <form className="card grid max-w-2xl gap-3 p-4 sm:grid-cols-2" onSubmit={e => {
      e.preventDefault()
      const fd = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
      const d: Record<string, unknown> = Object.fromEntries(campos.map(([k]) => [k, Number(fd[k])]))
      d.plazos = fd.plazos.split(',').map(x => Number(x.trim())).filter(Boolean)
      d.whatsapp_comercial = fd.whatsapp_comercial || null
      d.updated_at = new Date().toISOString()
      guardar(supabase.from('parametros_financieros').update(d).eq('id', 1), 'Parámetros guardados', q.recargar)
    }}>
      {campos.map(([k, l]) => <div key={k}><label className="label">{l}</label><input name={k} className="input" type="number" step="0.01" defaultValue={String(p[k])} disabled={!tiene('admin')} /></div>)}
      <div><label className="label">Plazos (meses, separados por coma)</label><input name="plazos" className="input" defaultValue={p.plazos.join(', ')} disabled={!tiene('admin')} /></div>
      <div><label className="label">WhatsApp comercial (ej. 0991234567)</label><input name="whatsapp_comercial" className="input" defaultValue={p.whatsapp_comercial ?? ''} disabled={!tiene('admin')} /></div>
      {tiene('admin') ? <button className="btn-primary sm:col-span-2">Guardar</button> : <p className="text-xs text-gray-500 sm:col-span-2">Solo el administrador puede modificar parámetros.</p>}
    </form>
  )
}

function Integraciones() {
  const items = [
    ['Base de datos y autenticación (Supabase)', 'Conectado', 'bg-emerald-100 text-emerald-800'],
    ['WhatsApp (enlaces wa.me)', 'Activo', 'bg-emerald-100 text-emerald-800'],
    ['WhatsApp Business API (envío automático, campañas)', 'Preparado · pendiente de credenciales', 'bg-amber-100 text-amber-800'],
    ['Correo transaccional (envío de cotizaciones, recordatorios)', 'Preparado · pendiente de proveedor SMTP/Resend', 'bg-amber-100 text-amber-800'],
    ['Asistente de IA (recomendaciones, resúmenes, scoring)', 'Fase 2 · pendiente de clave API', 'bg-gray-200 text-gray-700'],
    ['ERP / facturación / inventario externo', 'API REST de Supabase disponible para integración', 'bg-gray-200 text-gray-700'],
    ['Entidades financieras', 'Fase 2', 'bg-gray-200 text-gray-700'],
  ]
  return <div className="card divide-y">{items.map(([n, e, c]) => <div key={n} className="flex items-center justify-between p-3 text-sm"><span>{n}</span><span className={`badge ${c}`}>{e}</span></div>)}</div>
}

function Auditoria() {
  const q = useQuery<{ id: number; tabla: string; accion: string; registro_id: string; usuario_id: string | null; created_at: string }[]>(() => supabase.from('auditoria').select('id, tabla, accion, registro_id, usuario_id, created_at').order('id', { ascending: false }).limit(200))
  const us = useQuery<Perfil[]>(() => supabase.from('perfiles').select('id, nombre, email')).data ?? []
  return q.cargando ? <Cargando /> : <div className="card overflow-x-auto"><table className="w-full min-w-[640px]"><thead className="bg-gray-50"><tr><th className="th">Fecha</th><th className="th">Usuario</th><th className="th">Tabla</th><th className="th">Acción</th><th className="th">Registro</th></tr></thead>
    <tbody>{q.data?.map(a => <tr key={a.id}><td className="td text-xs">{fechaHora(a.created_at)}</td><td className="td text-xs">{us.find(u => u.id === a.usuario_id)?.nombre || (a.usuario_id ? a.usuario_id.slice(0, 8) : 'Web / sistema')}</td><td className="td">{a.tabla}</td><td className="td">{a.accion}</td><td className="td font-mono text-xs">{a.registro_id?.slice(0, 8)}</td></tr>)}</tbody></table></div>
}
