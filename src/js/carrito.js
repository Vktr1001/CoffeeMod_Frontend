import { postJSON } from '../services/api.js';
import { obtenerSesion } from '../services/sesion.js';
import { actualizarContadorCarrito } from '../components/navbar.js';

const CLAVE_CARRITO = 'coffeemod-carrito';
const ENVIO_GRATIS_DESDE = 1500;
const COSTO_ENVIO = 150;
const moneda = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });

const lista = document.querySelector('#listaCarrito');
const vacio = document.querySelector('#carritoVacio');
const contenido = document.querySelector('#carritoContenido');
const alertas = document.querySelector('#alertasCarrito');
const form = document.querySelector('#formCheckout');
const pedirSesion = document.querySelector('#pedirSesion');

function escapar(texto) {
  const div = document.createElement('div');
  div.textContent = texto ?? '';
  return div.innerHTML;
}

function leerCarrito() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_CARRITO)) || [];
    return datos.filter((item) => item && item.cantidad > 0);
  } catch {
    return [];
  }
}

function guardarCarrito(carrito) {
  try {
    localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito));
  } catch (error) {
    console.error('No se pudo guardar el carrito:', error);
  }
  actualizarContadorCarrito();
}

function mostrarAlerta(tipo, html) {
  alertas.innerHTML = `<div class="alert alert-${tipo} rounded-0" role="alert">${html}</div>`;
}

function pintar() {
  const carrito = leerCarrito();
  const hayProductos = carrito.length > 0;
  vacio.hidden = hayProductos;
  contenido.hidden = !hayProductos;
  if (!hayProductos) return;

  lista.innerHTML = carrito.map((item) => {
    const max = Number(item.stock) || 99;
    const imagen = item.imagen
      ? `<img src="${escapar(item.imagen)}" alt="${escapar(item.nombre)}">`
      : '<div class="carrito-sin-imagen" aria-hidden="true"></div>';
    return `
      <li class="carrito-item" data-id="${escapar(String(item.id))}">
        ${imagen}
        <div>
          <h2>${escapar(item.nombre)}</h2>
          <div class="carrito-precio">${moneda.format(item.precio)} c/u</div>
          <div class="carrito-cantidad" role="group" aria-label="Cantidad de ${escapar(item.nombre)}">
            <button type="button" data-paso="-1" ${item.cantidad <= 1 ? 'disabled' : ''} aria-label="Quitar uno">−</button>
            <span>${item.cantidad}</span>
            <button type="button" data-paso="1" ${item.cantidad >= max ? 'disabled' : ''} aria-label="Agregar uno">+</button>
          </div>
        </div>
        <div class="carrito-linea">
          <div>${moneda.format(item.precio * item.cantidad)}</div>
          <button type="button" class="carrito-quitar" data-quitar>Quitar</button>
        </div>
      </li>`;
  }).join('');

  const subtotal = carrito.reduce((suma, item) => suma + item.precio * item.cantidad, 0);
  const envio = subtotal >= ENVIO_GRATIS_DESDE ? 0 : COSTO_ENVIO;
  document.querySelector('#subtotal').textContent = moneda.format(subtotal);
  document.querySelector('#envio').textContent = envio === 0 ? 'GRATIS' : moneda.format(envio);
  document.querySelector('#total').textContent = moneda.format(subtotal + envio);
  document.querySelector('#avisoEnvio').textContent = envio === 0
    ? 'Tu pedido tiene envío gratis.'
    : `Te faltan ${moneda.format(ENVIO_GRATIS_DESDE - subtotal)} para el envío gratis.`;

  const sesion = obtenerSesion();
  form.hidden = !sesion;
  pedirSesion.hidden = Boolean(sesion);
}

// Botones + / − / Quitar
lista.addEventListener('click', (evento) => {
  const fila = evento.target.closest('.carrito-item');
  if (!fila) return;
  let carrito = leerCarrito();
  const item = carrito.find((i) => String(i.id) === fila.dataset.id);
  if (!item) return;

  const paso = evento.target.closest('[data-paso]');
  if (paso) {
    const max = Number(item.stock) || 99;
    item.cantidad = Math.min(Math.max(1, item.cantidad + Number(paso.dataset.paso)), max);
  } else if (evento.target.closest('[data-quitar]')) {
    carrito = carrito.filter((i) => i !== item);
  } else {
    return;
  }
  guardarCarrito(carrito);
  pintar();
});

// Confirmar compra: se manda al backend, que crea el pedido en MySQL y descuenta el stock
form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const sesion = obtenerSesion();
  if (!sesion) {
    pintar();
    return;
  }

  const valor = (id) => document.querySelector(`#${id}`).value.trim();
  const direccion = {
    calle: valor('calle'),
    numeroExterior: valor('numeroExterior'),
    numeroInterior: valor('numeroInterior') || null,
    colonia: valor('colonia') || null,
    ciudad: valor('ciudad'),
    estado: valor('estado'),
    codigoPostal: valor('codigoPostal')
  };

  const errores = [];
  if (!direccion.calle || !direccion.numeroExterior || !direccion.ciudad || !direccion.estado || !direccion.codigoPostal) {
    errores.push('Completa los campos marcados con *.');
  }
  if (direccion.codigoPostal && !/^\d{5}$/.test(direccion.codigoPostal)) {
    errores.push('El código postal debe tener 5 dígitos.');
  }
  if (errores.length) {
    mostrarAlerta('danger', errores.join('<br>'));
    return;
  }

  const carrito = leerCarrito();

  // Los productos de ejemplo (cuando el backend estaba apagado) no existen en MySQL
  if (carrito.some((item) => !Number.isInteger(Number(item.id)))) {
    mostrarAlerta('warning', 'Tu carrito tiene productos de ejemplo porque el backend estaba apagado. Quítalos, prende el backend y vuelve a agregarlos desde la tienda.');
    return;
  }

  const boton = document.querySelector('#btnComprar');
  boton.disabled = true;

  try {
    const { ok, datos } = await postJSON('/checkout', {
      usuarioId: sesion.id,
      direccion,
      items: carrito.map((item) => ({ productoId: Number(item.id), cantidad: item.cantidad }))
    });

    if (!ok) {
      mostrarAlerta('danger', escapar(datos?.error) || 'No se pudo completar la compra.');
      return;
    }

    guardarCarrito([]);
    form.reset();
    pintar();
    mostrarAlerta('success', `¡Gracias por tu compra! Tu pedido <strong>#${datos.pedidoId}</strong> quedó registrado por ${moneda.format(datos.total)} y está <strong>${escapar(datos.estado)}</strong>.`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (error) {
    console.error(error);
    mostrarAlerta('danger', 'No hay conexión con el servidor. Revisa que el backend esté corriendo.');
  } finally {
    boton.disabled = false;
  }
});

pintar();
