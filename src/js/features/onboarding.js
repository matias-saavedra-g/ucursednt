// onboarding.js - Bienvenida, novedades y recorrido guiado de U-Cursedn't.
// Reemplaza al antiguo firstTime.js y a los avisos de la "Guía de usuario".
//
// - Primera vez: un diálogo de bienvenida ofrece el recorrido guiado (o saltarlo).
// - Recorrido: un panel flotante con tareas cortas, casi todas en el foro de un curso.
//   Cada tarea se marca sola al hacer la acción; se puede saltar un paso o salir en cualquier momento.
// - Actualización: si ya se vio la bienvenida, al cambiar de versión se muestran las novedades,
//   leídas desde changelog.html (una sola fuente de verdad para el historial).
//
// La interfaz usa componentes nativos de U-Cursos (h2, .boton, div.info, div.pill, div.porcentaje,
// iconos Font Awesome del sitio) y solo define layout; los colores vienen del tema activo.

(function() {
    'use strict';

    if (window.UcursedntOnboarding) return;

    const Utils = window.UcursedntUtils;
    const STORAGE_KEY = 'onboarding';
    const VERSION = browser.runtime.getManifest().version;
    const FALLBACK_FORUM = 'https://www.u-cursos.cl/uchile/4/foro_institucion/';

    // ── 1. Tareas del recorrido ─────────────────────────────────────────────
    // check(): se cumple solo con estar en la página. on/selector: se cumple al hacer la acción.
    // target: elemento a resaltar. feature: se omite si la función está desactivada.
    const TASKS = [
        {
            id: 'forum',
            title: 'Entra al foro de un curso',
            hint: 'Las funciones de la extensión aparecen sobre los hilos y en cada post.',
            link: state => ({ href: state.forumUrl || FALLBACK_FORUM, label: 'Ir al foro' }),
            check: () => Utils.Ucursos.isForumPage() && !!document.querySelector('div[id^="raiz_"]')
        },
        {
            id: 'forumAI',
            feature: 'forumInteraction',
            title: 'Copia un post con «Funciones IA»',
            hint: 'Abre un hilo y, en el menú «Funciones IA» de un post, elige «Copiar post». Desde ahí también puedes enviarlo a Claude, ChatGPT, Gemini, Perplexity o Google (Modo IA).',
            forum: true,
            target: 'select.ucd-forum-ai',
            on: 'change',
            selector: 'select.ucd-forum-ai'
        },
        {
            id: 'muchoTexto',
            feature: 'muchoTexto',
            title: 'Expande un post largo',
            hint: 'Los posts muy largos se recortan tras «Es Mucho Texto». Haz clic para leerlo completo.',
            missing: 'No hay posts largos en esta página. Prueba en otra página del foro o salta este paso.',
            forum: true,
            target: '.show-more-button',
            on: 'click',
            selector: '.show-more-button'
        },
        {
            id: 'forumDownload',
            feature: 'forumDownload',
            title: 'Abre «Descargar Foro»',
            hint: 'Descarga los hilos en TXT, JSON o CSV eligiendo el rango de páginas. Basta con abrir el panel.',
            forum: true,
            target: '.fdt-trigger',
            on: 'click',
            selector: '.fdt-trigger'
        },
        {
            id: 'askAI',
            feature: 'aiChatPopup',
            title: 'Pregúntale a UCursitos',
            hint: 'El botón de la esquina abre tu pregunta en un asistente de IA, con el texto de la página como contexto si quieres.',
            target: '.ucd-ask-mascot',
            on: 'click',
            selector: '.ucd-ask-mascot'
        },
        {
            id: 'commandPalette',
            feature: 'commandPalette',
            title: 'Abre la paleta de comandos',
            hint: 'Pulsa Ctrl+K (⌘K en Mac) o el botón del rayo junto al buscador y escribe: llegas a cualquier módulo, curso o función, como «copiar notas» o «logros», en español o en inglés.',
            target: '#ucd-cmdk-widget a',
            on: 'ucd:palette-open',
            selector: 'dialog.ucd-cmdk'
        },
        {
            id: 'settings',
            title: 'Revisa la configuración',
            hint: 'Aquí están todas las funciones: actívalas o desactívalas y elige tu asistente de IA.',
            link: () => ({ href: 'https://www.u-cursos.cl/ucursednt/', label: 'Abrir configuración' }),
            check: () => location.pathname.startsWith('/ucursednt')
        }
    ];

    // ── 2. Estado ───────────────────────────────────────────────────────────
    // { seenVersion, tour: 'new'|'active'|'done'|'skipped', tasks: {id: 'done'|'skipped'}, forumUrl, collapsed }
    async function loadState() {
        const stored = await Utils.Storage.get(STORAGE_KEY);
        if (stored && typeof stored === 'object') return Object.assign({ tasks: {} }, stored);
        // Quien ya usaba la extensión antes de este recorrido no lo ve como "nuevo"
        const legacy = await Utils.Storage.get('firstVisit') || await Utils.Storage.get('settings');
        return { seenVersion: null, tour: legacy ? 'skipped' : 'new', tasks: {} };
    }

    async function saveState(patch) {
        const next = Object.assign(await loadState(), patch);
        await Utils.Storage.set(STORAGE_KEY, next);
        return next;
    }

    async function enabledTasks() {
        const features = await Utils.Settings.ready();
        return TASKS.filter(task => !task.feature || Utils.Settings.isEnabledIn(features, task.feature));
    }

    const compareVersions = Utils.Version.compare;

    // Foro del curso más reciente del menú (cualquier facultad); si no hay cursos, el de una comunidad
    function findForumUrl() {
        const course = /^https:\/\/www\.u-cursos\.cl\/[^/]+\/(\d{4})\/(\d+)\/[^/]+\/[^/]+\/$/;
        const candidates = Array.from(document.querySelectorAll('#navigation-wrapper a[href], #modulos a[href]'))
            .map(a => ({ href: a.href, match: a.href.match(course) }))
            .filter(c => c.match)
            .map(c => ({ href: c.href, rank: c.match[2] === '0' ? 0 : Number(c.match[1]) * 10 + Number(c.match[2]) }))
            .sort((x, y) => y.rank - x.rank);
        return candidates.length ? `${candidates[0].href}foro/` : null;
    }

    // ── 3. Changelog (desde changelog.html) ─────────────────────────────────
    let changelogCache = null;

    async function loadChangelog() {
        if (changelogCache) return changelogCache;
        const response = await fetch(browser.runtime.getURL('changelog.html'));
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        const text = (root, selector) => ((root.querySelector(selector) || {}).textContent || '').trim();

        changelogCache = Array.from(doc.querySelectorAll('.changelog-section')).map(section => ({
            version: text(section, '.version-number').replace(/[^\d.]/g, ''),
            date: text(section, '.version-date'),
            description: text(section, '.version-description'),
            categories: Array.from(section.querySelectorAll('.change-category')).map(category => {
                const title = category.querySelector('.category-title').cloneNode(true);
                title.querySelectorAll('.category-icon').forEach(el => el.remove());
                return {
                    title: title.textContent.trim(),
                    // Nodos del propio paquete de la extensión (strong, code, em, sub)
                    items: Array.from(category.querySelectorAll('.change-text')).map(item => item.childNodes)
                };
            })
        })).filter(entry => entry.version && compareVersions(entry.version, VERSION) <= 0);
        return changelogCache;
    }

    function changelogFragment(entries, showVersionTitles) {
        const fragment = document.createDocumentFragment();
        entries.forEach(entry => {
            if (showVersionTitles) {
                const heading = document.createElement('h3');
                heading.textContent = `Versión ${entry.version}${entry.date ? ' · ' + entry.date : ''}`;
                fragment.appendChild(heading);
            }
            if (entry.description) {
                const description = document.createElement('p');
                description.textContent = entry.description;
                fragment.appendChild(description);
            }
            entry.categories.forEach(category => {
                const heading = document.createElement('h4');
                heading.textContent = category.title;
                const list = document.createElement('ul');
                category.items.forEach(nodes => {
                    const li = document.createElement('li');
                    nodes.forEach(node => li.appendChild(document.importNode(node, true)));
                    list.appendChild(li);
                });
                fragment.append(heading, list);
            });
        });
        return fragment;
    }

    // ── 4. Estilos (solo layout; colores del tema) ──────────────────────────
    function injectStyles() {
        if (document.getElementById('ucd-onboarding-styles')) return;
        const style = document.createElement('style');
        style.id = 'ucd-onboarding-styles';
        style.textContent = `
            .ucd-ob, .ucd-tour {
                --ucd-ob-line: color-mix(in srgb, currentColor 16%, transparent);
                --ucd-ob-muted: color-mix(in srgb, currentColor 65%, transparent);
                box-sizing: border-box; color: inherit; background: var(--body-bg, Canvas);
                border: 1px solid var(--ucd-ob-line); border-radius: 8px;
                box-shadow: 0 12px 32px rgba(0, 0, 0, .22);
            }
            .ucd-ob :is(button, a, summary):focus-visible, .ucd-tour :is(button, a):focus-visible {
                outline: 2px solid color-mix(in srgb, currentColor 55%, transparent); outline-offset: 2px;
            }
            .ucd-ob-x { background: none; border: 0; padding: 4px; margin: 0 0 0 auto; color: inherit; opacity: .6; cursor: pointer; line-height: 1; }
            .ucd-ob-x:hover { opacity: 1; background: none; }

            /* Diálogo de bienvenida / novedades */
            dialog.ucd-ob { width: min(36em, calc(100vw - 32px)); max-height: min(44em, calc(100vh - 32px)); padding: 0; }
            dialog.ucd-ob::backdrop { background: rgba(0, 0, 0, .45); }
            dialog.ucd-ob[open] { display: flex; flex-direction: column; }
            .ucd-ob-head { display: flex; align-items: center; gap: .8em; padding: 1.1em 1.25em .6em; }
            .ucd-ob-head img { width: 2.6em; height: 2.6em; }
            .ucd-ob-head h2 { margin: 0; }
            .ucd-ob-head small { color: var(--ucd-ob-muted); }
            .ucd-ob-body { overflow-y: auto; padding: 0 1.25em; overscroll-behavior: contain; }
            .ucd-ob-body > :first-child { margin-top: 0; }
            .ucd-ob-body h3 { margin: 1.2em 0 .3em; }
            .ucd-ob-body h4 { margin: 1em 0 .3em; font-size: 1em; }
            .ucd-ob-body ul { margin: 0; padding-left: 1.2em; }
            .ucd-ob-body li { margin: .35em 0; }
            .ucd-ob-body li > span { color: var(--ucd-ob-muted); }
            .ucd-ob-body details { border-top: 1px solid var(--ucd-ob-line); padding: .6em 0; }
            .ucd-ob-body details:last-child { border-bottom: 1px solid var(--ucd-ob-line); }
            .ucd-ob-body summary { cursor: pointer; font-weight: 600; }
            .ucd-ob-foot { display: flex; flex-wrap: wrap; align-items: center; gap: .6em 1.2em; padding: .9em 1.25em 1.1em; border-top: 1px solid var(--ucd-ob-line); margin-top: 1em; }
            .ucd-ob-foot .boton { margin: 0 0 0 auto; }

            /* Panel del recorrido */
            .ucd-tour {
                position: fixed; right: 20px; top: 100px; z-index: 100000;
                width: min(320px, calc(100vw - 40px)); max-height: calc(100vh - 180px); overflow-y: auto;
                padding: 12px 14px; font-size: 13px;
                display: flex; flex-direction: column; gap: 10px;
            }
            .ucd-tour-head { display: flex; align-items: center; gap: 8px; }
            .ucd-tour-head strong { font-size: 14px; cursor: pointer; }
            .ucd-tour-head div.pill { margin: 0; font-variant-numeric: tabular-nums; }
            .ucd-tour div.porcentaje { display: block; width: 100%; margin: 0; }
            .ucd-tour div.porcentaje div.inner > div { transition: width .4s ease-out; }
            .ucd-tour ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
            .ucd-tour li { display: grid; grid-template-columns: 1.2em minmax(0, 1fr); gap: 2px 8px; color: var(--ucd-ob-muted); }
            .ucd-tour li > i { line-height: inherit; text-align: center; }
            .ucd-tour li.is-current { color: inherit; font-weight: 600; }
            .ucd-tour li.is-done > span { text-decoration: line-through; }
            .ucd-tour li p { grid-column: 2; margin: 2px 0 0; font-weight: 400; }
            .ucd-tour li p + p { color: var(--ucd-ob-muted); }
            .ucd-tour-foot { display: flex; gap: 14px; font-size: 12px; }
            .ucd-tour-foot a:last-child { margin-left: auto; }
            .ucd-tour.is-collapsed > :not(.ucd-tour-head) { display: none; }
            /* Al lado contrario del elemento resaltado, para no taparlo */
            .ucd-tour.is-left { right: auto; left: 20px; top: auto; bottom: 20px; }

            .ucd-tour-target {
                outline: 2px solid color-mix(in srgb, currentColor 65%, transparent) !important;
                outline-offset: 3px;
                animation: ucd-tour-pulse 1.6s ease-in-out infinite;
            }
            @keyframes ucd-tour-pulse { 50% { outline-offset: 7px; outline-color: transparent; } }
            @media (prefers-reduced-motion: reduce) {
                .ucd-tour-target { animation: none; }
                .ucd-tour div.porcentaje div.inner > div { transition: none; }
            }
        `;
        document.head.appendChild(style);
    }

    // ── 5. Diálogo: bienvenida y novedades ──────────────────────────────────
    function openChangelogPage() {
        window.open(browser.runtime.getURL('changelog.html'), '_blank', 'noopener');
    }

    function featureOverview() {
        const Catalog = window.UcursedntCatalog;
        if (!Catalog) return null;
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        const visible = Catalog.FEATURES.filter(f => !f.hidden);
        summary.textContent = `Todas las funciones (${visible.length})`;
        details.appendChild(summary);
        Catalog.GROUPS.forEach(group => {
            const features = visible.filter(f => f.group === group.id);
            if (!features.length) return;
            const heading = document.createElement('h4');
            heading.textContent = group.title;
            const list = document.createElement('ul');
            features.forEach(feature => {
                const li = document.createElement('li');
                const name = document.createElement('strong');
                name.textContent = feature.name;
                const description = document.createElement('span');
                description.textContent = ` · ${feature.description}`;
                li.append(name, description);
                list.appendChild(li);
            });
            details.append(heading, list);
        });
        return details;
    }

    // mode: 'welcome' (primera vez) o 'update' (novedades desde seenVersion)
    async function showDialog(mode, state) {
        if (document.querySelector('dialog.ucd-ob')) return;
        injectStyles();

        let changelog = [];
        try { changelog = await loadChangelog(); } catch (error) { console.warn('Changelog unavailable:', error); }
        const latest = changelog[0];
        const unseen = state.seenVersion
            ? changelog.filter(entry => compareVersions(entry.version, state.seenVersion) > 0).slice(0, 3)
            : changelog.slice(0, 1);
        if (mode === 'update' && !unseen.length) {
            await saveState({ seenVersion: VERSION });
            return;
        }

        const dialog = document.createElement('dialog');
        dialog.className = 'ucd-ob';
        dialog.setAttribute('aria-labelledby', 'ucd-ob-title');
        Utils.DOM.setTrustedHTML(dialog, `
            <div class="ucd-ob-head">
                <img src="${browser.runtime.getURL('icons/icon48.png')}" alt="">
                <div>
                    <h2 id="ucd-ob-title"></h2>
                    <small></small>
                </div>
                <button type="button" class="ucd-ob-x" data-action="close" aria-label="Cerrar"><i class="fa-regular fa-xmark"></i></button>
            </div>
            <div class="ucd-ob-body"></div>
            <div class="ucd-ob-foot"></div>
        `);
        const title = dialog.querySelector('h2');
        const subtitle = dialog.querySelector('small');
        const body = dialog.querySelector('.ucd-ob-body');
        const foot = dialog.querySelector('.ucd-ob-foot');
        subtitle.textContent = `Versión ${VERSION}${latest && latest.version === VERSION && latest.date ? ' · ' + latest.date : ''}`;

        const link = (action, label) => {
            const a = document.createElement('a');
            a.href = '#';
            a.dataset.action = action;
            a.textContent = label;
            return a;
        };
        const button = (action, label) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'boton';
            b.dataset.action = action;
            b.textContent = label;
            return b;
        };

        if (mode === 'welcome') {
            title.textContent = '¡Bienvenido a U-Cursedn\'t!';
            const tasks = await enabledTasks();
            const lead = document.createElement('p');
            lead.textContent = 'U-Cursedn\'t agrega funciones a U-Cursos: copiar notas a una planilla, ponderarlas, descargar foros, preguntarle a la IA, logros y más.';
            const info = document.createElement('div');
            info.className = 'info';
            info.textContent = `Te proponemos un recorrido de ${tasks.length} pasos cortos, casi todos en el foro de uno de tus cursos. Cada paso se marca solo al hacerlo, y puedes saltarlo o salir cuando quieras.`;
            body.append(lead, info);
            const overview = featureOverview();
            if (overview) body.appendChild(overview);
            if (latest) {
                const news = document.createElement('details');
                const summary = document.createElement('summary');
                summary.textContent = `Novedades de la versión ${latest.version}`;
                news.append(summary, changelogFragment([latest], false));
                body.appendChild(news);
            }
            foot.append(link('skip', 'Saltar'), link('changelog', 'Historial de versiones'), button('start', 'Empezar recorrido'));
        } else {
            title.textContent = 'U-Cursedn\'t se actualizó';
            body.appendChild(changelogFragment(unseen, unseen.length > 1));
            if (state.tour !== 'done') foot.appendChild(link('start', 'Hacer el recorrido guiado'));
            foot.append(link('changelog', 'Historial completo'), button('close', 'Entendido'));
        }

        let starting = false;
        dialog.addEventListener('click', async event => {
            const target = event.target.closest('[data-action]');
            if (!target) return;
            event.preventDefault();
            const action = target.dataset.action;
            if (action === 'changelog') return openChangelogPage();
            if (action === 'start') starting = true;
            dialog.close();
        });
        // Esc, la X, "Saltar" y "Entendido" terminan aquí
        dialog.addEventListener('close', async () => {
            dialog.remove();
            if (starting) return startTour();
            const patch = { seenVersion: VERSION };
            if (state.tour === 'new') patch.tour = 'skipped';
            await saveState(patch);
            if (mode === 'welcome') {
                Utils.UI.toast({ title: 'Recorrido omitido', message: 'Puedes hacerlo cuando quieras desde la configuración de U-Cursedn\'t o el botón de la extensión.' });
            }
        });

        document.body.appendChild(dialog);
        dialog.showModal();
        foot.querySelector('.boton').focus();
    }

    // ── 6. Panel del recorrido ──────────────────────────────────────────────
    let panel = null;
    let highlighted = null;
    let currentTask = null;
    let scrolledTo = null;
    let retryTimers = [];
    let waitedFor = null;   // tarea cuyo elemento ya se esperó sin éxito en esta página
    let renderQueue = Promise.resolve();
    // Si el paso actual no se puede hacer en esta página (pasos del foro fuera de un foro), el panel
    // empieza colapsado para no tapar el contenido (notas, integrantes...). Abrirlo o cerrarlo en
    // esa situación vale solo para esta página; la preferencia guardada (state.collapsed) no cambia.
    let pageCollapse = null;   // null | true | false

    function autoCollapses(task) {
        return !!(task && task.forum && !Utils.Ucursos.isForumPage());
    }

    function isCollapsed(state) {
        if (pageCollapse !== null && autoCollapses(currentTask)) return pageCollapse;
        return !!state.collapsed || autoCollapses(currentTask);
    }

    function clearHighlight() {
        if (highlighted) highlighted.classList.remove('ucd-tour-target');
        highlighted = null;
    }

    function highlight(task) {
        clearHighlight();
        if (panel) panel.classList.remove('is-left');
        if (!task || !task.target) return;
        // Primer elemento visible (en el listado del foro los posts están colapsados)
        const element = Array.from(document.querySelectorAll(task.target)).find(el => el.getClientRects().length);
        if (!element) return;
        element.classList.add('ucd-tour-target');
        highlighted = element;
        if (scrolledTo !== task.id) {
            scrolledTo = task.id;
            element.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
        placePanel(element);
        setTimeout(() => placePanel(element), 600);   // tras el scroll suave
    }

    // El panel va arriba a la derecha; si ahí tapa el elemento resaltado, pasa abajo a la izquierda
    function placePanel(element) {
        if (!panel || highlighted !== element) return;
        panel.classList.remove('is-left');
        const a = panel.getBoundingClientRect();
        const b = element.getBoundingClientRect();
        const overlaps = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        panel.classList.toggle('is-left', overlaps);
    }

    async function startTour() {
        const forumUrl = findForumUrl();
        await saveState({ tour: 'active', tasks: {}, collapsed: false, seenVersion: VERSION, ...(forumUrl ? { forumUrl } : {}) });
        await renderTour();
    }

    async function exitTour() {
        removePanel();
        await saveState({ tour: 'skipped' });
        Utils.UI.toast({ title: 'Saliste del recorrido', message: 'Puedes retomarlo desde la configuración de U-Cursedn\'t o el botón de la extensión.' });
    }

    async function finishTour() {
        removePanel();
        await saveState({ tour: 'done' });
        await Utils.Achievements.unlock('onboardingCompleted');
        Utils.UI.toast({ eyebrow: 'Recorrido completado', title: '¡Listo! Ya conoces lo principal', message: 'En la configuración de U-Cursedn\'t están todas las funciones.' });
    }

    function removePanel() {
        retryTimers.forEach(clearTimeout);
        clearHighlight();
        if (panel) panel.remove();
        panel = null;
        currentTask = null;
    }

    async function markTask(id, status) {
        const state = await loadState();
        if (state.tour !== 'active' || state.tasks[id]) return;
        state.tasks[id] = status;
        await Utils.Storage.set(STORAGE_KEY, state);
        await renderTour();
    }

    // Serializado: los cambios de almacenamiento y las acciones pueden pedir renders seguidos
    function renderTour() {
        renderQueue = renderQueue.then(doRenderTour).catch(error => console.error('Onboarding render failed:', error));
        return renderQueue;
    }

    async function doRenderTour() {
        const state = await loadState();
        if (state.tour !== 'active') return removePanel();

        // Tareas que se cumplen solo con estar en la página
        const tasks = await enabledTasks();
        let changed = false;
        tasks.forEach(task => {
            if (!state.tasks[task.id] && task.check && task.check()) {
                state.tasks[task.id] = 'done';
                changed = true;
            }
        });
        if (!state.forumUrl || state.forumUrl === FALLBACK_FORUM) {
            const forumUrl = findForumUrl();
            if (forumUrl) { state.forumUrl = forumUrl; changed = true; }
        }
        if (changed) await Utils.Storage.set(STORAGE_KEY, state);

        const current = tasks.find(task => !state.tasks[task.id]);
        if (!current) return finishTour();

        injectStyles();
        if (!panel) {
            panel = document.createElement('aside');
            panel.className = 'ucd-tour';
            panel.setAttribute('aria-label', 'Recorrido de U-Cursedn\'t');
            panel.addEventListener('click', onPanelClick);
            document.body.appendChild(panel);
        }
        currentTask = current;
        const collapsed = isCollapsed(state);
        panel.classList.toggle('is-collapsed', collapsed);

        const doneCount = tasks.filter(task => state.tasks[task.id]).length;
        const percent = Math.round(doneCount / tasks.length * 100);
        const onForum = Utils.Ucursos.isForumPage();
        const escape = Utils.DOM.escapeHTML;

        const items = tasks.map(task => {
            const status = state.tasks[task.id];
            const isCurrent = task === current;
            const iconName = status === 'done' ? 'circle-check' : status === 'skipped' ? 'circle-minus' : isCurrent ? 'circle-dot' : 'circle';
            let extra = '';
            if (isCurrent) {
                extra += `<p>${escape(task.hint)}</p>`;
                const needsForum = task.forum && !onForum;
                const linkInfo = task.link ? task.link(state) : needsForum ? { href: state.forumUrl || FALLBACK_FORUM, label: 'Ir al foro' } : null;
                if (linkInfo && !(task.check && task.check())) {
                    extra += `<p><a href="${escape(linkInfo.href)}">${escape(linkInfo.label)} <i class="fa-regular fa-arrow-right"></i></a></p>`;
                } else if (task.target && waitedFor === task.id && !document.querySelector(task.target)) {
                    extra += `<p>${escape(task.missing || 'No encontramos esta función en esta página. Prueba en otro foro o salta este paso.')}</p>`;
                }
            }
            return `<li class="${isCurrent ? 'is-current' : ''} ${status ? 'is-' + status : ''}">
                <i class="fa-regular fa-${iconName}" aria-hidden="true"></i><span>${escape(task.title)}</span>${extra}
            </li>`;
        }).join('');

        Utils.DOM.setTrustedHTML(panel, `
            <div class="ucd-tour-head">
                <strong data-action="collapse" title="${collapsed ? 'Mostrar' : 'Ocultar'} pasos">Recorrido</strong>
                <div class="pill">${doneCount} de ${tasks.length}</div>
                <button type="button" class="ucd-ob-x" data-action="collapse" aria-expanded="${!collapsed}" aria-label="${collapsed ? 'Mostrar' : 'Ocultar'} pasos">
                    <i class="fa-regular fa-chevron-${collapsed ? 'up' : 'down'}"></i>
                </button>
            </div>
            <div class="porcentaje" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="Progreso del recorrido">
                <div class="inner"><div class="ok" style="width: ${percent}%"></div></div>
            </div>
            <ol>${items}</ol>
            <div class="ucd-tour-foot">
                <a href="#" data-action="skip-task">Saltar este paso</a>
                <a href="#" data-action="exit">Salir del recorrido</a>
            </div>
        `);
        panel.dataset.current = current.id;
        currentTask = current;

        // Los elementos de otras funciones pueden aparecer después (p. ej. Descargar Foro espera 800 ms)
        retryTimers.forEach(clearTimeout);
        highlight(current);
        if (current.target && !highlighted && waitedFor !== current.id) {
            retryTimers = [800, 2000, 4000].map((ms, i, all) => setTimeout(() => {
                if (highlighted || !panel || panel.dataset.current !== current.id) return;
                if (i === all.length - 1) waitedFor = current.id;
                renderTour();
            }, ms));
        }
    }

    async function onPanelClick(event) {
        const target = event.target.closest('[data-action]');
        if (!target) return;
        event.preventDefault();
        const action = target.dataset.action;
        if (action === 'collapse') {
            const state = await loadState();
            if (autoCollapses(currentTask)) {
                pageCollapse = !isCollapsed(state);
            } else {
                await saveState({ collapsed: !state.collapsed });
            }
            renderTour();
        } else if (action === 'skip-task') {
            markTask(panel.dataset.current, 'skipped');
        } else if (action === 'exit') {
            exitTour();
        }
    }

    // Acciones de las tareas: se escuchan en todo el documento (en cualquier orden)
    function onTaskEvent(event) {
        if (!panel || !(event.target instanceof Element)) return;
        // Un clic puede mostrar el elemento de la tarea actual (p. ej. al abrir un hilo)
        if (event.type === 'click' && !highlighted && currentTask && currentTask.target) {
            const task = currentTask;
            setTimeout(() => { if (panel && currentTask === task) highlight(task); }, 500);
        }
        TASKS.forEach(task => {
            if (task.on !== event.type || !event.target.closest(task.selector)) return;
            if (task.on === 'change' && !event.target.value) return;
            markTask(task.id, 'done');
        });
    }

    // ── 7. Inicio ───────────────────────────────────────────────────────────
    async function init() {
        // Solo con sesión iniciada y en la ventana principal (no en popups como el de calificaciones)
        if (!document.body || !document.body.classList.contains('logeado') || window.opener) return;

        document.addEventListener('click', onTaskEvent, true);
        document.addEventListener('change', onTaskEvent, true);
        document.addEventListener('ucd:palette-open', onTaskEvent, true);

        // Otra pestaña (o el popup de la extensión) puede iniciar, avanzar o cerrar el recorrido
        browser.storage.onChanged.addListener((changes, area) => {
            if (area === 'sync' && changes[STORAGE_KEY]) renderTour();
        });

        const state = await loadState();
        if (state.tour === 'active') return renderTour();
        if (state.tour === 'new') return showDialog('welcome', state);

        if (compareVersions(state.seenVersion, VERSION) < 0) {
            if (!await Utils.Settings.isEnabled('whatsNew')) {
                await saveState({ seenVersion: VERSION });
                return;
            }
            showDialog('update', state);
        }
    }

    window.UcursedntOnboarding = {
        startTour,
        showWhatsNew: async () => showDialog('update', Object.assign(await loadState(), { seenVersion: null }))
    };

    // Paleta de comandos (Ctrl+K): recorrido, novedades e historial de versiones
    if (window.UcursedntCommands && document.body && document.body.classList.contains('logeado') && !window.opener) {
        window.UcursedntCommands.register({
            id: 'onboarding',
            group: 'extension',
            commands: () => [
                {
                    id: 'onboarding:tour', priority: 0,
                    labels: { es: 'Hacer el recorrido guiado', en: 'Take the guided tour' },
                    keywords: { es: ['tutorial', 'ayuda', 'como usar', 'bienvenida', 'repetir recorrido'], en: ['tutorial', 'help', 'how to', 'onboarding', 'welcome'] },
                    icon: { svg: 'compass' }, run: () => startTour()
                },
                {
                    id: 'onboarding:whats-new', priority: -1,
                    labels: { es: 'Novedades de esta versión', en: "What's new in this version" },
                    keywords: { es: ['novedades', 'cambios', 'actualizacion', 'version'], en: ['changes', 'update', 'release notes', 'version'], any: [VERSION] },
                    icon: { svg: 'sparkles' }, run: () => window.UcursedntOnboarding.showWhatsNew()
                },
                {
                    id: 'onboarding:changelog', priority: -3, hidden: true, noRecent: true,
                    labels: { es: 'Historial de versiones', en: 'Changelog' },
                    keywords: { es: ['historial de cambios', 'versiones anteriores'], en: ['version history', 'release notes'] },
                    icon: { svg: 'map' }, run: () => openChangelogPage()
                }
            ]
        });
    }

    init();

})();
