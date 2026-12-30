import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { problemaClave } from '../lib/claves'
import { Modal, useToast } from './ui'
import { errMsg } from '../lib/format'

/** Cambio de contraseña. Obligatorio (sin cerrar) en el primer ingreso o tras un restablecimiento. */
export default function CambiarClave({ abierto, onClose, obligatorio }: { abierto: boolean; onClose: () => void; obligatorio?: boolean }) {
  const { recargar, salir, perfil } = useAuth()
  const toast = useToast()
  const [a, setA] = useState(''), [b, setB] = useState('')
  const prob = a ? problemaClave(a) : null
  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (problemaClave(a)) return toast(problemaClave(a)!, 'error')
    if (a !== b) return toast('Las contraseñas no coinciden', 'error')
    const { error } = await supabase.auth.updateUser({ password: a })
    if (error) return toast(errMsg(error), 'error')
    if (perfil?.debe_cambiar) await supabase.from('perfiles').update({ debe_cambiar: false }).eq('id', perfil.id)
    setA(''); setB(''); await recargar(); toast('Contraseña actualizada'); onClose()
  }
  return <Modal abierto={abierto} onClose={obligatorio ? () => {} : onClose} titulo={obligatorio ? 'Cree su contraseña' : 'Cambiar contraseña'}>
    {obligatorio && <p className="mb-3 text-sm text-gray-600">Hola {perfil?.nombre}. Por seguridad, cree una contraseña personal antes de continuar. Nadie más la conocerá, ni el administrador.</p>}
    <form onSubmit={guardar} className="space-y-3">
      <div><label className="label" htmlFor="n1">Nueva contraseña</label><input id="n1" className="input" type="password" autoComplete="new-password" value={a} onChange={e => setA(e.target.value)} />
        <div className={`mt-1 text-xs ${prob ? 'text-red-600' : 'text-gray-500'}`}>{prob ?? 'Mínimo 8 caracteres, con letras y números.'}</div></div>
      <div><label className="label" htmlFor="n2">Repetir contraseña</label><input id="n2" className="input" type="password" autoComplete="new-password" value={b} onChange={e => setB(e.target.value)} /></div>
      <button className="btn-primary w-full">Guardar contraseña</button>
      {obligatorio && <button type="button" className="w-full text-xs text-gray-500" onClick={salir}>Cerrar sesión</button>}
    </form>
  </Modal>
}
