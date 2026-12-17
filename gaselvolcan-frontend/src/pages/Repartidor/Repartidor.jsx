import { useEffect, useState } from 'react'
import './Repartidor.css'
import { pedidosApi } from '../../utils/api.js'
import { obtenerSesion, primerNombre } from '../../utils/sesion.js'
import { formatearDinero } from '../../data/catalogo.js'
import { METODOS_PAGO, estadoPedido, formatearFechaHora, useCarga } from '../Admin/adminUtils.js'
import ModalConfirmar from '../Admin/components/ModalConfirmar.jsx'

// El checkout guarda la franja como id; los pedidos telefónicos, como texto.
const FRANJAS = { asap: 'Lo antes posible', am: 'Durante la mañana', pm: 'Durante la tarde' }
const ACTUALIZAR_CADA_MS = 60_000

const FILTROS_HISTORIAL = [
  { id: 'ENTREGADO', texto: 'Entregados' },
  { id: 'CANCELADO', texto: 'Cancelados' },
  { id: '', texto: 'Todos' },
]

// Fecha local AAAA-MM-DD de un ISO (para filtrar el historial por día).
function diaLocal(iso) {
  if (!iso) return ''
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ''
  return new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const hoy = () => diaLocal(new Date().toISOString())
const direccion = (p) => `${p.calle}${p.depto ? `, ${p.depto}` : ''}, ${p.comuna}`
const productos = (p) => p.lineas.map((l) => `${l.cantidad} × ${l.nombre}`).join(', ')
const enlaceMapa = (p) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.calle}, ${p.comuna}, Chile`)}`

function Estado({ estado }) {
  const info = estadoPedido(estado)
  return <span className={`badge ${info.clase}`}>{info.texto}</span>
}

function TarjetaEntrega({ pedido: p, ocupado, onSalir, onEntregar }) {
  const cobrar = !p.pagado && p.metodoPago === 'EFECTIVO'
  return (
    <article className={`repartidor-entrega ${p.estado === 'EN_CAMINO' ? 'en-camino' : ''}`} aria-labelledby={`entrega-${p.id}`}>
      <header>
        <h3 id={`entrega-${p.id}`}>{p.codigo}</h3>
        <Estado estado={p.estado} />
        <span className="repartidor-franja">{FRANJAS[p.franja] ?? p.franja ?? 'Lo antes posible'}</span>
      </header>

      <dl>
        <div>
          <dt>Cliente</dt>
          <dd>
            {p.clienteNombre}
            {p.telefono && <> · <a className="text-nowrap" href={`tel:${p.telefono.replace(/\s/g, '')}`}>{p.telefono}</a></>}
          </dd>
        </div>
        <div>
          <dt>Dirección</dt>
          <dd>
            {direccion(p)}{' '}
            <a href={enlaceMapa(p)} target="_blank" rel="noreferrer" className="repartidor-mapa">Cómo llegar</a>
            {p.referencia && <span className="repartidor-referencia">Referencia: {p.referencia}</span>}
          </dd>
        </div>
        <div>
          <dt>Productos</dt>
          <dd>{productos(p)}</dd>
        </div>
        <div>
          <dt>Pago</dt>
          <dd>
            {formatearDinero(p.total)} · {METODOS_PAGO[p.metodoPago] ?? p.metodoPago}
            {cobrar && <strong className="repartidor-cobrar"> · Cobrar al entregar</strong>}
            {p.pagado && <span className="badge text-bg-success ms-2">Pagado</span>}
          </dd>
        </div>
      </dl>

      <footer>
        {p.estado === 'ASIGNADO' && (
          <button type="button" className="btn btn-primary" disabled={ocupado} onClick={() => onSalir(p)}>
            {ocupado ? 'Guardando…' : 'Salir a reparto'}
          </button>
        )}
        {p.estado === 'EN_CAMINO' && (
          <button type="button" className="btn btn-success" disabled={ocupado} onClick={() => onEntregar(p)}>
            Marcar como entregado
          </button>
        )}
      </footer>
    </article>
  )
}

/**
 * Vista del repartidor: los pedidos que tiene asignados (GET /api/pedidos/mios).
 * - Entregas en curso: puede marcarlas "en camino" y luego "entregado" (PATCH /api/pedidos/{id}/estado).
 *   El backend solo le permite esos dos pasos y solo en sus propios pedidos.
 * - Historial de envíos: lo que ya entregó (o se canceló), filtrable por estado y fechas.
 */
export default function Repartidor() {
  const nombre = primerNombre(obtenerSesion()?.nombre ?? '')
  const pedidos = useCarga(() => pedidosApi.mios(), [])
  const [actualizado, setActualizado] = useState(null)
  const [aviso, setAviso] = useState({ tipo: 'success', texto: '' })
  const [ocupado, setOcupado] = useState(null)
  const [porEntregar, setPorEntregar] = useState(null) // pedido a confirmar como entregado
  const [filtro, setFiltro] = useState('ENTREGADO')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')

  useEffect(() => {
    document.title = 'Mis entregas | Gas El Volcán'
  }, [])

  const { recargar, datos } = pedidos
  // La operadora puede asignar pedidos nuevos en cualquier momento: la lista se refresca sola.
  useEffect(() => {
    const id = setInterval(recargar, ACTUALIZAR_CADA_MS)
    return () => clearInterval(id)
  }, [recargar])

  useEffect(() => {
    if (datos) setActualizado(new Date())
  }, [datos])

  const cambiarEstado = async (p, estado, mensaje) => {
    setOcupado(p.id)
    try {
      await pedidosApi.cambiarEstado(p.id, estado)
      setAviso({ tipo: 'success', texto: mensaje })
      recargar()
    } catch (e) {
      setAviso({ tipo: 'danger', texto: e.message })
      throw e
    } finally {
      setOcupado(null)
    }
  }

  const salirAReparto = (p) =>
    cambiarEstado(p, 'EN_CAMINO', `Pedido ${p.codigo} en camino. El cliente ya puede seguirlo en el mapa.`).catch(() => {})

  const lista = datos ?? []
  // En curso: primero lo que ya va en camino y luego lo asignado, del más antiguo al más nuevo.
  const enCurso = lista
    .filter((p) => p.estado === 'ASIGNADO' || p.estado === 'EN_CAMINO')
    .sort((a, b) => (a.estado === b.estado ? a.creadoEn.localeCompare(b.creadoEn) : a.estado === 'EN_CAMINO' ? -1 : 1))
  const terminados = lista.filter((p) => p.estado === 'ENTREGADO' || p.estado === 'CANCELADO')
  const fechaDe = (p) => p.entregadoEn ?? p.actualizadoEn ?? p.creadoEn
  const historial = terminados
    .filter((p) => {
      const dia = diaLocal(fechaDe(p))
      return (!filtro || p.estado === filtro) && (!desde || dia >= desde) && (!hasta || dia <= hasta)
    })
    .sort((a, b) => fechaDe(b).localeCompare(fechaDe(a)))
  const entregadosHoy = terminados.filter((p) => p.estado === 'ENTREGADO' && diaLocal(p.entregadoEn) === hoy())
  const totalHistorial = historial.filter((p) => p.estado === 'ENTREGADO').reduce((acc, p) => acc + p.total, 0)

  return (
    <main className="repartidor">
      <header className="repartidor-cabecera">
        <div>
          <h1>Mis entregas</h1>
          <p>
            Hola{nombre ? `, ${nombre}` : ''}. Aquí están los pedidos que te asignaron y tu historial de envíos.
          </p>
        </div>
        <div className="repartidor-actualizar">
          {actualizado && (
            <span className="small text-secondary">
              Actualizado {actualizado.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false })}
            </span>
          )}
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={recargar}>Actualizar</button>
        </div>
      </header>

      {aviso.texto && (
        <div className={`alert alert-${aviso.tipo} d-flex justify-content-between align-items-start gap-3`} role={aviso.tipo === 'danger' ? 'alert' : 'status'}>
          <span>{aviso.texto}</span>
          <button type="button" className="btn-close" aria-label="Cerrar aviso" onClick={() => setAviso({ tipo: 'success', texto: '' })} />
        </div>
      )}
      {pedidos.error && <div className="alert alert-danger" role="alert">{pedidos.error}</div>}

      <section className="repartidor-resumen" aria-label="Resumen del día">
        <div><span>{enCurso.length}</span>Por entregar</div>
        <div><span>{enCurso.filter((p) => p.estado === 'EN_CAMINO').length}</span>En camino</div>
        <div><span>{entregadosHoy.length}</span>Entregados hoy</div>
        <div><span>{formatearDinero(entregadosHoy.reduce((acc, p) => acc + p.total, 0))}</span>Entregado hoy</div>
      </section>

      <section aria-labelledby="titulo-en-curso">
        <h2 id="titulo-en-curso" className="repartidor-titulo">Entregas en curso</h2>
        {pedidos.cargando && !datos ? (
          <p className="text-secondary">Cargando tus pedidos…</p>
        ) : enCurso.length === 0 ? (
          <div className="repartidor-vacio">No tienes entregas pendientes. Cuando la operadora te asigne un pedido aparecerá aquí.</div>
        ) : (
          <div className="repartidor-entregas">
            {enCurso.map((p) => (
              <TarjetaEntrega
                key={p.id}
                pedido={p}
                ocupado={ocupado === p.id}
                onSalir={salirAReparto}
                onEntregar={setPorEntregar}
              />
            ))}
          </div>
        )}
      </section>

      <section className="repartidor-historial" aria-labelledby="titulo-historial">
        <div className="repartidor-historial-cabecera">
          <h2 id="titulo-historial" className="repartidor-titulo mb-0">Historial de envíos</h2>
          <div className="repartidor-filtros">
            <div className="btn-group" role="group" aria-label="Filtrar por estado">
              {FILTROS_HISTORIAL.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`btn btn-sm ${filtro === f.id ? 'btn-primary' : 'btn-outline-primary'}`}
                  aria-pressed={filtro === f.id}
                  onClick={() => setFiltro(f.id)}
                >
                  {f.texto}
                </button>
              ))}
            </div>
            <label className="small">
              Desde
              <input type="date" className="form-control form-control-sm" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
            </label>
            <label className="small">
              Hasta
              <input type="date" className="form-control form-control-sm" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
            </label>
            {(desde || hasta) && (
              <button type="button" className="btn btn-sm btn-link" onClick={() => { setDesde(''); setHasta('') }}>
                Todas las fechas
              </button>
            )}
          </div>
        </div>

        {historial.length === 0 ? (
          <p className="text-secondary my-3">
            {terminados.length === 0 ? 'Aún no tienes envíos terminados.' : 'No hay envíos con esos filtros.'}
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 repartidor-tabla">
              <thead>
                <tr>
                  <th scope="col">Pedido</th>
                  <th scope="col">Fecha</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Dirección</th>
                  <th scope="col">Productos</th>
                  <th scope="col" className="text-end">Total</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {historial.map((p) => (
                  <tr key={p.id}>
                    <td className="fw-semibold text-nowrap">{p.codigo}</td>
                    <td className="text-nowrap">{formatearFechaHora(fechaDe(p))}</td>
                    <td>{p.clienteNombre}</td>
                    <td>{direccion(p)}</td>
                    <td>{productos(p)}</td>
                    <td className="text-end text-nowrap">
                      {formatearDinero(p.total)}
                      <div className="small text-secondary">{METODOS_PAGO[p.metodoPago] ?? p.metodoPago}</div>
                    </td>
                    <td><Estado estado={p.estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {historial.length > 0 && (
          <p className="small text-secondary mt-3 mb-0">
            {historial.length} {historial.length === 1 ? 'envío' : 'envíos'} · {formatearDinero(totalHistorial)} entregados
          </p>
        )}
      </section>

      {porEntregar && (
        <ModalConfirmar
          titulo={`Entregar pedido ${porEntregar.codigo}`}
          mensaje={
            !porEntregar.pagado && porEntregar.metodoPago === 'EFECTIVO'
              ? `Confirma que entregaste el pedido en ${direccion(porEntregar)} y cobraste ${formatearDinero(porEntregar.total)} en efectivo.`
              : `Confirma que entregaste el pedido en ${direccion(porEntregar)}.`
          }
          textoConfirmar="Sí, entregado"
          peligro={false}
          onConfirmar={() => cambiarEstado(porEntregar, 'ENTREGADO', `Pedido ${porEntregar.codigo} entregado. Quedó en tu historial.`)}
          onCerrar={() => setPorEntregar(null)}
        />
      )}
    </main>
  )
}
