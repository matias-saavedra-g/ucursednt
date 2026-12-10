// moduleButtons.js - Botones "Logros" y "U-Cursedn't" en la barra de módulos de las páginas del
// usuario y de las páginas propias de la extensión (/logros/ y /ucursednt/).

(function() {
    'use strict';

    if (window.moduleButtonsLoaded) return;
    window.moduleButtonsLoaded = true;

    const Utils = window.UcursedntUtils;
    const page = Utils.Ucursos.parseUrl();
    if (location.hostname !== 'www.u-cursos.cl' || (page.kind !== 'user' && page.kind !== 'extension')) return;

    Utils.UI.moduleButton({
        id: 'ucd-module-logros',
        href: 'https://www.u-cursos.cl/logros/',
        icon: window.UcursedntCatalog.SERVICE_ICON_URL + 'novedades.svg',
        label: 'Logros',
        flag: 'achievementsBotonFirstClick',
        selected: page.module === 'logros'
    });

    Utils.UI.moduleButton({
        id: 'ucd-module-config',
        href: 'https://www.u-cursos.cl/ucursednt/',
        icon: 'https://www.u-cursos.cl/d/images/cargos/alumno.svg',
        label: "U-Cursedn't",
        flag: 'menuBotonFirstClick',
        selected: page.module === 'ucursednt'
    });
})();
