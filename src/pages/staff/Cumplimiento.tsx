import { useMemo, useState } from 'react'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { supabase } from '../../lib/supabase'
import { useQuery } from '../../lib/data'
import { sincronizarHojas } from '../../lib/hojas'
import type { Cotizacion, Oportunidad, Perfil } from '../../lib/types'
import { OP_SELECT } from './Prospectos'
import { Cargando, Kpi, Modal, useToast } from '../../components/ui'
import { entregarPDF } from '../../components/PdfVisor'
import { usd, usd2, nombreVehiculo, fechaHora } from '../../lib/format'
import { useAuth } from '../../lib/auth'
import { DOCUMENTOS, aplicables, calculos, expedientePDF, num, type Exp } from '../../lib/expediente'
import { expCompleto, alertasUAFE, estadoCump, guardarExp, CUMP_TXT, UMBRAL_EFECTIVO, type EstadoCump } from '../../lib/cumplimiento'

const DOCS_UAFE = ['kyc_pn', 'kyc_pj', 'licitud', 'devolucion_cumplimiento', 'devolucion']
type Fila = { o: Oportunidad; d: Exp; alertas: ReturnType<typeof alertasUAFE>; estado: EstadoCump }

/** Bandeja del Oficial de Cumplimiento (UAFE): revisa cada venta antes de que pase a facturación. */
export default function Cumplimiento() {
  const { perfil, tiene } = useAuth()
  const toast = useToast()
  const q = useQuery<Oportunidad[]>(() => sincronizarHojas().then(() => supabase.from('oportunidades').select(OP_SELECT).in('etapa', ['negociacion', 'financiamiento', 'reservado', 'ganado'])))
  const cots = useQuery<Cotizacion[]>(() => supabase.from('cotizaciones').select('*'))
  const perf = useQuery<Perfil[]>(() => supabase.from('perfiles').select('*'))
  const [ver, setVer] = useState(0)
  const [filtro, setFiltro] = useState<EstadoCump | 'todos'>('pendiente')
  const [sel, setSel] = useState<Fila | null>(null)
  const [obs, setObs] = useState('')
  const filas: Fila[] = useMemo(() => (q.data ?? []).map(o => { const d = expCompleto(o, cots.data ?? [], perf.data ?? []); return d ? { o, d, alertas: alertasUAFE(d), estado: estadoCump(d) } : null })
    .filter((x): x is Fila => !!x).sort((a, b) => b.alertas.filter(x => x.nivel === 'alta').length - a.alertas.filter(x => x.nivel === 'alta').length), [q.data, cots.data, perf.data, ver]) // eslint-disable-line react-hooks/exhaustive-deps
  const puede = tiene('cumplimiento', 'admin')
  if (q.cargando || cots.cargando || perf.cargando) return <Cargando />
  const vis = filas.filter(f => filtro === 'todos' || f.estado === filtro)
  const n = (e: EstadoCump) => filas.filter(f => f.estado === e).length

  function decidir(estado: EstadoCump) {
    if (!sel) return
    if (estado === 'observado' && !obs.trim()) return toast('Escriba qué debe corregir el asesor', 'error')
    guardarExp(sel.o.id, { _cump_estado: estado, _cump_obs: obs.trim(), _cump_por: perfil?.nombre ?? '', _cump_fecha: new Date().toISOString() })
    supabase.from('interacciones').insert({ cliente_id: sel.o.cliente_id, oportunidad_id: sel.o.id, usuario_id: perfil?.id, tipo: 'nota', detalle: `Cumplimiento UAFE: ${estado === 'aprobado' ? 'APROBADO' : 'OBSERVADO'}${obs.trim() ? ` · ${obs.trim()}` : ''}` }).then(() => {})
    toast(estado === 'aprobado' ? 'Venta aprobada: ya puede facturarse' : 'Observación enviada al asesor')
    setSel(null); setObs(''); setVer(ver + 1)
  }
  function reporte() {
    const ops = filas.filter(f => f.d.medio_pago === 'EFECTIVO' || f.alertas.some(a => a.nivel === 'alta'))
    const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' })
    pdf.setFont('helvetica', 'bold').setFontSize(14).text('IBAMOTORS CIA. LTDA. · Operaciones para revisión UAFE', 36, 40)
    pdf.setFont('helvetica', 'normal').setFontSize(9).text(`Generado: ${new Date().toLocaleString('es-EC')} · Umbral efectivo ${usd(UMBRAL_EFECTIVO)} · Insumo para el reporte; validar con el formato oficial de la UAFE.`, 36, 56)
    autoTable(pdf, { startY: 70, styles: { fontSize: 8 }, headStyles: { fillColor: [217, 22, 31] },
      head: [['Cliente', 'Identificación', 'Cantón (CCC)', 'Parroquia', 'Dirección', 'Vehículo', 'Valor', 'Medio de pago', 'Origen de fondos', 'Alertas', 'Estado']],
      body: ops.map(f => [`${f.d.nombres ?? ''} ${f.d.apellidos ?? ''}`, f.d.cedula ?? '', f.d.canton_cod ?? '—', `${f.d.parroquia ?? ''} ${f.d.parroquia_cod ?? ''}`, [f.d.calle_principal, f.d.numero_casa, f.d.calle_secundaria && `y ${f.d.calle_secundaria}`].filter(Boolean).join(' '), f.d.modelo ?? '', usd2(calculos(f.d).aFacturar), f.d.medio_pago ?? '', f.d.fondos_origen ?? '', f.alertas.map(a => a.texto).join('; ') || '—', CUMP_TXT[f.estado].t]) })
    entregarPDF(pdf, 'Reporte_UAFE.pdf')
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Cumplimiento UAFE</h1>
          <p className="text-sm text-gray-500">Revise los formularios de cada venta antes de facturar. Una venta observada vuelve al asesor para corrección.</p></div>
        <button className="btn-outline" onClick={reporte}>📄 Reporte de operaciones para la UAFE</button>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi titulo="Pendientes" valor={n('pendiente')} sub="Por revisar" />
        <Kpi titulo="Con alertas altas" valor={filas.filter(f => f.alertas.some(a => a.nivel === 'alta')).length} sub="PEP, efectivo, devoluciones" />
        <Kpi titulo="Observadas" valor={n('observado')} sub="Esperando corrección del asesor" />
        <Kpi titulo="Aprobadas" valor={n('aprobado')} sub="Pasan a Facturación" />
      </div>
      <div className="card overflow-x-auto">
        <div className="flex flex-wrap gap-2 border-b p-3">{(['pendiente', 'observado', 'aprobado', 'todos'] as const).map(k =>
          <button key={k} onClick={() => setFiltro(k)} className={`rounded-lg border px-3 py-1 text-xs ${filtro === k ? 'marca-grad border-transparent text-white' : ''}`}>{k === 'todos' ? 'Todas' : CUMP_TXT[k].t.split(' ')[0]}</button>)}</div>
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="p-3">Cliente</th><th className="p-3">Vehículo</th><th className="p-3">Asesor</th><th className="p-3">Valor</th><th className="p-3">Pago</th><th className="p-3">Alertas</th><th className="p-3">Estado</th><th className="p-3"></th></tr></thead>
          <tbody>{vis.map(f => { const altas = f.alertas.filter(a => a.nivel === 'alta').length; return (
            <tr key={f.o.id} className="border-t">
              <td className="p-3 font-medium">{f.d.nombres} {f.d.apellidos}<div className="text-xs font-normal text-gray-500">{f.d.cedula || 'Sin cédula'} · {f.d.tipo_persona === 'JURIDICA' ? 'Persona jurídica' : 'Persona natural'}</div></td>
              <td className="p-3">{f.o.vehiculos ? nombreVehiculo(f.o.vehiculos) : f.d.modelo}</td>
              <td className="p-3">{f.o.perfiles?.nombre ?? '—'}</td>
              <td className="p-3">{usd(calculos(f.d).aFacturar)}</td>
              <td className="p-3 text-xs">{f.d.forma_pago}<div className="text-gray-500">{f.d.medio_pago || '—'}</div></td>
              <td className="p-3">{f.alertas.length ? <span className={`badge ${altas ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>{altas ? `⚠ ${altas} alta${altas > 1 ? 's' : ''}` : `${f.alertas.length} media${f.alertas.length > 1 ? 's' : ''}`}</span> : <span className="badge bg-emerald-50 text-emerald-700">✓ Sin alertas</span>}</td>
              <td className="p-3"><span className={`badge ${CUMP_TXT[f.estado].c}`}>{CUMP_TXT[f.estado].t.replace(' por Cumplimiento', '').replace(' de Cumplimiento', '')}</span></td>
              <td className="p-3 text-right"><button className="btn-outline !py-1 text-xs" onClick={() => { setSel(f); setObs(f.d._cump_obs ?? '') }}>Revisar</button></td>
            </tr>) })}
            {!vis.length && <tr><td colSpan={8} className="p-8 text-center text-gray-500">No hay ventas en este estado. Aparecen aquí cuando el asesor inicia la Hoja de Negociación.</td></tr>}
          </tbody>
        </table>
      </div>
      <Modal abierto={!!sel} onClose={() => setSel(null)} titulo={sel ? `Revisión UAFE · ${sel.d.nombres ?? ''} ${sel.d.apellidos ?? ''}` : ''} ancho="max-w-3xl">
        {sel && <div className="space-y-4 text-sm">
          <div className="flex flex-wrap gap-2"><span className={`badge ${CUMP_TXT[sel.estado].c}`}>{CUMP_TXT[sel.estado].t}</span>{sel.d._cump_por && <span className="text-xs text-gray-500">por {sel.d._cump_por} · {fechaHora(sel.d._cump_fecha)}</span>}</div>
          <div><h3 className="mb-1 font-semibold">Alertas</h3>
            {sel.alertas.length ? <ul className="space-y-1">{sel.alertas.map(a => <li key={a.texto} className={`rounded px-3 py-1.5 ${a.nivel === 'alta' ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900'}`}>{a.nivel === 'alta' ? '⚠' : '!'} {a.texto}</li>)}</ul> : <p className="text-emerald-700">✓ Sin alertas automáticas.</p>}</div>
          <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">{[
            ['Identificación', sel.d.cedula], ['Tipo de persona', sel.d.tipo_persona], ['PEP', sel.d.pep], ['Actividad económica', sel.d.actividad_economica],
            ['Ingresos mensuales', usd(num(sel.d.ingresos))], ['Activos / pasivos', `${usd(num(sel.d.activos))} / ${usd(num(sel.d.pasivos))}`],
            ['Valor a facturar', usd2(calculos(sel.d).aFacturar)], ['Financiado', usd2(calculos(sel.d).financiado)], ['Medio de pago', sel.d.medio_pago], ['Banco', sel.d.banco],
            ['Domicilio', `${sel.d.parroquia ?? ''} (${sel.d.parroquia_cod ?? 's/c'}) · ${sel.d.canton ?? ''} (${sel.d.canton_cod ?? 's/c'}) · ${sel.d.provincia ?? ''}`], ['Dirección', [sel.d.calle_principal, sel.d.numero_casa, sel.d.calle_secundaria && `y ${sel.d.calle_secundaria}`].filter(Boolean).join(' ')],
            ['Origen de fondos', sel.d.fondos_origen], ['Destino de fondos', sel.d.fondos_destino],
          ].map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-t py-1"><span className="text-gray-500">{k}</span><span className="text-right">{v || '—'}</span></div>)}</div>
          <div className="flex flex-wrap gap-2">{aplicables(sel.d).filter(x => DOCS_UAFE.includes(x.id)).map(x =>
            <button key={x.id} className="btn-outline !py-1 text-xs" onClick={() => entregarPDF(expedientePDF(sel.d, [x]), `${x.id}.pdf`)}>📄 {x.titulo}</button>)}
            <button className="btn-outline !py-1 text-xs" onClick={() => entregarPDF(expedientePDF(sel.d, aplicables(sel.d).filter(x => DOCS_UAFE.includes(x.id))), 'Formularios_UAFE.pdf')}>Todos los formularios</button></div>
          {puede ? <>
            <div><label className="label">Observación / comentario</label><textarea className="input" rows={2} placeholder="Ej.: Adjuntar estado de cuenta que respalde el origen de fondos" value={obs} onChange={e => setObs(e.target.value)} /></div>
            <div className="flex gap-2"><button className="btn-primary flex-1" onClick={() => decidir('aprobado')}>✓ Aprobar</button><button className="btn-outline flex-1 !border-red-300 !text-red-700" onClick={() => decidir('observado')}>Observar y devolver al asesor</button></div>
          </> : <p className="text-xs text-gray-500">Solo el Oficial de Cumplimiento o el administrador pueden aprobar u observar.</p>}
          <p className="text-[11px] text-gray-500">Las alertas son automáticas y de apoyo; la decisión es del Oficial de Cumplimiento. {DOCUMENTOS.length} documentos disponibles en la Hoja de Negociación.</p>
        </div>}
      </Modal>
    </div>
  )
}
