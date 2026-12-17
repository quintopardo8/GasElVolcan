package cl.elvolcan.pedidos.dto;

import cl.elvolcan.pedidos.modelo.MetodoPago;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Crear o editar un pedido.
 * - Cliente: clienteNombre es opcional (se usa el nombre de su cuenta).
 * - Operadora/Admin: pedido tomado por teléfono, clienteNombre obligatorio.
 * - Al editar, si "lineas" viene null se mantienen los productos actuales.
 * - Teléfono: celular chileno de 9 dígitos que empieza en 9, con o sin +56 (espacios y guiones permitidos).
 * - Calle y número: al menos 3 letras (el nombre de la calle) y un número de hasta 5 dígitos, o "S/N".
 *   Las mismas reglas están en el frontend (utils/validadoresCheckout.js).
 */
public record PedidoRequest(
        @Size(max = 100, message = "Máximo 100 caracteres") String clienteNombre,
        @NotBlank(message = "El teléfono es obligatorio para la entrega")
        @Pattern(regexp = "^(?:\\+?56)?[\\s-]*9(?:[\\s-]*\\d){8}$",
                message = "Ingresa un celular chileno válido (ej: +56 9 1234 5678)") String telefono,
        @NotBlank(message = "Debes ingresar calle y número")
        @Pattern(regexp = "^(?=(?:.*\\p{L}){3})(?=.*(?:\\d|[sS]/[nN]))(?!.*\\d{6})[\\p{L}\\d\\s.,#°º'/-]+$",
                message = "Ingresa calle y número válidos (ej: Av. Libertad 1234)")
        @Size(min = 5, max = 150, message = "La dirección debe tener entre 5 y 150 caracteres") String calle,
        @Size(max = 50, message = "Máximo 50 caracteres") String depto,
        @NotBlank(message = "Selecciona una comuna") String comuna,
        @Size(max = 200, message = "Máximo 200 caracteres") String referencia,
        @Size(max = 40, message = "Máximo 40 caracteres") String franja,
        MetodoPago metodoPago,
        @Valid List<LineaRequest> lineas) {
}
