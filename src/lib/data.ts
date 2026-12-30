import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { Parametros } from './types'

export const VEH_SELECT = '*, modelos(*, marcas(*)), sucursales(*)'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useQuery<T>(fn: () => PromiseLike<{ data: any; error: { message: string } | null }>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => { setCargando(true); const r = await fn(); setData(r.data as T | null); setError(r.error?.message ?? null); setCargando(false) }, deps)
  useEffect(() => { run() }, [run])
  return { data, error, cargando, recargar: run }
}

export const PARAMS_DEFECTO: Parametros = { tasa_anual: 15.5, plazos: [12, 24, 36, 48, 60, 72], entrada_minima_pct: 20, seguro_anual_pct: 3.5, gastos_matricula: 0, descuento_max_asesor_pct: 3, descuento_max_supervisor_pct: 7, validez_cotizacion_dias: 15, whatsapp_comercial: null }
export function useParametros() {
  const q = useQuery<Parametros>(() => supabase.from('parametros_financieros').select('*').eq('id', 1).maybeSingle())
  return q.data ?? PARAMS_DEFECTO
}
