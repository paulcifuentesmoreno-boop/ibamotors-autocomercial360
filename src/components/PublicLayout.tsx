import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useListaLocal } from '../lib/local'
import { useParametros } from '../lib/data'
import { supabaseConfigurado } from '../lib/supabase'
import { waLink } from '../lib/format'
import icono from '../assets/icono.png'
import marca from '../assets/marca.png'
import marcaBlanco from '../assets/marca-blanco.png'

export function Logo({ claro = false, alto = 'h-9' }: { claro?: boolean; alto?: string }) {
  return <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="IBAMOTORS inicio">
    <img src={icono} alt="" className={`${alto} w-auto`} />
    <img src={claro ? marcaBlanco : marca} alt="IBAMOTORS" className="h-3.5 w-auto sm:h-4" />
  </Link>
}

export default function PublicLayout() {
  const { esStaff, session } = useAuth()
  const fav = useListaLocal('favoritos')
  const cmp = useListaLocal('comparar', 3)
  const p = useParametros()
  const [menu, setMenu] = useState(false)
  const links = [['/catalogo', 'Catálogo'], ['/catalogo?cat=suv', 'SUV'], ['/catalogo?cat=camioneta', 'Camionetas'], ['/catalogo?cat=camion', 'Camiones'], ['/catalogo?cat=usado', 'Usados'], ['/simulador', 'Simulador'], ['/promociones', 'Promociones']]
  return (
    <div className="flex min-h-screen flex-col">
      {!supabaseConfigurado && <div className="bg-yellow-300 px-4 py-1.5 text-center text-xs font-medium text-ink">Base de datos no configurada: defina VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.</div>}
      <header className="sticky top-0 z-40 border-b-2 border-[#F2611D] bg-ink text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
          <Logo claro />
          <nav className="hidden flex-1 gap-5 text-sm text-gray-300 lg:flex">
            {links.map(([to, t]) => <NavLink key={to} to={to} className="hover:text-white">{t}</NavLink>)}
          </nav>
          <div className="ml-auto flex items-center gap-2 text-sm">
            <Link to="/comparar" className="rounded-lg px-2 py-1 hover:bg-white/10">⇄ <span className="hidden sm:inline">Comparar</span> {cmp.lista.length > 0 && <b>({cmp.lista.length})</b>}</Link>
            <Link to="/favoritos" className="rounded-lg px-2 py-1 hover:bg-white/10">♥ {fav.lista.length > 0 && <b>{fav.lista.length}</b>}</Link>
            {esStaff ? <Link to="/crm" className="btn bg-white !py-1.5 text-ink hover:bg-gray-200">Panel CRM</Link>
              : <Link to="/ingresar" className="hidden rounded-lg px-2 py-1 text-gray-300 hover:text-white sm:block">{session ? 'Mi cuenta' : 'Asesores'}</Link>}
            <button className="rounded p-1.5 hover:bg-white/10 lg:hidden" onClick={() => setMenu(!menu)} aria-label="Menú">☰</button>
          </div>
        </div>
        {menu && <nav className="flex flex-col border-t border-white/10 px-4 py-2 text-sm lg:hidden">{links.map(([to, t]) => <Link key={to} to={to} onClick={() => setMenu(false)} className="py-2 text-gray-300">{t}</Link>)}<Link to="/ingresar" onClick={() => setMenu(false)} className="py-2 text-gray-300">Acceso asesores</Link></nav>}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="bg-ink text-sm text-gray-400">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:grid-cols-3">
          <div><Logo claro /><p className="mt-2">Autos, SUV, camionetas y camiones nuevos y usados en Ecuador.</p></div>
          <div className="space-y-1"><div className="font-semibold text-white">Explorar</div><Link to="/catalogo" className="block hover:text-white">Catálogo</Link><Link to="/simulador" className="block hover:text-white">Simulador de crédito</Link><Link to="/agendar" className="block hover:text-white">Agendar visita</Link></div>
          <div className="space-y-1"><div className="font-semibold text-white">Aviso</div><p className="text-xs">Precios en USD, incluyen IVA salvo indicación. Imágenes referenciales. Las simulaciones de crédito no constituyen aprobación.</p></div>
        </div>
      </footer>
      <a href={waLink(p.whatsapp_comercial, 'Hola Ibamotors, quisiera información sobre sus vehículos.')} target="_blank" rel="noreferrer"
        className={`fixed bottom-5 left-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-2xl text-white shadow-lg hover:scale-105 ${p.whatsapp_comercial ? '' : 'pointer-events-none opacity-40'}`}
        title={p.whatsapp_comercial ? 'Escríbenos por WhatsApp' : 'WhatsApp no configurado'} aria-label="WhatsApp">
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.4 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9 0-1.4.7-2 1-2.3.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.3.3c-.2.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3Z"/></svg>
      </a>
    </div>
  )
}
