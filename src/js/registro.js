import { postJSON } from "../services/api.js";
import { guardarSesion } from "../services/sesion.js";

document.addEventListener("DOMContentLoaded", () => {
    const formRegistro = document.querySelector("#form-registro");
    const divAlertas = document.querySelector("#alertas");

    // Botones de nivel de café: solo uno activo a la vez (se puede deseleccionar)
    const botonesNivel = document.querySelectorAll("button.cafePro");
    botonesNivel.forEach((boton) => {
        boton.addEventListener("click", () => {
            const yaActivo = boton.getAttribute("aria-pressed") === "true";
            botonesNivel.forEach((b) => b.setAttribute("aria-pressed", "false"));
            boton.setAttribute("aria-pressed", String(!yaActivo));
        });
    });

    // Evita que un texto del servidor se interprete como HTML
    function escapar(texto) {
        const div = document.createElement("div");
        div.textContent = texto ?? "";
        return div.innerHTML;
    }

    function mostrarAlerta(tipo, contenido) {
        divAlertas.innerHTML = `<div class="alert alert-${tipo}" role="alert">${contenido}</div>`;
    }

    if (formRegistro) {
        formRegistro.addEventListener("submit", async (e) => {
            e.preventDefault(); // Evita que se recargue la página

            // Capturar valores usando los ID de registro.html
            const nombre = document.querySelector("#nombre").value.trim();
            const correo = document.querySelector("#correo").value.trim();
            const telefono = document.querySelector("#telefono").value.trim();
            const contrasena = document.querySelector("#contrasena").value;
            const confirmarContrasena = document.querySelector("#confirmarContrasena").value;
            const terminos = document.querySelector("#terminos").checked;

            // Limpiar alertas anteriores
            divAlertas.innerHTML = "";
            let errores = [];

            // 1. Validar campos vacios
            if (!nombre || !correo || !telefono || !contrasena || !confirmarContrasena) {
                errores.push("Todos los campos marcados con * son obligatorios.");
            }

            // 2. Validar formato de correo
            const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (correo && !regexCorreo.test(correo)) {
                errores.push("El formato del correo electrónico no es válido.");
            }

            // 3. Validar teléfono (ej. 10 dígitos)
            const regexTelefono = /^\d{10}$/;
            if (telefono && !regexTelefono.test(telefono)) {
                errores.push("El número de teléfono debe contener exactamente 10 dígitos.");
            }

            // Contraseña mínima (el placeholder promete 6 caracteres)
            if (contrasena && contrasena.length < 6) {
                errores.push("La contraseña debe tener al menos 6 caracteres.");
            }

            // 4. Validar que las contraseñas coincidan
            if (contrasena && confirmarContrasena && contrasena !== confirmarContrasena) {
                errores.push("Las contraseñas no coinciden.");
            }

            // 5. Validar términos y condiciones
            if (!terminos) {
                errores.push("Debes aceptar los términos y el aviso de privacidad.");
            }

            // Si hay errores, mostrarlos en alerta de Bootstrap
            if (errores.length > 0) {
                divAlertas.innerHTML = `
                    <div class="alert alert-danger alert-dismissible fade show" role="alert">
                        <ul class="mb-0">
                            ${errores.map(err => `<li>${err}</li>`).join('')}
                        </ul>
                    </div>
                `;
                return;
            }

            // 6. Mandar el usuario al backend (la contraseña se cifra allá con BCrypt)
            const usuario = {
                nombre: nombre,
                correo: correo,
                telefono: telefono,
                contrasena: contrasena,
                nivel: document.querySelector('button.cafePro[aria-pressed="true"]')?.textContent.trim().toLowerCase() || null
            };

            const boton = formRegistro.querySelector('button[type="submit"]');
            if (boton) boton.disabled = true;

            let respuesta;
            try {
                respuesta = await postJSON("/auth/registro", usuario);
            } catch (error) {
                console.error(error);
                mostrarAlerta("danger", "No hay conexión con el servidor. Revisa que el backend esté corriendo.");
                return;
            } finally {
                if (boton) boton.disabled = false;
            }

            if (!respuesta.ok) {
                mostrarAlerta("warning", escapar(respuesta.datos?.error) || "No se pudo crear la cuenta.");
                return;
            }

            // 7. Cuenta creada: se inicia sesión y se manda al inicio
            guardarSesion(respuesta.datos);
            mostrarAlerta("success", "¡Cuenta creada con éxito! Te estamos llevando al inicio...");
            setTimeout(() => { location.href = "../index.html"; }, 1200);

            // limpiar el formulario
            formRegistro.reset();
            botonesNivel.forEach((b) => b.setAttribute("aria-pressed", "false"));
        });
    }
});