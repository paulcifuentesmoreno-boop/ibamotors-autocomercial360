import type { Rol } from './types'

export const ROL_NOMBRE: Record<Rol, string> = { cliente: 'Cliente', asesor: 'Asesor comercial', supervisor: 'Jefe de agencia', gerente: 'Gerente general', admin: 'Administrador', cumplimiento: 'Oficial de Cumplimiento', facturacion: 'Facturación / Caja' }
export const ROLES_STAFF: Rol[] = ['asesor', 'supervisor', 'gerente', 'admin', 'cumplimiento', 'facturacion']
export const COMERCIAL: Rol[] = ['asesor', 'supervisor', 'gerente', 'admin']

/** Matriz de permisos por perfil (la misma regla se aplica en la base de datos con RLS). */
export const PERFILES: { rol: Rol; quien: string; resumen: string }[] = [
  { rol: 'admin', quien: 'Paul Cifuentes', resumen: 'Control total del sistema: usuarios, contraseñas, permisos, parámetros, integraciones y auditoría.' },
  { rol: 'gerente', quien: 'William Ibarra', resumen: 'Ve toda la operación comercial, aprueba descuentos especiales y decide sobre catálogo y promociones.' },
  { rol: 'supervisor', quien: 'Alexandra Yepez', resumen: 'Controla a su equipo: seguimiento, alertas, análisis IA, reasignación y revisión de Hojas de Negociación.' },
  { rol: 'asesor', quien: 'Liliana Villacis, Diego Gudino, Daniel Guaman', resumen: 'Trabaja solo sus clientes: registra, da seguimiento, cotiza y llena la Hoja de Negociación.' },
  { rol: 'cumplimiento', quien: 'Por asignar', resumen: 'Revisa los formularios UAFE (conozca a su cliente, licitud de fondos, devoluciones), atiende alertas y aprueba u observa cada venta antes de facturar.' },
  { rol: 'facturacion', quien: 'Por asignar', resumen: 'Factura solo las ventas aprobadas por Cumplimiento: registra factura, chasis y motor, y los pagos recibidos.' },
]
type Nivel = 'total' | 'equipo' | 'propio' | 'ver' | 'no'
export const NIVEL: Record<Nivel, { t: string; c: string }> = {
  total: { t: 'Total', c: 'bg-emerald-100 text-emerald-800' }, equipo: { t: 'Su equipo', c: 'bg-sky-100 text-sky-800' },
  propio: { t: 'Solo lo suyo', c: 'bg-amber-100 text-amber-800' }, ver: { t: 'Solo ver', c: 'bg-gray-100 text-gray-700' }, no: { t: '—', c: 'text-gray-300' },
}
export type ColRol = 'admin' | 'gerente' | 'supervisor' | 'asesor' | 'cumplimiento' | 'facturacion'
export const MATRIZ: ({ modulo: string; nota?: string } & Record<ColRol, Nivel>)[] = [
  { modulo: 'Prospectos y ficha del cliente', admin: 'total', gerente: 'total', supervisor: 'equipo', asesor: 'propio' , cumplimiento: 'ver', facturacion: 'ver' },
  { modulo: 'Embudo Kanban', admin: 'total', gerente: 'total', supervisor: 'equipo', asesor: 'propio' , cumplimiento: 'no', facturacion: 'no' },
  { modulo: 'Agenda', admin: 'total', gerente: 'total', supervisor: 'equipo', asesor: 'propio' , cumplimiento: 'no', facturacion: 'no' },
  { modulo: 'Cotizaciones', admin: 'total', gerente: 'total', supervisor: 'equipo', asesor: 'propio', nota: 'Descuento máx.: asesor 3 %, jefe 7 %, gerente sin límite' , cumplimiento: 'no', facturacion: 'ver' },
  { modulo: 'Hoja de Negociación y documentos', admin: 'total', gerente: 'total', supervisor: 'equipo', asesor: 'propio' , cumplimiento: 'ver', facturacion: 'ver' },
  { modulo: 'Recuperación de clientes', admin: 'total', gerente: 'total', supervisor: 'equipo', asesor: 'propio' , cumplimiento: 'no', facturacion: 'no' },
  { modulo: 'Dashboard y seguimiento por asesor', admin: 'total', gerente: 'total', supervisor: 'equipo', asesor: 'no' , cumplimiento: 'no', facturacion: 'no' },
  { modulo: 'Análisis IA', admin: 'total', gerente: 'total', supervisor: 'equipo', asesor: 'no' , cumplimiento: 'no', facturacion: 'no' },
  { modulo: 'Reasignar clientes entre asesores', admin: 'total', gerente: 'total', supervisor: 'equipo', asesor: 'no' , cumplimiento: 'no', facturacion: 'no' },
  { modulo: 'Inventario, marcas, promociones y accesorios', admin: 'total', gerente: 'total', supervisor: 'ver', asesor: 'ver' , cumplimiento: 'no', facturacion: 'ver' },
  { modulo: 'Sucursales y parámetros financieros', admin: 'total', gerente: 'total', supervisor: 'no', asesor: 'no' , cumplimiento: 'no', facturacion: 'no' },
  { modulo: 'Usuarios, contraseñas y permisos', admin: 'total', gerente: 'ver', supervisor: 'no', asesor: 'no' , cumplimiento: 'no', facturacion: 'no' },
  { modulo: 'Cumplimiento UAFE: alertas, aprobar u observar', admin: 'total', gerente: 'ver', supervisor: 'no', asesor: 'no', cumplimiento: 'total', facturacion: 'no' },
  { modulo: 'Facturación: factura, chasis/motor y pagos', admin: 'total', gerente: 'ver', supervisor: 'no', asesor: 'no', cumplimiento: 'no', facturacion: 'total', nota: 'Solo ventas aprobadas por Cumplimiento' },
  { modulo: 'Integraciones y auditoría', admin: 'total', gerente: 'ver', supervisor: 'no', asesor: 'no' , cumplimiento: 'no', facturacion: 'no' },
]
