import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearFetchFalso } from '../../test/apiFalsa.js'
import App from '../../App.jsx'
import { iniciarSesion } from '../../utils/sesion.js'

const pedido = (id, estado, extra = {}) => ({
  id, codigo: `EV-0000${id}`, estado, clienteNombre: `Cliente ${id}`, telefono: '+56 9 1111 2222',
  calle: `Calle Falsa ${id}23`, depto: null, comuna: 'Chillán', referencia: 'Portón verde', franja: 'am',
  metodoPago: 'EFECTIVO', total: 12000, pagado: estado === 'ENTREGADO', repartidorId: 3, repartidorNombre: 'Juan Pérez',
  creadoEn: '2026-12-10T10:00:00', actualizadoEn: '2026-12-10T11:00:00',
  entregadoEn: estado === 'ENTREGADO' ? '2026-12-10T11:00:00' : null,
  lineas: [{ codigo: 'CL002', nombre: 'Cilindro GLP 11 kg', cantidad: 1, precioUnitario: 12000, subtotal: 12000 }],
  ...extra,
})

const MIOS = [pedido(3, 'ASIGNADO'), pedido(2, 'EN_CAMINO'), pedido(1, 'ENTREGADO')]

function renderRepartidor(respuestas = []) {
  const fetchFalso = crearFetchFalso(respuestas, { mios: MIOS })
  vi.stubGlobal('fetch', fetchFalso)
  iniciarSesion('Juan Pérez', { token: 't', rol: 'REPARTIDOR' })
  window.history.pushState({}, '', '/repartidor')
  const user = userEvent.setup()
  render(<App />)
  return { user, fetchFalso }
}

describe('Mis entregas (repartidor)', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('separa las entregas en curso del historial de envíos', async () => {
    renderRepartidor()
    expect(await screen.findByRole('heading', { level: 1, name: 'Mis entregas' })).toBeInTheDocument()

    const enCurso = screen.getByRole('region', { name: 'Entregas en curso' })
    expect(await within(enCurso).findByText('EV-00003')).toBeInTheDocument()
    expect(within(enCurso).getByText('EV-00002')).toBeInTheDocument()
    expect(within(enCurso).getByRole('button', { name: 'Salir a reparto' })).toBeInTheDocument()
    expect(within(enCurso).getByRole('button', { name: 'Marcar como entregado' })).toBeInTheDocument()

    const historial = screen.getByRole('region', { name: 'Historial de envíos' })
    expect(within(historial).getByText('EV-00001')).toBeInTheDocument()
    expect(within(historial).queryByText('EV-00003')).not.toBeInTheDocument()
  })

  it('"Salir a reparto" marca el pedido en camino en el backend', async () => {
    const { user, fetchFalso } = renderRepartidor([{ cuerpo: { ...pedido(3, 'EN_CAMINO') } }])
    await user.click(await screen.findByRole('button', { name: 'Salir a reparto' }))

    const [, opciones] = fetchFalso.mock.calls.find(([url, o]) => url === '/api/pedidos/3/estado' && o.method === 'PATCH')
    expect(JSON.parse(opciones.body)).toEqual({ estado: 'EN_CAMINO' })
    expect(await screen.findByText(/Pedido EV-00003 en camino/)).toBeInTheDocument()
  })

  it('el repartidor no ve el carrito ni el panel de administración', async () => {
    renderRepartidor()
    await screen.findByRole('heading', { level: 1, name: 'Mis entregas' })
    expect(screen.queryByRole('button', { name: /Ver carrito/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Administración' })).not.toBeInTheDocument()
  })
})
