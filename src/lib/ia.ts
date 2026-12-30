/** Acceso a Claude desde la vista previa (capacidad "sample" del artefacto). Fuera del artefacto devuelve null. */
type Sample = ((input: string, opts?: { onText?: (x: { text: string }) => void; modelTier?: string }) => Promise<{ text: string }>)
let cache: Promise<Sample | null> | null = null
export function obtenerIA(): Promise<Sample | null> {
  if (cache) return cache
  const c = (window as unknown as { claude?: { use?: (n: string) => Promise<Sample | null> } }).claude
  if (!c?.use) return (cache = Promise.resolve(null))
  cache = Promise.race([c.use('sample').catch(() => null), new Promise<null>(ok => setTimeout(() => ok(null), 8000))])
  return cache
}
