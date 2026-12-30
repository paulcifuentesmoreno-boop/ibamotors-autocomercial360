export type Rol = 'cliente' | 'asesor' | 'supervisor' | 'gerente' | 'admin' | 'cumplimiento' | 'facturacion'
export type Categoria = 'auto' | 'suv' | 'camioneta' | 'camion'
export type Etapa = 'nuevo' | 'contactado' | 'interesado' | 'cotizado' | 'negociacion' | 'financiamiento' | 'reservado' | 'ganado' | 'seguimiento_futuro' | 'perdido'
export type MotivoPerdida = 'precio' | 'financiamiento' | 'disponibilidad' | 'competencia' | 'decision_personal' | 'otro'

export interface Perfil { id: string; nombre: string; email: string | null; telefono: string | null; rol: Rol; sucursal_id: string | null; supervisor_id: string | null; activo: boolean; meta_mensual: number | null
  usuario?: string | null; roles_extra?: Rol[]; debe_cambiar?: boolean; ultimo_acceso?: string | null; bloqueado?: boolean; clave_hash?: string | null }
export interface Sucursal { id: string; nombre: string; ciudad: string; direccion: string | null; telefono: string | null; whatsapp: string | null; activa: boolean }
export interface Marca { id: string; nombre: string; logo_url: string | null; activa: boolean }
export interface Modelo { id: string; marca_id: string; nombre: string; categoria: Categoria; marcas?: Marca }
export interface Vehiculo {
  id: string; modelo_id: string; sucursal_id: string | null; version: string; anio: number; condicion: 'nuevo' | 'usado'
  precio: number; precio_promocion: number | null; disponibilidad: 'disponible' | 'bajo_pedido' | 'reservado' | 'vendido'; stock: number
  kilometraje: number | null; color: string | null; motor: string | null; potencia: string | null; transmision: string | null; traccion: string | null
  combustible: string | null; pasajeros: number | null; capacidad_carga: string | null; descripcion: string | null; beneficios: string[]
  ficha_tecnica: Record<string, string>; imagenes: string[]; destacado: boolean; es_ejemplo: boolean; publicado: boolean; vistas: number
  modelos?: Modelo & { marcas?: Marca }; sucursales?: Sucursal
}
export interface Parametros { tasa_anual: number; plazos: number[]; entrada_minima_pct: number; seguro_anual_pct: number; gastos_matricula: number; descuento_max_asesor_pct: number; descuento_max_supervisor_pct: number; validez_cotizacion_dias: number; whatsapp_comercial: string | null }
export interface Cliente {
  id: string; nombres: string; apellidos: string; identificacion: string | null; telefono: string; email: string | null; ciudad: string | null
  tipo_vehiculo_interes: Categoria | null; presupuesto: number | null; forma_pago: string | null; plazo_compra: string | null
  acepta_tratamiento_datos: boolean; acepta_marketing: boolean; preferencia_contacto: string[]; origen: string | null
  asesor_id: string | null; sucursal_id: string | null; puntaje_intencion: number; created_at: string
  provincia?: string | null; provincia_cod?: string | null; canton?: string | null; canton_cod?: string | null; parroquia?: string | null; parroquia_cod?: string | null
  sector?: string | null; calle_principal?: string | null; numero_casa?: string | null; calle_secundaria?: string | null; referencia?: string | null
}
export interface Oportunidad {
  id: string; cliente_id: string; vehiculo_id: string | null; asesor_id: string | null; sucursal_id: string | null; etapa: Etapa
  tipo_solicitud: string; valor_estimado: number | null; valor_venta: number | null; motivo_perdida: MotivoPerdida | null; detalle_perdida: string | null
  fecha_recontacto: string | null; proxima_actividad: string | null; mensaje: string | null; created_at: string; updated_at: string; cerrada_at: string | null
  clientes?: Cliente; vehiculos?: Vehiculo; perfiles?: Perfil
}
export interface Actividad { id: string; oportunidad_id: string | null; cliente_id: string | null; asesor_id: string | null; sucursal_id: string | null; tipo: string; titulo: string; inicio: string; fin: string | null; estado: string; notas: string | null; clientes?: Cliente }
export interface Interaccion { id: string; oportunidad_id: string | null; cliente_id: string; usuario_id: string | null; tipo: string; detalle: string; created_at: string; perfiles?: { nombre: string } }
export interface Cotizacion {
  id: string; numero: number; oportunidad_id: string | null; cliente_id: string; vehiculo_id: string; asesor_id: string | null; precio_base: number
  accesorios: { nombre: string; precio: number }[]; descuento_pct: number; seguro: number; gastos_adicionales: number; total: number; forma_pago: string
  entrada: number; plazo_meses: number | null; tasa_anual: number | null; cuota_mensual: number | null; condiciones: string | null; estado: string; valida_hasta: string; created_at: string
  clientes?: Cliente; vehiculos?: Vehiculo
}

export const ETAPAS: { id: Etapa; nombre: string; color: string }[] = [
  { id: 'nuevo', nombre: 'Nuevo', color: 'bg-sky-100 text-sky-800' },
  { id: 'contactado', nombre: 'Contactado', color: 'bg-indigo-100 text-indigo-800' },
  { id: 'interesado', nombre: 'Interesado', color: 'bg-violet-100 text-violet-800' },
  { id: 'cotizado', nombre: 'Cotizado', color: 'bg-amber-100 text-amber-800' },
  { id: 'negociacion', nombre: 'Negociación', color: 'bg-orange-100 text-orange-800' },
  { id: 'financiamiento', nombre: 'Financiamiento', color: 'bg-cyan-100 text-cyan-800' },
  { id: 'reservado', nombre: 'Reservado', color: 'bg-teal-100 text-teal-800' },
  { id: 'ganado', nombre: 'Ganado', color: 'bg-emerald-100 text-emerald-800' },
  { id: 'seguimiento_futuro', nombre: 'Seguimiento futuro', color: 'bg-gray-200 text-gray-800' },
  { id: 'perdido', nombre: 'Perdido', color: 'bg-red-100 text-red-800' },
]
export const MOTIVOS: { id: MotivoPerdida; nombre: string }[] = [
  { id: 'precio', nombre: 'Precio' }, { id: 'financiamiento', nombre: 'Financiamiento' }, { id: 'disponibilidad', nombre: 'Disponibilidad' },
  { id: 'competencia', nombre: 'Competencia' }, { id: 'decision_personal', nombre: 'Decisión personal' }, { id: 'otro', nombre: 'Otro' },
]
export const CATEGORIAS: { id: Categoria | 'usado'; nombre: string }[] = [
  { id: 'auto', nombre: 'Autos' }, { id: 'suv', nombre: 'SUV' }, { id: 'camioneta', nombre: 'Camionetas' }, { id: 'camion', nombre: 'Camiones' }, { id: 'usado', nombre: 'Usados' },
]
export const DISPONIBILIDAD: Record<string, { nombre: string; color: string }> = {
  disponible: { nombre: 'Disponible', color: 'bg-emerald-100 text-emerald-800' },
  bajo_pedido: { nombre: 'Bajo pedido', color: 'bg-amber-100 text-amber-800' },
  reservado: { nombre: 'Reservado', color: 'bg-gray-200 text-gray-700' },
  vendido: { nombre: 'Vendido', color: 'bg-red-100 text-red-700' },
}
