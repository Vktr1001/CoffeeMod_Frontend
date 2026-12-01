// Dirección del backend (Spring Boot). Cuando hagamos el deploy solo se cambia esta línea.
export const API_URL = 'http://localhost:8080/coffeemod';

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
