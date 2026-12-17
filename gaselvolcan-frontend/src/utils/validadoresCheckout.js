export function esVacio(valor) {
  if (valor === null || valor === undefined) return true;
  return String(valor).trim() === '';
}

// Calle y número: el nombre de la calle (al menos 3 letras) y el número de la casa (hasta 5 dígitos),
// o "S/N" si no tiene número. Las mismas reglas valida el backend (PedidoRequest).
const CARACTERES_DIRECCION = /^[\p{L}\d\s.,#°º'/-]+$/u;

export function validarCalleNumero(valor) {
  if (esVacio(valor)) return 'Debes ingresar calle y número.';
  const texto = String(valor).trim();
  if (texto.length < 5) return 'La dirección debe tener al menos 5 caracteres.';
  if (texto.length > 150) return 'La dirección no puede superar 150 caracteres.';
  if (!CARACTERES_DIRECCION.test(texto)) return 'Usa solo letras, números y los signos . , # - /';
  if ((texto.match(/\p{L}/gu) || []).length < 3) return 'Escribe el nombre de la calle (ej.: Av. Libertad 1234).';
  if (!/\d|s\/n/i.test(texto)) return 'Agrega el número de la casa (o S/N si no tiene).';
  if (/\d{6,}/.test(texto)) return 'El número de la casa no puede tener más de 5 dígitos.';
  return null;
}

export function validarComuna(valor) {
  const comunasValidas = [
    'Chillán',
    'Chillán Viejo',
    'Coihueco',
    'Pinto',
    'Bulnes',
    'San Carlos'
  ];
  if (esVacio(valor)) return 'Selecciona una comuna.';
  return comunasValidas.includes(valor) ? null : 'Comuna no válida.';
}

// Teléfono: celular chileno, 9 dígitos que empiezan en 9, con o sin +56.
// Se aceptan espacios, guiones y paréntesis: "+56 9 1234 5678", "9 1234 5678", "912345678".
export function validarTelefono(valor) {
  if (esVacio(valor)) return 'El teléfono es obligatorio para la entrega.';
  const digitos = String(valor).replace(/\D/g, '');
  const esValido = (digitos.length === 9 && digitos.startsWith('9')) ||
                   (digitos.length === 11 && digitos.startsWith('569'));
  return esValido ? null : 'Ingresa un celular chileno válido: 9 dígitos que empiezan en 9 (ej: 912345678).';
}

/** Deja el celular siempre igual antes de enviarlo: "+56 9 1234 5678". */
export function normalizarTelefono(valor) {
  const digitos = String(valor ?? '').replace(/\D/g, '').replace(/^56(?=9\d{8}$)/, '');
  if (!/^9\d{8}$/.test(digitos)) return String(valor ?? '').trim();
  return `+56 ${digitos[0]} ${digitos.slice(1, 5)} ${digitos.slice(5)}`;
}

export function validarNombreTitular(valor) {
  if (esVacio(valor)) return 'Ingresa el nombre del titular.';
  if (String(valor).trim().length < 3) return 'Nombre demasiado corto.';
  return null;
}

export function validarNumeroTarjeta(valor) {
  if (esVacio(valor)) return 'Ingresa el número de tarjeta.';
  const soloNumeros = String(valor).replace(/\s+/g, '');
  return /^\d{15,16}$/.test(soloNumeros) ? null : 'Debe tener 15 o 16 dígitos.';
}

export function validarVencimiento(valor) {
  if (esVacio(valor)) return 'Indica mes/año (MM/AA).';
  return /^(0[1-9]|1[0-2])\/\d{2}$/.test(valor.trim()) ? null : 'Formato inválido (ej: 08/27).';
}

export function validarCvv(valor) {
  if (esVacio(valor)) return 'Ingresa el código CVV.';
  return /^\d{3,4}$/.test(valor.trim()) ? null : 'Debe tener 3 o 4 dígitos.';
}