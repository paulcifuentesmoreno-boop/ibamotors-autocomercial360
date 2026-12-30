import { useEffect, useState } from 'react'
function read(k: string): string[] { try { return JSON.parse(localStorage.getItem(k) || '[]') } catch { return [] } }
function write(k: string, v: string[]) { try { localStorage.setItem(k, JSON.stringify(v)); window.dispatchEvent(new Event('ls:' + k)) } catch { /* noop */ } }
export function useListaLocal(clave: string, max = 50) {
  const [lista, setLista] = useState<string[]>(() => read(clave))
  useEffect(() => { const h = () => setLista(read(clave)); window.addEventListener('ls:' + clave, h); return () => window.removeEventListener('ls:' + clave, h) }, [clave])
  const toggle = (id: string) => { const l = read(clave); write(clave, l.includes(id) ? l.filter(x => x !== id) : [...l, id].slice(-max)) }
  const quitar = (id: string) => write(clave, read(clave).filter(x => x !== id))
  return { lista, toggle, quitar, tiene: (id: string) => lista.includes(id) }
}
