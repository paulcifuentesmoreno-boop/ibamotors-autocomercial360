/** Contraseñas de la vista previa. En producción esto lo hace Supabase Auth (contraseñas cifradas en el servidor). */
export const CLAVE_INICIAL_DEMO = 'Ibamotors2026'
export async function hashClave(clave: string): Promise<string> {
  const datos = new TextEncoder().encode('ibamotors|' + clave)
  if (crypto?.subtle) { const h = await crypto.subtle.digest('SHA-256', datos); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('') }
  let h = 0; for (const b of datos) h = (h * 31 + b) >>> 0; return 'x' + h.toString(16)
}
/** Reglas: 8+ caracteres, al menos una letra y un número. */
export function problemaClave(c: string): string | null {
  if (c.length < 8) return 'Mínimo 8 caracteres'
  if (!/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(c) || !/\d/.test(c)) return 'Debe tener letras y números'
  if (c === CLAVE_INICIAL_DEMO) return 'No puede ser la contraseña inicial'
  return null
}
export function generarClave(): string {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz', n = '23456789'
  const r = (s: string) => s[Math.floor(Math.random() * s.length)]
  return Array.from({ length: 6 }, () => r(a)).join('') + r(n) + r(n)
}
