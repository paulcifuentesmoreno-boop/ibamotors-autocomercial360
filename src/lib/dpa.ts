import { PROVINCIAS, CANTONES_DPA, PARROQUIAS } from './dpa_datos'
export { PROVINCIAS, CANTONES_DPA, PARROQUIAS }

/** Ubicación domiciliaria del cliente. Mismas claves que la Hoja de Negociación para que pase sola. */
export const CAMPOS_UBIC = ['provincia', 'provincia_cod', 'canton', 'canton_cod', 'parroquia', 'parroquia_cod', 'sector', 'calle_principal', 'numero_casa', 'calle_secundaria', 'referencia'] as const
export type Ubic = Partial<Record<(typeof CAMPOS_UBIC)[number], string>>

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim()
const t = (s: string) => s.toLowerCase().replace(/(^|[\s(])([a-zñ])/g, (_, a, b) => a + b.toUpperCase()).replace(/ (De|Del|La|Las|Los|Y) /g, m => m.toLowerCase())
export const titulo = t

export function desdeParroquia(cod: string): Ubic {
  const p = PARROQUIAS.find(x => x[0] === cod); if (!p) return {}
  const c = cod.slice(0, 4), pr = cod.slice(0, 2)
  return { provincia: PROVINCIAS[pr], provincia_cod: pr, canton: CANTONES_DPA[c], canton_cod: c, parroquia: p[1], parroquia_cod: cod }
}
export const esUrbana = (cod: string) => cod.slice(4) === '50'
export const cantonesDe = (pr: string) => Object.entries(CANTONES_DPA).filter(([c]) => c.startsWith(pr)).sort((a, b) => a[1].localeCompare(b[1]))
export const parroquiasDe = (c: string) => PARROQUIAS.filter(([p]) => p.startsWith(c)).sort((a, b) => (esUrbana(b[0]) ? 1 : 0) - (esUrbana(a[0]) ? 1 : 0) || a[1].localeCompare(b[1]))

/** Busca por parroquia o cantón ("calder", "quito", "manta"). Devuelve parroquias ordenadas por relevancia. */
/** PROV_AGENCIA: provincia de la agencia (Pichincha), aparece primero cuando hay nombres repetidos. */
export const PROV_AGENCIA = '17'
export function buscarParroquia(q: string, max = 8): string[] {
  const n = norm(q); if (n.length < 2) return []
  const r: { cod: string; s: number }[] = []
  for (const [cod, nom] of PARROQUIAS) {
    const pn = norm(nom), cn = norm(CANTONES_DPA[cod.slice(0, 4)] ?? '')
    let s = 0
    if (pn.startsWith(n)) s = 3; else if (pn.split(/[\s(]+/).some(w => w.startsWith(n))) s = 2; else if (pn.includes(n)) s = 1
    if (cn.startsWith(n)) s = Math.max(s, esUrbana(cod) ? 4 : 1.5)
    if (s) r.push({ cod, s: s + (cod.startsWith(PROV_AGENCIA) ? 0.5 : 0) })
  }
  return r.sort((a, b) => b.s - a.s || PARROQUIAS.findIndex(x => x[0] === a.cod) - PARROQUIAS.findIndex(x => x[0] === b.cod)).slice(0, max).map(x => x.cod)
}
/** Busca el código por nombres (para datos antiguos que solo tienen texto). */
export function ubicarPorNombre(canton?: string | null, parroquia?: string | null): Ubic {
  const cn = norm(canton ?? ''); if (!cn) return {}
  const c = Object.entries(CANTONES_DPA).find(([, v]) => norm(v) === cn)?.[0]; if (!c) return {}
  const pn = norm(parroquia ?? '')
  const p = parroquiasDe(c).find(([, v]) => pn && norm(v).split(' (')[0] === pn.split(' (')[0]) ?? parroquiasDe(c).find(([x]) => esUrbana(x))
  return p ? desdeParroquia(p[0]) : { provincia: PROVINCIAS[c.slice(0, 2)], provincia_cod: c.slice(0, 2), canton: CANTONES_DPA[c], canton_cod: c }
}
/** Provincia y cantón con sus códigos. No supone la parroquia: esa la elige la persona. */
export function ubicarProvinciaCanton(provincia: string, canton: string): Ubic {
  const pr = Object.entries(PROVINCIAS).find(([, v]) => norm(v) === norm(provincia))?.[0]; if (!pr) return {}
  const c = Object.entries(CANTONES_DPA).find(([k, v]) => k.startsWith(pr) && norm(v) === norm(canton))?.[0]
  return { provincia: PROVINCIAS[pr], provincia_cod: pr, ...(c ? { canton: CANTONES_DPA[c], canton_cod: c } : {}) }
}
export const textoUbic = (u: Ubic) => [u.parroquia && `Parr. ${u.parroquia}${u.parroquia_cod ? ` (${u.parroquia_cod})` : ''}`, u.canton && `${u.canton}${u.canton_cod ? ` (${u.canton_cod})` : ''}`, u.provincia].filter(Boolean).join(', ')
export const direccionCorta = (u: Ubic) => [u.calle_principal, u.numero_casa && `N.º ${u.numero_casa}`, u.calle_secundaria && `y ${u.calle_secundaria}`, u.sector && `sector ${u.sector}`].filter(Boolean).join(' ')
