// Basado en https://github.com/Nyveon/tU-Cursos - Modificado por matias-saavedra-g el 2024.07.16

(async function() {

    if (!await UcursedntUtils.Settings.isEnabled('popupGrading')) return;

    // Enlaces al historial de cada evaluación: se abren en una ventana emergente
    document.querySelectorAll('a[href*="historial?id_evaluacion="]').forEach(link => {
        link.target = 'popup';
        link.addEventListener('click', event => {
            event.preventDefault();
            window.open(link.href, 'popup', 'width=600,height=600');
        });
    });

})();