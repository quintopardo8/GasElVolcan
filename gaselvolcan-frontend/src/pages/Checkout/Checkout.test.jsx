import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { crearFetchFalso } from '../../test/apiFalsa.js'
import App from '../../App.jsx'
import { obtenerPedidoEnCurso } from '../../utils/pedidoEnCurso.js'
import { iniciarSesion } from '../../utils/sesion.js'

function renderEn(ruta, carrito = {}) {
  iniciarSesion('Camila')
  localStorage.setItem('gev:carrito', JSON.stringify(carrito))
  window.history.pushState({}, '', ruta)
  const user = userEvent.setup()
  render(<App />)
  return user
}

const navbar = () => screen.getByRole('navigation', { name: 'Navegación principal' }).closest('header')
const resumen = () => screen.getByRole('heading', { name: 'Resumen' }).closest('aside')

async function completarDireccion(user) {
  await user.type(screen.getByLabelText(/Calle y número/), 'Av. Libertad 1234')
  await user.type(screen.getByLabelText(/Teléfono de contacto/), '912345678')
  await user.click(screen.getByRole('button', { name: 'Continuar al pago →' }))
}

async function pagarEnEfectivo(user) {
  await user.click(screen.getByRole('button', { name: /Efectivo contra entrega/ }))
  await user.click(screen.getByRole('button', { name: 'Confirmar y finalizar pedido' }))
  // El pedido se registra en el backend (POST /api/pedidos) antes de mostrar la confirmación.
  await screen.findByRole('heading', { level: 1, name: '¡Pedido confirmado!' })
}

describe('Checkout', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('con el carrito vacío invita a ir al catálogo', () => {
    renderEn('/checkout')
    expect(screen.getByRole('heading', { level: 1, name: 'Tu carrito está vacío' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir al catálogo' })).toHaveAttribute('href', '/catalogo')
    expect(document.title).toBe('Checkout | Gas El Volcán')
  })

  it('el resumen muestra los productos del catálogo con sus precios', () => {
    renderEn('/checkout', { CL002: 2, MG001: 1 })
    expect(screen.getByRole('heading', { level: 1, name: '¿Dónde entregamos?' })).toBeInTheDocument()
    expect(resumen()).toHaveTextContent('2× Cilindro GLP 11 kg$24.000')
    expect(resumen()).toHaveTextContent('1× Manguera gas 1.5 m$3.990')
    expect(resumen()).toHaveTextContent('Total$27.990')
  })

  it('el navbar muestra cuántos productos hay en el carrito', () => {
    renderEn('/checkout', { CL002: 2, MG001: 1 })
    expect(within(navbar()).getByRole('button', { name: 'Ver carrito: 3 productos' })).toHaveTextContent('3')
  })

  it('"Editar" y "Volver al catálogo" llevan al catálogo con el mismo carrito', async () => {
    const user = renderEn('/checkout', { CL001: 1 })
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    expect(window.location.pathname).toBe('/catalogo')
    expect(screen.getByRole('complementary', { name: 'Tu pedido' })).toHaveTextContent('Cilindro GLP 5 kg')
  })

  it('al confirmar guarda el pedido, vacía el carrito y muestra el detalle real', async () => {
    const user = renderEn('/checkout', { CL003: 1, RG001: 1 })
    await completarDireccion(user)
    await pagarEnEfectivo(user)

    expect(screen.getByRole('heading', { level: 1, name: '¡Pedido confirmado!' })).toBeInTheDocument()
    expect(screen.getByText('Cilindro GLP 15 kg', { exact: false }).closest('li')).toHaveTextContent('1× Cilindro GLP 15 kg$16.000')
    expect(screen.getByText('Paga $24.990 al repartidor')).toBeInTheDocument()

    const pedido = obtenerPedidoEnCurso()
    expect(pedido.id).toMatch(/^EV-\d{5}$/)
    expect(screen.getByText(pedido.id)).toBeInTheDocument()
    expect(pedido).toMatchObject({
      estado: 'confirmado',
      pago: 'efectivo',
      total: 24990,
      direccion: { street: 'Av. Libertad 1234', comuna: 'Chillán', slot: 'asap' },
    })
    expect(pedido.lineas.map((l) => [l.codigo, l.cantidad])).toEqual([['CL003', 1], ['RG001', 1]])

    expect(JSON.parse(localStorage.getItem('gev:carrito'))).toEqual({})
    expect(within(navbar()).getByRole('button', { name: 'Ver carrito: vacío' })).toBeInTheDocument()
  })

  it('envía el pedido a POST /api/pedidos con la dirección, el pago y las líneas', async () => {
    const user = renderEn('/checkout', { CL003: 1, RG001: 1 })
    await completarDireccion(user)
    await pagarEnEfectivo(user)

    const [, opciones] = fetch.mock.calls.find(([url, o]) => url === '/api/pedidos' && o.method === 'POST')
    expect(JSON.parse(opciones.body)).toMatchObject({
      calle: 'Av. Libertad 1234',
      // El celular se envía siempre con el mismo formato.
      telefono: '+56 9 1234 5678',
      comuna: 'Chillán',
      metodoPago: 'EFECTIVO',
      lineas: [{ codigo: 'CL003', cantidad: 1 }, { codigo: 'RG001', cantidad: 1 }],
    })
  })

  it('si el backend rechaza el pedido muestra el error y no vacía el carrito', async () => {
    const user = renderEn('/checkout', { CL002: 1 })
    vi.stubGlobal('fetch', crearFetchFalso([{ estado: 409, cuerpo: { mensaje: 'Stock insuficiente para Cilindro GLP 11 kg' } }]))
    await completarDireccion(user)
    await user.click(screen.getByRole('button', { name: /Efectivo contra entrega/ }))
    await user.click(screen.getByRole('button', { name: 'Confirmar y finalizar pedido' }))

    expect(await screen.findByText(/Stock insuficiente/)).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('gev:carrito'))).toEqual({ CL002: 1 })
  })

  it('después de confirmar, "Rastrear pedido" muestra el mismo pedido', async () => {
    const user = renderEn('/checkout', { CL002: 1 })
    await completarDireccion(user)
    await pagarEnEfectivo(user)
    const { id } = obtenerPedidoEnCurso()

    await user.click(screen.getByRole('button', { name: 'Rastrear pedido' }))
    expect(window.location.pathname).toBe('/rastreo')
    expect(screen.getByText(`N° ${id}`)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: '¡Recibimos tu pedido!' })).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Detalles de entrega' })).toHaveTextContent('1 × Cilindro GLP 11 kg')
  })

  it('después de confirmar, el inicio muestra el pedido en curso', async () => {
    const user = renderEn('/checkout', { CL002: 1 })
    await completarDireccion(user)
    await pagarEnEfectivo(user)
    const { id } = obtenerPedidoEnCurso()

    await user.click(screen.getByRole('button', { name: 'Volver al inicio' }))
    expect(screen.getByRole('region', { name: 'Pedido en curso' })).toHaveTextContent(`N° ${id}`)
  })

  it('valida calle y número: no acepta solo números', async () => {
    const user = renderEn('/checkout', { CL002: 1 })
    await user.type(screen.getByLabelText(/Calle y número/), '1231231321')
    await user.type(screen.getByLabelText(/Teléfono de contacto/), '912345678')
    await user.click(screen.getByRole('button', { name: 'Continuar al pago →' }))
    expect(screen.getByText('Escribe el nombre de la calle (ej.: Av. Libertad 1234).')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: '¿Dónde entregamos?' })).toBeInTheDocument()
  })

  it('si sale a editar el carrito desde el pago, al volver no pide de nuevo la dirección', async () => {
    const user = renderEn('/checkout', { CL002: 1 })
    await completarDireccion(user)
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    expect(window.location.pathname).toBe('/catalogo')

    await user.click(within(navbar()).getByRole('button', { name: 'Ver carrito: 1 producto' }))
    await user.click(screen.getByRole('button', { name: 'Ir a pagar' }))
    expect(window.location.pathname).toBe('/checkout')
    expect(screen.getByRole('heading', { level: 1, name: 'Método de pago' })).toBeInTheDocument()
    expect(screen.getByText(/Av\. Libertad 1234, Chillán/)).toBeInTheDocument()
  })

  it('un cliente con pedidos anteriores ve la dirección completada con la de su último pedido', async () => {
    vi.stubGlobal('fetch', crearFetchFalso([], {
      mios: [{
        id: 7, codigo: 'EV-00007', calle: 'Los Aromos 455', depto: 'Casa 2', comuna: 'Chillán Viejo',
        telefono: '+56 9 8765 4321', referencia: 'Portón verde', franja: 'pm', estado: 'ENTREGADO', lineas: [],
      }],
    }))
    iniciarSesion('Camila', { token: 't', rol: 'CLIENTE' })
    localStorage.setItem('gev:carrito', JSON.stringify({ CL002: 1 }))
    window.history.pushState({}, '', '/checkout')
    render(<App />)

    expect(await screen.findByDisplayValue('Los Aromos 455')).toBeInTheDocument()
    expect(screen.getByLabelText(/Teléfono de contacto/)).toHaveValue('+56 9 8765 4321')
    expect(screen.getByText(/Completamos los datos con tu último pedido \(EV-00007\)/)).toBeInTheDocument()
  })
})
