import { postJSON } from '../services/api.js';
import { guardarSesion, esAdmin } from '../services/sesion.js';

// Evita que un texto del servidor se interprete como HTML
function escapar(texto) {
    const div = document.createElement("div");
    div.textContent = texto ?? "";
    return div.innerHTML;
}

function mostrarAlerta(divAlertas, tipo, contenido) {
    divAlertas.innerHTML = `<div class="alert alert-${tipo}" role="alert">${contenido}</div>`;
}

document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("#form-login");
    const divAlertas = document.querySelector("#alertas");
    if (!form) return;

    // Si llegó aquí desde el panel de admin sin sesión, se le avisa
    if (new URLSearchParams(location.search).has("admin")) {
        mostrarAlerta(divAlertas, "warning", "Inicia sesión con una cuenta de administrador para entrar al panel.");
    }

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const correo = document.querySelector("#correo").value.trim();
        const contrasena = document.querySelector("#contrasena").value;
        const recordar = document.querySelector("#recordarme")?.checked || false;
        const errores = [];

        if (!correo || !contrasena) {
            errores.push("Correo y contraseña son obligatorios.");
        }
        if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
            errores.push("El formato del correo electrónico no es válido.");
        }
        if (contrasena && contrasena.length < 6) {
            errores.push("La contraseña debe tener al menos 6 caracteres.");
        }

        if (errores.length > 0) {
            mostrarAlerta(divAlertas, "danger", `<ul class="mb-0">${errores.map(err => `<li>${err}</li>`).join("")}</ul>`);
            return;
        }

        const boton = form.querySelector('button[type="submit"]');
        boton.disabled = true;

        try {
            const { ok, datos } = await postJSON("/auth/login", { correo, contrasena });

            if (!ok) {
                mostrarAlerta(divAlertas, "danger", escapar(datos?.error) || "No se pudo iniciar sesión.");
                return;
            }

            guardarSesion(datos, recordar);
            mostrarAlerta(divAlertas, "success", `¡Bienvenido, ${escapar(datos.nombre.split(" ")[0])}!`);

            // El administrador va a su panel; el comprador, al inicio
            setTimeout(() => {
                const volver = new URLSearchParams(location.search).get("volver");
                if (volver === "carrito") location.href = "carrito.html";
                else location.href = esAdmin(datos) ? "producto-form.html" : "../index.html";
            }, 800);
        } catch (error) {
            console.error(error);
            mostrarAlerta(divAlertas, "danger", "No hay conexión con el servidor. Revisa que el backend esté corriendo.");
        } finally {
            boton.disabled = false;
        }
    });
});
