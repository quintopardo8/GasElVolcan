import { describe, expect, it } from 'vitest'
import { normalizarTelefono, validarCalleNumero, validarTelefono } from './validadoresCheckout.js'

describe('validarCalleNumero', () => {
  it.each(['Av. Libertad 1234', 'Los Aromos 455', 'Camino a Coihueco km 5', 'Calle Ñuble S/N', "O'Higgins 1020, depto 3"])(
    'acepta "%s"', (calle) => {
      expect(validarCalleNumero(calle)).toBeNull()
    })

  it.each([
    ['', 'Debes ingresar calle y número.'],
    ['1231231321', 'Escribe el nombre de la calle (ej.: Av. Libertad 1234).'],
    ['asdada', 'Agrega el número de la casa (o S/N si no tiene).'],
    ['Av. Libertad 1231231', 'El número de la casa no puede tener más de 5 dígitos.'],
    ['Libertad <123>', 'Usa solo letras, números y los signos . , # - /'],
  ])('rechaza "%s"', (calle, mensaje) => {
    expect(validarCalleNumero(calle)).toBe(mensaje)
  })
})

describe('teléfono', () => {
  it.each(['912345678', '+56 9 1234 5678', '56912345678', '9 1234-5678'])('acepta "%s"', (telefono) => {
    expect(validarTelefono(telefono)).toBeNull()
    expect(normalizarTelefono(telefono)).toBe('+56 9 1234 5678')
  })

  it.each(['12345678', '+56 2 2345 6789', '9123456789'])('rechaza "%s"', (telefono) => {
    expect(validarTelefono(telefono)).toMatch(/celular chileno válido/)
  })
})
