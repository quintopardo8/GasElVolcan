import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearFetchFalso } from '../../test/apiFalsa.js'
import App from '../../App.jsx'
import { iniciarSesion } from '../../utils/sesion.js'

const pedido = (id, estado, extra = {}) => ({
  id, codigo: `EV-0000${id}`, estado, clienteNombre: 'Camila Rojas', telefono: '+56 9 8765 4321',
  calle: 'Av. Libertad 1234', depto: null, comuna: 'Chillán', referencia: null, franja: 'asap',
  metodoPago: 'EFECTIVO', total: 12000, pagado: estado === 'ENTREGADO', repartidorId: null, repartidorNombre: null,
  creadoEn: '2026-12-10T10:00:00', actualizadoEn: '2026-12-10T10:00:00', entregadoEn: null,
  lineas: [{ codigo: 'CL002', nombre: 'Cilindro GLP 11 kg', cantidad: 1, precioUnitario: 12000, subtotal: 12000 }],
  ...extra,
})

function renderMisPedidos(mios) {
  vi.stubGlobal('fetch', crearFetchFalso([], { mios }))
  iniciarSesion('Camila', { token: 't', rol: 'CLIENTE' })
  window.history.pushState({}, '', '/mis-pedidos')
  const user = userEvent.setup()
  render(<App />)
  return user
}

describe('Mis pedidos (cliente)', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('muestra todos los pedidos del cliente, no solo el último', async () => {
    renderMisPedidos([
      pedido(2, 'PENDIENTE', { creadoEn: '2026-12-15T10:00:00' }),
      pedido(1, 'ENTREGADO', { lineas: [{ codigo: 'CL003', nombre: 'Cilindro GLP 15 kg', cantidad: 2, precioUnitario: 16000, subtotal: 32000 }], total: 32000 }),
    ])
    expect(await screen.findByRole('heading', { level: 1, name: 'Mis pedidos' })).toBeInTheDocument()
    const historial = screen.getByRole('region', { name: 'Historial' })
    expect(within(historial).getByText('EV-00002')).toBeInTheDocument()
    expect(within(historial).getByText('EV-00001')).toBeInTheDocument()
    expect(within(historial).getByText('2 × Cilindro GLP 15 kg')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Tu último pedido' })).toHaveTextContent('EV-00002')
  })

  it('"Repetir último pedido" carga el carrito y la dirección y pasa directo al pago', async () => {
    const user = renderMisPedidos([pedido(5, 'ENTREGADO', { depto: 'Casa 4' })])
    await user.click(await screen.findByRole('button', { name: 'Repetir último pedido' }))

    expect(window.location.pathname).toBe('/checkout')
    expect(screen.getByRole('heading', { level: 1, name: 'Método de pago' })).toBeInTheDocument()
    expect(screen.getByText(/Cargamos los productos de tu pedido EV-00005/)).toBeInTheDocument()
    expect(screen.getByText('Av. Libertad 1234, Casa 4, Chillán')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('gev:carrito'))).toEqual({ CL002: 1 })
  })

  it('sin pedidos invita a ir al catálogo', async () => {
    renderMisPedidos([])
    expect(await screen.findByText('Todavía no tienes pedidos')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir al catálogo' })).toHaveAttribute('href', '/catalogo')
  })
})
