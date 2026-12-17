// Dirección de entrega del checkout en curso. Se guarda en sessionStorage para que no se pierda
// si el cliente sale a editar el carrito y vuelve a pagar (antes volvía a pedir todos los datos).
// Se borra al confirmar el pedido o al cerrar sesión.
const CLAVE = 'gev:checkoutDireccion'

export function leerDireccionGuardada() {
  try {
    const guardada = JSON.parse(sessionStorage.getItem(CLAVE))
    return guardada && guardada.street ? guardada : null
  } catch {
    return null
  }
}

export function guardarDireccion(direccion) {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(direccion))
  } catch {
    // Sin almacenamiento: solo se pierde la comodidad de no volver a escribirla.
  }
}

export function olvidarDireccion() {
  try {
    sessionStorage.removeItem(CLAVE)
  } catch {
    // Nada que borrar.
  }
}

/** Pedido de la API (PedidoResponse) → los campos que usa el formulario de dirección del checkout. */
export function direccionDesdePedido(pedido) {
  return {
    street: pedido.calle ?? '',
    unit: pedido.depto ?? '',
    comuna: pedido.comuna ?? 'Chillán',
    phone: pedido.telefono ?? '',
    refs: pedido.referencia ?? '',
    slot: ['asap', 'am', 'pm'].includes(pedido.franja) ? pedido.franja : 'asap',
  }
}
