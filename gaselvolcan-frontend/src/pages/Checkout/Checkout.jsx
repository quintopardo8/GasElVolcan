import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import './Checkout.css';
import CheckoutDireccion from './components/CheckoutDireccion';
import CheckoutPago from './components/CheckoutPago';
import CheckoutConfirmacion from './components/CheckoutConfirmacion';
import ResumenPedidoAside from "../../components/ResumenPedidoAside.jsx";
import { useCarrito } from '../../context/CarritoContext.js';
import { guardarPedidoEnCurso } from '../../utils/pedidoEnCurso.js';
import { pedidosApi } from '../../utils/api.js';
import { esPersonal, obtenerRol, obtenerSesion } from '../../utils/sesion.js';
import { direccionDesdePedido, guardarDireccion, leerDireccionGuardada, olvidarDireccion } from '../../utils/borradorCheckout.js';
import { normalizarTelefono } from '../../utils/validadoresCheckout.js';
import { useCatalogo } from '../../context/CatalogoContext.js';

function horaActual() {
  // Siempre "HH:MM" en 24 h: el rastreo calcula la hora estimada a partir de este texto.
  return new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
}

const FRANJAS = { asap: 'Lo antes posible', am: 'Durante la mañana', pm: 'Durante la tarde' };

// Dirección ya ingresada, visible en el paso de pago para no tener que volver a escribirla.
function DireccionElegida({ direccion, onCambiar }) {
  return (
    <div className="checkout-card p-4 mb-3 d-flex flex-wrap justify-content-between align-items-start gap-2">
      <div>
        <p className="small fw-semibold mb-1" style={{ color: 'var(--volcan-muted)' }}>Entregamos en</p>
        <p className="fw-semibold mb-0" style={{ color: 'var(--volcan-navy)' }}>
          {direccion.street}{direccion.unit ? `, ${direccion.unit}` : ''}, {direccion.comuna}
        </p>
        <p className="small mb-0" style={{ color: 'var(--volcan-muted)' }}>
          {normalizarTelefono(direccion.phone)} · {FRANJAS[direccion.slot] || FRANJAS.asap}
          {direccion.refs ? ` · ${direccion.refs}` : ''}
        </p>
      </div>
      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onCambiar}>
        Cambiar dirección
      </button>
    </div>
  );
}

export default function Checkout() {
  const navigate = useNavigate();
  const location = useLocation();
  // "Repetir pedido" (Mis pedidos) llega con el código del pedido y los productos que ya no hay.
  const repetido = location.state?.repetido;
  const omitidos = location.state?.omitidos ?? [];
  const { items, total, vaciar } = useCarrito();
  // Si el cliente ya había ingresado la dirección (y salió a editar el carrito), se parte en el pago.
  const [direccionGuardada] = useState(leerDireccionGuardada);
  const [paso, setPaso] = useState(direccionGuardada ? 3 : 2);
  const [datosPedido, setDatosPedido] = useState({
    direccion: direccionGuardada,
    pago: null
  });
  // Sin dirección guardada, el cliente ve el formulario completado con la de su último pedido.
  const [sugerencia, setSugerencia] = useState(null);
  const [buscandoSugerencia, setBuscandoSugerencia] = useState(
    !direccionGuardada && obtenerRol() === 'CLIENTE'
  );
  const [pedidoConfirmado, setPedidoConfirmado] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState('');
  const { recargar: recargarCatalogo } = useCatalogo();

  useEffect(() => {
    document.title = 'Checkout | Gas El Volcán';
  }, []);

  useEffect(() => {
    if (!buscandoSugerencia) return undefined;
    let vigente = true;
    // GET /api/pedidos/mios: vienen del más reciente al más antiguo.
    pedidosApi.mios()
      .then((lista) => {
        const ultimo = Array.isArray(lista) ? lista[0] : null;
        if (vigente && ultimo) setSugerencia({ codigo: ultimo.codigo, direccion: direccionDesdePedido(ultimo) });
      })
      .catch(() => {
        // Sin historial disponible el formulario simplemente parte vacío.
      })
      .finally(() => {
        if (vigente) setBuscandoSugerencia(false);
      });
    return () => {
      vigente = false;
    };
  }, [buscandoSugerencia]);

  const manejarPasoDireccion = (direccion) => {
    guardarDireccion(direccion);
    setDatosPedido((prev) => ({ ...prev, direccion }));
    setPaso(3);
  };

  // Paso final: el pedido se guarda en la base de datos (POST /api/pedidos con el token del cliente).
  // El backend valida stock, calcula el total con los precios vigentes y descuenta el stock.
  const manejarPasoPago = async (pago) => {
    if (enviando) return;
    const direccionActual = datosPedido.direccion || {};
    const { street, unit, comuna, slot, phone, refs } = direccionActual;

    setEnviando(true);
    setErrorEnvio('');
    let creado;
    try {
      creado = await pedidosApi.crear({
        // El cliente queda con el nombre de su cuenta; si compra el personal, se usa su nombre.
        clienteNombre: esPersonal() ? obtenerSesion()?.nombre : null,
        telefono: normalizarTelefono(phone),
        calle: street,
        depto: unit || null,
        comuna,
        referencia: refs || null,
        franja: slot || null,
        metodoPago: String(pago.metodo).toUpperCase(),
        lineas: items.map((item) => ({ codigo: item.id, cantidad: item.quantity })),
      });
    } catch (error) {
      setErrorEnvio(error.estado === 403
        ? 'Tu cuenta no puede realizar pedidos desde la tienda.'
        : error.message);
      setEnviando(false);
      return;
    }

    const pedido = {
      id: creado?.codigo || `EV-${creado?.id ?? ''}`,
      idApi: creado?.id,
      hora: horaActual(),
      estado: 'confirmado',
      lineas: items.map((item) => ({ id: item.id, cantidad: item.quantity })),
      pago: pago,
      direccion: { street, unit, comuna, slot, phone, refs }
    };

    // El seguimiento guarda solo el método de pago ('efectivo', 'tarjeta' o 'transferencia').
    guardarPedidoEnCurso({ ...pedido, pago: pago.metodo });
    olvidarDireccion();
    setPedidoConfirmado({ ...pedido, items, total: creado?.total ?? total });
    setDatosPedido((prev) => ({ ...prev, pago, direccion: direccionActual }));
    vaciar();
    setEnviando(false);
    setPaso(4);
    // El stock cambió en la base de datos: el catálogo se vuelve a leer.
    recargarCatalogo();
  };

  const irAlCatalogo = () => navigate('/catalogo');
  const carritoVacio = items.length === 0 && paso !== 4;

  return (
    <div className="checkout-wrapper py-4 pb-5">
      <div className="container">
        <div className="progreso-contenedor d-flex justify-content-center align-items-center py-3 mb-4">
          <div className="d-flex align-items-center">
            <span className="circulo-paso completado">✓</span>
            <span className="paso-item text-dark fw-semibold">Catálogo</span>
          </div>

          <div style={{ flex: '1', height: '2px', backgroundColor: 'var(--volcan-blue)', margin: '0 12px', maxWidth: '90px' }}></div>

          <div className="d-flex align-items-center">
            <span className={`circulo-paso ${paso >= 2 ? (paso > 2 ? 'completado' : 'activo') : ''}`}>
              {paso > 2 ? '✓' : '2'}
            </span>
            <span className={`paso-item ${paso === 2 ? 'paso-activo' : 'text-dark'}`}>Dirección</span>
          </div>

          <div style={{ flex: '1', height: '2px', backgroundColor: paso >= 3 ? 'var(--volcan-blue)' : '#cbd5e1', margin: '0 12px', maxWidth: '90px' }}></div>

          <div className="d-flex align-items-center">
            <span className={`circulo-paso ${paso >= 3 ? (paso > 3 ? 'completado' : 'activo') : ''}`}>
              {paso > 3 ? '✓' : '3'}
            </span>
            <span className={`paso-item ${paso === 3 ? 'paso-activo' : ''}`}>Pago</span>
          </div>

          <div style={{ flex: '1', height: '2px', backgroundColor: paso >= 4 ? 'var(--volcan-blue)' : '#cbd5e1', margin: '0 12px', maxWidth: '90px' }}></div>

          <div className="d-flex align-items-center">
            <span className={`circulo-paso ${paso === 4 ? 'activo' : ''}`}>
              4
            </span>
            <span className={`paso-item ${paso === 4 ? 'paso-activo' : ''}`}>Confirmación</span>
          </div>
        </div>

        {carritoVacio ? (
          <div className="checkout-card p-4 p-md-5 mx-auto text-center" style={{ maxWidth: '560px' }}>
            <div className="fs-1 mb-2" aria-hidden="true">🛒</div>
            <h1 className="h3 fw-bold mb-2" style={{ color: 'var(--volcan-navy)' }}>
              Tu carrito está vacío
            </h1>
            <p className="small mb-4" style={{ color: 'var(--volcan-muted)' }}>
              Agrega cilindros o accesorios desde el catálogo para continuar con tu pedido.
            </p>
            <Link to="/catalogo" className="btn btn-volcan">
              Ir al catálogo
            </Link>
          </div>
        ) : paso === 4 ? (
          <CheckoutConfirmacion
            pedido={{ ...datosPedido, ...pedidoConfirmado }}
            onNuevoPedido={irAlCatalogo}
          />
        ) : (
          <div className="row g-4 align-items-start justify-content-center">
            <div className="col-12 col-lg-8">
              {paso === 2 && buscandoSugerencia && (
                <div className="checkout-card p-4 p-md-5 text-secondary">Cargando tus datos de entrega…</div>
              )}
              {paso === 2 && !buscandoSugerencia && (
                <>
                  {!datosPedido.direccion && sugerencia && (
                    <div className="alert alert-info" role="status">
                      Completamos los datos con tu último pedido ({sugerencia.codigo}). Revísalos antes de continuar.
                    </div>
                  )}
                  <CheckoutDireccion
                    key={sugerencia ? 'sugerida' : 'vacia'}
                    datosPrevios={datosPedido.direccion || sugerencia?.direccion || {}}
                    onContinuar={manejarPasoDireccion}
                    onVolver={irAlCatalogo}
                  />
                </>
              )}

              {paso === 3 && repetido && (
                <div className="alert alert-success" role="status">
                  Cargamos los productos de tu pedido {repetido} con los precios de hoy. Elige cómo pagar para confirmarlo.
                  {omitidos.length > 0 && (
                    <div className="mt-1 small">
                      Sin stock por ahora: {omitidos.join(', ')}.
                    </div>
                  )}
                </div>
              )}
              {paso === 3 && datosPedido.direccion && (
                <DireccionElegida direccion={datosPedido.direccion} onCambiar={() => setPaso(2)} />
              )}

              {paso === 3 && errorEnvio && (
                <div className="alert alert-danger" role="alert">{errorEnvio}</div>
              )}
              {paso === 3 && enviando && (
                <div className="alert alert-info" role="status">Registrando tu pedido…</div>
              )}
              {paso === 3 && (
                <CheckoutPago
                  onConfirmar={manejarPasoPago}
                  onVolverAtras={() => setPaso(2)}
                />
              )}
            </div>

            <div className="col-12 col-lg-4">
              <ResumenPedidoAside
                cart={items}
                onEditar={irAlCatalogo}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}