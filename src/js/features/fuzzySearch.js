// fuzzySearch.js - Injects and handles the fuzzy search UI in the course navigation

(async function() {
    'use strict';

    if (window.fuzzySearchUILoaded) return;
    window.fuzzySearchUILoaded = true;

    // ── 1. Guard: Validate URL Context ───────────────────────────────────────
    // function isCoursePage() {
    //     const path = window.location.pathname;
    //     return /^\/[^\/]+\/\d{4}\/[12]\/[^\/]+\/[^\/]+/.test(path);
    // }

    // if (!isCoursePage()) return;

    // ── 2. Settings check ────────────────────────────────────────────────────
    if (!await UcursedntUtils.Settings.isEnabled('fuzzySearch')) return;

    // ── 3. Locate Required DOM Elements ──────────────────────────────────────
    const cursoContainer = document.querySelector('.curso');
    const navigationContainer = document.querySelector('#navigation');

    if (!cursoContainer || !navigationContainer) return;

    // ── 4. Inject Styles ─────────────────────────────────────────────────────
    // El input conserva el estilo nativo del tema (borde y fondo); solo se define el tamaño
    UcursedntUtils.UI.injectStyles('ucd-fuzzy-styles', `
        #ucursednt-fuzzy-form {
            position: relative;
            display: flex;
            align-items: center;
            max-width: 32em;
            margin-top: 15px;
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
    `);

    // ── 5. Build the UI ──────────────────────────────────────────────────────
    const form = document.createElement('form');
    form.id = 'ucursednt-fuzzy-form';
    form.onsubmit = (e) => {
        e.preventDefault();
        return false;
    };

    const input = document.createElement('input');
    input.type = 'text';
    input.name = 'fuzzy_q';
    input.id = '__fuzzy_q';
    input.placeholder = 'Filtrar…';
    input.title = 'Filtra al instante el menú y los listados de esta página';
    input.setAttribute('aria-label', 'Filtrar el menú y los listados de esta página');
    input.autocomplete = 'off';

    const icon = document.createElement('i');
    icon.className = 'fa-regular fa-magnifying-glass ucd-fuzzy-icon';
    icon.setAttribute('aria-hidden', 'true');

    form.appendChild(input);
    form.appendChild(icon);
    navigationContainer.insertBefore(form, navigationContainer.firstChild);

    // ── 6. Debounce Helper ───────────────────────────────────────────────────
    // Limits how often the search runs to prevent freezing during fast typing
    function debounce(func, wait) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    // ── 7. Handle Real-Time Filtering ────────────────────────────────────────
    const executeSearch = debounce((e) => {
        const query = e.target.value.trim();
        
        // Smart Selectors: Target logical UI blocks instead of every single nested node
        // Covers: Sidebar modules, lists inside navigation, table rows (grades/members), and forum threads
        const searchItems = document.querySelectorAll(`
            .curso ul.modulos > li, 
            #navigation ul:not(.paginas):not(#navbar) > li, 
            #navigation table tbody tr, 
            #navigation div[id^="raiz_"]
        `);

        searchItems.forEach(item => {
            // textContent automatically grabs all text inside nested elements (titles, authors, dates, content)
            const textContent = item.textContent.trim();
            
            if (window.FuzzySearchUtils && window.FuzzySearchUtils.match(query, textContent)) {
                item.style.display = ''; 
            } else {
                item.style.display = 'none'; 
            }
        });
    }, 250); // 250ms delay

    input.addEventListener('input', executeSearch);
})();