import { useState, type FormEvent } from 'react'
import { supabase, supabaseConfigurado } from '../lib/supabase'
import CampoIdentificacion from './CampoIdentificacion'
import { errorId, validarEmail, validarTelefono } from '../lib/validate'
import { errMsg } from '../lib/format'
import { useToast } from './ui'

export type TipoSolicitud = 'informacion' | 'prueba_manejo' | 'visita' | 'credito' | 'cotizacion'
export const TITULOS: Record<TipoSolicitud, string> = {
  informacion: 'Solicitar información', prueba_manejo: 'Agendar prueba de manejo', visita: 'Agendar visita al concesionario',
  credito: 'Solicitar evaluación de crédito', cotizacion: 'Solicitar cotización',
}

export function SolicitudForm({ tipo, vehiculoId, onListo, extra }: { tipo: TipoSolicitud; vehiculoId?: string; onListo?: () => void; extra?: Record<string, unknown> }) {
  const toast = useToast()
  const [f, setF] = useState({ nombres: '', apellidos: '', identificacion: '', telefono: '', email: '', ciudad: '', tipo_vehiculo_interes: '', presupuesto: '', forma_pago: '', plazo_compra: '', fecha: '', hora: '10:00', mensaje: '' })
  const [pref, setPref] = useState<string[]>(['whatsapp'])
  const [datos, setDatos] = useState(false)
  const [mkt, setMkt] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})
  const [pas, setPas] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [ok, setOk] = useState(false)
  const conFecha = tipo === 'prueba_manejo' || tipo === 'visita'
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  function validar() {
    const e: Record<string, string> = {}
    if (f.nombres.trim().length < 2) e.nombres = 'Ingrese sus nombres'
    if (f.apellidos.trim().length < 2) e.apellidos = 'Ingrese sus apellidos'
    if (!validarTelefono(f.telefono)) e.telefono = 'Teléfono no válido (ej. 0991234567)'
    if (f.email && !validarEmail(f.email)) e.email = 'Correo no válido'
    const malId = errorId(f.identificacion, { pasaporte: pas })
    if (malId) e.identificacion = malId
    if ((tipo === 'credito' || tipo === 'cotizacion') && !f.identificacion) e.identificacion = 'Requerido para esta solicitud'
    if (conFecha) {
      if (!f.fecha) e.fecha = 'Seleccione una fecha'
      else if (new Date(`${f.fecha}T${f.hora}`) < new Date()) e.fecha = 'La fecha debe ser futura'
    }
    if (!datos) e.datos = 'Debe autorizar el tratamiento de datos'
    setErr(e)
    return Object.keys(e).length === 0
  }

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    if (!validar()) return
    if (!supabaseConfigurado) { toast('La base de datos aún no está configurada', 'error'); return }
    setEnviando(true)
    const { error } = await supabase.rpc('registrar_solicitud', {
      p: {
        ...f, ...extra, tipo_solicitud: tipo, vehiculo_id: vehiculoId ?? '', preferencia_contacto: pref,
        acepta_tratamiento_datos: datos, acepta_marketing: mkt,
        fecha_actividad: conFecha ? new Date(`${f.fecha}T${f.hora}`).toISOString() : null,
      },
    })
    setEnviando(false)
    if (error) { toast(errMsg(error), 'error'); return }
    setOk(true); toast('Solicitud enviada. Un asesor le contactará pronto.')
    onListo?.()
  }

  if (ok) return (
    <div className="py-6 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700">✓</div>
      <div className="font-semibold">¡Gracias, {f.nombres}!</div>
      <p className="mt-1 text-sm text-gray-600">Recibimos su solicitud. Un asesor de Ibamotors le contactará por {pref.join(' o ')}.</p>
    </div>
  )

  const E = ({ k }: { k: string }) => err[k] ? <p className="mt-1 text-xs text-red-600">{err[k]}</p> : null
  return (
    <form onSubmit={enviar} className="grid grid-cols-1 gap-3 sm:grid-cols-2" noValidate>
      <div><label className="label">Nombres *</label><input className="input" value={f.nombres} onChange={set('nombres')} /><E k="nombres" /></div>
      <div><label className="label">Apellidos *</label><input className="input" value={f.apellidos} onChange={set('apellidos')} /><E k="apellidos" /></div>
      <div><label className="label" htmlFor="sol-id">Cédula / RUC / Pasaporte{tipo === 'credito' || tipo === 'cotizacion' ? ' *' : ''}</label><CampoIdentificacion id="sol-id" value={f.identificacion} onChange={v => { setF({ ...f, identificacion: v }); setErr({ ...err, identificacion: '' }) }} pasaporte={pas} onPasaporte={setPas} error={err.identificacion} /></div>
      <div><label className="label">Teléfono *</label><input className="input" inputMode="tel" value={f.telefono} onChange={set('telefono')} placeholder="0991234567" /><E k="telefono" /></div>
      <div><label className="label">Correo electrónico</label><input className="input" type="email" value={f.email} onChange={set('email')} /><E k="email" /></div>
      <div><label className="label">Ciudad</label><input className="input" value={f.ciudad} onChange={set('ciudad')} /></div>
      {!vehiculoId && (
        <div><label className="label">Tipo de vehículo de interés</label>
          <select className="input" value={f.tipo_vehiculo_interes} onChange={set('tipo_vehiculo_interes')}>
            <option value="">—</option><option value="auto">Auto</option><option value="suv">SUV</option><option value="camioneta">Camioneta</option><option value="camion">Camión</option>
          </select></div>
      )}
      <div><label className="label">Presupuesto estimado (USD)</label><input className="input" type="number" min="0" value={f.presupuesto} onChange={set('presupuesto')} /></div>
      <div><label className="label">Forma de pago</label>
        <select className="input" value={f.forma_pago} onChange={set('forma_pago')}><option value="">—</option><option value="contado">Contado</option><option value="credito">Crédito</option></select></div>
      <div><label className="label">¿Cuándo planea comprar?</label>
        <select className="input" value={f.plazo_compra} onChange={set('plazo_compra')}><option value="">—</option><option>Inmediato</option><option>1 a 3 meses</option><option>3 a 6 meses</option><option>Más de 6 meses</option></select></div>
      {conFecha && (<>
        <div><label className="label">Fecha preferida *</label><input className="input" type="date" value={f.fecha} onChange={set('fecha')} min={new Date().toISOString().slice(0, 10)} /><E k="fecha" /></div>
        <div><label className="label">Hora</label><input className="input" type="time" value={f.hora} onChange={set('hora')} min="08:00" max="18:00" /></div>
      </>)}
      <div className="sm:col-span-2"><label className="label">Mensaje</label><textarea className="input" rows={2} value={f.mensaje} onChange={set('mensaje')} /></div>
      <div className="sm:col-span-2">
        <div className="label">Prefiero que me contacten por</div>
        <div className="flex flex-wrap gap-3 text-sm">
          {['whatsapp', 'llamada', 'correo'].map(p => (
            <label key={p} className="flex items-center gap-1.5"><input type="checkbox" checked={pref.includes(p)} onChange={() => setPref(pref.includes(p) ? pref.filter(x => x !== p) : [...pref, p])} />{p[0].toUpperCase() + p.slice(1)}</label>
          ))}
        </div>
      </div>
      <div className="space-y-2 text-xs text-gray-600 sm:col-span-2">
        <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={datos} onChange={e => setDatos(e.target.checked)} />
          <span>Autorizo a Ibamotors el tratamiento de mis datos personales para atender esta solicitud, conforme a la Ley Orgánica de Protección de Datos Personales del Ecuador. *</span></label>
        <E k="datos" />
        <label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5" checked={mkt} onChange={e => setMkt(e.target.checked)} />
          <span>Acepto recibir promociones y novedades (puede retirar su consentimiento en cualquier momento).</span></label>
      </div>
      <div className="sm:col-span-2"><button className="btn-primary w-full" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar solicitud'}</button></div>
    </form>
  )
}
