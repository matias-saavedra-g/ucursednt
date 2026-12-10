// collapsableMenus.js - Secciones colapsables en el menú lateral de U-Cursos (#modulos).
// Agrega un botón −/+ al encabezado de cada sección (Favoritos, Cursos, Comunidades,
// Instituciones) y recuerda cuáles están colapsadas.
//
// Estado: collapsableState (storage.sync) = { <id de la sección>: 'collapsed' | 'expanded' }.
// Hasta 26.11.1 la clave era el texto del encabezado ("Primavera 2026", que cambia cada semestre
// y con las insignias); esas claves se traducen al id la primera vez. Solo se escribe al
// colapsar o expandir. La animación usa height: auto (interpolate-size), sin medir alturas.

(async function() {
    'use strict';

    if (window.collapsableMenusLoaded) return;
    window.collapsableMenusLoaded = true;

    const modulos = document.querySelector('#modulos');
    if (!modulos) return;
    if (!await UcursedntUtils.Settings.isEnabled('collapsableMenus')) return;

    const Utils = UcursedntUtils;
    const STORAGE_KEY = 'collapsableState';

    Utils.UI.ensureIconButtonStyles();
    Utils.UI.injectStyles('ucd-collapsable-styles', `
        #modulos { interpolate-size: allow-keywords; }
        #modulos .collapsable-content {
            overflow: clip; overflow-clip-margin: .6em;
            transition: height .3s cubic-bezier(.4, 0, .2, 1), opacity .25s ease, visibility 0s;
        }
        #modulos .ucd-collapsed > .collapsable-content {
            height: 0; opacity: 0; visibility: hidden; margin-block: 0; padding-block: 0;
            transition: height .3s cubic-bezier(.4, 0, .2, 1), opacity .25s ease, visibility 0s .3s;
        }
        #modulos h1 > button.collapsable-button { margin-left: .3em; font-size: .8em; }
        @media (prefers-reduced-motion: reduce) {
            #modulos .collapsable-content, #modulos .ucd-collapsed > .collapsable-content { transition: none; }
        }
    `);

    // Texto propio del encabezado (sin insignias ni botones)
    function headerTitle(header) {
        return Array.from(header.childNodes)
            .filter(node => node.nodeType === Node.TEXT_NODE)
            .map(node => node.nodeValue)
            .join('')
            .replace(/\s+/g, ' ')
            .trim();
    }

    const sections = Array.from(modulos.querySelectorAll(':scope > div > h1'))
        .map(header => ({ header, section: header.parentElement, content: header.nextElementSibling, title: headerTitle(header) }))
        .filter(s => s.content && (s.section.id || s.title));
    if (!sections.length) return;
    sections.forEach(s => { s.key = s.section.id || `titulo:${s.title}`; });

    const stored = await Utils.Storage.get(STORAGE_KEY);
    const state = stored && typeof stored === 'object' ? Object.assign({}, stored) : {};

    // Claves antiguas (texto del encabezado, a veces con el número de la insignia pegado) → id
    let migrated = false;
    sections.forEach(s => {
        if (state[s.key] !== undefined || !s.title) return;
        const normalize = text => text.replace(/\s+/g, ' ').trim();
        const legacyKey = Object.keys(state).find(key => normalize(key) === s.title || normalize(key.replace(/\s*\d+\s*$/, '')) === s.title);
        if (legacyKey === undefined) return;
        state[s.key] = state[legacyKey];
        delete state[legacyKey];
        migrated = true;
    });

    async function save() {
        await Utils.Storage.set(STORAGE_KEY, state);
    }

    sections.forEach(s => {
        s.content.classList.add('collapsable-content');

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ucd-icon-btn collapsable-button';
        const icon = document.createElement('i');
        icon.setAttribute('aria-hidden', 'true');
        button.appendChild(icon);

        const render = () => {
            const collapsed = s.section.classList.contains('ucd-collapsed');
            icon.className = collapsed ? 'fa-regular fa-plus' : 'fa-regular fa-minus';
            button.setAttribute('aria-expanded', String(!collapsed));
            const label = `${collapsed ? 'Mostrar' : 'Ocultar'} ${s.title || 'sección'}`;
            button.title = label;
            button.setAttribute('aria-label', label);
        };

        s.section.classList.toggle('ucd-collapsed', state[s.key] === 'collapsed');
        render();

        button.addEventListener('click', async () => {
            const collapsed = s.section.classList.toggle('ucd-collapsed');
            render();
            // Logro por interacción: primer clic en un botón de colapsar
            Utils.Flags.setOnce('collapsableMenusFirstClick');
            state[s.key] = collapsed ? 'collapsed' : 'expanded';
            await save();
        });

        s.header.appendChild(button);
    });

    if (migrated) await save();
})();
