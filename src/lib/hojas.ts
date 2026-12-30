import { supabase, DEMO } from './supabase'
import { claveExp, type Exp } from './expediente'

/**
 * Hoja de Negociación en la base real (tabla hojas_negociacion).
 * El navegador guarda una copia de trabajo (localStorage) para que las pantallas lean al instante;
 * esta capa la trae de la base y envía los cambios. En la demo no hace nada.
 */
const PREFIJO = 'ibamotors-exp-'
/** Claves que solo escriben Cumplimiento y Facturación: el autoguardado del asesor no las envía. */
const DE_BACKOFFICE = /^_(cump|fact)_|^_pagos$/

export async function sincronizarHojas(): Promise<void> {
  if (DEMO) return
  const { data } = await supabase.from('hojas_negociacion').select('oportunidad_id, datos')
  for (const h of (data ?? []) as { oportunidad_id: string; datos: Exp }[]) localStorage.setItem(claveExp(h.oportunidad_id), JSON.stringify(h.datos))
}

/** Envía cambios puntuales (se combinan en el servidor con lo que ya existe). */
export async function enviarHoja(opId: string, cambios: Exp): Promise<string | null> {
  if (DEMO) return null
  const { error } = await supabase.rpc('guardar_hoja', { op: opId, cambios })
  return error?.message ?? null
}

const pendientes = new Map<string, ReturnType<typeof setTimeout>>()
/** Autoguardado de la hoja completa del asesor (con espera de 1,5 s). */
export function autoguardarHoja(opId: string, d: Exp) {
  if (DEMO) return
  clearTimeout(pendientes.get(opId))
  pendientes.set(opId, setTimeout(() => {
    pendientes.delete(opId)
    const cambios = Object.fromEntries(Object.entries(d).filter(([k]) => !DE_BACKOFFICE.test(k)))
    enviarHoja(opId, cambios)
  }, 1500))
}

/** Borra las copias locales al cerrar sesión. */
export function limpiarHojasLocales() {
  if (DEMO) return
  for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k?.startsWith(PREFIJO)) localStorage.removeItem(k) }
}
