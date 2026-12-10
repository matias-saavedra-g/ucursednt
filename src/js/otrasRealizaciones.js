// otrasRealizaciones.js - Botón "Otras Realizaciones" en la barra de módulos de cada curso:
// lleva a la ficha del ramo (/<institución>/<código>/datos_ramo/), con todas sus versiones.

(async function() {
    'use strict';

    if (window.otrasRealizacionesLoaded) return;
    window.otrasRealizacionesLoaded = true;

    const page = UcursedntUtils.Ucursos.parseUrl();
    if (location.hostname !== 'www.u-cursos.cl' || page.kind !== 'course') return;
    if (!await UcursedntUtils.Settings.isEnabled('otrasRealizaciones')) return;

    UcursedntUtils.UI.moduleButton({
        id: 'ucd-module-otras-realizaciones',
        href: `https://www.u-cursos.cl/${encodeURIComponent(page.campus)}/${encodeURIComponent(page.code)}/datos_ramo/`,
        icon: UcursedntCatalog.SERVICE_ICON_URL + 'todos_cursos.svg',
        label: 'Otras Realizaciones',
        flag: 'otherRealizationsFirstClick'
    });
})();
