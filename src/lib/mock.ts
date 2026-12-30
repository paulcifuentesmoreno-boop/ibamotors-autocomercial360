/* Modo DEMO: imita el cliente de Supabase con datos de ejemplo en memoria (persisten en este navegador). */
import { seed } from './seed'
import { CAMPOS_UBIC } from './dpa'
import { CLAVE_INICIAL_DEMO, hashClave } from './claves'

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
type DB = Record<string, Row[]>
const KEY = 'ibamotors-demo-v9'

function cargar(): DB {
  try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s) } catch { /* sin storage */ }
  return seed()
}
let db: DB = cargar()
function guardar() { try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* noop */ } }
export function reiniciarDemo() { db = seed(); guardar() }

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
const ahora = () => new Date().toISOString()
const contadores: Record<string, number> = {}

// ---- Sesión demo (rol seleccionable) ----
let usuarioId: string | null = null
try { const u = localStorage.getItem(KEY + ':user'); if (u && db.perfiles.some(p => p.id === u)) usuarioId = u } catch { /* noop */ }
const listeners: ((e: string, s: unknown) => void)[] = []
const sesion = () => (usuarioId ? { user: { id: usuarioId, email: perfil()?.email } } : null)
const perfil = () => db.perfiles.find(p => p.id === usuarioId)
export function cambiarUsuario(id: string | null) { usuarioId = id; try { if (id) localStorage.setItem(KEY + ':user', id); else localStorage.removeItem(KEY + ':user') } catch { /* noop */ } listeners.forEach(l => l('SIGNED_IN', sesion())) }
export const usuariosDemo = () => db.perfiles.filter(p => p.rol !== 'cliente')

// ---- Reglas de visibilidad (equivalen a las políticas RLS) ----
function puedeVer(asesor: string | null) {
  const p = perfil(); if (!p) return false
  if (p.rol === 'admin' || p.rol === 'gerente') return true
  if (p.rol === 'supervisor') return !asesor || asesor === p.id || db.perfiles.some(x => x.id === asesor && x.supervisor_id === p.id)
  if (p.rol === 'asesor') return asesor === p.id
  return false
}
/** Cumplimiento y Facturación solo ven ventas en cierre (no el embudo comercial ni la agenda). */
const CIERRE = ['negociacion', 'financiamiento', 'reservado', 'ganado']
const esBackOffice = () => ['cumplimiento', 'facturacion'].includes(perfil()?.rol)
const opCierre = (opId: string | null) => !!opId && db.oportunidades.some(o => o.id === opId && CIERRE.includes(o.etapa))
const FILTRO_ROL: Record<string, (r: Row) => boolean> = {
  oportunidades: r => esBackOffice() ? CIERRE.includes(r.etapa) : puedeVer(r.asesor_id),
  actividades: r => !esBackOffice() && puedeVer(r.asesor_id),
  cotizaciones: r => esBackOffice() ? opCierre(r.oportunidad_id) : puedeVer(r.asesor_id),
  ventas: r => esBackOffice() || puedeVer(r.asesor_id),
  interacciones: r => !esBackOffice() || r.tipo === 'nota',
  clientes: r => esBackOffice() ? db.oportunidades.some(o => o.cliente_id === r.id && CIERRE.includes(o.etapa)) : puedeVer(r.asesor_id) || !r.asesor_id,
}

// ---- Relaciones para selects anidados ----
const FK: Record<string, string> = { modelos: 'modelo_id', marcas: 'marca_id', sucursales: 'sucursal_id', clientes: 'cliente_id', vehiculos: 'vehiculo_id' }
function parseSelect(s: string): { name: string; inner: string }[] {
  const out: { name: string; inner: string }[] = []; let depth = 0, cur = ''
  for (const ch of s + ',') {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) { const t = cur.trim(); cur = ''; const m = t.match(/^([\w]+)(![\w]+)?\((.*)\)$/s); if (m) out.push({ name: m[1], inner: m[3] }); continue }
    cur += ch
  }
  return out
}
function expandir(tabla: string, row: Row, sel: string): Row {
  const r = { ...row }
  for (const rel of parseSelect(sel)) {
    if (rel.name === 'encuestas' && tabla === 'ventas') { r.encuestas = db.encuestas.filter(e => e.venta_id === row.id).map(e => expandir('encuestas', e, rel.inner)); continue }
    const col = rel.name === 'perfiles' ? (tabla === 'interacciones' ? 'usuario_id' : 'asesor_id') : FK[rel.name]
    const hijo = db[rel.name]?.find(x => x.id === row[col])
    r[rel.name] = hijo ? expandir(rel.name, hijo, rel.inner) : null
  }
  return r
}

// ---- Reglas de negocio (equivalen a los triggers) ----
function auditar(tabla: string, accion: string, antes: Row | null, despues: Row | null) {
  if (!['vehiculos', 'clientes', 'oportunidades', 'cotizaciones', 'ventas', 'perfiles', 'promociones', 'sucursales', 'marcas', 'modelos', 'campanas', 'parametros_financieros'].includes(tabla)) return
  const limpio = (r: Row | null) => r && tabla === 'perfiles' ? { ...r, clave_hash: r.clave_hash ? '(oculta)' : null } : r
  db.auditoria.push({ id: db.auditoria.length + 1, tabla, registro_id: String((despues ?? antes)?.id), accion, usuario_id: usuarioId, datos_antes: limpio(antes), datos_despues: limpio(despues), created_at: ahora() })
}
function antesInsert(tabla: string, r: Row) {
  r.id ??= uid(); r.created_at ??= ahora()
  if (tabla === 'oportunidades') {
    r.etapa ??= 'nuevo'; r.updated_at = ahora()
    if (!r.asesor_id) {
      const ases = db.perfiles.filter(p => p.rol === 'asesor' && p.activo && (!r.sucursal_id || !p.sucursal_id || p.sucursal_id === r.sucursal_id))
      ases.sort((a, b) => db.oportunidades.filter(o => o.asesor_id === a.id && !['ganado', 'perdido'].includes(o.etapa)).length - db.oportunidades.filter(o => o.asesor_id === b.id && !['ganado', 'perdido'].includes(o.etapa)).length)
      r.asesor_id = ases[0]?.id ?? null
    }
  }
  if (tabla === 'cotizaciones') {
    const max = Math.max(0, ...db.cotizaciones.map(c => c.numero)); r.numero = Math.max(max, contadores.cot ?? 0) + 1; contadores.cot = r.numero
    r.estado ??= 'emitida'; validarDescuento(r)
  }
  if (tabla === 'actividades') { r.estado ??= 'programada' }
  if (tabla === 'clientes' && !r.acepta_tratamiento_datos) throw new Error('Debe autorizar el tratamiento de datos personales')
}
function validarDescuento(r: Row) {
  const p = db.parametros_financieros[0], rol = perfil()?.rol
  if (rol === 'asesor' && r.descuento_pct > p.descuento_max_asesor_pct) throw new Error(`Descuento supera el máximo permitido para asesor: ${p.descuento_max_asesor_pct} por ciento`)
  if (rol === 'supervisor' && r.descuento_pct > p.descuento_max_supervisor_pct) throw new Error(`Descuento supera el máximo permitido para supervisor: ${p.descuento_max_supervisor_pct} por ciento`)
}
function antesUpdate(tabla: string, viejo: Row, nuevo: Row) {
  if (tabla === 'oportunidades') {
    nuevo.updated_at = ahora()
    if (nuevo.etapa !== viejo.etapa) {
      if (nuevo.etapa === 'perdido' && !nuevo.motivo_perdida) throw new Error('Debe registrar el motivo de pérdida')
      nuevo.cerrada_at = ['ganado', 'perdido'].includes(nuevo.etapa) ? ahora() : null
      db.interacciones.push({ id: uid(), oportunidad_id: viejo.id, cliente_id: viejo.cliente_id, usuario_id: usuarioId, tipo: 'cambio_etapa', detalle: `${viejo.etapa} → ${nuevo.etapa}`, created_at: ahora() })
    }
  }
  if (tabla === 'cotizaciones' && nuevo.descuento_pct !== viejo.descuento_pct) validarDescuento(nuevo)
  if (tabla === 'perfiles' && perfil()?.rol !== 'admin') throw new Error('Solo el administrador puede modificar usuarios')
}

// ---- Constructor de consultas compatible con supabase-js ----
type Filtro = (r: Row) => boolean
class Query implements PromiseLike<{ data: any; error: { message: string } | null }> { // eslint-disable-line @typescript-eslint/no-explicit-any
  private filtros: Filtro[] = []; private orden: { c: string; asc: boolean; nullsFirst?: boolean }[] = []; private lim?: number
  private sel = '*'; private modo: 'select' | 'insert' | 'update' | 'delete' = 'select'; private payload: Row | Row[] | null = null
  private unico: 'single' | 'maybe' | null = null; private devolver = false
  private tabla: string
  constructor(tabla: string) { this.tabla = tabla }
  select(s = '*') { if (this.modo === 'select') this.sel = s; else { this.devolver = true; this.sel = s } return this }
  insert(p: Row | Row[]) { this.modo = 'insert'; this.payload = p; return this }
  update(p: Row) { this.modo = 'update'; this.payload = p; return this }
  delete() { this.modo = 'delete'; return this }
  eq(c: string, v: unknown) { this.filtros.push(r => r[c] === v); return this }
  neq(c: string, v: unknown) { this.filtros.push(r => r[c] !== v); return this }
  in(c: string, vs: unknown[]) { this.filtros.push(r => vs.includes(r[c])); return this }
  gte(c: string, v: string) { this.filtros.push(r => r[c] != null && r[c] >= v); return this }
  lte(c: string, v: string) { this.filtros.push(r => r[c] != null && r[c] <= v); return this }
  lt(c: string, v: string) { this.filtros.push(r => r[c] != null && r[c] < v); return this }
  not(c: string, op: string, v: string) { if (op === 'in') { const vs = v.replace(/[()]/g, '').split(','); this.filtros.push(r => !vs.includes(r[c])) } return this }
  or(expr: string) {
    const conds = expr.split(',').map(t => { const [c, op, ...rest] = t.split('.'); const v = rest.join('.'); return (r: Row) => op === 'is' ? r[c] == null : op === 'gte' ? r[c] >= v : op === 'eq' ? String(r[c]) === v : false })
    this.filtros.push(r => conds.some(f => f(r))); return this
  }
  order(c: string, o: { ascending?: boolean; nullsFirst?: boolean } = {}) { this.orden.push({ c, asc: o.ascending !== false, nullsFirst: o.nullsFirst }); return this }
  limit(n: number) { this.lim = n; return this }
  single() { this.unico = 'single'; return this }
  maybeSingle() { this.unico = 'maybe'; return this }

  private ejecutar(): { data: any; error: { message: string } | null } { // eslint-disable-line @typescript-eslint/no-explicit-any
    const t = this.tabla; db[t] ??= []
    try {
      if (t === 'perfiles' && this.modo !== 'select' && perfil()?.rol !== 'admin') throw new Error('Solo el administrador puede gestionar usuarios')
      if (this.modo === 'insert') {
        const filas = (Array.isArray(this.payload) ? this.payload : [this.payload!]).map(p => ({ ...p }))
        filas.forEach(f => { antesInsert(t, f); db[t].push(f); auditar(t, 'INSERT', null, f) })
        guardar()
        return this.resultado(filas)
      }
      const rol = FILTRO_ROL[t]
      let filas = db[t].filter(r => (!rol || rol(r)) && this.filtros.every(f => f(r)))
      if (this.modo === 'update') {
        filas = filas.map(r => { const n = { ...r, ...this.payload }; antesUpdate(t, r, n); Object.assign(r, n); auditar(t, 'UPDATE', null, r); return r })
        guardar(); return this.resultado(filas)
      }
      if (this.modo === 'delete') {
        if (t === 'clientes') throw new Error('Los clientes no se eliminan (se conservan para recuperación)')
        const ids = new Set(filas.map(r => r.id)); db[t] = db[t].filter(r => !ids.has(r.id)); filas.forEach(r => auditar(t, 'DELETE', r, null)); guardar()
        return { data: null, error: null }
      }
      for (const o of [...this.orden].reverse()) filas = [...filas].sort((a, b) => {
        const x = a[o.c], y = b[o.c]
        if (x == null && y == null) return 0
        if (x == null) return o.nullsFirst ? -1 : 1
        if (y == null) return o.nullsFirst ? 1 : -1
        return (x > y ? 1 : x < y ? -1 : 0) * (o.asc ? 1 : -1)
      })
      if (this.lim) filas = filas.slice(0, this.lim)
      return this.resultado(filas)
    } catch (e) { return { data: null, error: { message: (e as Error).message } } }
  }
  private resultado(filas: Row[]) {
    if (this.modo !== 'select' && !this.devolver) return { data: null, error: null }
    const out = filas.map(r => expandir(this.tabla, r, this.sel))
    if (this.unico) { if (!out.length && this.unico === 'single') return { data: null, error: { message: 'Registro no encontrado' } }; return { data: JSON.parse(JSON.stringify(out[0] ?? null)), error: null } }
    return { data: JSON.parse(JSON.stringify(out)), error: null }
  }
  then<A = { data: any; error: { message: string } | null }, B = never>(ok?: ((v: { data: any; error: { message: string } | null }) => A | PromiseLike<A>) | null, ko?: ((e: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> { // eslint-disable-line @typescript-eslint/no-explicit-any
    return new Promise(r => setTimeout(r, 60)).then(() => this.ejecutar()).then(ok, ko)
  }
}

function registrarSolicitud(p: Row): string {
  if (!p.acepta_tratamiento_datos) throw new Error('Debe autorizar el tratamiento de datos personales')
  if (!p.nombres || !p.telefono) throw new Error('Nombres y teléfono son obligatorios')
  let c = db.clientes.find(x => (p.identificacion && x.identificacion === p.identificacion) || x.telefono === p.telefono)
  if (!c) {
    c = { id: uid(), nombres: p.nombres, apellidos: p.apellidos ?? '', identificacion: p.identificacion || null, telefono: p.telefono, email: p.email || null, ciudad: p.ciudad || null,
      tipo_vehiculo_interes: p.tipo_vehiculo_interes || null, presupuesto: p.presupuesto ? Number(p.presupuesto) : null, forma_pago: p.forma_pago || null, plazo_compra: p.plazo_compra || null,
      acepta_tratamiento_datos: true, acepta_marketing: !!p.acepta_marketing, preferencia_contacto: Array.isArray(p.preferencia_contacto) ? p.preferencia_contacto : [], origen: p.origen || 'web',
      asesor_id: null, sucursal_id: null, puntaje_intencion: 0, created_at: ahora(), updated_at: ahora() }
    db.clientes.push(c); auditar('clientes', 'INSERT', null, c)
  }
  for (const k of CAMPOS_UBIC) if (p[k] && !c[k]) c[k] = p[k]
  const v = db.vehiculos.find(x => x.id === p.vehiculo_id)
  const o: Row = { cliente_id: c.id, vehiculo_id: v?.id ?? null, sucursal_id: v?.sucursal_id ?? null, tipo_solicitud: p.tipo_solicitud || 'informacion', mensaje: p.mensaje || null, valor_estimado: v ? (v.precio_promocion ?? v.precio) : null }
  antesInsert('oportunidades', o); db.oportunidades.push(o); auditar('oportunidades', 'INSERT', null, o)
  c.asesor_id ??= o.asesor_id
  db.interacciones.push({ id: uid(), oportunidad_id: o.id, cliente_id: c.id, usuario_id: null, tipo: 'sistema', detalle: 'Solicitud web: ' + o.tipo_solicitud, created_at: ahora() })
  if (p.fecha_actividad) {
    db.actividades.push({ id: uid(), oportunidad_id: o.id, cliente_id: c.id, asesor_id: o.asesor_id, sucursal_id: o.sucursal_id, tipo: o.tipo_solicitud === 'prueba_manejo' ? 'prueba_manejo' : 'visita', titulo: o.tipo_solicitud === 'prueba_manejo' ? 'Prueba de manejo' : 'Visita al concesionario', inicio: p.fecha_actividad, fin: null, estado: 'programada', notas: null, created_at: ahora() })
    o.proxima_actividad = p.fecha_actividad
  }
  guardar(); return o.id
}

const fotosDemo: Record<string, string> = {}
const aDataUrl = (f: Blob) => new Promise<string>((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => ko(r.error); r.readAsDataURL(f) })

export const mockSupabase = {
  from: (t: string) => new Query(t),
  rpc: (fn: string, args: Row) => ({
    then(ok: (v: { data: unknown; error: { message: string } | null }) => unknown) {
      return new Promise(r => setTimeout(r, 150)).then(() => {
        try {
          if (fn === 'registrar_solicitud') return ok({ data: registrarSolicitud(args.p), error: null })
          if (fn === 'registrar_vista') { const v = db.vehiculos.find(x => x.id === args.v); if (v) { v.vistas++; guardar() } return ok({ data: null, error: null }) }
          return ok({ data: null, error: { message: 'Función no disponible en demo' } })
        } catch (e) { return ok({ data: null, error: { message: (e as Error).message } }) }
      })
    },
  }),
  functions: {
    invoke: async (fn: string, { body }: { body: { ruc?: string } }) => {
      await new Promise(r => setTimeout(r, 500))
      if (fn !== 'consultar-ruc') return { data: null, error: { message: 'Función no disponible en demo' } }
      return { data: body.ruc === '1792472040001' ? { estado: 'ok', datos: { razonSocial: 'IBAMOTORS CIA. LTDA.', nombreComercial: '', estadoContribuyente: 'ACTIVO', provincia: 'PICHINCHA', canton: 'QUITO', actividadEconomica: 'VENTA DE VEHÍCULOS (EJEMPLO)' } } : { estado: 'no_consta' }, error: null }
    },
  },
  auth: {
    getSession: async () => ({ data: { session: sesion() } }),
    onAuthStateChange: (cb: (e: string, s: unknown) => void) => { listeners.push(cb); return { data: { subscription: { unsubscribe: () => { const i = listeners.indexOf(cb); if (i >= 0) listeners.splice(i, 1) } } } } },
    signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
      const u = (email || '').trim().toLowerCase()
      const p = db.perfiles.find(x => x.rol !== 'cliente' && ((x.usuario ?? '').toLowerCase() === u || (x.email ?? '').toLowerCase() === u))
      const malo = { error: { message: 'Usuario o contraseña incorrectos' } }
      if (!p) return malo
      if (!p.activo) return { error: { message: 'Usuario desactivado. Comuníquese con el administrador.' } }
      if (p.bloqueado) return { error: { message: 'Usuario bloqueado por intentos fallidos. El administrador debe restablecer la contraseña.' } }
      const ok = p.clave_hash ? (await hashClave(password)) === p.clave_hash : password === CLAVE_INICIAL_DEMO
      if (!ok) { p.intentos = (p.intentos || 0) + 1; if (p.intentos >= 5) p.bloqueado = true; guardar(); return p.bloqueado ? { error: { message: 'Usuario bloqueado por 5 intentos fallidos. El administrador debe restablecer la contraseña.' } } : malo }
      p.intentos = 0; p.ultimo_acceso = ahora(); guardar(); cambiarUsuario(p.id); return { error: null }
    },
    updateUser: async ({ password }: { password: string }) => {
      const p = perfil(); if (!p) return { error: { message: 'Sesión no válida' } }
      p.clave_hash = await hashClave(password); p.debe_cambiar = false; guardar(); listeners.forEach(l => l('USER_UPDATED', sesion())); return { error: null }
    },
    signUp: async () => ({ error: { message: 'En la demo use el selector de usuario de la barra superior' } }),
    resetPasswordForEmail: async () => ({ error: { message: 'No disponible en la demo' } }),
    signOut: async () => { cambiarUsuario(null); listeners.forEach(l => l('SIGNED_OUT', null)); return { error: null } },
  },
  storage: {
    from: () => ({
      upload: async (ruta: string, f: Blob) => { fotosDemo[ruta] = `${await aDataUrl(f)}#/${ruta}`; return { error: null } },
      getPublicUrl: (ruta: string) => ({ data: { publicUrl: fotosDemo[ruta] ?? '' } }),
      remove: async (rutas: string[]) => { rutas.forEach(r => delete fotosDemo[r]); return { error: null } },
    }),
  },
}
