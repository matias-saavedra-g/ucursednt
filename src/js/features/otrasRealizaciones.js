// otrasRealizaciones.js - Botón "Otras Realizaciones" en la barra de módulos de cada curso:
// lleva a la ficha del ramo (/<institución>/<código>/datos_ramo/), con todas sus versiones.

(async function() {
    'use strict';

    if (window.otrasRealizacionesLoaded) return;
    window.otrasRealizacionesLoaded = true;

    const page = UcursedntUtils.Ucursos.parseUrl();
    if (location.hostname !== 'www.u-cursos.cl' || page.kind !== 'course') return;
    if (!await UcursedntUtils.Settings.isEnabled('otrasRealizaciones')) return;

    const href = `https://www.u-cursos.cl/${encodeURIComponent(page.campus)}/${encodeURIComponent(page.code)}/datos_ramo/`;
    UcursedntUtils.UI.moduleButton({
        id: 'ucd-module-otras-realizaciones',
        href,
        icon: UcursedntCatalog.SERVICE_ICON_URL + 'todos_cursos.svg',
        label: 'Otras Realizaciones',
        flag: 'otherRealizationsFirstClick'
    });

    // Paleta de comandos (Ctrl+K), junto a los módulos del curso
    window.UcursedntCommands?.register({
        id: 'otrasRealizaciones',
        commands: () => [{
            id: 'otrasRealizaciones:open', href, group: 'modules', priority: 1, flag: 'otherRealizationsFirstClick',
            labels: { es: 'Otras realizaciones del curso', en: 'Other offerings of this course' },
            keywords: { es: ['semestres anteriores', 'versiones anteriores', 'ficha del ramo', 'otros profesores'], en: ['previous semesters', 'past offerings', 'course history', 'other sections'], any: [page.code] },
            hint: page.code, icon: { service: 'todos_cursos' }
        }]
    });
})();
