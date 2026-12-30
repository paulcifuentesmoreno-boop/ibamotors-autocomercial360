import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, supabaseConfigurado } from './supabase'
import type { Perfil, Rol } from './types'
import { limpiarHojasLocales } from './hojas'

interface Ctx { session: Session | null; perfil: Perfil | null; cargando: boolean; esStaff: boolean; tiene: (...r: Rol[]) => boolean; salir: () => Promise<void>; recargar: () => Promise<void> }
const AuthCtx = createContext<Ctx>(null as unknown as Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [cargando, setCargando] = useState(true)

  async function cargarPerfil(uid?: string) {
    if (!uid) { setPerfil(null); return }
    const { data } = await supabase.from('perfiles').select('*').eq('id', uid).maybeSingle()
    setPerfil(data as Perfil | null)
  }
  useEffect(() => {
    if (!supabaseConfigurado) { setCargando(false); return }
    supabase.auth.getSession().then(async ({ data }) => { setSession(data.session); await cargarPerfil(data.session?.user.id); setCargando(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); cargarPerfil(s?.user.id) })
    return () => sub.subscription.unsubscribe()
  }, [])
  const rol = perfil?.activo ? perfil.rol : undefined
  const value: Ctx = {
    session, perfil, cargando,
    esStaff: !!rol && rol !== 'cliente',
    tiene: (...r) => !!rol && (r.includes(rol) || r.some(x => perfil?.roles_extra?.includes(x))),
    salir: async () => { await supabase.auth.signOut(); limpiarHojasLocales(); setPerfil(null) },
    recargar: () => cargarPerfil(session?.user.id),
  }
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthCtx)
