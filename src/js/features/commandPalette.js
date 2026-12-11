// commandPalette.js - Paleta de comandos (Ctrl+K / ⌘K): busca y abre módulos, cursos, favoritos y
// funciones de la extensión, en español o en inglés. Los comandos salen de core/commands.js
// (UcursedntCommands) y el puntaje de core/textMatch.js (UcursedntMatch).

(async function() {
    'use strict';

    if (window.commandPaletteLoaded) return;
    window.commandPaletteLoaded = true;

    if (location.hostname !== 'www.u-cursos.cl') return;
    const Utils = window.UcursedntUtils;
    const Commands = window.UcursedntCommands;
    const Match = window.UcursedntMatch;
    if (!Commands || !Match) return;

    if (!await Utils.Settings.isEnabled('commandPalette')) return;

    const el = Utils.DOM.el;
    const settings = await Commands.getSettings();
    const lang = Commands.resolveLanguage(settings.language, document);
    const IS_MAC = /mac|iphone|ipad/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '');
    const SHORTCUT = IS_MAC ? '⌘K' : 'Ctrl K';
    const MOD = IS_MAC ? '⌘' : 'Ctrl';
    const RECENT_MAX = 8;
    const RECENT_SHOWN = 5;
    const PER_GROUP = 8;
    const MAX_RESULTS = 60;

    // Textos propios de la paleta: siguen el idioma elegido (la configuración queda en español)
    const STRINGS = {
        es: {
            title: 'Paleta de comandos',
            placeholder: 'Ir a un módulo, curso o función…',
            results: 'Resultados',
            empty: 'No hay coincidencias.',
            search: q => `Buscar «${q}» en U-Cursos`,
            navigate: 'moverse',
            open: 'abrir',
            newTab: 'nueva pestaña',
            close: 'cerrar',
            count: n => (n === 1 ? '1 resultado' : `${n} resultados`)
        },
        en: {
            title: 'Command palette',
            placeholder: 'Go to a module, course or feature…',
            results: 'Results',
            empty: 'No matches.',
            search: q => `Search “${q}” on U-Cursos`,
            navigate: 'move',
            open: 'open',
            newTab: 'new tab',
            close: 'close',
            count: n => (n === 1 ? '1 result' : `${n} results`)
        }
    };
    const T = STRINGS[lang];
    const other = lang === 'en' ? 'es' : 'en';

    // Solo layout; colores, fondos e inputs vienen del tema de U-Cursos
    Utils.UI.injectStyles('ucd-cmdk-styles', `
        dialog.ucd-cmdk {
            --ucd-cmdk-line: color-mix(in srgb, currentColor 16%, transparent);
            --ucd-cmdk-muted: color-mix(in srgb, currentColor 62%, transparent);
            --ucd-cmdk-active: color-mix(in srgb, currentColor 9%, transparent);
            box-sizing: border-box; width: min(40em, calc(100vw - 24px)); max-height: min(34em, 76vh);
            margin: 12vh auto auto; padding: 0; overflow: hidden;
            color: inherit; background: var(--body-bg, Canvas);
            border: 1px solid var(--ucd-cmdk-line); border-radius: .5em;
            box-shadow: 0 16px 48px rgba(0, 0, 0, .28);
        }
        dialog.ucd-cmdk[open] { display: flex; flex-direction: column; animation: ucd-cmdk-in .14s ease-out; }
        dialog.ucd-cmdk::backdrop { background: rgba(0, 0, 0, .35); }
        @keyframes ucd-cmdk-in { from { opacity: 0; transform: translateY(-6px) scale(.985); } }
        @media (prefers-reduced-motion: reduce) { dialog.ucd-cmdk[open] { animation: none; } }
        .ucd-cmdk-head { display: flex; align-items: center; gap: .6em; padding: .75em .9em; border-bottom: 1px solid var(--ucd-cmdk-line); }
        .ucd-cmdk-head > i { color: var(--ucd-cmdk-muted); }
        .ucd-cmdk input.ucd-cmdk-input { flex: 1 1 auto; width: auto; min-width: 0; max-width: none; margin: 0; font-size: 1.1em; box-sizing: border-box; }
        .ucd-cmdk-list { flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; padding: .3em .4em .5em; }
        .ucd-cmdk-group { padding: .7em .6em .25em; font-size: .76em; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--ucd-cmdk-muted); }
        .ucd-cmdk-item {
            display: grid; grid-template-columns: 1.6em minmax(0, 1fr) auto; align-items: center; gap: .7em;
            padding: .42em .6em; border-radius: 6px; color: inherit; text-decoration: none; cursor: pointer;
        }
        .ucd-cmdk-item:hover, .ucd-cmdk-item:focus { color: inherit; text-decoration: none; }
        .ucd-cmdk-item[aria-selected="true"] { background: var(--ucd-cmdk-active); box-shadow: inset 3px 0 0 color-mix(in srgb, currentColor 45%, transparent); }
        .ucd-cmdk-icon { width: 1.6em; height: 1.6em; display: inline-flex; align-items: center; justify-content: center; }
        .ucd-cmdk-icon img { width: 1.5em; height: 1.5em; object-fit: contain; }
        .ucd-cmdk-icon svg { width: 1.25em; height: 1.25em; }
        .ucd-cmdk-icon i { color: var(--ucd-cmdk-muted); font-size: 1.05em; }
        .ucd-cmdk-text { display: flex; align-items: baseline; gap: .5em; min-width: 0; overflow: hidden; }
        .ucd-cmdk-label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; }
        .ucd-cmdk-alt { white-space: nowrap; color: var(--ucd-cmdk-muted); flex: 0 0 auto; }
        .ucd-cmdk-hint { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--ucd-cmdk-muted); font-size: .88em; flex: 0 1 auto; min-width: 3em; }
        .ucd-cmdk mark { color: inherit; background: color-mix(in srgb, currentColor 13%, transparent); font-weight: 700; border-radius: 2px; padding: 0; }
        .ucd-cmdk-enter { color: var(--ucd-cmdk-muted); visibility: hidden; }
        .ucd-cmdk-item[aria-selected="true"] .ucd-cmdk-enter { visibility: visible; }
        .ucd-cmdk-empty { padding: 1.4em 1em; text-align: center; color: var(--ucd-cmdk-muted); }
        .ucd-cmdk-foot { display: flex; flex-wrap: wrap; align-items: center; gap: .3em 1.2em; padding: .5em .9em; border-top: 1px solid var(--ucd-cmdk-line); font-size: .8em; color: var(--ucd-cmdk-muted); }
        .ucd-cmdk kbd, .ucd-cmdk-widget kbd {
            font: inherit; font-size: .92em; line-height: 1.3; padding: 0 .38em; margin: 0 .1em; border-radius: 4px;
            border: 1px solid color-mix(in srgb, currentColor 25%, transparent);
            background: color-mix(in srgb, currentColor 6%, transparent); color: inherit; box-shadow: none;
        }
        .ucd-cmdk-head kbd { color: var(--ucd-cmdk-muted); }
        .ucd-cmdk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
        .ucd-cmdk-widget a { display: inline-flex; align-items: center; gap: .35em; white-space: nowrap; cursor: pointer; }
        .ucd-cmdk-widget kbd { font-size: .8em; }
    `);

    // ── Estado ──────────────────────────────────────────────────────────────
    let dialog = null;
    let input = null;
    let list = null;
    let live = null;
    let commands = [];
    let recent = [];
    let visible = [];
    let active = 0;
    let loadToken = 0;
    let pointer = null;

    function groupTitle(id) {
        const group = Commands.GROUPS.find(g => g.id === id);
        return group ? group[lang] || group.es : id;
    }

    function label(command, language = lang) {
        return (command.labels && (command.labels[language] || command.labels.es || command.labels.en)) || '';
    }

    function hintText(command) {
        const hint = command.hint;
        if (!hint) return '';
        return typeof hint === 'object' ? hint[lang] || hint.es || hint.en || '' : String(hint);
    }

    // ── Recientes (storage.local, pocos y chicos) ───────────────────────────
    async function loadRecent() {
        const stored = await Utils.Storage.local.get(Commands.RECENT_KEY);
        return Array.isArray(stored) ? stored.filter(entry => entry && entry.id).slice(0, RECENT_MAX) : [];
    }

    function plainHint(hint) {
        if (!hint) return undefined;
        if (typeof hint === 'object') return { es: String(hint.es || ''), en: String(hint.en || '') };
        return String(hint);
    }

    async function remember(command) {
        if (command.noRecent) return;
        const entry = { id: command.id, labels: { es: command.labels.es, en: command.labels.en } };
        // Los enlaces se guardan completos para mostrarlos en otras páginas; las acciones, solo el id
        if (command.href && !command.run) {
            entry.href = command.href;
            const hint = plainHint(command.hint);
            if (hint) entry.hint = hint;
            if (command.icon && typeof command.icon === 'object') entry.icon = command.icon;
        }
        const current = await loadRecent();
        if (current[0] && current[0].id === entry.id && JSON.stringify(current[0]) === JSON.stringify(entry)) return;
        const next = [entry].concat(current.filter(item => item.id !== entry.id)).slice(0, RECENT_MAX);
        await Utils.Storage.local.set(Commands.RECENT_KEY, next);
    }

    // Recientes que se pueden mostrar aquí: el comando de esta página si existe; si no, el enlace guardado
    function recentCommands() {
        return recent.map(entry => {
            const current = commands.find(command => command.id === entry.id);
            if (current) return current;
            if (!entry.href || !entry.labels) return null;
            return { id: entry.id, labels: entry.labels, hint: entry.hint, href: entry.href, icon: entry.icon, group: 'recent', fromRecent: true };
        }).filter(Boolean);
    }

    function recentBoost(command) {
        const index = recent.findIndex(entry => entry.id === command.id);
        return index < 0 ? 0 : RECENT_MAX - index;
    }

    // ── Resultados ──────────────────────────────────────────────────────────
    function searchCommand(query) {
        return {
            id: 'ucursos:search', labels: { es: STRINGS.es.search(query), en: STRINGS.en.search(query) },
            group: 'search', icon: { fa: 'fa-regular fa-magnifying-glass' }, noRecent: true,
            run: ({ newTab }) => nativeSearch(query, newTab)
        };
    }

    // Lista agrupada: [{ group, items: [{ command, alt }] }]
    function compute(query) {
        if (!query) {
            const recentItems = recentCommands().slice(0, RECENT_SHOWN);
            const shown = new Set(recentItems.map(command => command.id));
            const sections = recentItems.length ? [{ group: 'recent', items: recentItems.map(command => ({ command })) }] : [];
            Commands.GROUPS.forEach(group => {
                // Por prioridad (sort es estable): la página actual queda al final de su grupo
                const items = commands.filter(c => c.group === group.id && !c.hidden && !shown.has(c.id))
                    .sort((a, b) => (Number(b.priority) || 0) - (Number(a.priority) || 0))
                    .map(command => ({ command }));
                if (items.length) sections.push({ group: group.id, items });
            });
            return sections;
        }
        const ids = new Set(commands.map(command => command.id));
        const pool = commands.concat(recentCommands().filter(command => command.fromRecent && !ids.has(command.id)));
        const ranked = Match.rank(query, pool, { lang, boost: recentBoost });
        // Los grupos se ordenan por su mejor resultado, así el primero de la lista es el mejor
        const sections = [];
        const byGroup = new Map();
        let total = 0;
        ranked.forEach(({ command, alt }) => {
            if (total >= MAX_RESULTS) return;
            let section = byGroup.get(command.group);
            if (!section) {
                section = { group: command.group, items: [] };
                byGroup.set(command.group, section);
                sections.push(section);
            }
            if (section.items.length >= PER_GROUP) return;
            section.items.push({ command, alt });
            total++;
        });
        sections.push({ group: 'search', items: [{ command: searchCommand(query) }] });
        return sections;
    }

    function iconNode(icon) {
        const box = el('span', { className: 'ucd-cmdk-icon', 'aria-hidden': 'true' });
        const spec = icon && typeof icon === 'object' ? icon : { fa: 'fa-regular fa-arrow-right' };
        if (spec.src || spec.service) {
            const src = spec.src || `${window.UcursedntCatalog.SERVICE_ICON_URL}${spec.service}.svg`;
            box.append(el('img', { src, alt: '', loading: 'lazy' }));
        } else if (spec.image && browser.runtime) {
            box.append(el('img', { src: browser.runtime.getURL(spec.image), alt: '' }));
        } else if (spec.svg) {
            // Solo SVG constantes del catálogo (icon() cae en "info" si el nombre no existe)
            Utils.DOM.setTrustedHTML(box, window.UcursedntCatalog.icon(String(spec.svg)));
        } else {
            box.append(el('i', { className: String(spec.fa || 'fa-regular fa-arrow-right') }));
        }
        return box;
    }

    // Texto con las coincidencias en <mark> (nodos, nunca HTML). options: las de la búsqueda en
    // ese campo (Match.HINT_OPTIONS para el hint), para no marcar letras sueltas que no contaron
    function highlighted(text, query, options) {
        const parts = [];
        let position = 0;
        (query ? Match.highlight(query, text, options) : []).forEach(([start, end]) => {
            if (start > position) parts.push(text.slice(position, start));
            parts.push(el('mark', {}, text.slice(start, end)));
            position = end;
        });
        if (position < text.length) parts.push(text.slice(position));
        return parts;
    }

    function optionNode(item, index, query) {
        const { command, alt } = item;
        const text = label(command);
        const hint = hintText(command);
        const content = [
            iconNode(command.icon),
            el('span', { className: 'ucd-cmdk-text' },
                el('span', { className: 'ucd-cmdk-label' }, highlighted(text, query)),
                alt ? el('span', { className: 'ucd-cmdk-alt' }, '· ', highlighted(label(command, other), query)) : null,
                hint ? el('span', { className: 'ucd-cmdk-hint' }, highlighted(hint, query, Match.HINT_OPTIONS)) : null),
            el('i', { className: 'ucd-cmdk-enter fa-regular fa-arrow-turn-down-left', 'aria-hidden': 'true' })
        ];
        const isLink = command.href && !command.run;
        const node = el(isLink ? 'a' : 'div', {
            id: `ucd-cmdk-opt-${index}`, className: 'ucd-cmdk-item', role: 'option', tabindex: '-1',
            'aria-selected': 'false', href: isLink ? command.href : null,
            'aria-label': [text, alt ? label(command, other) : '', hint].filter(Boolean).join(', ')
        }, content);
        node.dataset.index = String(index);
        return node;
    }

    function render() {
        const query = input.value.trim();
        const sections = compute(query);
        visible = [];
        const nodes = [];
        sections.forEach(section => {
            const headingId = `ucd-cmdk-group-${section.group}`;
            const group = el('div', { role: 'group', 'aria-labelledby': headingId },
                el('div', { id: headingId, className: 'ucd-cmdk-group', role: 'presentation' }, groupTitle(section.group)));
            section.items.forEach(item => {
                group.append(optionNode(item, visible.length, query));
                visible.push(item.command);
            });
            nodes.push(group);
        });
        const matches = visible.filter(command => command.group !== 'search').length;
        if (query && !matches) nodes.unshift(el('div', { className: 'ucd-cmdk-empty' }, T.empty));
        list.replaceChildren(...nodes);
        live.textContent = T.count(matches);
        setActive(0);
    }

    function setActive(index, { scroll = true } = {}) {
        if (!visible.length) {
            active = 0;
            input.removeAttribute('aria-activedescendant');
            return;
        }
        active = (index + visible.length) % visible.length;
        list.querySelectorAll('[role="option"][aria-selected="true"]').forEach(node => node.setAttribute('aria-selected', 'false'));
        const node = list.querySelector(`#ucd-cmdk-opt-${active}`);
        if (!node) return;
        node.setAttribute('aria-selected', 'true');
        input.setAttribute('aria-activedescendant', node.id);
        if (scroll) node.scrollIntoView({ block: 'nearest' });
    }

    // ── Ejecutar ────────────────────────────────────────────────────────────
    function nativeSearch(query, newTab) {
        const form = document.querySelector('#widget_buscador form');
        const field = form && form.querySelector('input[name="q"]');
        if (form && field && !newTab && typeof form.requestSubmit === 'function') {
            // Igual que buscar a mano (cuenta para el logro "Detective")
            field.value = query;
            form.requestSubmit();
            return;
        }
        const url = new URL((form && form.action) || 'https://www.u-cursos.cl/m/buscador/');
        url.searchParams.set('q', query);
        if (newTab) window.open(url.href, '_blank', 'noopener');
        else location.assign(url.href);
    }

    async function execute(command, { newTab = false } = {}) {
        if (!command) return;
        const query = input.value.trim();
        close();
        try {
            // Guardar antes de navegar: si no, la escritura se puede perder
            await Promise.all([
                remember(command),
                command.flag ? Utils.Flags.setOnce(command.flag) : null,
                Utils.Flags.setOnce('commandPaletteFirstUse')
            ]);
        } catch (error) {
            Utils.debug('commandPalette: no se pudo guardar', error);
        }
        if (typeof command.run === 'function') {
            try {
                await command.run({ newTab, lang, query, document, page: Utils.Ucursos.parseUrl() });
            } catch (error) {
                console.error(`U-Cursedn't: falló el comando "${command.id}"`, error);
            }
            return;
        }
        if (!command.href) return;
        if (newTab || command.newTab) window.open(command.href, '_blank', 'noopener');
        else location.assign(command.href);
    }

    // ── Diálogo ─────────────────────────────────────────────────────────────
    function buildDialog() {
        input = el('input', {
            type: 'text', className: 'ucd-cmdk-input', role: 'combobox', autocomplete: 'off', spellcheck: 'false',
            'aria-expanded': 'true', 'aria-controls': 'ucd-cmdk-list', 'aria-autocomplete': 'list',
            'aria-label': T.title, placeholder: T.placeholder, lang
        });
        list = el('div', { id: 'ucd-cmdk-list', className: 'ucd-cmdk-list', role: 'listbox', 'aria-label': T.results });
        live = el('div', { className: 'ucd-cmdk-sr', role: 'status', 'aria-live': 'polite' });
        const key = (...keys) => keys.map(k => el('kbd', {}, k));
        dialog = el('dialog', { className: 'ucd-cmdk', 'aria-label': T.title, lang },
            el('div', { className: 'ucd-cmdk-head' },
                el('i', { className: 'fa-regular fa-magnifying-glass', 'aria-hidden': 'true' }), input, key('Esc')),
            list,
            el('div', { className: 'ucd-cmdk-foot', 'aria-hidden': 'true' },
                el('span', {}, key('↑', '↓'), ` ${T.navigate}`),
                el('span', {}, key('↵'), ` ${T.open}`),
                el('span', {}, key(MOD, '↵'), ` ${T.newTab}`),
                el('span', {}, key('Esc'), ` ${T.close}`)),
            live);

        input.addEventListener('input', render);
        input.addEventListener('keydown', onInputKeydown);

        list.addEventListener('mousemove', event => {
            // Chromium manda mousemove "falsos" cuando la lista cambia bajo un cursor quieto: solo
            // cuenta si el puntero de verdad se movió (si no, abrir la paleta elegiría lo que está debajo)
            const moved = pointer && (pointer.x !== event.clientX || pointer.y !== event.clientY);
            pointer = { x: event.clientX, y: event.clientY };
            if (!moved) return;
            const node = event.target.closest('[role="option"]');
            if (node && Number(node.dataset.index) !== active) setActive(Number(node.dataset.index), { scroll: false });
        });
        list.addEventListener('mousedown', event => {
            // El foco se queda en el campo de búsqueda
            if (event.target.closest('[role="option"]')) event.preventDefault();
        });
        list.addEventListener('click', event => {
            const node = event.target.closest('[role="option"]');
            if (!node) return;
            const command = visible[Number(node.dataset.index)];
            const modified = event.ctrlKey || event.metaKey || event.shiftKey;
            if (node.tagName === 'A' && modified) {
                // El navegador abre el enlace en otra pestaña; solo se recuerda
                remember(command);
                return;
            }
            event.preventDefault();
            execute(command, { newTab: modified });
        });
        list.addEventListener('auxclick', event => {
            const node = event.button === 1 && event.target.closest('[role="option"]');
            if (!node) return;
            const command = visible[Number(node.dataset.index)];
            if (node.tagName === 'A') {
                remember(command);
            } else {
                event.preventDefault();
                execute(command, { newTab: true });
            }
        });

        // Clic en el fondo (fuera del contenido) cierra
        dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
        dialog.addEventListener('close', () => { loadToken++; });
        document.body.appendChild(dialog);
    }

    function onInputKeydown(event) {
        if (event.isComposing) return;
        const ctrlOnly = event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
        const key = event.key;
        let handled = true;
        if (key === 'ArrowDown' || (ctrlOnly && key.toLowerCase() === 'n')) setActive(active + 1);
        else if (key === 'ArrowUp' || (ctrlOnly && key.toLowerCase() === 'p')) setActive(active - 1);
        else if (key === 'PageDown') setActive(Math.min(active + 5, visible.length - 1));
        else if (key === 'PageUp') setActive(Math.max(active - 5, 0));
        else if (key === 'Home' && !event.shiftKey) setActive(0);
        else if (key === 'End' && !event.shiftKey) setActive(visible.length - 1);
        else if (key === 'Enter') execute(visible[active], { newTab: event.ctrlKey || event.metaKey || event.shiftKey });
        else handled = false;
        if (handled) event.preventDefault();
    }

    async function open() {
        if (!dialog) buildDialog();
        if (dialog.open) return;
        input.value = '';
        pointer = null;
        list.replaceChildren();
        dialog.showModal();
        input.focus();
        // Para el paso del recorrido guiado (onboarding.js)
        dialog.dispatchEvent(new CustomEvent('ucd:palette-open', { bubbles: true }));
        const token = ++loadToken;
        const ctx = { lang, page: Utils.Ucursos.parseUrl(), document, location };
        const [collected, stored] = await Promise.all([Commands.collect(ctx), loadRecent()]);
        if (token !== loadToken || !dialog.open) return;
        commands = collected;
        recent = stored;
        render();
    }

    function close() {
        if (dialog && dialog.open) dialog.close();
    }

    function toggle() {
        if (dialog && dialog.open) close();
        else open();
    }

    // Ctrl+K dentro de un editor enriquecido es "insertar enlace": no se intercepta
    function inRichEditor(event) {
        const target = (event.composedPath && event.composedPath()[0]) || event.target;
        if (!target || target.nodeType !== 1) return false;
        return target.isContentEditable || !!target.closest('[contenteditable]:not([contenteditable="false"])');
    }

    function isShortcut(event) {
        if (event.isComposing || event.altKey || event.shiftKey) return false;
        if (event.ctrlKey === event.metaKey) return false;   // ninguno, o los dos
        const key = String(event.key || '').toLowerCase();
        // Con teclados no latinos, event.key no es "k": se usa la tecla física
        return key === 'k' || (!/^[a-z]$/.test(key) && event.code === 'KeyK');
    }

    window.addEventListener('keydown', event => {
        if (!isShortcut(event) || inRichEditor(event)) return;
        event.preventDefault();
        event.stopPropagation();
        toggle();
    }, true);

    // Botón junto al buscador de la barra superior, para abrirla con el mouse
    function addTrigger() {
        const widget = document.querySelector('#widget_buscador');
        if (!widget || document.getElementById('ucd-cmdk-widget')) return;
        const link = el('a', {
            href: '#', role: 'button', title: `${T.title} (${SHORTCUT})`, 'aria-haspopup': 'dialog',
            'aria-keyshortcuts': IS_MAC ? 'Meta+K' : 'Control+K'
        }, el('i', { className: 'fa-regular fa-bolt', 'aria-hidden': 'true' }), el('kbd', {}, SHORTCUT));
        link.addEventListener('click', event => {
            event.preventDefault();
            open();
        });
        widget.after(el('li', { id: 'ucd-cmdk-widget', className: 'ucd-cmdk-widget' }, link));
    }

    window.UcursedntPalette = { open, close, toggle };

    // Módulos de este curso, para que los atajos desde otras páginas no lleven a módulos que no tiene
    Commands.rememberCourseModules(document).catch(error => Utils.debug('commandPalette: courseModules', error));

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addTrigger);
    else addTrigger();
})();
