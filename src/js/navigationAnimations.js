// navigationAnimations.js - Efecto de magnificación ("dock" de macOS) al pasar el cursor por la
// barra de módulos (ul.modulos) y por las listas del menú lateral (#modulos).
// Logro "Animaciones de Navegación": la primera vez que se pasa el cursor por la barra de módulos.

(async function() {
    'use strict';

    if (window.navigationAnimationsLoaded) return;
    window.navigationAnimationsLoaded = true;

    if (!await UcursedntUtils.Settings.isEnabled('navigationAnimations')) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const UI = UcursedntUtils.UI;
    const NAV_SELECTOR = '#navigation-wrapper > ul.modulos';

    UI.injectStyles('ucd-navigation-animations-styles', `
        #navigation-wrapper > ul.modulos > li.servicio,
        #modulos > div > ul > li {
            transition: transform .18s cubic-bezier(.34, 1.56, .64, 1);
            transform-origin: bottom center;
        }
        #navigation-wrapper > ul.modulos > li.servicio > a:focus-visible {
            outline: 2px solid color-mix(in srgb, currentColor 55%, transparent);
            outline-offset: 2px;
        }
    `);

    function markDiscovered() {
        UcursedntUtils.Flags.setOnce('navigationAnimationsDiscovered');
    }

    function applyToModuleBar() {
        const nav = document.querySelector(NAV_SELECTOR);
        if (!nav || nav.dataset.animationsApplied) return;
        nav.dataset.animationsApplied = 'true';
        UI.dockEffect(nav, Array.from(nav.querySelectorAll(':scope > li.servicio')), { onEnter: markDiscovered });
    }

    function applyToSidebar() {
        document.querySelectorAll('#modulos > div > ul').forEach(list => {
            if (list.dataset.animationsApplied) return;
            list.dataset.animationsApplied = 'true';
            UI.dockEffect(list, Array.from(list.children));
        });
    }

    applyToModuleBar();
    applyToSidebar();

    // Si U-Cursos vuelve a dibujar la barra de módulos, aplicar el efecto otra vez
    const wrapper = document.querySelector('#navigation-wrapper');
    if (wrapper) new MutationObserver(applyToModuleBar).observe(wrapper, { childList: true, subtree: true });
})();
