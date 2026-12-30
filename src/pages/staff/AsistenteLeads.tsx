import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, DEMO } from '../../lib/supabase'
import { useAuth } from '../../lib/auth'
import { useToast } from '../../components/ui'
import { errMsg } from '../../lib/format'
import { obtenerIA } from '../../lib/ia'
import { ubicarPorNombre, titulo } from '../../lib/dpa'
import { PROMPT_LEADS, INSTRUCCION_SISTEMA, leerResumen, type Lead } from '../../lib/promptLeads'

type Msg = { de: 'cliente' | 'asesor'; t: string }
const CLAVE_PROMPT = 'ibamotors-prompt-leads'
const SALUDO = '¡Hola! Bienvenido a IBAMOTORS 🚛. ¿Qué tipo de vehículo SINOTRUK busca o qué tipo de carga o trabajo necesita realizar? (volqueta, cabezal, camión liviano o pesado)'
const PRECIO = 'Los precios varían según la configuración y promociones vigentes; déjame tu WhatsApp y un asesor te envía la proforma exacta ahora mismo.'
const PREGUNTAS = [
  '', '¿En qué ciudad se encuentra?', '¿En qué tiempo planea realizar la compra: inmediato, en 1 a 3 meses o solo está cotizando?',
  '¿Lo adquiriría de contado o mediante financiamiento (crédito directo o bancario)?',
  'Para enviarle la ficha técnica, precios y opciones de financiamiento, ¿autoriza a IBAMOTORS CIA. LTDA. a tratar sus datos personales (nombre y teléfono) para contactarle con fines comerciales, conforme a la Ley Orgánica de Protección de Datos Personales? Responda Sí o No.',
  '¿Me indica su nombre completo?', '',
]

/** Respaldo sin IA: sigue el mismo flujo del prompt, pregunta por pregunta. */
function guion(paso: number, txt: string, lead: Lead): { r: string; paso: number; lead: Lead } {
  const t = txt.trim(), l = { ...lead }
  if (/precio|cu[aá]nto (cuesta|vale)|valor|cuota|tasa/i.test(t) && paso < 6) return { r: `${PRECIO} ${PREGUNTAS[paso] || ''}`.trim(), paso, lead: l }
  switch (paso) {
    case 0: l.interes = t; return { r: `¡Excelente elección! En la línea SINOTRUK tenemos opciones ideales para ese trabajo. ${PREGUNTAS[1]}`, paso: 1, lead: l }
    case 1: l.ciudad = t; return { r: `Perfecto, atendemos clientes de ${titulo(t)}. ${PREGUNTAS[2]}`, paso: 2, lead: l }
    case 2: l.plazo = /inmed|ya|pronto|esta semana/i.test(t) ? 'Inmediato' : /1|2|3|mes/i.test(t) ? '1 a 3 meses' : 'Solo cotizando'; return { r: `Entendido. ${PREGUNTAS[3]}`, paso: 3, lead: l }
    case 3: l.pago = /contado|efectivo/i.test(t) ? 'Contado' : 'Crédito'; return { r: `Muy bien, ${l.pago === 'Contado' ? 'tenemos condiciones especiales de contado' : 'trabajamos con crédito directo y con bancos aliados'}. ${PREGUNTAS[4]}`, paso: 4, lead: l }
    case 4:
      if (/^\s*(s[ií]|claro|acepto|autorizo|ok|de acuerdo)/i.test(t)) { l.autoriza = 'Sí'; return { r: `Gracias por su autorización. ${PREGUNTAS[5]}`, paso: 5, lead: l } }
      if (/^\s*no/i.test(t)) { l.autoriza = 'No'; return { r: 'Entendido, respetamos su decisión y no guardaremos sus datos. Puede seguir consultando por este chat o visitarnos en IBAMOTORS Av. Simón Bolívar. ¡Gracias por escribirnos!', paso: 7, lead: l } }
      return { r: 'Para continuar necesito su respuesta: ¿autoriza el tratamiento de sus datos personales? Responda Sí o No.', paso: 4, lead: l }
    case 5: l.cliente = t.replace(/^(me llamo|soy|mi nombre es)\s+/i, ''); return { r: `Gracias, ${l.cliente.split(' ')[0]}. ¿A qué número de WhatsApp le enviamos la información?`, paso: 6, lead: l }
    case 6: {
      const tel = t.replace(/[^\d+]/g, ''), mail = t.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0]
      if (tel.length >= 9) l.telefono = tel
      else if (mail) l.correo = mail
      else if (/no|prefiero/i.test(t)) return { r: 'No hay problema. Si prefiere, déjeme su correo electrónico y le enviamos la información por ahí, o puede visitarnos en IBAMOTORS Av. Simón Bolívar.', paso: 6, lead: l }
      else return { r: '¿Me confirma su número de WhatsApp (10 dígitos)?', paso: 6, lead: l }
      return { r: `¡Gracias por su tiempo, ${l.cliente?.split(' ')[0] ?? ''}! Un asesor de IBAMOTORS se comunicará con usted muy pronto. ¡Que tenga un excelente día!`, paso: 8, lead: l }
    }
    case 7: return { r: 'Con gusto le ayudo con información general. Si en algún momento desea que un asesor le contacte, escriba "autorizo".', paso: /autorizo/i.test(t) ? 5 : 7, lead: /autorizo/i.test(t) ? { ...l, autoriza: 'Sí' } : l }
    default: return { r: 'Ya registramos sus datos; un asesor de IBAMOTORS le escribirá pronto. ¡Gracias!', paso: 6, lead: l }
  }
}
const categoria = (s = '') => /suv/i.test(s) ? 'suv' : /camioneta|pick/i.test(s) ? 'camioneta' : 'camion'
const separar = (t: string) => { const i = t.search(/RESUMEN_LEAD/); return i < 0 ? t.replace(/\n?- \*\*Cliente:\*\*[\s\S]*$/, '').trim() : t.slice(0, i).trim() }

export default function AsistenteLeads() {
  const { tiene } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState<'chat' | 'prompt'>('chat')
  const [prompt, setPrompt] = useState(() => (DEMO && localStorage.getItem(CLAVE_PROMPT)) || PROMPT_LEADS)
  useEffect(() => { if (!DEMO) supabase.from('configuracion').select('valor').eq('clave', CLAVE_PROMPT).maybeSingle().then(({ data }) => { if (data?.valor) setPrompt(data.valor) }) }, [])
  async function guardarPrompt(valor: string | null) {
    if (DEMO) { if (valor === null) localStorage.removeItem(CLAVE_PROMPT); else localStorage.setItem(CLAVE_PROMPT, valor); return null }
    const r = valor === null ? await supabase.from('configuracion').delete().eq('clave', CLAVE_PROMPT)
      : await supabase.from('configuracion').upsert({ clave: CLAVE_PROMPT, valor, updated_at: new Date().toISOString() })
    return r.error ? errMsg(r.error) : null
  }
  const [msgs, setMsgs] = useState<Msg[]>([{ de: 'asesor', t: SALUDO }])
  const [txt, setTxt] = useState('')
  const [paso, setPaso] = useState(0)
  const [lead, setLead] = useState<Lead>({})
  const [listo, setListo] = useState(false)
  const [pensando, setPensando] = useState(false)
  const [modo, setModo] = useState<'ia' | 'guion' | '...'>('...')
  const [registrado, setRegistrado] = useState(false)
  const ok = lead.autoriza === 'Sí'
  const fin = useRef<HTMLDivElement>(null)
  useEffect(() => { obtenerIA().then(x => setModo(x ? 'ia' : 'guion')) }, [])
  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [msgs, pensando])
  const editaPrompt = tiene('admin', 'gerente', 'supervisor')

  function reiniciar() { setMsgs([{ de: 'asesor', t: SALUDO }]); setPaso(0); setLead({}); setListo(false); setRegistrado(false); setTxt('') }

  async function enviar(e?: React.FormEvent) {
    e?.preventDefault(); const t = txt.trim(); if (!t || pensando) return
    const hist: Msg[] = [...msgs, { de: 'cliente', t }]; setMsgs(hist); setTxt('')
    const ia = modo === 'ia' ? await obtenerIA() : null
    if (ia) {
      // Registra la respuesta del cliente a la pregunta de autorización, aunque la IA no la repita en el resumen
      const previa = msgs[msgs.length - 1]?.t ?? ''
      const autoriza = /autoriza/i.test(previa) ? (/^\s*(s[ií]|claro|acepto|autorizo|ok|de acuerdo)/i.test(t) ? 'Sí' : /^\s*no/i.test(t) ? 'No' : undefined) : undefined
      setPensando(true)
      const entrada = `${prompt}\n\n${INSTRUCCION_SISTEMA}\n\n# CONVERSACIÓN HASTA AHORA\n${hist.map(m => `${m.de === 'cliente' ? 'Cliente' : 'Asesor IBAMOTORS'}: ${m.t}`).join('\n')}\n\nResponde únicamente con el siguiente mensaje del Asesor IBAMOTORS.`
      try {
        const r = await ia(entrada, { modelTier: 'default' })
        const res = leerResumen(r.text)
        setMsgs([...hist, { de: 'asesor', t: separar(r.text) || r.text }])
        if (autoriza) setLead(x => ({ ...x, autoriza }))
        if (res) { setLead(x => ({ ...res, autoriza: res.autoriza ?? x.autoriza ?? autoriza })); setListo(true) }
      } catch { setModo('guion'); const g = guion(paso, t, lead); setMsgs([...hist, { de: 'asesor', t: g.r }]); setPaso(g.paso); setLead(g.lead); setListo(g.paso === 8) }
      setPensando(false); return
    }
    setPensando(true); await new Promise(r => setTimeout(r, 450))
    const g = guion(paso, t, lead); setMsgs([...hist, { de: 'asesor', t: g.r }]); setPaso(g.paso); setLead(g.lead); setListo(g.paso === 8); setPensando(false)
  }

  async function registrar() {
    if (!lead.cliente || !(lead.telefono || lead.correo)) return toast('Falta nombre y teléfono o correo', 'error')
    if (!ok) return toast(lead.autoriza === 'No' ? 'El cliente NO autorizó el tratamiento de datos: no se puede registrar' : 'Falta la autorización del cliente para el tratamiento de datos', 'error')
    const [nombres, ...ap] = lead.cliente.trim().split(/\s+/), u = ubicarPorNombre(lead.ciudad)
    const plazo = /inmed/i.test(lead.plazo ?? '') ? 'Inmediato' : /1|3|mes/i.test(lead.plazo ?? '') ? '1 a 3 meses' : 'Solo cotizando'
    const { error } = await supabase.rpc('registrar_solicitud', { p: {
      nombres: titulo(nombres), apellidos: titulo(ap.join(' ')), telefono: lead.telefono || '0000000000', email: lead.correo || null, ciudad: lead.ciudad ? titulo(lead.ciudad) : null, ...u,
      tipo_vehiculo_interes: categoria(lead.interes), plazo_compra: plazo, forma_pago: /contado/i.test(lead.pago ?? '') ? 'contado' : 'credito', origen: 'asistente_ia', tipo_solicitud: 'informacion',
      mensaje: `Lead del Asistente IA · Autorizó datos en el chat (${new Date().toLocaleString('es-EC')}) · Interés: ${lead.interes ?? '—'} · Ciudad: ${lead.ciudad ?? '—'} · Plazo: ${lead.plazo ?? '—'} · Pago: ${lead.pago ?? '—'}`, acepta_tratamiento_datos: true,
    } })
    if (error) return toast(errMsg(error), 'error')
    setRegistrado(true); toast('Lead registrado en Prospectos')
  }

  const campos: [keyof Lead, string][] = [['cliente', 'Cliente'], ['telefono', 'Teléfono / WhatsApp'], ['correo', 'Correo (si no dio teléfono)'], ['ciudad', 'Ciudad'], ['interes', 'Interés SINOTRUK'], ['plazo', 'Plazo de compra'], ['pago', 'Forma de pago']]
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Asistente de leads</h1>
          <p className="text-sm text-gray-500">Atiende al cliente con el guion comercial de IBAMOTORS, califica el lead y lo registra en Prospectos con un clic.</p></div>
        <div className="flex gap-2">{(['chat', 'prompt'] as const).map(k => <button key={k} onClick={() => setTab(k)} className={`rounded-lg border px-3 py-1.5 text-sm ${tab === k ? 'marca-grad border-transparent text-white' : 'bg-white'}`}>{k === 'chat' ? '💬 Conversación' : '📝 Prompt del asistente'}</button>)}</div>
      </div>

      {tab === 'chat' ? <div className="grid gap-5 lg:grid-cols-5">
        <div className="card flex h-[600px] flex-col overflow-hidden lg:col-span-3">
          <div className="marca-grad flex items-center gap-3 px-4 py-3 text-white">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-lg">🚛</div>
            <div className="flex-1"><div className="font-semibold">IBAMOTORS · Asistente SINOTRUK</div><div className="text-xs text-white/80">{modo === 'ia' ? 'Con IA (Claude) siguiendo el prompt' : modo === 'guion' ? 'Guion automático (sin IA en esta vista)' : 'Conectando…'}</div></div>
            <button onClick={reiniciar} className="rounded-lg bg-white/15 px-2.5 py-1 text-xs hover:bg-white/25">↺ Nueva conversación</button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto bg-[#f6f3f1] p-4">
            {msgs.map((m, i) => <div key={i} className={`flex ${m.de === 'cliente' ? 'justify-end' : ''}`}><div className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm shadow-sm ${m.de === 'cliente' ? 'rounded-br-sm bg-ink text-white' : 'rounded-bl-sm bg-white'}`}>{m.t}</div></div>)}
            {pensando && <div className="w-16 rounded-2xl bg-white px-3 py-2 text-center text-sm text-gray-400 shadow-sm">• • •</div>}
            <div ref={fin} />
          </div>
          <form onSubmit={enviar} className="flex gap-2 border-t bg-white p-3">
            <input className="input flex-1" placeholder={listo ? 'Conversación completa. Registre el lead →' : 'Escriba como si fuera el cliente…'} value={txt} onChange={e => setTxt(e.target.value)} autoFocus />
            <button className="btn-primary" disabled={pensando || !txt.trim()}>Enviar</button>
          </form>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="card p-4">
            <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Lead capturado</h2>
              <span className={`badge ${listo ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'}`}>{listo ? '✓ Calificado' : 'En conversación'}</span></div>
            <div className="space-y-2">{campos.map(([k, l]) => <div key={k}><label className="label !mb-0.5 !text-xs">{l}</label><input className="input !py-1.5 text-sm" value={lead[k] ?? ''} onChange={e => setLead({ ...lead, [k]: e.target.value })} /></div>)}</div>
            <div className={`mt-3 rounded-lg px-3 py-2 text-xs ${ok ? 'bg-emerald-50 text-emerald-800' : lead.autoriza === 'No' ? 'bg-red-50 text-red-800' : 'bg-gray-50 text-gray-600'}`}>
              {ok ? '✓ El cliente autorizó en el chat el tratamiento de sus datos (LOPDP).' : lead.autoriza === 'No' ? '✕ El cliente NO autorizó el tratamiento de datos: no se registra.' : 'Autorización de datos (LOPDP): pendiente. El asistente la pide antes del nombre y teléfono.'}</div>
            {registrado ? <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">✓ Registrado en Prospectos con origen "asistente_ia". <Link to="/crm" className="font-semibold underline">Ver prospectos</Link></div>
              : <button className="btn-primary mt-3 w-full disabled:opacity-50" disabled={!ok} onClick={registrar}>Registrar en Prospectos</button>}
          </div>
          <div className="rounded-xl bg-gray-50 p-4 text-xs text-gray-600">
            <b>Cómo se usaría en producción:</b> este mismo asistente se conecta al WhatsApp de IBAMOTORS y al chat del sitio web; cada conversación terminada crea el prospecto sola y lo asigna a un asesor. Aquí se puede probar escribiendo como cliente.
          </div>
        </div>
      </div> : <div className="card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Prompt de generación de leads</h2>
          <div className="flex gap-2">
            <button className="btn-outline !py-1 text-xs" onClick={() => { navigator.clipboard?.writeText(prompt); toast('Prompt copiado') }}>Copiar</button>
            {editaPrompt && <><button className="btn-outline !py-1 text-xs" onClick={async () => { setPrompt(PROMPT_LEADS); const e = await guardarPrompt(null); toast(e ?? 'Prompt original restaurado', e ? 'error' : undefined) }}>Restaurar original</button>
              <button className="btn-primary !py-1 text-xs" onClick={async () => { const e = await guardarPrompt(prompt); toast(e ?? 'Prompt guardado', e ? 'error' : undefined) }}>Guardar</button></>}
          </div></div>
        <p className="text-xs text-gray-500">{editaPrompt ? 'Puede ajustar el guion; el asistente usa este texto en cada conversación.' : 'Solo administrador, gerente o jefe de agencia pueden editarlo.'} El sistema agrega una instrucción técnica para leer el resumen final y registrarlo en el CRM.</p>
        <textarea className="input min-h-[520px] font-mono text-xs" readOnly={!editaPrompt} value={prompt} onChange={e => setPrompt(e.target.value)} />
      </div>}
    </div>
  )
}
