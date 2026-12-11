// commands.js - Registro de comandos de la paleta (Ctrl+K): proveedores, grupos, diccionario de
// servicios de U-Cursos en español e inglés, idioma de la paleta y los comandos que salen de la
// página (menú lateral, barra de módulos, pestañas del módulo, cuenta y enlaces de la extensión).
// La interfaz está en features/commandPalette.js; el puntaje en core/textMatch.js.
//
// API pública (ver docs/ARCHITECTURE.md):
//   UcursedntCommands.register({ id, group?, commands: ctx => [comando, …] | Promise<…> }) → quitar()
//   Comando: { id, labels: { es, en }, keywords?: { es: [], en: [], any: [] } | [],
//              hint?: string | { es, en }, group?, icon?: { service } | { src } | { fa } | { svg } | { image },
//              href? | run?(ctx), newTab?: boolean, flag?, priority?, hidden? }
//   UcursedntCommands.activate(elemento, { click?, focus? }): para el run de una función: muestra
//   su botón (scroll + resaltado breve) y lo pulsa o enfoca, así la acción es la misma del botón.
//
// También guarda la lista de módulos de cada curso visitado (courseModules, storage.local) para
// que los atajos a otros cursos solo ofrezcan módulos que existen (ver shortcutCommands).

(function() {
    'use strict';

    if (window.UcursedntCommands) return;

    const SETTINGS_KEY = 'commandPaletteSettings';
    const RECENT_KEY = 'commandPaletteRecent';
    const LANGUAGE_MODES = ['auto', 'es', 'en'];
    const BASE_URL = 'https://www.u-cursos.cl';

    // Grupos en el orden en que se muestran con la consulta vacía
    const GROUPS = [
        { id: 'recent', es: 'Recientes', en: 'Recent' },
        { id: 'page', es: 'Esta página', en: 'This page' },
        { id: 'modules', es: 'Módulos', en: 'Modules' },
        { id: 'favorites', es: 'Favoritos', en: 'Favorites' },
        { id: 'courses', es: 'Cursos', en: 'Courses' },
        { id: 'shortcuts', es: 'Atajos a tus cursos', en: 'Course shortcuts' },
        { id: 'communities', es: 'Comunidades', en: 'Communities' },
        { id: 'institutions', es: 'Instituciones', en: 'Institutions' },
        { id: 'extension', es: "U-Cursedn't", en: "U-Cursedn't" },
        { id: 'settings', es: "Configuración de U-Cursedn't", en: "U-Cursedn't settings" },
        { id: 'achievements', es: 'Logros', en: 'Achievements' },
        { id: 'account', es: 'Cuenta', en: 'Account' },
        { id: 'search', es: 'Buscar', en: 'Search' }
    ];

    // ── Diccionario de servicios (slug de la URL → nombres y palabras clave) ──
    // La interfaz de U-Cursos mezcla idiomas (una cuenta en inglés ve "Homeworks" junto a
    // "Notas y Acta"), así que la clave estable es el slug de la URL y la clase servicio_<slug>.
    const S = (es, en, kes = [], ken = []) => ({ es, en, keywords: { es: kes, en: ken } });
    const SERVICES = {
        // Cursos y comunidades
        novedades: S('Novedades', 'News', ['noticias', 'anuncios', 'avisos'], ['announcements', 'updates']),
        foro: S('Foro', 'Forum', ['mensajes', 'preguntas', 'discusion'], ['posts', 'threads', 'discussion', 'board']),
        material_docente: S('Material docente', 'Course material', ['apuntes', 'archivos', 'clases', 'diapositivas', 'documentos', 'pdf'], ['teaching material', 'files', 'slides', 'lecture notes', 'documents']),
        material_alumnos: S('Material alumnos', 'Student material', ['apuntes', 'archivos de alumnos'], ['student files', 'notes']),
        materiales: S('Materiales', 'Files', ['archivos', 'documentos'], ['materials', 'documents']),
        tareas: S('Tareas', 'Homework', ['entregas', 'trabajos', 'deberes'], ['homeworks', 'assignments', 'submissions', 'tasks']),
        notas: S('Notas', 'Grades', ['notas y acta', 'calificaciones', 'evaluaciones', 'promedio'], ['marks', 'scores', 'results', 'gpa']),
        actas: S('Actas', 'Final grades', ['acta', 'nota final', 'notas finales'], ['final marks', 'transcript']),
        integrantes: S('Integrantes', 'Members', ['alumnos', 'estudiantes', 'compañeros', 'profesores', 'auxiliares', 'participantes'], ['students', 'classmates', 'teachers', 'people', 'roster']),
        calendario: S('Calendario', 'Calendar', ['fechas', 'eventos', 'pruebas', 'controles'], ['dates', 'events', 'exams']),
        horario_curso: S('Horario del curso', 'Course schedule', ['horario', 'salas', 'bloques'], ['schedule', 'timetable', 'rooms']),
        datos_curso: S('Presentación', 'Presentation', ['datos del curso', 'programa', 'descripcion', 'equipo docente'], ['course info', 'syllabus', 'about']),
        asistencias2: S('Asistencias', 'Attendance', ['asistencia', 'presente'], ['present', 'roll call']),
        asistencias: S('Asistencias', 'Attendance', ['asistencia', 'presente'], ['present', 'roll call']),
        clases: S('Clase virtual', 'Virtual class', ['clases virtuales', 'zoom', 'meet', 'videoconferencia', 'grabaciones'], ['virtual classes', 'online class', 'video', 'recordings']),
        correo: S('Correo', 'Email', ['mail', 'mensaje', 'enviar correo'], ['mail', 'message', 'send email']),
        encuestas: S('Encuestas', 'Surveys', ['encuesta docente', 'evaluacion docente'], ['polls', 'teacher evaluation']),
        historial: S('Historial', 'Activities', ['actividad', 'ultimos cambios'], ['history', 'activity', 'recent changes']),
        enlaces: S('Enlaces', 'Links', ['links', 'vinculos'], ['urls', 'bookmarks']),
        votaciones: S('Votaciones', 'Polls', ['votar', 'elecciones'], ['vote', 'votes', 'elections']),
        bitacora: S('Bitácora', 'Log', ['registro'], ['logbook', 'journal']),
        blog: S('Blog', 'Blog', ['publicaciones'], ['posts']),
        // Instituciones
        afiches: S('Afiches', 'Posters', ['diario mural', 'carteles'], ['bulletin board', 'flyers']),
        cursos_departamento: S('Cursos', 'Courses', ['catalogo de cursos', 'ramos'], ['course catalog', 'classes']),
        foro_institucion: S('Foro', 'Forum', ['foro de la facultad', 'mensajes'], ['faculty forum', 'posts']),
        notas_institucion: S('Notas', 'Grades', ['calificaciones', 'notas de la facultad'], ['marks', 'scores']),
        novedades_institucion: S('Novedades', 'News', ['noticias', 'anuncios'], ['announcements']),
        datos_institucion: S('Presentación', 'Presentation', ['datos de la institucion'], ['about', 'institution info']),
        comunidades: S('Comunidades', 'Communities', ['grupos', 'centros de estudiantes'], ['groups', 'clubs']),
        buscador: S('Buscador', 'Search', ['buscar'], ['find']),
        // Páginas del usuario
        mis_canales: S('Canales', 'Channels', ['mis canales', 'mis cursos', 'inicio'], ['my channels', 'my courses', 'home']),
        todos_cursos: S('Cursos', 'Courses', ['todos los cursos', 'mis cursos', 'ramos', 'semestres anteriores'], ['all courses', 'my courses', 'past semesters']),
        favoritos: S('Estrellas', 'Stars', ['favoritos', 'destacados', 'guardados'], ['favorites', 'starred', 'saved']),
        horario: S('Horario', 'Schedule', ['mi horario', 'agenda', 'semana', 'clases'], ['my schedule', 'timetable', 'agenda', 'week']),
        datos_usuario: S('Perfil', 'Profile', ['datos personales', 'mis datos', 'cuenta'], ['personal data', 'my profile', 'account']),
        mi_blog: S('Blog', 'Blog', ['mi blog', 'publicaciones'], ['my blog', 'posts']),
        correo_usuario: S('Correo', 'Email', ['mi correo', 'mail', 'bandeja de entrada'], ['my email', 'mail', 'inbox']),
        tareas_usuario: S('Mis tareas', 'My homework', ['tareas', 'tareas pendientes', 'entregas', 'deberes'], ['homeworks', 'assignments', 'pending tasks', 'to do'])
    };

    // Pestañas internas de un módulo (#body ul.modulo), por el último segmento del enlace
    const SUBTABS = {
        alumno: S('Notas', 'Grades', ['mis notas'], ['my grades']),
        actas: SERVICES.actas,
        foro: S('Todos los mensajes', 'All posts', ['foro', 'hilos'], ['forum', 'threads']),
        mis_mensajes: S('Mis mensajes', 'My posts', ['mis posts'], ['my messages']),
        resumen: S('Resumen', 'Summary'),
        agenda: S('Agenda', 'Schedule', ['lista'], ['agenda', 'list']),
        dia: S('Día', 'Day', ['hoy'], ['today']),
        tres_dias: S('3 días', '3 days', ['tres dias'], ['three days']),
        semana: S('Semana', 'Week', ['semanal'], ['weekly']),
        mes: S('Mes', 'Month', ['mensual'], ['monthly']),
        configuracion: S('Configuración', 'Settings', ['opciones', 'ajustes'], ['configuration', 'options'])
    };

    const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

    function service(slug) {
        return slug && own(SERVICES, slug) ? SERVICES[slug] : null;
    }

    // ── Idioma ──────────────────────────────────────────────────────────────
    // U-Cursos pone el idioma de la cuenta en <html lang> ("es" o "en"); ucursosActivity.js usa la
    // misma señal para el logro "Exchange Student".
    function detectLanguage(doc = document) {
        const lang = String((doc.documentElement && doc.documentElement.lang) || '').toLowerCase();
        if (lang.startsWith('en')) return 'en';
        if (lang.startsWith('es')) return 'es';
        const button = doc.querySelector('#widget_buscador button');
        if (button && /^\s*search\s*$/i.test(button.textContent)) return 'en';
        return 'es';
    }

    function resolveLanguage(mode, doc = document) {
        return mode === 'es' || mode === 'en' ? mode : detectLanguage(doc);
    }

    function sanitizeSettings(stored) {
        const language = stored && LANGUAGE_MODES.includes(stored.language) ? stored.language : 'auto';
        return { language };
    }

    async function getSettings() {
        return sanitizeSettings(await window.UcursedntUtils.Storage.get(SETTINGS_KEY));
    }

    // ── Registro de proveedores ─────────────────────────────────────────────
    const providers = new Map();

    // provider: { id, group?, commands: ctx => comandos } o register(id, fn). Registrar un id que ya
    // existe lo reemplaza. Devuelve una función para quitarlo.
    function register(provider, fn) {
        if (typeof provider === 'string') provider = { id: provider, commands: fn };
        if (!provider || !provider.id || (typeof provider.commands !== 'function' && !Array.isArray(provider.commands))) {
            throw new Error('UcursedntCommands.register: se necesita { id, commands }');
        }
        providers.set(provider.id, provider);
        return () => { if (providers.get(provider.id) === provider) providers.delete(provider.id); };
    }

    function unregister(id) {
        providers.delete(id);
    }

    function textOf(value) {
        return value === null || value === undefined ? '' : String(value).replace(/\s+/g, ' ').trim();
    }

    // Completa un comando: etiquetas en los dos idiomas, grupo e id
    function normalizeCommand(raw, provider) {
        if (!raw || typeof raw !== 'object') return null;
        const labels = typeof raw.labels === 'string' ? { es: raw.labels, en: raw.labels } : Object.assign({}, raw.labels);
        if (!labels.es && raw.label) labels.es = raw.label;
        labels.es = textOf(labels.es || labels.en);
        labels.en = textOf(labels.en || labels.es);
        if (!labels.es) return null;
        if (!raw.href && typeof raw.run !== 'function') return null;
        return Object.assign({}, raw, {
            id: String(raw.id || `${provider.id}:${raw.href || labels.es}`),
            labels,
            group: raw.group || provider.group || 'extension',
            provider: provider.id
        });
    }

    // Clave para no repetir el mismo destino (sin ?source=…, con / final; el # distingue secciones)
    function hrefKey(href) {
        try {
            const url = new URL(href, BASE_URL);
            return (url.origin + url.pathname).replace(/\/?$/, '/') + url.hash;
        } catch (e) {
            return String(href);
        }
    }

    function mergeKeyword(command, text) {
        const value = textOf(text);
        if (!value) return;
        const keywords = Array.isArray(command.keywords)
            ? { any: command.keywords.slice() }
            : Object.assign({ es: [], en: [], any: [] }, command.keywords);
        keywords.any = (keywords.any || []).concat(value);
        command.keywords = keywords;
    }

    // Llama a todos los proveedores (en orden de registro) y devuelve los comandos sin destinos
    // repetidos: si dos apuntan a la misma página, queda el primero con los nombres del otro
    // como palabras clave.
    async function collect(ctx) {
        // En paralelo (varios leen el almacenamiento), pero el resultado queda en orden de registro
        const lists = await Promise.all(Array.from(providers.values()).map(async provider => {
            try {
                const list = typeof provider.commands === 'function' ? await provider.commands(ctx) : provider.commands;
                return { provider, list: Array.isArray(list) ? list : [] };
            } catch (error) {
                console.warn(`U-Cursedn't: el proveedor de comandos "${provider.id}" falló`, error);
                return { provider, list: [] };
            }
        }));
        const all = [];
        lists.forEach(({ provider, list }) => list.forEach(raw => {
            const command = normalizeCommand(raw, provider);
            if (command) all.push(command);
        }));
        const byHref = new Map();
        const byId = new Set();
        const result = [];
        all.forEach(command => {
            if (byId.has(command.id)) return;
            if (command.href && !command.run) {
                const key = hrefKey(command.href);
                const kept = byHref.get(key);
                if (kept) {
                    mergeKeyword(kept, command.labels.es);
                    if (command.labels.en !== command.labels.es) mergeKeyword(kept, command.labels.en);
                    return;
                }
                byHref.set(key, command);
            }
            byId.add(command.id);
            result.push(command);
        });
        return result;
    }

    // ── Comandos de la página ───────────────────────────────────────────────
    function abs(link) {
        return link ? link.href : '';
    }

    function slugFromItem(li) {
        const cls = Array.from(li.classList).find(c => c.startsWith('servicio_'));
        return cls ? cls.slice('servicio_'.length) : null;
    }

    // Comando de un servicio conocido (o con el texto de la página si no está en el diccionario)
    function serviceCommand({ id, slug, text, href, icon, group, hint, priority }) {
        const entry = service(slug);
        const pageText = textOf(text);
        const command = {
            id, href, group, hint, priority,
            labels: entry ? { es: entry.es, en: entry.en } : { es: pageText, en: pageText },
            keywords: entry ? { es: entry.keywords.es.slice(), en: entry.keywords.en.slice(), any: [] } : { any: [] },
            icon: icon || (slug ? { service: slug } : null)
        };
        if (entry && pageText) command.keywords.any.push(pageText);
        if (slug) command.keywords.any.push(slug.replace(/_/g, ' '));
        return command;
    }

    function contextName(doc) {
        const h1 = doc.querySelector('#navigation-wrapper > div.curso h1, .curso h1');
        if (!h1) return '';
        return textOf(Array.from(h1.childNodes).filter(n => n.nodeType === 3).map(n => n.nodeValue).join(''));
    }

    // Barra de módulos del curso, comunidad, institución o usuario (ul.modulos)
    function moduleCommands(doc, page) {
        const name = contextName(doc);
        const owner = page.kind === 'course' || page.kind === 'community' ? page.coursePath : page.kind === 'user' ? `usuario/${page.userHash}` : page.parts.slice(0, 2).join('/');
        return Array.from(doc.querySelectorAll('ul.modulos > li.servicio')).map(li => {
            const link = li.querySelector('a[href]');
            // Los botones que agrega la extensión (Logros, U-Cursedn't, Otras realizaciones) los
            // registra cada función con sus nombres en los dos idiomas
            if (!link || /^ucd-module-/.test(li.id)) return null;
            const slug = slugFromItem(li);
            const img = link.querySelector('img');
            const text = link.querySelector('span') ? link.querySelector('span').textContent : link.textContent;
            return serviceCommand({
                id: `module:${owner}:${slug || li.id || textOf(text)}`,
                // En tus propias páginas el nombre sería el tuyo en cada fila: sin pista
                slug, text, href: abs(link), group: 'modules', hint: page.kind === 'user' ? '' : name,
                icon: img && img.getAttribute('src') ? { src: img.src } : null,
                priority: li.classList.contains('sel') ? 2 : 5
            });
        }).filter(Boolean);
    }

    // Pestañas del módulo actual (#body ul.modulo) y migas de pan (#navbar)
    function pageCommands(doc) {
        const moduleTitle = textOf(doc.querySelector('h1.modulo') && doc.querySelector('h1.modulo').textContent);
        const tabs = Array.from(doc.querySelectorAll('#body ul.modulo > li > a[href]')).map(link => {
            const href = abs(link);
            let segment = '';
            try { segment = new URL(href).pathname.split('/').filter(Boolean).pop() || ''; } catch (e) {}
            const entry = own(SUBTABS, segment) ? SUBTABS[segment] : null;
            const text = textOf(link.textContent);
            const labels = entry ? { es: entry.es, en: entry.en } : { es: text, en: text };
            return {
                id: `tab:${hrefKey(href)}`, href, group: 'page', hint: moduleTitle, labels,
                keywords: entry ? { es: entry.keywords.es, en: entry.keywords.en, any: [text] } : [],
                icon: { fa: 'fa-regular fa-folder-open' },
                priority: link.parentElement.classList.contains('sel') ? 0 : 3   // la pestaña actual, al final
            };
        });
        const crumbs = Array.from(doc.querySelectorAll('ul#navbar a[href]')).map(link => ({
            id: `crumb:${hrefKey(abs(link))}`, href: abs(link), group: 'page', labels: textOf(link.textContent),
            icon: { fa: 'fa-regular fa-turn-up' }
        }));
        return tabs.concat(crumbs);
    }

    // Menú lateral (#modulos): favoritos, cursos, comunidades e instituciones
    function sidebarCommands(doc) {
        const commands = [];
        doc.querySelectorAll('#favoritos ul > li > a[href]').forEach(link => {
            const text = textOf((link.querySelector('span') || link).textContent);
            const img = link.querySelector('img');
            const entry = service(Array.from(link.parentElement.classList).find(c => service(c)));
            commands.push({
                id: `fav:${hrefKey(abs(link))}`, href: abs(link), group: 'favorites',
                labels: text, keywords: entry ? { es: [entry.es, 'favorito'], en: [entry.en, 'favorite'] } : ['favorito', 'favorite'],
                icon: img && img.getAttribute('src') ? { src: img.src } : { fa: 'fa-regular fa-star' }
            });
        });
        const people = (selector, group, extra) => {
            const section = doc.querySelector(selector);
            if (!section) return;
            const title = textOf(section.querySelector(':scope > h1') && section.querySelector(':scope > h1').textContent);
            section.querySelectorAll(':scope > ul > li > a[href]').forEach(link => {
                const name = textOf((link.querySelector('h1 span') || link.querySelector('h1') || link).textContent);
                const sub = textOf(link.querySelector('h2') && link.querySelector('h2').textContent);
                const img = link.querySelector('img');
                const hint = [sub, group === 'courses' ? title : ''].filter(Boolean).join(' · ');
                commands.push({
                    id: `${group}:${hrefKey(abs(link))}`, href: abs(link), group, labels: name, hint,
                    keywords: { any: [sub.replace(/-\d+$/, ''), title].concat(extra).filter(Boolean) },
                    icon: img && img.getAttribute('src') ? { src: img.src } : null
                });
            });
        };
        people('#cursos', 'courses', ['curso', 'ramo', 'course']);
        people('#comunidades', 'communities', ['comunidad', 'community']);
        people('#instituciones', 'institutions', ['institucion', 'facultad', 'institution', 'faculty']);
        return commands;
    }

    // ── Módulos de cada curso (courseModules, storage.local) ────────────────
    // No todos los cursos tienen Tareas o Calendario, así que un enlace adivinado puede llevar a
    // una página rota. Al visitar un curso se guardan los slugs de su barra de módulos; los atajos
    // de un curso visitado ofrecen exactamente esos módulos. Para un curso nunca visitado solo se
    // ofrecen los que tiene prácticamente todo curso (con un poco menos de puntaje).
    const MODULE_CACHE_KEY = 'courseModules';
    const MODULE_CACHE_MAX = 40;                         // cursos guardados (los más recientes)
    const MODULE_CACHE_SLUGS = 30;                       // módulos por curso
    const MODULE_CACHE_TTL = 400 * 24 * 60 * 60 * 1000;  // se borran los no visitados en ~1 año
    const MODULE_CACHE_REFRESH = 24 * 60 * 60 * 1000;    // sin cambios, se reescribe a lo más 1 vez al día
    const COMMON_COURSE_SERVICES = ['novedades', 'foro', 'material_docente', 'notas', 'integrantes'];
    const SLUG = /^[a-z0-9_]{1,40}$/;

    // Slugs de la barra de módulos de la página (sin los botones de la extensión), sin repetir
    function moduleSlugs(doc) {
        const slugs = [];
        doc.querySelectorAll('ul.modulos > li.servicio').forEach(li => {
            const slug = /^ucd-module-/.test(li.id) ? null : slugFromItem(li);
            if (slug && SLUG.test(slug) && !slugs.includes(slug)) slugs.push(slug);
        });
        return slugs.slice(0, MODULE_CACHE_SLUGS);
    }

    // Puro: devuelve { cache, changed } con el curso actualizado, sin entradas inválidas ni
    // vencidas y con a lo más MODULE_CACHE_MAX cursos (se descartan los visitados hace más tiempo).
    function updateModuleCache(stored, coursePath, slugs, now = Date.now()) {
        const valid = {};
        let changed = false;
        if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
            Object.keys(stored).forEach(path => {
                const entry = stored[path];
                const ok = entry && Array.isArray(entry.modules) && typeof entry.seen === 'number' && now - entry.seen < MODULE_CACHE_TTL;
                if (ok) valid[path] = { modules: entry.modules.filter(s => typeof s === 'string' && SLUG.test(s)).slice(0, MODULE_CACHE_SLUGS), seen: entry.seen };
                else changed = true;
            });
        } else if (stored !== undefined && stored !== null) {
            changed = true;
        }
        const list = (slugs || []).filter(s => typeof s === 'string' && SLUG.test(s)).slice(0, MODULE_CACHE_SLUGS);
        if (coursePath && list.length) {
            const previous = valid[coursePath];
            const same = previous && previous.modules.join(',') === list.join(',');
            if (!same || now - previous.seen >= MODULE_CACHE_REFRESH) {
                valid[coursePath] = { modules: list, seen: now };
                changed = true;
            }
        }
        const paths = Object.keys(valid).sort((a, b) => valid[b].seen - valid[a].seen);
        if (paths.length > MODULE_CACHE_MAX) changed = true;
        const cache = {};
        paths.slice(0, MODULE_CACHE_MAX).forEach(path => { cache[path] = valid[path]; });
        return { cache, changed };
    }

    // Guarda los módulos del curso de esta página (lo llama la paleta al cargar). Escribe solo si cambió.
    async function rememberCourseModules(doc = document, page = window.UcursedntUtils.Ucursos.parseUrl()) {
        if (!page || page.kind !== 'course') return false;
        const slugs = moduleSlugs(doc);
        if (!slugs.length) return false;
        const Local = window.UcursedntUtils.Storage.local;
        const { cache, changed } = updateModuleCache(await Local.get(MODULE_CACHE_KEY), page.coursePath, slugs);
        if (changed) await Local.set(MODULE_CACHE_KEY, cache);
        return changed;
    }

    // Puro: módulos que se ofrecen como atajo para un curso: { slugs, verified }
    function shortcutServices(coursePath, cache) {
        const entry = cache && coursePath && cache[coursePath];
        if (entry && Array.isArray(entry.modules) && entry.modules.length) {
            return { slugs: entry.modules.filter(slug => service(slug)), verified: true };
        }
        return { slugs: COMMON_COURSE_SERVICES.slice(), verified: false };
    }

    function coursePathOf(href) {
        try {
            const page = window.UcursedntUtils.Ucursos.parseUrl(new URL(href, BASE_URL));
            return page.kind === 'course' ? page.coursePath : null;
        } catch (e) {
            return null;
        }
    }

    // Atajos a los módulos de los cursos del semestre ("notas máquinas" desde cualquier página).
    // Solo aparecen al escribir, con un puntaje menor que los de la página actual.
    async function shortcutCommands(doc) {
        const links = Array.from(doc.querySelectorAll('#cursos > ul > li > a[href]'));
        if (!links.length) return [];
        const cache = await window.UcursedntUtils.Storage.local.get(MODULE_CACHE_KEY);
        const commands = [];
        links.forEach(link => {
            const name = textOf((link.querySelector('h1 span') || link.querySelector('h1') || link).textContent);
            const code = textOf(link.querySelector('h2') && link.querySelector('h2').textContent);
            const base = abs(link).replace(/\/?$/, '/');
            const { slugs, verified } = shortcutServices(coursePathOf(base), cache);
            slugs.forEach(slug => {
                const command = serviceCommand({
                    id: `shortcut:${hrefKey(base)}:${slug}`, slug, href: `${base}${slug}/`, group: 'shortcuts',
                    hint: [name, code].filter(Boolean).join(' · '), priority: verified ? -15 : -18
                });
                command.keywords.any.push(code.replace(/-\d+$/, ''));
                command.hidden = true;
                commands.push(command);
            });
        });
        return commands;
    }

    // Perfil, contacto y cerrar sesión (este último nunca aparece sin escribir)
    function accountCommands(doc) {
        const commands = [];
        const profile = doc.querySelector('#widget_perfil a.perfil[href]');
        if (profile) {
            commands.push({
                id: 'account:profile', href: abs(profile), group: 'account',
                labels: { es: 'Mi perfil', en: 'My profile' },
                keywords: { es: ['datos personales', 'cuenta', 'foto'], en: ['account', 'personal data', 'photo'] },
                icon: { service: 'datos_usuario' }
            });
        }
        const contact = doc.querySelector('#menu li.contact a[href]');
        if (contact) {
            commands.push({
                id: 'account:contact', href: abs(contact), group: 'account',
                labels: { es: 'Contacto de U-Cursos', en: 'Contact U-Cursos' },
                keywords: { es: ['ayuda', 'soporte', 'reportar'], en: ['help', 'support', 'report'] },
                icon: { fa: 'fa-regular fa-envelope' }
            });
        }
        const logout = doc.querySelector('#menu li.logout a[href]');
        if (logout) {
            commands.push({
                id: 'account:logout', href: abs(logout), group: 'account', hidden: true, priority: -25, noRecent: true,
                labels: { es: 'Cerrar sesión', en: 'Log out' },
                keywords: { es: ['salir', 'desconectar'], en: ['logout', 'sign out', 'exit'] },
                icon: { fa: 'fa-regular fa-arrow-right-from-bracket' }
            });
        }
        return commands;
    }

    // Enlaces propios de la extensión (la integración con cada función se registra aparte)
    function extensionCommands() {
        return [
            {
                id: 'ucd:settings', href: `${BASE_URL}/ucursednt/`, group: 'extension', flag: 'menuBotonFirstClick',
                labels: { es: "Configuración de U-Cursedn't", en: "U-Cursedn't settings" },
                keywords: { es: ['ajustes', 'opciones', 'preferencias', 'funciones', 'extension', 'activar', 'desactivar'], en: ['options', 'preferences', 'features', 'extension', 'enable', 'disable'] },
                icon: { svg: 'sliders' }
            },
            {
                id: 'ucd:achievements', href: `${BASE_URL}/logros/`, group: 'extension', flag: 'achievementsBotonFirstClick',
                labels: { es: 'Logros', en: 'Achievements' },
                keywords: { es: ['trofeos', 'medallas', 'insignias', 'progreso'], en: ['trophies', 'badges', 'medals', 'progress'] },
                icon: { svg: 'trophy' }
            },
            {
                id: 'ucd:palette-language', href: `${BASE_URL}/ucursednt/#ucd-command-palette`, group: 'extension',
                labels: { es: 'Idioma de la paleta de comandos', en: 'Command palette language' },
                keywords: { es: ['idioma', 'ingles', 'español', 'lenguaje', 'ctrl k'], en: ['language', 'english', 'spanish', 'ctrl k'] },
                icon: { fa: 'fa-regular fa-language' }, priority: -4
            }
        ];
    }

    // ── Configuración y logros de la extensión ──────────────────────────────
    // Nombre en inglés y palabras clave de cada función del catálogo (el nombre en español es el
    // del catálogo). Llevan a su fila en /ucursednt/ (#ucd-feature-<id>).
    const F = (en, kes, ken) => ({ en, keywords: { es: kes, en: ken } });
    const FEATURE_TEXT = {
        easyCopyGrades: F('Easy grade copy', ['copiar notas', 'planilla', 'excel', 'csv', 'exportar notas'], ['copy grades', 'spreadsheet', 'sheets', 'export grades']),
        easyCopyMembers: F('Easy member list copy', ['copiar integrantes', 'lista de curso', 'alumnos', 'planilla', 'csv'], ['copy members', 'class list', 'roster', 'students', 'spreadsheet']),
        easyCopyCourseDetails: F('Easy course details copy', ['copiar nombre del curso', 'codigo del curso'], ['copy course name', 'course code']),
        forumDownload: F('Forum download', ['descargar foro', 'exportar foro', 'txt', 'json', 'csv'], ['download forum', 'export forum', 'archive']),
        forumInteraction: F('Forum interaction', ['funciones ia', 'copiar post', 'copiar hilo', 'enviar a ia'], ['ai functions', 'copy post', 'copy thread', 'send to ai']),
        materialAI: F('Course material with AI', ['enviar archivo a ia', 'adjuntar', 'pdf', 'estudiar'], ['send file to ai', 'attach', 'pdf', 'study']),
        muchoTexto: F('Trim long text', ['mucho texto', 'posts largos', 'colapsar posts'], ['long posts', 'too long', 'collapse posts']),
        otrasRealizaciones: F('Other offerings of the course', ['otras realizaciones', 'versiones anteriores', 'semestres anteriores', 'ficha del ramo'], ['previous semesters', 'past offerings', 'course history']),
        popupGrading: F('Grading in a popup window', ['calificaciones', 'ventana emergente', 'popup'], ['grading', 'popup window', 'evaluation history']),
        resizePreviewPDF: F('Resize PDF preview', ['visor pdf', 'altura', 'redimensionar'], ['pdf viewer', 'height', 'resize']),
        gradesWeights: F('Grade weights and simulator', ['ponderador', 'ponderar', 'pesos', 'porcentajes', 'simulador', 'cuanto necesito', 'nota para aprobar'], ['weights', 'weighted average', 'grade calculator', 'simulator', 'what do i need', 'passing grade']),
        renameCourses: F('Rename courses', ['renombrar', 'cambiar nombre', 'apodo'], ['rename', 'nickname', 'course name']),
        weekCounter: F('Week counter', ['semana lectiva', 'numero de semana', 'contador'], ['teaching week', 'week number', 'semester week']),
        pendingTasks: F('Pending homework badge', ['tareas pendientes', 'insignia', 'contador de tareas'], ['pending homework', 'pending tasks', 'badge', 'assignments']),
        pendingNotifications: F('Unread notifications', ['novedades no leidas', 'notificaciones', 'insignias'], ['unread', 'notifications', 'badges']),
        tareaPrefill: F('Homework autofill', ['autocompletar', 'tiempo invertido', 'comentario de entrega'], ['autofill', 'time spent', 'submission comment']),
        taskSubmissionSound: F('Homework submission sound', ['sonido', 'entrega', 'youtube', 'audio'], ['sound', 'submission', 'reward', 'audio']),
        commandPalette: F('Command palette', ['ctrl k', 'atajo', 'paleta', 'buscar'], ['ctrl k', 'shortcut', 'quick open', 'launcher']),
        collapsableMenus: F('Collapsible sections', ['colapsar', 'menu lateral', 'secciones'], ['collapse', 'sidebar', 'sections']),
        fuzzySearch: F('Navigation search', ['filtrar', 'busqueda', 'menu lateral'], ['filter', 'search', 'sidebar']),
        autoPreloadPages: F('Auto-load pages', ['autocarga', 'scroll infinito', 'pagina siguiente'], ['infinite scroll', 'autoload', 'next page']),
        navigationAnimations: F('Navigation animations', ['animaciones', 'efecto dock', 'magnificacion'], ['animations', 'dock effect', 'magnify']),
        systemTheme: F('System theme', ['tema', 'modo oscuro', 'modo claro', 'focus', 'clasico'], ['theme', 'dark mode', 'light mode', 'classic']),
        footerCredit: F('Footer credit', ['credito', 'pie de pagina'], ['credit', 'footer']),
        aiChatPopup: F('Ask AI', ['ucursitos', 'preguntar', 'ia', 'asistente', 'chat'], ['ucursitos', 'ask', 'ai', 'assistant', 'chat']),
        whatsNew: F("What's new on update", ['novedades', 'historial de versiones', 'actualizacion'], ["what's new", 'changelog', 'update', 'release notes'])
    };

    const SETTINGS_URL = `${BASE_URL}/ucursednt/`;
    const ACHIEVEMENTS_URL = `${BASE_URL}/logros/`;

    function entryIconSpec(entry) {
        if (entry.service) return { service: entry.service };
        if (entry.image) return { image: entry.image };
        return { svg: entry.icon || 'sparkles' };
    }

    // Una fila por función visible (la oculta de sorpresas no aparece, igual que en /ucursednt/)
    // y las secciones de la página. Solo al escribir: "ponderador" o "weights" llevan a su fila.
    function settingsCommands(features) {
        const Catalog = window.UcursedntCatalog;
        const isEnabledIn = window.UcursedntUtils.Settings.isEnabledIn;
        const rows = Catalog.FEATURES.filter(feature => !feature.hidden && feature.group).map(feature => {
            const text = FEATURE_TEXT[feature.id] || { en: feature.name, keywords: { es: [], en: [] } };
            const on = isEnabledIn(features, feature.id);
            return {
                id: `settings:${feature.id}`, href: `${SETTINGS_URL}#ucd-feature-${feature.id}`, group: 'settings',
                labels: { es: feature.name, en: text.en },
                keywords: { es: text.keywords.es.concat('configuracion'), en: text.keywords.en.concat('settings'), any: [feature.id] },
                hint: on ? { es: 'Activa', en: 'On' } : { es: 'Inactiva', en: 'Off' },
                icon: entryIconSpec(feature), hidden: true, priority: -10
            };
        });
        const section = (id, anchor, es, en, kes, ken, icon) => ({
            id: `settings:${id}`, href: `${SETTINGS_URL}#${anchor}`, group: 'settings', labels: { es, en },
            keywords: { es: kes, en: ken }, icon: { svg: icon }, hidden: true, priority: -10
        });
        return rows.concat(
            section('ai', 'ucd-ai', 'Asistente de IA por defecto', 'Default AI assistant',
                ['claude', 'chatgpt', 'gemini', 'perplexity', 'google', 'modo ia', 'instrucciones', 'ia'], ['claude', 'chatgpt', 'gemini', 'perplexity', 'google', 'ai mode', 'instructions', 'ai'], 'send'),
            section('sound', 'ucd-sound', 'Elegir el sonido de entrega', 'Choose the submission sound',
                ['youtube', 'audio', 'tareas'], ['youtube', 'audio', 'homework'], 'music'),
            section('storage', 'ucd-storage', 'Datos guardados de la extensión', 'Extension stored data',
                ['almacenamiento', 'borrar datos', 'respaldo'], ['storage', 'clear data', 'backup'], 'database')
        );
    }

    // Un comando por logro, que lleva a su tarjeta en /logros/ (#logro-<id>). Son los mismos
    // logros que muestra /logros/ (con nombre y descripción aunque estén bloqueados): las
    // sorpresas escondidas no tienen logros en el catálogo, así que aquí no se revela nada.
    function achievementCommands(unlocked, features) {
        const Catalog = window.UcursedntCatalog;
        const isEnabledIn = window.UcursedntUtils.Settings.isEnabledIn;
        const all = Catalog.featureAchievements().concat(Catalog.INTERACTIONS, Catalog.UCURSOS_ACTIONS);
        return all.map(achievement => {
            // Como en /logros/: el logro de una función activa cuenta como desbloqueado
            const done = !!(unlocked && unlocked[achievement.id]) || (!!achievement.featureId && isEnabledIn(features, achievement.featureId));
            const rarity = Catalog.RARITIES[achievement.rarity] || Catalog.RARITIES.common;
            return {
                id: `achievement:${achievement.id}`, href: `${ACHIEVEMENTS_URL}#logro-${achievement.id}`, group: 'achievements',
                labels: achievement.name,
                keywords: { es: ['logro', 'logros', rarity.label], en: ['achievement', 'achievements'] },
                hint: {
                    es: `${done ? 'Desbloqueado' : 'Bloqueado'} · ${achievement.description}`,
                    en: `${done ? 'Unlocked' : 'Locked'} · ${achievement.description}`
                },
                // Bajo los demás grupos: el nombre de un logro es igual en los dos idiomas y, si no,
                // le ganaría a la fila de la función ("Ponderador de Notas" vs. "Ponderador y simulador")
                icon: entryIconSpec(achievement), hidden: true, priority: done ? -21 : -20
            };
        });
    }

    // Funciones sin script en todas las páginas: el contador de semanas vive en el horario
    function featureLinkCommands(features) {
        const Utils = window.UcursedntUtils;
        const commands = [];
        const hash = Utils.Ucursos.userHash();
        if (hash && Utils.Settings.isEnabledIn(features, 'weekCounter')) {
            commands.push({
                id: 'ucd:week-counter', href: `${BASE_URL}/usuario/${hash}/horario/`, group: 'extension',
                labels: { es: 'Semana lectiva actual', en: 'Current teaching week' },
                keywords: { es: ['contador de semanas', 'semana', 'horario'], en: ['week counter', 'week', 'schedule'] },
                hint: { es: 'Horario', en: 'Schedule' }, icon: { service: 'horario' }, hidden: true, priority: -3
            });
        }
        return commands;
    }

    async function extensionDataCommands() {
        const Utils = window.UcursedntUtils;
        const [features, unlocked] = await Promise.all([Utils.Settings.ready(), Utils.Achievements.getUnlocked()]);
        return featureLinkCommands(features).concat(settingsCommands(features), achievementCommands(unlocked, features));
    }

    // ── Ayuda para las acciones de las funciones ────────────────────────────
    // Muestra el elemento (scroll + resaltado breve) y lo pulsa o lo enfoca. Se llama desde el
    // run de un comando, dentro del gesto del Enter, así copiar al portapapeles sigue permitido.
    function activate(element, { click = true, focus = false } = {}) {
        if (!element || !element.isConnected) return false;
        window.UcursedntUtils.UI.injectStyles('ucd-cmdk-flash-styles', `
            .ucd-cmdk-flash { outline: 2px solid color-mix(in srgb, currentColor 55%, transparent); outline-offset: 2px; border-radius: 3px; }
        `);
        const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (typeof element.scrollIntoView === 'function') element.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
        element.classList.add('ucd-cmdk-flash');
        clearTimeout(element._ucdFlash);
        element._ucdFlash = setTimeout(() => element.classList.remove('ucd-cmdk-flash'), 1600);
        if (focus && typeof element.focus === 'function') element.focus({ preventScroll: true });
        if (click) element.click();
        return true;
    }

    // Proveedores incorporados, en el orden en que gana un destino repetido
    register({ id: 'ucursos:page', group: 'page', commands: ctx => pageCommands(ctx.document) });
    register({ id: 'ucursos:modules', group: 'modules', commands: ctx => moduleCommands(ctx.document, ctx.page) });
    register({ id: 'ucursos:sidebar', commands: ctx => sidebarCommands(ctx.document) });
    register({ id: 'ucursos:account', group: 'account', commands: ctx => accountCommands(ctx.document) });
    register({ id: 'ucursednt:links', group: 'extension', commands: () => extensionCommands() });
    register({ id: 'ucursos:shortcuts', group: 'shortcuts', commands: ctx => shortcutCommands(ctx.document) });
    register({ id: 'ucursednt:data', group: 'extension', commands: () => extensionDataCommands() });

    window.UcursedntCommands = {
        SETTINGS_KEY,
        RECENT_KEY,
        LANGUAGE_MODES,
        GROUPS,
        SERVICES,
        SUBTABS,
        service,
        detectLanguage,
        resolveLanguage,
        sanitizeSettings,
        getSettings,
        register,
        unregister,
        providers: () => Array.from(providers.keys()),
        collect,
        hrefKey,
        activate,
        FEATURE_TEXT,
        MODULE_CACHE_KEY,
        COMMON_COURSE_SERVICES,
        moduleSlugs,
        updateModuleCache,
        rememberCourseModules,
        shortcutServices
    };
})();
