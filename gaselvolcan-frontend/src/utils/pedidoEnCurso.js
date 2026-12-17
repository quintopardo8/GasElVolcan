import { buscarProducto } from '../data/catalogo.js'

// El checkout guarda aquí el pedido al confirmarlo; el inicio lo lee para mostrar
// el seguimiento y enlazar a /rastreo.
const CLAVE = 'gev:pedidoEnCurso'

// Mismos pasos que muestra la página de Rastreo.
export const ESTADOS_PEDIDO = [
  { id: 'confirmado', nombre: 'Pedido confirmado' },
  { id: 'preparado', nombre: 'Pedido preparado', nota: 'Tus cilindros están listos' },
  { id: 'en-camino', nombre: 'En camino a tu domicilio', nota: 'Síguelo en el mapa' },
  { id: 'entregado', nombre: 'Pedido entregado', nota: 'El pago queda registrado' },
]

/**
 * Forma esperada:
 * { id: 'EV-48213', hora: '17:42', estado: 'en-camino', pago: 'efectivo', lineas: [{ id: 'CL003', cantidad: 1 }] }
 * (id = código del producto en data/catalogo.js)
 */
export function guardarPedidoEnCurso(pedido) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(pedido))
  } catch {
    // Sin almacenamiento (modo privado, etc.): el inicio simplemente no mostrará el pedido.
  }
}

// Estado del backend (pedidos-service) → paso que muestra el seguimiento.
export const ESTADO_DESDE_API = {
  PENDIENTE: 'confirmado',
  ASIGNADO: 'preparado',
  EN_CAMINO: 'en-camino',
  ENTREGADO: 'entregado',
  CANCELADO: 'cancelado',
}

/** Cambia el estado del pedido guardado (y otros datos sueltos) sin tocar sus líneas. */
export function actualizarPedidoEnCurso(cambios) {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE))
    if (guardado) localStorage.setItem(CLAVE, JSON.stringify({ ...guardado, ...cambios }))
  } catch {
    // Sin almacenamiento: el cambio solo se ve mientras la página siga abierta.
  }
}

export function limpiarPedidoEnCurso() {
  try {
    localStorage.removeItem(CLAVE)
  } catch {
    // Nada que limpiar.
  }
}

export function obtenerPedidoEnCurso() {
  let pedido
  try {
    pedido = JSON.parse(localStorage.getItem(CLAVE))
  } catch {
    return null
  }
  if (!pedido || !pedido.id || !Array.isArray(pedido.lineas)) return null

  const lineas = pedido.lineas
    .map((l) => ({ ...buscarProducto(l.id), cantidad: l.cantidad }))
    .filter((l) => l.precio && l.cantidad > 0)
  if (lineas.length === 0) return null

  return {
    ...pedido,
    lineas,
    total: lineas.reduce((acc, l) => acc + l.precio * l.cantidad, 0),
  }
}

/**
 * Pedido de la API (PedidoResponse) → la forma que guarda el checkout, para poder abrir
 * el seguimiento de cualquier pedido desde "Mis pedidos".
 */
export function pedidoEnCursoDesdeApi(p) {
  const creado = p.creadoEn ? new Date(p.creadoEn) : null
  const esDeHoy = creado && creado.toDateString() === new Date().toDateString()
  return {
    id: p.codigo,
    idApi: p.id,
    // La línea de tiempo muestra "Hoy, HH:MM": solo tiene sentido para pedidos de hoy.
    hora: esDeHoy
      ? creado.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false })
      : null,
    estado: ESTADO_DESDE_API[p.estado] ?? 'confirmado',
    lineas: (p.lineas ?? []).map((l) => ({ id: l.codigo, cantidad: l.cantidad })),
    pago: String(p.metodoPago ?? '').toLowerCase(),
    direccion: {
      street: p.calle, unit: p.depto, comuna: p.comuna, slot: p.franja, phone: p.telefono, refs: p.referencia,
    },
  }
}
