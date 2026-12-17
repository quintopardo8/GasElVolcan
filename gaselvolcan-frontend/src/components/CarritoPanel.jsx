import { useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './CarritoPanel.css'
import { useCarrito } from '../context/CarritoContext.js'
import { formatearDinero } from '../data/catalogo.js'
import { haySesion } from '../utils/sesion.js'

/**
 * Carrito lateral que abre el ícono del navbar. Se puede ver y modificar sin iniciar sesión;
 * la sesión se pide recién al pasar a pagar (y después del login se vuelve al checkout).
 */
export default function CarritoPanel({ abierto, onCerrar }) {
  const navigate = useNavigate()
  const { items, total, totalUnidades, agregar, restar, quitar } = useCarrito()
  const panelRef = useRef(null)
  const conSesion = haySesion()

  useEffect(() => {
    if (!abierto) return undefined
    panelRef.current?.focus()
    const alPresionar = (e) => {
      if (e.key === 'Escape') onCerrar()
    }
    document.addEventListener('keydown', alPresionar)
    return () => document.removeEventListener('keydown', alPresionar)
  }, [abierto, onCerrar])

  if (!abierto) return null

  const irAPagar = () => {
    onCerrar()
    if (conSesion) navigate('/checkout')
    else navigate('/iniciar-sesion', { state: { desde: '/checkout', motivo: 'carrito' } })
  }

  return (
    <div className="carrito-panel-fondo" onClick={onCerrar}>
      <aside
        ref={panelRef}
        className="carrito-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="carrito-panel-titulo"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="carrito-panel-cabecera">
          <h2 id="carrito-panel-titulo">
            Tu pedido {totalUnidades > 0 && <span>({totalUnidades} {totalUnidades === 1 ? 'producto' : 'productos'})</span>}
          </h2>
          <button type="button" className="btn-close" aria-label="Cerrar carrito" onClick={onCerrar} />
        </header>

        {items.length === 0 ? (
          <div className="carrito-panel-vacio">
            <p className="fs-1 mb-2" aria-hidden="true">🛒</p>
            <p className="fw-semibold mb-1">Tu carrito está vacío</p>
            <p className="small text-secondary mb-3">Agrega cilindros o accesorios desde el catálogo.</p>
            <Link to="/catalogo" className="btn btn-volcan" onClick={onCerrar}>Ver catálogo</Link>
          </div>
        ) : (
          <>
            <ul className="carrito-panel-lista">
              {items.map((item) => (
                <li key={item.id}>
                  <div className="carrito-panel-producto">
                    <span className="fw-semibold">{item.name}</span>
                    <span className="small text-secondary">{formatearDinero(item.price)} c/u</span>
                  </div>
                  <div className="carrito-panel-cantidad" role="group" aria-label={`Cantidad de ${item.name}`}>
                    <button type="button" onClick={() => restar(item.id)} aria-label={`Quitar una unidad de ${item.name}`}>−</button>
                    <span aria-live="polite">{item.quantity}</span>
                    <button type="button" onClick={() => agregar(item.id)} aria-label={`Agregar una unidad de ${item.name}`}>+</button>
                  </div>
                  <div className="carrito-panel-subtotal">
                    <span className="fw-semibold">{formatearDinero(item.price * item.quantity)}</span>
                    <button type="button" className="btn btn-link btn-sm p-0" onClick={() => quitar(item.id)}>Quitar</button>
                  </div>
                </li>
              ))}
            </ul>

            <footer className="carrito-panel-pie">
              <div className="d-flex justify-content-between align-items-baseline mb-3">
                <span className="fw-semibold">Total</span>
                <span className="carrito-panel-total">{formatearDinero(total)}</span>
              </div>
              {!conSesion && (
                <p className="small text-secondary mb-2">
                  Para pagar te pediremos iniciar sesión o crear una cuenta. Tu carrito se mantiene.
                </p>
              )}
              <button type="button" className="btn btn-volcan w-100 mb-2" onClick={irAPagar}>
                {conSesion ? 'Ir a pagar' : 'Iniciar sesión y pagar'}
              </button>
              <button type="button" className="btn btn-outline-secondary w-100" onClick={onCerrar}>
                Seguir comprando
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>
  )
}
