// Panel de administración conectado al backend (Spring Boot + MySQL)
import { getJSON, postJSON, putJSON, deleteJSON, subirArchivo } from '../services/api.js';
import { obtenerSesion } from '../services/sesion.js';

// Se manda el id del admin para que el backend registre quién hizo cada cambio en la bitácora
const conUsuario = (ruta) => `${ruta}?usuarioId=${obtenerSesion()?.id ?? ''}`;

const moneda = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const fecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' });

let productos = [];
let categorias = [];
let marcas = [];
let pedidos = [];
let usuarios = [];
let estados = [];
let bitacora = [];
let editandoId = null; // null = producto nuevo
let archivoElegido = null; // foto nueva que todavía no se sube

const MAX_IMAGEN = 5 * 1024 * 1024; // 5 MB, igual que en el backend

// Las rutas viejas (img/productos/...) viven en el front; las nuevas son links del backend
function rutaVisible(imagenUrl) {
    if (!imagenUrl) return '';
    return imagenUrl.startsWith('http') ? imagenUrl : `../src/assets/${imagenUrl}`;
}

function mostrarVista(src, texto) {
    const vista = document.getElementById('vistaImagen');
    vista.hidden = !src;
    document.getElementById('previewImagen').src = src || '';
    document.getElementById('textoImagen').textContent = texto || '';
}

document.getElementById('archivoImagen').addEventListener('change', (evento) => {
    const archivo = evento.target.files[0];
    document.getElementById('alertaProducto').innerHTML = '';
    if (!archivo) return;
    if (!archivo.type.startsWith('image/')) {
        alertaEn('alertaProducto', 'danger', 'El archivo debe ser una imagen.');
        evento.target.value = '';
        return;
    }
    if (archivo.size > MAX_IMAGEN) {
        alertaEn('alertaProducto', 'danger', 'La imagen no puede pesar más de 5 MB.');
        evento.target.value = '';
        return;
    }
    archivoElegido = archivo;
    mostrarVista(URL.createObjectURL(archivo), `${archivo.name} (se sube al guardar)`);
});

document.getElementById('quitarImagen').addEventListener('click', () => {
    archivoElegido = null;
    document.getElementById('archivoImagen').value = '';
    document.getElementById('imagen').value = '';
    mostrarVista('', '');
});

const modalEl = document.getElementById('productoModal');
const modal = () => bootstrap.Modal.getOrCreateInstance(modalEl);

function escapar(texto) {
    const div = document.createElement('div');
    div.textContent = texto ?? '';
    return div.innerHTML;
}

function capitalizar(texto) {
    return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : '';
}

function alertaEn(id, tipo, mensaje) {
    document.getElementById(id).innerHTML = `
        <div class="alert alert-${tipo} alert-dismissible fade show" role="alert">
            ${mensaje}
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Cerrar"></button>
        </div>`;
}

// ===== Secciones (Productos / Pedidos / Clientes) =====
document.querySelectorAll('[data-seccion]').forEach((boton) => {
    boton.addEventListener('click', () => mostrarSeccion(boton.dataset.seccion));
});

function mostrarSeccion(nombre) {
    document.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = panel.dataset.panel !== nombre; });
    document.querySelectorAll('[data-seccion]').forEach((boton) => {
        boton.classList.toggle('active', boton.dataset.seccion === nombre);
    });
}

// ===== Resumen =====
function pintarResumen() {
    const activos = productos.filter((p) => p.activo !== false);
    const sinStock = activos.filter((p) => p.stock === 0).length;
    const ventas = pedidos
        .filter((p) => p.estado?.nombre !== 'cancelado')
        .reduce((suma, p) => suma + Number(p.total || 0), 0);
    const pendientes = pedidos.filter((p) => ['pendiente', 'pagado', 'en proceso'].includes(p.estado?.nombre)).length;
    const clientes = usuarios.filter((u) => u.rol?.nombre === 'comprador');

    document.getElementById('statVentas').textContent = moneda.format(ventas);
    document.getElementById('statVentasSub').textContent = `${pedidos.length} PEDIDOS EN TOTAL`;
    document.getElementById('statPedidos').textContent = pedidos.length;
    document.getElementById('statPedidosSub').textContent = `${pendientes} POR ENVIAR`;
    document.getElementById('statProductos').textContent = activos.length;
    document.getElementById('statProductosSub').textContent = `${sinStock} SIN STOCK`;
    document.getElementById('statClientes').textContent = clientes.length;
    document.getElementById('statClientesSub').textContent = `${clientes.filter((u) => u.activo).length} ACTIVOS`;
}

// ===== Productos =====
function pintarProductos() {
    const texto = document.getElementById('buscarProducto').value.trim().toLowerCase();
    const categoriaId = document.getElementById('filtroCategoria').value;
    const tbody = document.getElementById('tablaProductos');

    const visibles = productos
        .filter((p) => p.activo !== false)
        .filter((p) => !texto || p.nombre.toLowerCase().includes(texto) || (p.sku || '').toLowerCase().includes(texto))
        .filter((p) => !categoriaId || String(p.categoria?.id) === categoriaId);

    if (!visibles.length) {
        tbody.innerHTML = '<tr><td colspan="8">No hay productos con ese filtro.</td></tr>';
        return;
    }

    tbody.innerHTML = visibles.map((p) => `
        <tr>
            <td>${escapar(p.sku)}</td>
            <td>${escapar(p.nombre)}</td>
            <td>${escapar(p.categoria?.nombre)}</td>
            <td>${escapar(p.marca?.nombre)}</td>
            <td>${escapar(capitalizar(p.nivel))}</td>
            <td class="${p.stock === 0 ? 'stock-cero' : ''}">${p.stock}</td>
            <td>${moneda.format(p.precio)}</td>
            <td>
                <button class="btn-editar" data-editar="${p.id}">EDITAR</button>
                <button class="btn-eliminar" data-borrar="${p.id}">BORRAR</button>
            </td>
        </tr>`).join('');
}

document.getElementById('buscarProducto').addEventListener('input', pintarProductos);
document.getElementById('filtroCategoria').addEventListener('change', pintarProductos);

document.getElementById('tablaProductos').addEventListener('click', async (evento) => {
    const editar = evento.target.closest('[data-editar]');
    const borrar = evento.target.closest('[data-borrar]');
    if (editar) abrirModal(productos.find((p) => String(p.id) === editar.dataset.editar));
    if (borrar) {
        const producto = productos.find((p) => String(p.id) === borrar.dataset.borrar);
        if (!producto || !confirm(`¿Quitar "${producto.nombre}" de la tienda?`)) return;
        const { ok, datos } = await deleteJSON(conUsuario(`/productos/${producto.id}`));
        if (!ok) {
            alertaEn('alertaPanel', 'danger', escapar(datos?.error) || 'No se pudo borrar el producto.');
            return;
        }
        alertaEn('alertaPanel', 'success', `"${escapar(producto.nombre)}" se quitó de la tienda.`);
        await cargarTodo();
    }
});

// ===== Modal agregar / editar =====
function llenarSelect(id, lista) {
    document.getElementById(id).innerHTML = lista
        .map((item) => `<option value="${item.id}">${escapar(item.nombre)}</option>`)
        .join('');
}

function abrirModal(producto = null) {
    editandoId = producto ? producto.id : null;
    document.getElementById('tituloModal').textContent = producto ? `Editar ${producto.nombre}` : 'Agregar producto';
    document.getElementById('alertaProducto').innerHTML = '';
    document.getElementById('formProducto').reset();
    archivoElegido = null;
    document.getElementById('imagen').value = '';
    mostrarVista('', '');

    if (producto) {
        document.getElementById('sku').value = (producto.sku || '').replace('SKU-CMD-', '');
        document.getElementById('nombre').value = producto.nombre;
        document.getElementById('categoria').value = producto.categoria?.id ?? '';
        document.getElementById('marca').value = producto.marca?.id ?? '';
        document.getElementById('nivel').value = (producto.nivel || 'principiante').toLowerCase();
        document.getElementById('precio').value = producto.precio;
        document.getElementById('stock').value = producto.stock;
        document.getElementById('imagen').value = producto.imagenUrl || '';
        if (producto.imagenUrl) mostrarVista(rutaVisible(producto.imagenUrl), 'Imagen actual');
        document.getElementById('descripcion').value = producto.descripcion || '';
    }
    modal().show();
}

document.getElementById('btnNuevo').addEventListener('click', () => abrirModal());

function validar(datos) {
    const errores = [];
    if (!/^[0-9]{4}$/.test(datos.numeroSku)) errores.push('El SKU deben ser 4 números.');
    if (datos.nombre.length < 2) errores.push('El nombre debe tener al menos 2 letras.');
    if (datos.precio === '' || Number(datos.precio) <= 0) errores.push('El precio debe ser mayor que 0.');
    if (datos.stock === '' || Number(datos.stock) < 0 || !Number.isInteger(Number(datos.stock))) {
        errores.push('El stock debe ser un número entero de 0 o más.');
    }
    return errores;
}

document.getElementById('btnGuardar').addEventListener('click', async () => {
    const valor = (id) => document.getElementById(id).value.trim();
    const datos = {
        numeroSku: valor('sku'),
        nombre: valor('nombre'),
        precio: valor('precio'),
        stock: valor('stock'),
        imagen: valor('imagen')
    };

    const errores = validar(datos);
    if (errores.length) {
        alertaEn('alertaProducto', 'danger', errores.join('<br>'));
        return;
    }

    const boton = document.getElementById('btnGuardar');
    boton.disabled = true;

    // 1. Si eligieron una foto nueva, primero se sube al backend
    if (archivoElegido) {
        try {
            const subida = await subirArchivo('/productos/imagen', 'imagen', archivoElegido);
            if (!subida.ok) {
                alertaEn('alertaProducto', 'danger', escapar(subida.datos?.error) || 'No se pudo subir la imagen.');
                boton.disabled = false;
                return;
            }
            datos.imagen = subida.datos.url;
        } catch (error) {
            console.error(error);
            alertaEn('alertaProducto', 'danger', 'No hay conexión con el servidor.');
            boton.disabled = false;
            return;
        }
    }

    // 2. Se guarda el producto con el link de la imagen
    const producto = {
        sku: 'SKU-CMD-' + datos.numeroSku,
        nombre: datos.nombre,
        descripcion: valor('descripcion') || null,
        precio: Number(datos.precio),
        stock: Number(datos.stock),
        nivel: valor('nivel'),
        imagenUrl: datos.imagen || null,
        activo: true,
        categoria: { id: Number(valor('categoria')) },
        marca: { id: Number(valor('marca')) }
    };

    try {
        const { ok, datos: respuesta } = editandoId
            ? await putJSON(conUsuario(`/productos/${editandoId}`), producto)
            : await postJSON(conUsuario('/productos'), producto);

        if (!ok) {
            alertaEn('alertaProducto', 'danger', escapar(respuesta?.error) || 'No se pudo guardar el producto.');
            return;
        }

        modal().hide();
        alertaEn('alertaPanel', 'success', `Producto "${escapar(producto.nombre)}" guardado en la base de datos.`);
        await cargarTodo();
    } catch (error) {
        console.error(error);
        alertaEn('alertaProducto', 'danger', 'No hay conexión con el servidor.');
    } finally {
        boton.disabled = false;
    }
});

// ===== Pedidos =====
function pintarPedidos() {
    const tbody = document.getElementById('tablaPedidos');
    if (!pedidos.length) {
        tbody.innerHTML = '<tr><td colspan="6">Todavía no hay pedidos.</td></tr>';
        return;
    }
    const opciones = (actual) => estados
        .map((e) => `<option value="${e.id}" ${e.id === actual ? 'selected' : ''}>${escapar(capitalizar(e.nombre))}</option>`)
        .join('');

    tbody.innerHTML = [...pedidos].sort((a, b) => b.id - a.id).map((p) => `
        <tr>
            <td>${p.id}</td>
            <td>${escapar(p.usuario?.nombre)}</td>
            <td>${p.fecha ? fecha.format(new Date(p.fecha)) : ''}</td>
            <td>${escapar([p.direccion?.ciudad, p.direccion?.estado].filter(Boolean).join(', '))}</td>
            <td>${moneda.format(p.total)}</td>
            <td>
                <select class="form-select form-select-sm estado-pedido" data-pedido="${p.id}" aria-label="Estado del pedido ${p.id}">
                    ${opciones(p.estado?.id)}
                </select>
            </td>
        </tr>`).join('');
}

document.getElementById('tablaPedidos').addEventListener('change', async (evento) => {
    const select = evento.target.closest('[data-pedido]');
    if (!select) return;
    const { ok, datos } = await putJSON(`/pedidos/${select.dataset.pedido}`, { estado: { id: Number(select.value) } });
    if (!ok) {
        alertaEn('alertaPanel', 'danger', escapar(datos?.error) || 'No se pudo cambiar el estado.');
        return;
    }
    alertaEn('alertaPanel', 'success', `Pedido #${select.dataset.pedido} actualizado.`);
    await cargarTodo();
});

// ===== Clientes =====
function pintarClientes() {
    const tbody = document.getElementById('tablaClientes');
    tbody.innerHTML = [...usuarios].sort((a, b) => b.id - a.id).map((u) => `
        <tr>
            <td>${escapar(u.nombre)}</td>
            <td>${escapar(u.correo)}</td>
            <td>${escapar(u.telefono || '')}</td>
            <td>${escapar(capitalizar(u.nivel || ''))}</td>
            <td>${escapar(capitalizar(u.rol?.nombre || ''))}</td>
            <td>${u.activo ? 'Activo' : '<span class="text-secondary">Inactivo</span>'}</td>
            <td>${u.fechaRegistro ? fecha.format(new Date(u.fechaRegistro)) : ''}</td>
        </tr>`).join('');
}

// ===== Bitácora =====
const fechaHora = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

function corto(valor) {
    if (valor === null || valor === undefined || valor === '') return '<span class="text-secondary">—</span>';
    const texto = String(valor);
    return escapar(texto.length > 40 ? texto.slice(0, 40) + '…' : texto);
}

function pintarBitacora() {
    const tbody = document.getElementById('tablaBitacora');
    if (!bitacora.length) {
        tbody.innerHTML = '<tr><td colspan="7">Todavía no hay cambios registrados.</td></tr>';
        return;
    }
    tbody.innerHTML = [...bitacora].sort((a, b) => b.id - a.id).map((c) => `
        <tr>
            <td>${c.fechaHora ? fechaHora.format(new Date(c.fechaHora)) : ''}</td>
            <td>${escapar(c.usuario?.nombre)}</td>
            <td>${escapar(c.producto?.nombre)}</td>
            <td>${escapar(capitalizar(c.accion?.nombre || ''))}</td>
            <td>${corto(c.campo)}</td>
            <td>${corto(c.valorAnterior)}</td>
            <td>${corto(c.valorNuevo)}</td>
        </tr>`).join('');
}

// ===== Cargar todo desde la API =====
async function cargarTodo() {
    try {
        [productos, categorias, marcas, pedidos, usuarios, estados, bitacora] = await Promise.all([
            getJSON('/productos'),
            getJSON('/categorias'),
            getJSON('/marcas'),
            getJSON('/pedidos'),
            getJSON('/usuarios'),
            getJSON('/estados-pedido'),
            getJSON('/bitacora')
        ]);
    } catch (error) {
        console.error(error);
        alertaEn('alertaPanel', 'danger', 'No hay conexión con el servidor. Revisa que el backend esté corriendo.');
        return;
    }

    const filtro = document.getElementById('filtroCategoria');
    const seleccion = filtro.value;
    filtro.innerHTML = '<option value="">Todas las categorías</option>' + categorias
        .map((c) => `<option value="${c.id}">${escapar(c.nombre)}</option>`).join('');
    filtro.value = seleccion;
    llenarSelect('categoria', categorias);
    llenarSelect('marca', marcas);

    pintarResumen();
    pintarProductos();
    pintarPedidos();
    pintarClientes();
    pintarBitacora();
}

cargarTodo();
