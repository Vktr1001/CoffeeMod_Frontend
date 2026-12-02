// Abre la pestaña que viene en el link (politicas.html#privacidad, #cookies, etc.)
function abrirPestana() {
  const id = location.hash.replace('#', '');
  const boton = id ? document.querySelector(`#btn-${id}`) : null;
  if (boton && window.bootstrap) {
    bootstrap.Tab.getOrCreateInstance(boton).show();
  }
}

// Al cambiar de pestaña se actualiza el link, para poder compartirlo
document.querySelectorAll('#policyTabs [data-bs-toggle="pill"]').forEach((boton) => {
  boton.addEventListener('shown.bs.tab', () => {
    history.replaceState(null, '', `#${boton.id.replace('btn-', '')}`);
  });
});

window.addEventListener('hashchange', abrirPestana);
// bootstrap se carga con defer: esperamos a que la página termine de cargar
if (document.readyState === 'complete') abrirPestana();
else window.addEventListener('load', abrirPestana);
