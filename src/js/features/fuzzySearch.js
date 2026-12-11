// fuzzySearch.js - Campo "Filtrar…" sobre la navegación de cursos y páginas de usuario
// Filtra al instante la barra de módulos y los listados de la página (hilos del foro, archivos,
// integrantes, notas, estrellas…). Qué se filtra y cómo se compara está en fuzzySearchHelper.js
// (FuzzySearchUtils, sobre UcursedntMatch). Lo que llega después (páginas que agrega
// autoPreload, hilos que se abren y cargan respuestas) se vuelve a filtrar solo.

(async function() {
    'use strict';

    if (window.fuzzySearchUILoaded) return;
    window.fuzzySearchUILoaded = true;

    if (!await UcursedntUtils.Settings.isEnabled('fuzzySearch')) return;

    const Filter = window.FuzzySearchUtils;
    const navigation = document.querySelector('#navigation');
    // Cursos, comunidades y páginas de usuario: todas tienen div.curso y la barra ul.modulos
    // (hermana de div.curso dentro de #navigation-wrapper, no hija)
    if (!Filter || !navigation || !(document.querySelector('.curso') || document.querySelector('ul.modulos'))) return;

    // El input conserva el estilo nativo del tema (borde y fondo); solo se define el tamaño
    UcursedntUtils.UI.injectStyles('ucd-fuzzy-styles', `
        #ucursednt-fuzzy-form {
            position: relative;
            display: flex;
            align-items: center;
            gap: .6em;
            max-width: 32em;
            margin-top: 15px;
        }
        #ucursednt-fuzzy-form .ucd-fuzzy-field {
            position: relative;
            display: flex;
            align-items: center;
            flex: 1;
            min-width: 0;
        }
        #ucursednt-fuzzy-form input {
            flex: 1;
            min-width: 0;
            box-sizing: border-box;
            margin: 0;
            padding-right: 2.2em;
            font-size: 13px;
        }
        #ucursednt-fuzzy-form .ucd-fuzzy-icon {
            position: absolute;
            right: .7em;
            opacity: .6;
            pointer-events: none;
        }
        #ucursednt-fuzzy-form .ucd-fuzzy-status {
            flex: none;
            font-size: 12px;
            color: color-mix(in srgb, currentColor 65%, transparent);
            white-space: nowrap;
        }
        #ucursednt-fuzzy-form .ucd-fuzzy-status:empty {
            display: none;
        }
        .${Filter.HIDDEN_CLASS} {
            display: none !important;
        }
    `);

    const el = UcursedntUtils.DOM.el;
    const input = el('input', {
        type: 'text',
        name: 'fuzzy_q',
        id: '__fuzzy_q',
        placeholder: 'Filtrar…',
        title: 'Filtra al instante el menú y los listados de esta página (Esc borra)',
        'aria-label': 'Filtrar el menú y los listados de esta página',
        autocomplete: 'off',
        spellcheck: 'false'
    });
    const status = el('span', { className: 'ucd-fuzzy-status', role: 'status', 'aria-live': 'polite' });
    const form = el('form', { id: 'ucursednt-fuzzy-form', role: 'search' },
        el('span', { className: 'ucd-fuzzy-field' },
            input,
            el('i', { className: 'fa-regular fa-magnifying-glass ucd-fuzzy-icon', 'aria-hidden': 'true' })),
        status);
    form.addEventListener('submit', (event) => event.preventDefault());
    navigation.insertBefore(form, navigation.firstChild);

    let lastQuery = '';

    function run() {
        const query = input.value.trim();
        lastQuery = query;
        const result = Filter.apply(query, document);
        if (!query) status.textContent = '';
        else if (result.total) status.textContent = result.shown ? `${result.shown} de ${result.total}` : 'Sin coincidencias';
        else status.textContent = result.modulesShown ? '' : 'Sin coincidencias';
    }

    let timer = null;
    function schedule(delay) {
        clearTimeout(timer);
        timer = setTimeout(run, delay);
    }

    input.addEventListener('input', () => schedule(120));
    input.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && input.value) {
            event.preventDefault();
            event.stopPropagation();
            input.value = '';
            run();
        }
    });

    // Contenido nuevo (autoPreload, respuestas de un hilo, tablas que se redibujan): se vuelve a
    // filtrar si hay una consulta. Ocultar solo cambia clases, así que no se dispara a sí mismo.
    const wrapper = document.querySelector('#navigation-wrapper') || navigation;
    new MutationObserver((mutations) => {
        if (!lastQuery) return;
        const added = mutations.some(m => Array.from(m.addedNodes).some(node => node.nodeType === 1 && !form.contains(node)));
        if (added) schedule(200);
    }).observe(wrapper, { childList: true, subtree: true });
})();
