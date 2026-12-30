/** Resultado de revisar una cédula, un RUC o un pasaporte. `aviso` se puede guardar; `incompleto` y `error` no. */
export interface RevisionId { estado: 'vacio' | 'incompleto' | 'ok' | 'aviso' | 'error'; msg: string }
export interface OpcionesId { pasaporte?: boolean; soloCedula?: boolean }

export const limpiarId = (v: string) => v.replace(/[\s.-]/g, '').toUpperCase()

/** Dígito verificador de la cédula (módulo 10). */
function modulo10(v: string) {
  let suma = 0
  for (let i = 0; i < 9; i++) { let p = Number(v[i]) * (i % 2 ? 1 : 2); if (p > 9) p -= 9; suma += p }
  return (10 - (suma % 10)) % 10 === Number(v[9])
}
/** Dígito verificador del RUC de sociedades y entidades públicas (módulo 11). */
function modulo11(v: string, coef: number[]) {
  const r = coef.reduce((s, c, i) => s + c * Number(v[i]), 0) % 11
  return (r === 0 ? 0 : 11 - r) === Number(v[coef.length])
}

/**
 * Revisa el número y explica qué está mal. Comprueba que esté bien formado, no que exista en el Registro Civil o el SRI.
 * El RUC de sociedades que no cumple el módulo 11 solo genera un aviso: al agotarse los secuenciales de 6 dígitos,
 * el SRI emite números válidos sin dígito verificador (minka.gob.ec, gobec_forms, issue 32).
 */
export function revisarId(valor: string, { pasaporte, soloCedula }: OpcionesId = {}): RevisionId {
  const v = limpiarId(valor), r = (estado: RevisionId['estado'], msg: string): RevisionId => ({ estado, msg })
  if (!v) return r('vacio', '')
  if (pasaporte) return /^[A-Z0-9]{5,20}$/.test(v) ? r('ok', 'Pasaporte: compárelo con el documento') : r('error', 'El pasaporte lleva de 5 a 20 letras o números')
  if (!/^\d+$/.test(v)) return r('error', 'Solo números. Si es pasaporte, marque la casilla')
  const prov = Number(v.slice(0, 2))
  if (v.length >= 2 && (prov < 1 || (prov > 24 && prov !== 30))) return r('error', 'Los dos primeros dígitos no son una provincia (01 a 24, o 30)')
  if (v.length < 10) return r('incompleto', `Van ${v.length} de 10 dígitos`)
  if (soloCedula && v.length > 10) return r('error', 'Aquí va la cédula: solo 10 dígitos')
  if (v.length > 13) return r('error', `Sobran dígitos: tiene ${v.length} y el RUC lleva 13`)
  const tercero = Number(v[2]), cedula = tercero <= 6 && modulo10(v) && !/^(\d)\1{9}/.test(v)
  if (v.length === 10) {
    if (tercero > 6) return soloCedula ? r('error', 'Cédula no válida: revise el tercer dígito') : r('incompleto', 'Parece RUC de sociedad: faltan 3 dígitos')
    if (!cedula) return r('error', 'Cédula no válida: revise los dígitos')
    return tercero === 6 ? r('aviso', 'Cédula poco común (tercer dígito 6): compárela con el documento') : r('ok', 'Cédula válida')
  }
  if (tercero <= 5 && !cedula) return r('error', 'RUC no válido: los 10 primeros dígitos no son una cédula correcta')
  if (tercero === 7 || tercero === 8) return r('error', 'RUC no válido: revise el tercer dígito')
  if (v.length < 13) return r('incompleto', `RUC: van ${v.length} de 13 dígitos`)
  if (v.endsWith('000')) return r('error', 'RUC no válido: no puede terminar en 000')
  if (!v.endsWith('001')) return r('aviso', 'El RUC normalmente termina en 001: confírmelo')
  if (tercero <= 5) return r('ok', 'RUC de persona natural válido')
  if (tercero === 9) return modulo11(v, [4, 3, 2, 7, 6, 5, 4, 3, 2]) ? r('ok', 'RUC de sociedad válido') : r('aviso', 'RUC de sociedad sin dígito verificador estándar: confírmelo en el SRI')
  return modulo11(v, [3, 2, 7, 6, 5, 4, 3, 2]) ? r('ok', 'RUC de entidad pública válido') : r('aviso', 'RUC sin dígito verificador estándar: confírmelo en el SRI')
}
/** Mensaje de error si el número no se puede guardar; vacío si está bien o el campo está en blanco. */
export function errorId(valor: string | null | undefined, op?: OpcionesId): string {
  const x = revisarId(valor ?? '', op)
  return x.estado === 'error' || x.estado === 'incompleto' ? x.msg : ''
}
export const validarEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim())
export const validarTelefono = (t: string) => /^(\+?593|0)?9\d{8}$|^(\+?593|0)?[2-7]\d{7}$/.test(t.replace(/[\s-]/g, ''))
