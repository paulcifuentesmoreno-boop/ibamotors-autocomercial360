import { useSearchParams } from 'react-router-dom'
import { SolicitudForm, TITULOS, type TipoSolicitud } from '../../components/SolicitudForm'

export default function Agendar() {
  const [sp, setSp] = useSearchParams()
  const tipo = (sp.get('tipo') as TipoSolicitud) || 'visita'
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold">Agenda tu cita</h1>
      <div className="mt-4 flex gap-2">{(['visita', 'prueba_manejo'] as TipoSolicitud[]).map(t => <button key={t} onClick={() => setSp({ tipo: t })} className={tipo === t ? 'btn-dark' : 'btn-outline'}>{TITULOS[t].replace('Agendar ', '')}</button>)}</div>
      <div className="card mt-5 p-5"><SolicitudForm key={tipo} tipo={tipo} /></div>
    </div>
  )
}
