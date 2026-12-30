import { useNavigate } from 'react-router-dom'
import { DEMO } from '../lib/supabase'
import { reiniciarDemo } from '../lib/mock'
import { ROL_NOMBRE } from '../lib/permisos'
import { useAuth } from '../lib/auth'

export default function DemoBar() {
  const { perfil, salir } = useAuth()
  const nav = useNavigate()
  if (!DEMO) return null
  return (
    <div className="relative z-[60] flex flex-wrap items-center gap-x-3 gap-y-1 bg-amber-300 px-4 py-1.5 text-xs font-medium text-ink">
      <span className="font-bold">VISTA PREVIA</span>
      <span className="hidden sm:inline">Datos de ejemplo, no reales. Los cambios se guardan solo en este navegador.</span>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <button onClick={() => nav('/')} className="rounded bg-ink px-2 py-0.5 text-white">Sitio clientes</button>
        <button onClick={() => nav('/crm')} className="rounded bg-ink px-2 py-0.5 text-white">CRM</button>
        {perfil ? <span>Sesión: <b>{perfil.nombre}</b> ({ROL_NOMBRE[perfil.rol]})</span> : <span>Sin sesión</span>}
        {perfil ? <button onClick={async () => { await salir(); nav('/ingresar') }} className="rounded bg-ink px-2 py-0.5 text-white">Cerrar sesión</button> : <button onClick={() => nav('/ingresar')} className="rounded bg-ink px-2 py-0.5 text-white">Ingresar</button>}
        <button className="underline" onClick={() => { reiniciarDemo(); location.reload() }}>Reiniciar datos</button>
      </div>
    </div>
  )
}
