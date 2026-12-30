import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase, DEMO } from '../../lib/supabase'
import { useAuth } from '../../lib/auth'
import { useToast } from '../../components/ui'
import { errMsg } from '../../lib/format'
import { usuariosDemo } from '../../lib/mock'
import { CLAVE_INICIAL_DEMO } from '../../lib/claves'
import { ROL_NOMBRE } from '../../lib/permisos'
import type { Rol } from '../../lib/types'

export default function Ingresar() {
  const { session, esStaff, perfil, salir } = useAuth()
  const toast = useToast()
  const [usuario, setUsuario] = useState(''), [pass, setPass] = useState('')
  const [ver, setVer] = useState(false), [olvido, setOlvido] = useState(false)
  const [cargando, setCargando] = useState(false)
  if (session && esStaff) return <Navigate to="/crm" replace />
  async function enviar(e: FormEvent) {
    e.preventDefault(); setCargando(true)
    let email = usuario.trim()
    if (!DEMO && !email.includes('@')) { const c = await supabase.rpc('correo_de_usuario', { u: email }); email = (c.data as string | null) || email + '@usuario.invalido' }
    const r = await supabase.auth.signInWithPassword({ email, password: pass })
    setCargando(false)
    if (r.error) { setPass(''); return toast(errMsg(r.error), 'error') }
  }
  if (session) return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-xl font-bold">Hola {perfil?.nombre || perfil?.email}</h1>
      <p className="mt-2 text-sm text-gray-600">Su usuario no tiene un perfil activo en el CRM. Solicite acceso al administrador.</p>
      <button className="btn-outline mt-4" onClick={salir}>Cerrar sesión</button>
    </div>
  )
  return (
    <div className="mx-auto grid max-w-4xl gap-8 px-4 py-14 md:grid-cols-2">
      <div className="card p-6">
        <h1 className="text-2xl font-bold">Ingreso al CRM</h1>
        <p className="mt-1 text-sm text-gray-500">IBAMOTORS · Auto Comercial 360</p>
        <form onSubmit={enviar} className="mt-6 space-y-3">
          <div><label className="label" htmlFor="usr">Usuario o correo</label><input id="usr" className="input" autoComplete="username" required value={usuario} onChange={e => setUsuario(e.target.value)} /></div>
          <div><label className="label" htmlFor="pwd">Contraseña</label>
            <div className="relative"><input id="pwd" className="input pr-16" type={ver ? 'text' : 'password'} autoComplete="current-password" required value={pass} onChange={e => setPass(e.target.value)} />
              <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-500" onClick={() => setVer(!ver)}>{ver ? 'Ocultar' : 'Mostrar'}</button></div></div>
          <button className="btn-primary w-full" disabled={cargando}>{cargando ? 'Verificando…' : 'Ingresar'}</button>
        </form>
        <button className="mt-4 text-sm text-navy" onClick={() => setOlvido(!olvido)}>¿Olvidó su contraseña?</button>
        {olvido && <p className="mt-2 rounded-lg bg-gray-50 p-3 text-xs text-gray-600">Solicite al administrador que restablezca su contraseña desde Administración → Usuarios. Recibirá una contraseña temporal y el sistema le pedirá cambiarla al ingresar.</p>}
        <p className="mt-4 text-[11px] text-gray-400">Las cuentas las crea el administrador. Tras 5 intentos fallidos el usuario se bloquea.</p>
      </div>
      {DEMO && <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm">
        <h2 className="font-semibold">Usuarios de la vista previa</h2>
        <p className="mt-1 text-xs text-gray-600">Contraseña inicial de todos: <code className="rounded bg-white px-1">{CLAVE_INICIAL_DEMO}</code>. En el primer ingreso el sistema pide crear una contraseña propia.</p>
        <div className="mt-3 divide-y rounded-lg bg-white">
          {usuariosDemo().map(u => <button key={u.id} type="button" onClick={() => { setUsuario(u.usuario ?? u.email ?? ''); document.getElementById('pwd')?.focus() }} className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-gray-50">
            <span><b>{u.nombre}</b><span className="block text-xs text-gray-500">usuario: {u.usuario}</span></span><span className="badge bg-gray-100 text-gray-700">{ROL_NOMBRE[u.rol as Rol]}</span></button>)}
        </div>
        <p className="mt-2 text-[11px] text-gray-500">Toque un usuario para llenar el campo. Datos solo para demostración.</p>
      </div>}
    </div>
  )
}
