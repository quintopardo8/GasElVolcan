import { Link } from 'react-router-dom'
import './PiePagina.css'
import { obtenerRol } from '../utils/sesion.js'

// Pie de página común a toda la tienda (el panel de administración tiene su propio menú).
// Los datos de contacto son los mismos de la página Contacto.
export default function PiePagina() {
  const rol = obtenerRol()
  const anio = new Date().getFullYear()

  return (
    <footer className="pie-volcan">
      <div className="pie-volcan-contenido">
        <section className="pie-volcan-marca" aria-label="Gas El Volcán">
          <p className="pie-volcan-nombre">Gas El Volcán</p>
          <p>Distribuidora de gas licuado con despacho a domicilio en Chillán, Chillán Viejo, Coihueco, Pinto, Bulnes y San Carlos.</p>
        </section>

        <nav className="pie-volcan-columna" aria-label="Navegación del pie de página">
          <p className="pie-volcan-titulo">Navegación</p>
          <ul>
            <li><Link to="/">Inicio</Link></li>
            <li><Link to="/catalogo">Catálogo</Link></li>
            <li><Link to="/contacto">Contacto</Link></li>
            {rol === 'CLIENTE' && <li><Link to="/mis-pedidos">Mis pedidos</Link></li>}
            {rol === 'REPARTIDOR' && <li><Link to="/repartidor">Mis entregas</Link></li>}
            {!rol && <li><Link to="/iniciar-sesion">Iniciar sesión</Link></li>}
          </ul>
        </nav>

        <section className="pie-volcan-columna" aria-label="Contacto">
          <p className="pie-volcan-titulo">Contacto</p>
          <ul>
            <li>Pedidos: <a href="tel:+56912345678">+56 9 1234 5678</a></li>
            <li>Emergencias: <a href="tel:+56998877665">+56 9 9887 7665</a></li>
            <li>WhatsApp: <a href="https://wa.me/56900111222" target="_blank" rel="noreferrer">+56 9 0011 1222</a></li>
          </ul>
        </section>

        <section className="pie-volcan-columna" aria-label="Horario de atención">
          <p className="pie-volcan-titulo">Horario</p>
          <ul>
            <li>Lunes a sábado</li>
            <li>7:00 a 20:00 hrs.</li>
          </ul>
        </section>
      </div>
      <p className="pie-volcan-legal">© {anio} Distribuidora de Gas El Volcán · Chillán, región de Ñuble</p>
    </footer>
  )
}
