// pendingNotifications.js - Insignia con las novedades no leídas de cada sección del menú lateral.
// El menú (#modulos) tiene una sección por tipo de canal (Favoritos, Cursos, Comunidades,
// Instituciones) y U-Cursos ya pone un contador a.nuevo junto a cada canal con novedades. La
// insignia del encabezado suma los de esa sección, útil sobre todo con la sección colapsada.
// Se calcula en cada página desde el propio menú: no guarda nada.

(async function() {
    'use strict';

    if (window.pendingNotificationsLoaded) return;
    window.pendingNotificationsLoaded = true;

    if (!await UcursedntUtils.Settings.isEnabled('pendingNotifications')) return;

    const modulos = document.querySelector('#modulos');
    if (!modulos) return;

    UcursedntUtils.UI.injectStyles('ucd-pending-notifications-styles', `
        /* U-Cursos oculta .nuevo en los encabezados de las secciones fijas; la insignia propia sí se ve */
        #modulos > div > h1 > span.nuevo.ucd-section-badge { display: inline-block; position: static; margin: 0 0 0 .5em; }
    `);

    function sectionCount(section, header) {
        return Array.from(section.querySelectorAll('a.nuevo'))
            .filter(link => !header.contains(link))
            .reduce((sum, link) => sum + (parseInt(link.textContent, 10) || 0), 0);
    }

    modulos.querySelectorAll(':scope > div > h1').forEach(header => {
        const count = sectionCount(header.parentElement, header);
        UcursedntUtils.UI.badge(header, count, {
            className: 'ucd-section-badge',
            title: count === 1 ? '1 novedad sin leer en esta sección' : `${count} novedades sin leer en esta sección`
        });
    });

    // Logro por interacción: primer hover sobre el menú
    modulos.addEventListener('mouseover', () => UcursedntUtils.Flags.setOnce('pendingNotificationsFirstHover'), { once: true });
})();
