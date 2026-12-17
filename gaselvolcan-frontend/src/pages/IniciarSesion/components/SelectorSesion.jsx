import { NavLink, useLocation } from "react-router-dom";

export default function SelectorSesion() {
  // Al cambiar de pestaña se conserva a dónde volver después (por ejemplo, al checkout).
  const { state } = useLocation();
  const desde = state?.desde ? { desde: state.desde, motivo: state.motivo } : undefined;
  return (
    <nav className="selector-sesion">
      <NavLink to="/iniciar-sesion" state={desde}>Iniciar sesión</NavLink>
      <NavLink to="/registro" state={desde}>Registrarse</NavLink>
    </nav>
  );
}
