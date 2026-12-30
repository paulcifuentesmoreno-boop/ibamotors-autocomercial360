import { useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { Logo } from './PublicLayout'
import { Cargando } from './ui'
import type { Rol } from '../lib/types'
import { ROL_NOMBRE, COMERCIAL } from '../lib/permisos'
import CambiarClave from './CambiarClave'

const NAV: { to: string; t: string; roles?: Rol[] }[] = [
  { to: '/crm', t: 'Prospectos', roles: COMERCIAL }, { to: '/crm/leads', t: 'Asistente de leads', roles: COMERCIAL }, { to: '/crm/embudo', t: 'Embudo Kanban', roles: COMERCIAL }, { to: '/crm/agenda', t: 'Agenda', roles: COMERCIAL },
  { to: '/crm/cotizaciones', t: 'Cotizaciones', roles: COMERCIAL }, { to: '/crm/generador', t: 'Hoja de Negociación', roles: COMERCIAL }, { to: '/crm/recuperacion', t: 'Recuperación', roles: COMERCIAL },
  { to: '/crm/cumplimiento', t: 'Cumplimiento UAFE', roles: ['cumplimiento', 'gerente', 'admin'] },
  { to: '/crm/facturacion', t: 'Facturación', roles: ['facturacion', 'gerente', 'admin'] },
  { to: '/crm/dashboard', t: 'Dashboard', roles: ['supervisor', 'gerente', 'admin'] },
  { to: '/crm/admin', t: 'Administración', roles: ['gerente', 'admin'] },
]
const INICIO: Partial<Record<Rol, string>> = { cumplimiento: '/crm/cumplimiento', facturacion: '/crm/facturacion' }

export default function StaffLayout() {
  const { cargando, session, perfil, esStaff, tiene, salir } = useAuth()
  const [abierto, setAbierto] = useState(false)
  const [clave, setClave] = useState(false)
  const loc = useLocation()
  if (cargando) return <Cargando />
  if (!session) return <Navigate to="/ingresar" replace />
  if (!esStaff) return (
    <div className="mx-auto max-w-md p-10 text-center">
      <h1 className="text-xl font-bold">Acceso restringido</h1>
      <p className="mt-2 text-sm text-gray-600">Su usuario ({perfil?.email}) no tiene rol de asesor. Un administrador debe asignarle un rol.</p>
      <button className="btn-outline mt-4" onClick={salir}>Cerrar sesión</button>
    </div>
  )
  const inicio = perfil && INICIO[perfil.rol]
  if (inicio && !NAV.some(n => n.to === loc.pathname && n.roles && tiene(...n.roles)) && !loc.pathname.startsWith('/crm/expediente/')) return <Navigate to={inicio} replace />
  const items = NAV.filter(n => !n.roles || tiene(...n.roles))
  return (
    <div className="flex min-h-screen bg-gray-50">
      <aside className={`fixed inset-y-0 left-0 z-40 w-60 transform bg-ink text-gray-300 transition lg:static lg:translate-x-0 ${abierto ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-16 items-center px-5"><Logo claro /></div>
        <nav className="flex flex-col gap-0.5 px-3">
          {items.map(n => (
            <NavLink key={n.to} to={n.to} end={n.to === '/crm'} onClick={() => setAbierto(false)}
              className={({ isActive }) => `rounded-lg px-3 py-2 text-sm ${isActive ? 'marca-grad text-white' : 'hover:bg-white/5 hover:text-white'}`}>{n.t}</NavLink>
          ))}
          <NavLink to="/" className="mt-4 rounded-lg px-3 py-2 text-sm hover:bg-white/5">↗ Ver sitio público</NavLink>
        </nav>
        <div className="absolute bottom-0 w-full border-t border-white/10 p-4 text-xs">
          <div className="font-medium text-white">{perfil?.nombre || perfil?.email}</div>
          <div>{perfil && [perfil.rol, ...(perfil.roles_extra ?? [])].map(r => ROL_NOMBRE[r]).join(' + ')}</div>
          <div className="mt-2 flex gap-3"><button onClick={() => setClave(true)} className="text-gray-400 hover:text-white">Cambiar contraseña</button><button onClick={salir} className="text-gray-400 hover:text-white">Cerrar sesión</button></div>
        </div>
      </aside>
      {abierto && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setAbierto(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 items-center border-b bg-white px-4 lg:hidden"><button onClick={() => setAbierto(true)} className="mr-3 text-xl">☰</button><Logo /></div>
        <main className="min-w-0 flex-1 p-4 sm:p-6"><Outlet /></main>
      </div>
      <CambiarClave abierto={clave || !!perfil?.debe_cambiar} obligatorio={!!perfil?.debe_cambiar} onClose={() => setClave(false)} />
    </div>
  )
}
