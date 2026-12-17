import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './MisPedidos.css'
import { pedidosApi } from '../../utils/api.js'
import { formatearDinero } from '../../data/catalogo.js'
import { useCarrito } from '../../context/CarritoContext.js'
import { useCatalogo } from '../../context/CatalogoContext.js'
import { guardarDireccion, direccionDesdePedido } from '../../utils/borradorCheckout.js'
import { guardarPedidoEnCurso, pedidoEnCursoDesdeApi } from '../../utils/pedidoEnCurso.js'
import { METODOS_PAGO, formatearFechaHora, useCarga } from '../Admin/adminUtils.js'

// Cómo ve el cliente cada estado del backend.
const ESTADO_CLIENTE = {
  PENDIENTE: { texto: 'Recibido', clase: 'text-bg-warning' },
  ASIGNADO: { texto: 'Preparando', clase: 'text-bg-info' },
  EN_CAMINO: { texto: 'En camino', clase: 'text-bg-primary' },
  ENTREGADO: { texto: 'Entregado', clase: 'text-bg-success' },
  CANCELADO: { texto: 'Cancelado', clase: 'text-bg-secondary' },
}

const FILTROS = [
  { id: '', texto: 'Todos' },
  { id: 'activos', texto: 'En curso' },
  { id: 'ENTREGADO', texto: 'Entregados' },
  { id: 'CANCELADO', texto: 'Cancelados' },
]

const enCurso = (estado) => estado !== 'ENTREGADO' && estado !== 'CANCELADO'
const productos = (p) => p.lineas.map((l) => `${l.cantidad} × ${l.nombre}`).join(', ')
const direccion = (p) => `${p.calle}${p.depto ? `, ${p.depto}` : ''}, ${p.comuna}`

function Estado({ estado }) {
  const info = ESTADO_CLIENTE[estado] ?? { texto: estado, clase: 'text-bg-light' }
  return <span className={`badge ${info.clase}`}>{info.texto}</span>
}

/**
 * Historial de pedidos del cliente (GET /api/pedidos/mios) con la opción de repetir
 * cualquiera de ellos: se carga el carrito y la dirección y se pasa directo al pago.
 */
export default function MisPedidos() {
  const navigate = useNavigate()
  const { reemplazar } = useCarrito()
  const { cargando: cargandoCatalogo } = useCatalogo()
  const pedidos = useCarga(() => pedidosApi.mios(), [])
  const [filtro, setFiltro] = useState('')

  useEffect(() => {
    document.title = 'Mis pedidos | Gas El Volcán'
  }, [])

  const repetir = (p) => {
    const omitidos = reemplazar(p.lineas.map((l) => ({ codigo: l.codigo, nombre: l.nombre, cantidad: l.cantidad })))
    guardarDireccion(direccionDesdePedido(p))
    navigate('/checkout', { state: { repetido: p.codigo, omitidos } })
  }

  const verSeguimiento = (p) => {
    guardarPedidoEnCurso(pedidoEnCursoDesdeApi(p))
    navigate('/rastreo')
  }

  const lista = pedidos.datos ?? []
  const ultimo = lista[0]
  const filtrados = lista.filter((p) =>
    !filtro || (filtro === 'activos' ? enCurso(p.estado) : p.estado === filtro))
  const totalComprado = lista.filter((p) => p.estado === 'ENTREGADO').reduce((acc, p) => acc + p.total, 0)

  return (
    <main className="mis-pedidos">
      <header className="mis-pedidos-cabecera">
        <div>
          <h1>Mis pedidos</h1>
          <p>Revisa tus compras, sigue las que van en camino o repite un pedido con un clic.</p>
        </div>
        <Link to="/catalogo" className="btn btn-outline-volcan">Hacer un pedido nuevo</Link>
      </header>

      {pedidos.error && <div className="alert alert-danger" role="alert">{pedidos.error}</div>}
      {pedidos.cargando && <p className="text-secondary">Cargando tus pedidos…</p>}

      {!pedidos.cargando && !pedidos.error && lista.length === 0 && (
        <section className="mis-pedidos-tarjeta text-center py-5">
          <p className="fs-1 mb-2" aria-hidden="true">🛒</p>
          <h2 className="h5">Todavía no tienes pedidos</h2>
          <p className="text-secondary">Cuando compres, aquí verás el historial y podrás repetir tus pedidos.</p>
          <Link to="/catalogo" className="btn btn-volcan">Ir al catálogo</Link>
        </section>
      )}

      {ultimo && (
        <section className="mis-pedidos-tarjeta mis-pedidos-ultimo" aria-labelledby="ultimo-pedido">
          <div className="mis-pedidos-ultimo-info">
            <p className="mis-pedidos-eyebrow" id="ultimo-pedido">Tu último pedido</p>
            <h2>
              {ultimo.codigo} <Estado estado={ultimo.estado} />
            </h2>
            <p className="mb-1">{productos(ultimo)} · <strong>{formatearDinero(ultimo.total)}</strong></p>
            <p className="text-secondary small mb-0">
              {formatearFechaHora(ultimo.creadoEn)} · Entrega en {direccion(ultimo)}
            </p>
          </div>
          <div className="mis-pedidos-acciones">
            <button type="button" className="btn btn-volcan" onClick={() => repetir(ultimo)} disabled={cargandoCatalogo}>
              Repetir último pedido
            </button>
            {ultimo.estado !== 'CANCELADO' && (
              <button type="button" className="btn btn-outline-secondary" onClick={() => verSeguimiento(ultimo)}>
                {enCurso(ultimo.estado) ? 'Seguir en el mapa' : 'Ver detalle'}
              </button>
            )}
          </div>
        </section>
      )}

      {lista.length > 0 && (
        <section className="mis-pedidos-tarjeta" aria-labelledby="historial">
          <div className="mis-pedidos-historial-cabecera">
            <div>
              <h2 id="historial">Historial</h2>
              <p className="text-secondary small mb-0">
                {lista.length} {lista.length === 1 ? 'pedido' : 'pedidos'} · {formatearDinero(totalComprado)} en pedidos entregados
              </p>
            </div>
            <div className="btn-group" role="group" aria-label="Filtrar pedidos">
              {FILTROS.map((f) => (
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
          </div>

          {filtrados.length === 0 ? (
            <p className="text-secondary my-4">No hay pedidos con ese filtro.</p>
          ) : (
            <ul className="mis-pedidos-lista">
              {filtrados.map((p) => (
                <li key={p.id}>
                  <div className="mis-pedidos-fila-principal">
                    <span className="fw-semibold">{p.codigo}</span>
                    <Estado estado={p.estado} />
                    <span className="text-secondary small">{formatearFechaHora(p.creadoEn)}</span>
                  </div>
                  <div className="mis-pedidos-fila-detalle">
                    <span>{productos(p)}</span>
                    <span className="text-secondary small">
                      {direccion(p)} · {METODOS_PAGO[p.metodoPago] ?? p.metodoPago}
                      {p.repartidorNombre && enCurso(p.estado) ? ` · Repartidor: ${p.repartidorNombre}` : ''}
                    </span>
                  </div>
                  <span className="mis-pedidos-total">{formatearDinero(p.total)}</span>
                  <div className="mis-pedidos-acciones-fila">
                    {p.estado !== 'CANCELADO' && (
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => verSeguimiento(p)}>
                        {enCurso(p.estado) ? 'Seguimiento' : 'Detalle'}
                      </button>
                    )}
                    <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => repetir(p)} disabled={cargandoCatalogo}>
                      Repetir
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  )
}
