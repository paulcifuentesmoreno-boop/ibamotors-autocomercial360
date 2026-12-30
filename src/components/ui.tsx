import { createContext, useContext, useState, type ReactNode } from 'react'

type Toast = { id: number; texto: string; tipo: 'ok' | 'error' }
const ToastCtx = createContext<(texto: string, tipo?: 'ok' | 'error') => void>(() => {})
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const push = (texto: string, tipo: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts(t => [...t, { id, texto, tipo }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4500)
  }
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2">
        {toasts.map(t => (
          <div key={t.id} className={`rounded-lg px-4 py-3 text-sm shadow-lg ${t.tipo === 'ok' ? 'bg-ink text-white' : 'bg-red-600 text-white'}`}>{t.texto}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastCtx)

export function Modal({ abierto, onClose, titulo, children, ancho = 'max-w-lg' }: { abierto: boolean; onClose: () => void; titulo: string; children: ReactNode; ancho?: string }) {
  if (!abierto) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className={`max-h-[92vh] w-full ${ancho} overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl`} onClick={e => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{titulo}</h3>
          <button onClick={onClose} className="rounded p-1 text-gray-500 hover:bg-gray-100" aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Cargando() { return <div className="p-8 text-center text-sm text-gray-500">Cargando…</div> }
export function Vacio({ texto, children }: { texto: string; children?: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500">{texto}{children && <div className="mt-3">{children}</div>}</div>
}
export function ErrorBox({ error }: { error: string | null }) { return error ? <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div> : null }
export function Kpi({ titulo, valor, sub }: { titulo: string; valor: ReactNode; sub?: ReactNode }) {
  return <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-gray-500">{titulo}</div><div className="mt-1 text-2xl font-bold">{valor}</div>{sub && <div className="mt-1 text-xs text-gray-500">{sub}</div>}</div>
}
