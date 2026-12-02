// Sesión del usuario: { id, nombre, correo, rol }. Nunca se guarda la contraseña.
// "Recordarme" la guarda en localStorage; si no, en sessionStorage (se borra al cerrar el navegador).
const CLAVE_SESION = 'coffeemod-sesion';
const ROL_ADMIN = 'administrador';

function leer(almacen) {
  try {
    const datos = JSON.parse(almacen.getItem(CLAVE_SESION));
    return datos && datos.correo ? datos : null;
  } catch {
    return null;
  }
}

export function obtenerSesion() {
  return leer(sessionStorage) || leer(localStorage);
}

export function guardarSesion(sesion, recordar = false) {
  cerrarSesion();
  const almacen = recordar ? localStorage : sessionStorage;
  try {
    almacen.setItem(CLAVE_SESION, JSON.stringify(sesion));
  } catch (error) {
    console.error('No se pudo guardar la sesión:', error);
  }
}

export function cerrarSesion() {
  try {
    localStorage.removeItem(CLAVE_SESION);
    sessionStorage.removeItem(CLAVE_SESION);
  } catch {
    // sin almacenamiento disponible: no hay nada que borrar
  }
}

export function esAdmin(sesion = obtenerSesion()) {
  return Boolean(sesion && sesion.rol === ROL_ADMIN);
}
