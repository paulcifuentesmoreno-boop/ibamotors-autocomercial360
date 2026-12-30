import { Route, Routes } from 'react-router-dom'
import DemoBar from './components/DemoBar'
import PdfVisor from './components/PdfVisor'
import { useAuth } from './lib/auth'
import PublicLayout from './components/PublicLayout'
import StaffLayout from './components/StaffLayout'
import Inicio from './pages/public/Inicio'
import Catalogo from './pages/public/Catalogo'
import Ficha from './pages/public/Ficha'
import Comparar from './pages/public/Comparar'
import Favoritos from './pages/public/Favoritos'
import Simulador from './pages/public/Simulador'
import Promociones from './pages/public/Promociones'
import Agendar from './pages/public/Agendar'
import Ingresar from './pages/public/Ingresar'
import Prospectos from './pages/staff/Prospectos'
import Embudo from './pages/staff/Embudo'
import ClienteDetalle from './pages/staff/ClienteDetalle'
import Agenda from './pages/staff/Agenda'
import Cotizaciones from './pages/staff/Cotizaciones'
import Cotizador from './pages/staff/Cotizador'
import Recuperacion from './pages/staff/Recuperacion'
import Dashboard from './pages/staff/Dashboard'
import Admin from './pages/staff/Admin'
import Expediente from './pages/staff/Expediente'
import Generador from './pages/staff/Generador'
import Cumplimiento from './pages/staff/Cumplimiento'
import Facturacion from './pages/staff/Facturacion'
import AsistenteLeads from './pages/staff/AsistenteLeads'

export default function App() {
  const { perfil } = useAuth()
  return (<>
    <DemoBar />
    <PdfVisor />
    <Routes key={perfil?.id ?? 'anon'}>
      <Route element={<PublicLayout />}>
        <Route index element={<Inicio />} />
        <Route path="catalogo" element={<Catalogo />} />
        <Route path="vehiculo/:id" element={<Ficha />} />
        <Route path="comparar" element={<Comparar />} />
        <Route path="favoritos" element={<Favoritos />} />
        <Route path="simulador" element={<Simulador />} />
        <Route path="promociones" element={<Promociones />} />
        <Route path="agendar" element={<Agendar />} />
        <Route path="ingresar" element={<Ingresar />} />
      </Route>
      <Route path="crm" element={<StaffLayout />}>
        <Route index element={<Prospectos />} />
        <Route path="embudo" element={<Embudo />} />
        <Route path="cliente/:id" element={<ClienteDetalle />} />
        <Route path="agenda" element={<Agenda />} />
        <Route path="cotizaciones" element={<Cotizaciones />} />
        <Route path="cotizador" element={<Cotizador />} />
        <Route path="recuperacion" element={<Recuperacion />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="admin" element={<Admin />} />
        <Route path="expediente/:id" element={<Expediente />} />
        <Route path="generador" element={<Generador />} />
        <Route path="cumplimiento" element={<Cumplimiento />} />
        <Route path="facturacion" element={<Facturacion />} />
        <Route path="leads" element={<AsistenteLeads />} />
      </Route>
      <Route path="*" element={<div className="p-10 text-center">Página no encontrada</div>} />
    </Routes>
  </>)
}
