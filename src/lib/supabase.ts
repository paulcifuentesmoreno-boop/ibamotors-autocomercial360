import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { mockSupabase } from './mock'

export const DEMO = import.meta.env.VITE_DEMO === '1'
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigurado = DEMO || Boolean(url && key)
export const supabase: SupabaseClient = DEMO
  ? (mockSupabase as unknown as SupabaseClient)
  : createClient(url || 'http://localhost:54321', key || 'no-configurado')
