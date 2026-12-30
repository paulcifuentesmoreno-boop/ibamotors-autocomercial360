// Consulta un RUC en el catastro público del SRI a través de Tribufy (https://tribufy.cloud/api-catastro).
// La clave vive en el secreto TRIBUFY_API_KEY de Supabase, nunca en el navegador. Solo la usa el personal con sesión.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
  const { data: personal } = await sb.rpc('es_staff')
  if (personal !== true) return responder({ error: 'no_autorizado' }, 403)

  const { ruc } = await req.json().catch(() => ({})) as { ruc?: unknown }
  if (typeof ruc !== 'string' || !/^\d{13}$/.test(ruc)) return responder({ error: 'ruc_no_valido' }, 400)
  const clave = Deno.env.get('TRIBUFY_API_KEY')
  if (!clave) return responder({ estado: 'sin_configurar' })

  try {
    const r = await fetch(`https://api.tribufy.cloud/api/v1/catastro/v1/${ruc}`, { headers: { 'X-Api-Key': clave }, signal: AbortSignal.timeout(8000) })
    if (r.status === 404) return responder({ estado: 'no_consta' })
    if (!r.ok) { console.error('Tribufy respondió', r.status); return responder({ estado: r.status === 429 ? 'sin_cupo' : 'no_disponible' }) }
    const j = await r.json()
    if (!j?.found || !j.data) return responder({ estado: 'no_consta' })
    const d = j.data, t = (v: unknown) => typeof v === 'string' ? v.trim() : ''
    return responder({ estado: 'ok', datos: {
      razonSocial: t(d.razonSocial), nombreComercial: t(d.nombreComercial), estadoContribuyente: t(d.estadoContribuyente),
      provincia: t(d.provincia), canton: t(d.canton), actividadEconomica: t(d.actividadEconomica),
    } })
  } catch (e) {
    console.error('Tribufy no respondió', (e as Error).name)
    return responder({ estado: 'no_disponible' })
  }
})
