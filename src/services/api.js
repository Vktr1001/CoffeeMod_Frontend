// Dirección del backend (Spring Boot):
// - En local (Live Server) se usa el backend de tu compu en el puerto 8080.
// - En el servidor (AWS con Nginx) el front y la API comparten dominio, así que se usa la misma dirección de la página.
const ES_LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
export const API_URL = ES_LOCAL ? 'http://localhost:8080/coffeemod' : `${location.origin}/coffeemod`;

// Manda un POST con JSON y regresa { ok, status, datos }
export async function postJSON(ruta, cuerpo) {
  const respuesta = await fetch(`${API_URL}${ruta}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(cuerpo)
  });

  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
    datos = null;
  }

  return { ok: respuesta.ok, status: respuesta.status, datos };
}

// GET que regresa el JSON o lanza error
export async function getJSON(ruta) {
  const respuesta = await fetch(`${API_URL}${ruta}`, { headers: { Accept: 'application/json' } });
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status} en ${ruta}`);
  return respuesta.json();
}

// PUT y DELETE con la misma forma de respuesta que postJSON: { ok, status, datos }
async function enviar(metodo, ruta, cuerpo) {
  const respuesta = await fetch(`${API_URL}${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
  });
  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
    datos = null;
  }
  return { ok: respuesta.ok, status: respuesta.status, datos };
}

export const putJSON = (ruta, cuerpo) => enviar('PUT', ruta, cuerpo);
export const deleteJSON = (ruta) => enviar('DELETE', ruta);

// Sube un archivo con multipart/form-data (no se pone Content-Type: el navegador lo arma solo)
export async function subirArchivo(ruta, campo, archivo) {
  const formulario = new FormData();
  formulario.append(campo, archivo);
  const respuesta = await fetch(`${API_URL}${ruta}`, { method: 'POST', body: formulario });
  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
    datos = null;
  }
  return { ok: respuesta.ok, status: respuesta.status, datos };
}
