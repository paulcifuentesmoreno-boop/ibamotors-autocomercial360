/** Valida cédula (10 dígitos) o RUC (13 dígitos) ecuatoriano. Pasaporte: 5-20 alfanumérico. */
export function validarIdentificacion(id: string): boolean {
  const v = id.trim()
  if (/^[A-Za-z0-9]{5,20}$/.test(v) && !/^\d+$/.test(v)) return true // pasaporte
  if (!/^\d{10}(\d{3})?$/.test(v)) return false
  const prov = Number(v.slice(0, 2))
  if (prov < 1 || (prov > 24 && prov !== 30)) return false
  const tercero = Number(v[2])
  if (tercero < 6) {
    const coef = [2, 1, 2, 1, 2, 1, 2, 1, 2]
    let suma = 0
    for (let i = 0; i < 9; i++) { let p = Number(v[i]) * coef[i]; if (p > 9) p -= 9; suma += p }
    const dv = (10 - (suma % 10)) % 10
    return dv === Number(v[9]) && (v.length === 10 || v.slice(10) !== '000')
  }
  return v.length === 13 // RUC de sociedades (6 o 9): validación básica
}
export const validarEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim())
export const validarTelefono = (t: string) => /^(\+?593|0)?9\d{8}$|^(\+?593|0)?[2-7]\d{7}$/.test(t.replace(/[\s-]/g, ''))
