// renameCourses.js - Permite ponerle a cada curso el nombre que prefieras (solo en tu navegador).
//
// courseMappings (storage.sync) = { <ruta del curso>: <nombre nuevo> }, con la ruta como
// "ingenieria/2026/2/ME4240/1". Hasta 26.11.1 la clave era el nombre que mostraba U-Cursos; esas
// claves se traducen a la ruta la primera vez que se ve el curso (en su página o en el menú
// lateral). El nombre se cambia solo donde U-Cursos muestra el nombre del curso: el encabezado
// del curso, el título de la pestaña y la lista de cursos del menú lateral.

(async function() {
    'use strict';

    if (window.renameCoursesLoaded) return;
    window.renameCoursesLoaded = true;

    if (!await UcursedntUtils.Settings.isEnabled('renameCourses')) return;

    const Utils = UcursedntUtils;
    const STORAGE_KEY = 'courseMappings';
    const PATH_KEY = /^[^/]+\/\d{4}\/\d+\/[^/]+\/[^/]+$/;

    const stored = await Utils.Storage.get(STORAGE_KEY);
    const mappings = stored && typeof stored === 'object' ? Object.assign({}, stored) : {};
    let migrated = false;

    async function save() {
        await Utils.Storage.set(STORAGE_KEY, mappings);
    }

    // Nombre nuevo de un curso; traduce la clave antigua (el nombre original) a la ruta
    function lookup(path, originalName) {
        if (typeof mappings[path] === 'string') return mappings[path];
        if (originalName && !PATH_KEY.test(originalName) && typeof mappings[originalName] === 'string') {
            mappings[path] = mappings[originalName];
            delete mappings[originalName];
            migrated = true;
            return mappings[path];
        }
        return null;
    }

    function coursePathOf(href) {
        try {
            const url = new URL(href, location.href);
            if (url.hostname !== location.hostname) return null;
            const parsed = Utils.Ucursos.parseUrl(url);
            return parsed.kind === 'course' || parsed.kind === 'community' ? parsed.coursePath : null;
        } catch (e) {
            return null;
        }
    }

    // ── Menú lateral: <a href="/…/ME4240/1/" title="…"><h1>…<span>Máquinas</span></h1>… ──
    function applyToSidebar(onlyPath) {
        document.querySelectorAll('#modulos a[href]').forEach(link => {
            const span = link.querySelector('h1 > span');
            const path = span && coursePathOf(link.getAttribute('href'));
            if (!path || (onlyPath && path !== onlyPath)) return;
            const original = span.dataset.ucdOriginalName || span.textContent.trim();
            const newName = lookup(path, original);
            if (!span.dataset.ucdOriginalName) span.dataset.ucdOriginalName = original;
            span.textContent = newName || original;
        });
    }

    applyToSidebar();

    // ── Página del curso: encabezado, título de la pestaña y botón "Renombrar" ──
    const page = Utils.Ucursos.parseUrl();
    const isCoursePage = page.kind === 'course' || page.kind === 'community';
    const header = isCoursePage ? document.querySelector('#navigation-wrapper > div.curso > div > div > h1') : null;
    const nameNode = header && Array.from(header.childNodes).find(node => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim());

    if (header && nameNode) {
        const path = page.coursePath;
        const originalName = nameNode.nodeValue.trim();
        const originalTitle = document.title;
        const trailing = nameNode.nodeValue.slice(nameNode.nodeValue.trimEnd().length);

        const show = (name) => {
            nameNode.nodeValue = name + trailing;
            document.title = name === originalName ? originalTitle : originalTitle.split(originalName).join(name);
            applyToSidebar(path);
        };

        const current = lookup(path, originalName);
        if (current) show(current);

        injectRenameUI(header.parentElement, {
            getName: () => mappings[path] || originalName,
            isRenamed: () => typeof mappings[path] === 'string',
            rename: async (name) => {
                if (!name || name === originalName) delete mappings[path];
                else mappings[path] = name;
                show(mappings[path] || originalName);
                await save();
            }
        });

        // Paleta de comandos (Ctrl+K): abre el mismo editor en línea
        window.UcursedntCommands?.register({
            id: 'renameCourses',
            commands: () => {
                const button = document.getElementById('ucursednt-rename-btn');
                if (!button) return [];
                return [{
                    id: 'renameCourses:rename', group: 'page', priority: 1,
                    labels: { es: 'Renombrar este curso', en: 'Rename this course' },
                    keywords: { es: ['cambiar nombre', 'apodo', 'nombre del curso', 'restaurar nombre'], en: ['change name', 'nickname', 'course name', 'restore name'] },
                    hint: mappings[path] ? { es: `Ahora: ${mappings[path]}`, en: `Now: ${mappings[path]}` } : '',
                    icon: { fa: 'fa-regular fa-pencil' },
                    run: () => {
                        // Si el editor ya está abierto, el botón está oculto: ir al campo
                        const input = button.hidden && button.parentElement.querySelector('.ucd-rename-form input');
                        if (input) window.UcursedntCommands.activate(input, { click: false, focus: true });
                        else window.UcursedntCommands.activate(button);
                    }
                }];
            }
        });
    }

    if (migrated) await save();

    // ── Editor en línea (en vez de prompt()) ─────────────────────────────────
    function injectRenameUI(container, { getName, isRenamed, rename }) {
        if (document.getElementById('ucursednt-rename-btn')) return;
        Utils.UI.ensureIconButtonStyles();
        Utils.UI.injectStyles('ucd-rename-styles', `
            .ucd-rename-form { display: flex; flex-wrap: wrap; align-items: center; gap: .4em .6em; margin: .3em 0; }
            .ucd-rename-form input[type=text] { flex: 1 1 14em; min-width: 0; max-width: 26em; margin: 0; }
            .ucd-rename-form .boton { margin: 0; }
            .ucd-rename-form[hidden], #ucursednt-rename-btn[hidden] { display: none; }
        `);

        const button = document.createElement('button');
        button.type = 'button';
        button.id = 'ucursednt-rename-btn';
        button.className = 'ucd-icon-btn';
        button.title = 'Ponle a este curso el nombre que prefieras (solo en tu navegador)';
        const icon = document.createElement('i');
        icon.className = 'fa-regular fa-pencil';
        icon.setAttribute('aria-hidden', 'true');
        const label = document.createElement('span');
        label.textContent = 'Renombrar';
        button.append(icon, label);

        const form = document.createElement('form');
        form.className = 'ucd-rename-form';
        form.hidden = true;
        const input = document.createElement('input');
        input.type = 'text';
        input.setAttribute('aria-label', 'Nuevo nombre del curso');
        input.maxLength = 120;
        const saveBtn = document.createElement('button');
        saveBtn.type = 'submit';
        saveBtn.className = 'boton';
        saveBtn.textContent = 'Guardar';
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'boton';
        cancelBtn.textContent = 'Cancelar';
        const restore = document.createElement('a');
        restore.href = '#';
        restore.setAttribute('role', 'button');
        restore.textContent = 'Restaurar nombre';
        form.append(input, saveBtn, cancelBtn, restore);

        const close = () => {
            form.hidden = true;
            button.hidden = false;
            button.focus();
        };
        button.addEventListener('click', () => {
            input.value = getName();
            restore.hidden = !isRenamed();
            button.hidden = true;
            form.hidden = false;
            input.focus();
            input.select();
        });
        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            await rename(input.value.replace(/\s+/g, ' ').trim());
            close();
        });
        cancelBtn.addEventListener('click', close);
        input.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
        restore.addEventListener('click', async (event) => {
            event.preventDefault();
            await rename('');
            close();
        });

        container.append(button, form);
    }

})();
