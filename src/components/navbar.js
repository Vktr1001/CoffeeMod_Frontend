import { toggleTheme } from '../js/theme.js';
import { crearLogo } from './logo.js';
import { obtenerSesion, esAdmin, cerrarSesion } from '../services/sesion.js';

// si la pagina esta dentro de views/ hay que subir una carpeta
const base = location.pathname.includes('/views/') ? '../' : './';

// links del menu (rutas relativas)
const links = [
  { id: 'inicio', texto: 'INICIO', href: base + 'index.html' },
  { id: 'tienda', texto: 'TIENDA', href: base + 'views/productos.html' },
  { id: 'faq', texto: 'AYUDA', href: base + 'views/faq.html' },
  { id: 'nosotros', texto: 'NOSOTROS', href: base + 'views/about-us.html' },
  { id: 'contacto', texto: 'CONTACTO', href: base + 'views/contacto.html' }
  
];

// Evita que el nombre del usuario se interprete como HTML
function escapar(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Menú de CUENTA según la sesión:
// - sin sesión: link para iniciar sesión
// - comprador: saludo y cerrar sesión
// - administrador: además el acceso al panel (solo el admin lo ve)
function crearMenuCuenta() {
  const sesion = obtenerSesion();

  if (!sesion) {
    return `<a class="nav-link" href="${base}views/login.html">INICIAR SESIÓN</a>`;
  }

  const nombre = escapar(sesion.nombre.split(' ')[0]).toUpperCase();
  const panelAdmin = esAdmin(sesion)
    ? `<li><h6 class="dropdown-header">ADMINISTRACIÓN</h6></li>
       <li><a class="dropdown-item" href="${base}views/producto-form.html">Panel de productos</a></li>
       <li><hr class="dropdown-divider"></li>`
    : '';

  return `
  <a class="nav-link dropdown-toggle" href="#" role="button" data-bs-toggle="dropdown" aria-expanded="false">HOLA, ${nombre}</a>
  <ul class="dropdown-menu dropdown-menu-end rounded-0">
    ${panelAdmin}
    <li><span class="dropdown-item-text small text-secondary">${escapar(sesion.correo)}</span></li>
    <li><button type="button" class="dropdown-item btn-cerrar-sesion">Cerrar sesión</button></li>
  </ul>`;
}

// suma los productos del carrito guardado en localStorage
function contarCarrito() {
  let carrito = [];
  try {
    carrito = JSON.parse(localStorage.getItem('coffeemod-carrito')) || [];
  } catch {
    carrito = [];
  }
  let total = 0;
  for (const producto of carrito) {
    total += producto.cantidad || 1;
  }
  return total;
}

export function crearNavbar(paginaActiva) {
  let menu = '';

  for (const link of links) {
    const activo = link.id === paginaActiva ? 'active' : '';
    menu += `<li class="nav-item"><a class="nav-link ${activo}" href="${link.href}">${link.texto}</a></li>`;
  }

  const totalCarrito = contarCarrito();
  const contador = totalCarrito > 0 ? `<span class="nav-contador">${totalCarrito}</span>` : '';

  // HTML del Navbar con el botón de tema integrado
  const navbarHTML = `
    <div class="nav-aviso">ENVÍO GRATIS EN EQUIPO DESDE $1,500 · GARANTÍA DE 2 AÑOS</div>

    <nav class="navbar navbar-expand-lg navbar-cm px-3 px-lg-5 py-3">
      <div class="container-fluid p-0">
        <a class="navbar-brand nav-logo order-lg-2 m-0" href="${base}index.html" aria-label="CoffeeMod inicio">${crearLogo()}</a>

        <ul class="navbar-nav flex-row align-items-center gap-3 gap-lg-4 ms-auto order-lg-3 flex-lg-fill justify-content-lg-end">
          <li class="nav-item dropdown">${crearMenuCuenta()}</li>
          <li class="nav-item"><a class="nav-link nav-carrito ${paginaActiva === 'carrito' ? 'active' : ''}" href="${base}views/carrito.html">CARRITO ${contador}</a></li>
          
          <!-- Botón de Modo Dark / Light -->
          <li class="nav-item">
            <button id="btn-theme-toggle" class="btn btn-sm btn-outline-secondary rounded-0 px-2 py-1 font-monospace small" aria-label="Cambiar modo oscuro/claro">
              <i class="bi bi-circle-half"></i> MODO
            </button>
          </li>
        </ul>

        <button class="navbar-toggler ms-3 rounded-0 fs-4 lh-1" type="button" data-bs-toggle="collapse" data-bs-target="#menu" aria-label="Abrir menu">
          <i class="bi bi-list"></i>
        </button>

        <div class="collapse navbar-collapse order-lg-1 flex-lg-fill" id="menu">
          <ul class="navbar-nav gap-lg-4 pt-3 pt-lg-0">
            ${menu}
          </ul>
        </div>
      </div>
    </nav>
  `;

  return navbarHTML;
}

export function inicializarNavbar() {
  document.querySelector('#btn-theme-toggle')?.addEventListener('click', toggleTheme);

  document.querySelectorAll('.btn-cerrar-sesion').forEach((boton) => {
    boton.addEventListener('click', () => {
      cerrarSesion();
      // Al salir se vacía el carrito para que el siguiente usuario empiece limpio
      try {
        localStorage.removeItem('coffeemod-carrito');
      } catch {
        // sin almacenamiento disponible
      }
      location.href = base + 'index.html';
    });
  });
}

// Vuelve a pintar el contador del carrito (se usa al agregar productos en la tienda)
export function actualizarContadorCarrito() {
  const enlace = document.querySelector('.nav-carrito');
  if (!enlace) return;
  const total = contarCarrito();
  enlace.innerHTML = 'CARRITO ' + (total > 0 ? `<span class="nav-contador">${total}</span>` : '');
}
