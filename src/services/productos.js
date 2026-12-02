import { productos as productosDemo } from '../js/catalogo.js';
import { API_URL } from './api.js';

// Categoría de la base de datos -> filtro de la tienda
const CATEGORIA_TIENDA = {
  'molinos': 'molinos',
  'básculas': 'basculas',
  'hervidores': 'hervidores',
  'cafeteras': 'metodos',
  'métodos de filtrado': 'metodos',
  'café de especialidad': 'cafe',
  'accesorios': 'accesorios',
  'filtros': 'accesorios',
  'tazas': 'accesorios',
  'mixología': 'accesorios'
};

// Métodos de preparación sugeridos por categoría (para el filtro "método")
const METODOS = {
  molinos: ['filtrado', 'espresso', 'prensa'],
  basculas: ['filtrado', 'espresso'],
  hervidores: ['filtrado', 'prensa'],
  metodos: ['filtrado', 'espresso', 'moka', 'prensa'],
  cafe: ['filtrado', 'espresso', 'prensa', 'moka'],
  accesorios: ['filtrado', 'espresso']
};

// Convierte un producto de la API al formato que usa la tienda
function adaptarProducto(p) {
  const nombreCategoria = (p.categoria?.nombre || '').toLowerCase();
  const categoria = CATEGORIA_TIENDA[nombreCategoria] || 'accesorios';
  const imagen = p.imagenUrl
    ? (p.imagenUrl.startsWith('http') ? p.imagenUrl : new URL(`../assets/${p.imagenUrl}`, import.meta.url).href)
    : '';

  return {
    id: p.id,
    sku: p.sku,
    nombre: (p.nombre || '').toUpperCase(),
    imagen,
    categoria,
    tipo: (p.categoria?.nombre || 'Producto').toUpperCase(),
    nivel: (p.nivel || 'principiante').toLowerCase(),
    precio: Number(p.precio) || 0,
    marca: p.marca?.nombre || '',
    metodos: METODOS[categoria] || [],
    stock: Number(p.stock) || 0,
    ventas: 0,
    descripcion: p.descripcion || ''
  };
}

// Trae los productos activos desde MySQL (a través del backend).
// Si el backend no está corriendo, usa los productos de ejemplo para que la tienda no quede vacía.
export async function obtenerProductos() {
  try {
    const respuesta = await fetch(`${API_URL}/productos`, { headers: { Accept: 'application/json' } });
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    const datos = await respuesta.json();
    if (!Array.isArray(datos)) throw new Error('La respuesta de productos debe ser un arreglo.');
    return datos.filter((p) => p.activo !== false).map(adaptarProducto);
  } catch (error) {
    console.warn('Backend no disponible, se muestran productos de ejemplo:', error.message);
    return productosDemo;
  }
}
