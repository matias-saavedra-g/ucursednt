// utilities.js - Global shared helper functions for U-Cursedn't

(function() {
    'use strict';

    if (window.UcursedntUtils) return;

    window.UcursedntUtils = {
        
        // ── 1. Storage Utilities ─────────────────────────────────────────────
        // Storage.get/set/... usan storage.sync: configuración y datos que el usuario quiere en
        // todos sus equipos (funciones, logros, nombres de cursos, ponderador...). Storage.local
        // es para cachés y contadores que no vale la pena sincronizar (ver docs/STORAGE.md).
        // storage.sync tiene cuotas chicas: 120 escrituras/min, 1800/h, 8 KB por clave, 100 KB.
        Storage: {
            get: async function(key) {
                // Built-in safety check
                if (!window.UcursedntUtils.Browser.isExtensionContextValid()) {
                    window.UcursedntUtils.debug('Extension context invalidated, returning null');
                    return null;
                }
                try {
                    const result = await browser.storage.sync.get([key]);
                    return result[key] !== undefined ? result[key] : null;
                } catch (error) {
                    console.error(`Error getting storage item [${key}]:`, error);
                    return null;
                }
            },
            
            set: async function(key, value) {
                // Built-in safety check
                if (!window.UcursedntUtils.Browser.isExtensionContextValid()) {
                    window.UcursedntUtils.debug('Extension context invalidated, skipping set');
                    return;
                }
                try {
                    await browser.storage.sync.set({ [key]: value });
                } catch (error) {
                    console.error(`Error setting storage item [${key}]:`, error);
                }
            },

            getAll: async function() {
                try {
                    return await browser.storage.sync.get(null);
                } catch (error) {
                    console.error('Error getting all storage items:', error);
                    return {};
                }
            },

            remove: async function(key) {
                try {
                    await browser.storage.sync.remove([key]);
                } catch (error) {
                    console.error(`Error removing storage item [${key}]:`, error);
                }
            },

            clear: async function() {
                try {
                    await browser.storage.sync.clear();
                } catch (error) {
                    console.error('Error clearing storage:', error);
                }
            },

            local: {
                get: async function(key) {
                    if (!window.UcursedntUtils.Browser.isExtensionContextValid()) return null;
                    try {
                        const result = await browser.storage.local.get([key]);
                        return result[key] !== undefined ? result[key] : null;
                    } catch (error) {
                        console.error(`Error getting local storage item [${key}]:`, error);
                        return null;
                    }
                },

                // Como get, pero si la clave todavía está en storage.sync (versiones anteriores a
                // 26.12.1) la mueve a local. background.js migra todo al actualizar; esto cubre
                // las páginas que alcanzan a leer antes de que termine esa migración.
                getMigrated: async function(key) {
                    const local = window.UcursedntUtils.Storage.local;
                    const value = await local.get(key);
                    if (value !== null || !window.UcursedntUtils.Browser.isExtensionContextValid()) return value;
                    try {
                        const legacy = (await browser.storage.sync.get([key]))[key];
                        if (legacy === undefined) return null;
                        await browser.storage.local.set({ [key]: legacy });
                        await browser.storage.sync.remove([key]);
                        return legacy;
                    } catch (error) {
                        console.error(`Error migrating storage item [${key}]:`, error);
                        return null;
                    }
                },

                set: async function(key, value) {
                    if (!window.UcursedntUtils.Browser.isExtensionContextValid()) return;
                    try {
                        await browser.storage.local.set({ [key]: value });
                    } catch (error) {
                        console.error(`Error setting local storage item [${key}]:`, error);
                    }
                },

                remove: async function(key) {
                    try {
                        await browser.storage.local.remove([key]);
                    } catch (error) {
                        console.error(`Error removing local storage item [${key}]:`, error);
                    }
                },

                getAll: async function() {
                    try {
                        return await browser.storage.local.get(null);
                    } catch (error) {
                        console.error('Error getting all local storage items:', error);
                        return {};
                    }
                },

                clear: async function() {
                    try {
                        await browser.storage.local.clear();
                    } catch (error) {
                        console.error('Error clearing local storage:', error);
                    }
                }
            }
        },

        // ── 2. DOM & Clipboard Utilities ─────────────────────────────────────
        DOM: {
            copyToClipboard: async function(text) {
                try {
                    await navigator.clipboard.writeText(text);
                    return true;
                } catch (error) {
                    window.UcursedntUtils.debug('Clipboard API failed, using fallback:', error);
                    // Fallback for older contexts
                    try {
                        const textArea = document.createElement('textarea');
                        textArea.value = text;
                        textArea.style.position = 'fixed';
                        textArea.style.left = '-999999px';
                        document.body.appendChild(textArea);
                        textArea.select();
                        const successful = document.execCommand('copy');
                        document.body.removeChild(textArea);
                        return successful;
                    } catch (fallbackError) {
                        console.error('Fallback copy failed:', fallbackError);
                        return false;
                    }
                }
            },

            // Para interpolar texto en plantillas HTML (también escapa la comilla simple)
            escapeHTML: function(value) {
                return String(value)
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;')
                    .replace(/'/g, '&#39;');
            },

            getHTML: function(element) {
                return element.innerHTML;
            },

            // setTrustedHTML / appendTrustedHTML: insertan HTML parseado con DOMParser. NO es un
            // sanitizador (equivale a innerHTML: los atributos on* se ejecutan). Úsalos solo con HTML
            // constante o con valores pasados por escapeHTML; para datos de la página o del usuario
            // construye los nodos con DOM.el() o textContent.
            setTrustedHTML: function(element, htmlString) {
                element.replaceChildren();
                window.UcursedntUtils.DOM.appendTrustedHTML(element, htmlString);
            },

            appendTrustedHTML: function(element, htmlString) {
                const doc = new DOMParser().parseFromString(String(htmlString), 'text/html');
                // Nodo por nodo para no topar con límites de pila en textos enormes
                while (doc.body.firstChild) {
                    element.appendChild(doc.body.firstChild);
                }
            },

            // Constructor de nodos para datos dinámicos: el('a', { href, className: 'x' }, 'texto', otroNodo).
            // Las cadenas hijas se insertan como texto; attrs con on* no se aceptan (usa addEventListener).
            el: function(tag, attrs = {}, ...children) {
                const element = document.createElement(tag);
                Object.entries(attrs || {}).forEach(([name, value]) => {
                    if (value === null || value === undefined || value === false) return;
                    if (/^on/i.test(name)) throw new Error(`DOM.el: usa addEventListener en vez de ${name}`);
                    if (name === 'className') element.className = value;
                    else if (name === 'dataset') Object.assign(element.dataset, value);
                    else if (name in element && typeof value !== 'string') element[name] = value;
                    else element.setAttribute(name, value === true ? '' : String(value));
                });
                children.flat().forEach(child => {
                    if (child === null || child === undefined || child === false) return;
                    element.append(child instanceof Node ? child : String(child));
                });
                return element;
            }
        },

        // ── 3. Browser & Extension Utilities ─────────────────────────────────
        Browser: {
            isExtensionContextValid: function() {
                return typeof browser !== 'undefined' && browser.runtime && browser.runtime.id;
            }
        },

        // ── 3b. Funciones activas ────────────────────────────────────────────
        // Única regla para saber si una función está activa: lo que diga settings.features[id]
        // si es booleano; si no (nunca se abrió la configuración, o la función es posterior a
        // la última visita), el valor por defecto del catálogo (defaultEnabled, activa salvo que
        // diga false). El almacenamiento se lee una sola vez por página y se comparte entre todos
        // los scripts. Requiere catalog.js cargado antes de llamar a isEnabled.
        Settings: {
            KEY: 'settings',
            _ready: null,

            // Promise<{ [id]: boolean }> con lo guardado (puede estar vacío)
            ready: function() {
                const Settings = window.UcursedntUtils.Settings;
                if (!Settings._ready) {
                    Settings._ready = window.UcursedntUtils.Storage.get(Settings.KEY).then(stored =>
                        stored && stored.features && typeof stored.features === 'object' ? stored.features : {}
                    );
                }
                return Settings._ready;
            },

            // Versión síncrona sobre un objeto features ya leído
            isEnabledIn: function(features, id) {
                const value = features ? features[id] : undefined;
                if (typeof value === 'boolean') return value;
                const Catalog = window.UcursedntCatalog;
                const entry = Catalog && Catalog.findFeature ? Catalog.findFeature(id) : null;
                return !entry || entry.defaultEnabled !== false;
            },

            isEnabled: async function(id) {
                const Settings = window.UcursedntUtils.Settings;
                return Settings.isEnabledIn(await Settings.ready(), id);
            },

            // Avisa cuando cambia la configuración (p. ej. desde /ucursednt/ en otra pestaña)
            onChange: function(listener) {
                browser.storage.onChanged.addListener((changes, area) => {
                    if (area !== 'sync' || !changes.settings) return;
                    const next = changes.settings.newValue;
                    const features = next && next.features && typeof next.features === 'object' ? next.features : {};
                    window.UcursedntUtils.Settings._ready = Promise.resolve(features);
                    listener(features);
                });
            }
        },

        // ── 3c. Flags de "primera vez" (logros por interacción) ─────────────
        // Escribe key = true solo si todavía no está en true, para no gastar la cuota de
        // escritura de storage.sync. Devuelve true si esta llamada lo marcó.
        Flags: {
            _set: {},

            setOnce: async function(key) {
                const Flags = window.UcursedntUtils.Flags;
                if (Flags._set[key]) return false;
                Flags._set[key] = true;
                if (await window.UcursedntUtils.Storage.get(key) === true) return false;
                await window.UcursedntUtils.Storage.set(key, true);
                return true;
            }
        },

        // ── 4. U-Cursos Specific Utilities ───────────────────────────────────
        Ucursos: {
            isForumPage: function(url = window.location.pathname) {
                return /\/(foro[_\/])/.test(url);
            },

            getCourseName: function() {
                const h1 = document.querySelector('.curso h1');
                if (!h1) return null;

                return Array.from(h1.childNodes)
                    .filter(node => node.nodeType === Node.TEXT_NODE)
                    .map(node => node.nodeValue)
                    .join('')
                    .trim();
            },

            // Partes de una URL de U-Cursos. kind: 'course' (/<inst>/<año>/<semestre>/<código>/<sección>/…),
            // 'community' (lo mismo con semestre 0), 'user' (/usuario/<hash>/…), 'extension'
            // (/ucursednt/ y /logros/, páginas propias de la extensión) u 'other'.
            parseUrl: function(loc = window.location) {
                const parts = String(loc.pathname || '/').split('/').filter(Boolean);
                const result = { kind: 'other', parts };
                if (parts[0] === 'usuario' && parts[1]) {
                    return Object.assign(result, { kind: 'user', userHash: parts[1], module: parts[2] || null, rest: parts.slice(3) });
                }
                if (parts[0] === 'ucursednt' || parts[0] === 'logros') {
                    return Object.assign(result, { kind: 'extension', module: parts[0] });
                }
                if (parts.length >= 5 && /^\d{4}$/.test(parts[1]) && /^\d+$/.test(parts[2])) {
                    return Object.assign(result, {
                        kind: parts[2] === '0' ? 'community' : 'course',
                        campus: parts[0],
                        year: Number(parts[1]),
                        semester: Number(parts[2]),
                        code: parts[3],
                        section: parts[4],
                        module: parts[5] || null,
                        rest: parts.slice(6),
                        coursePath: parts.slice(0, 5).join('/')
                    });
                }
                return result;
            },

            // Página de un curso o de una comunidad (tiene su propio .curso h1 con el nombre)
            isCoursePage: function(loc = window.location) {
                const kind = window.UcursedntUtils.Ucursos.parseUrl(loc).kind;
                return kind === 'course' || kind === 'community';
            },

            // Hash del usuario con sesión iniciada (el widget del perfil trae la clase "usuario.<hash>")
            userHash: function() {
                const widget = document.querySelector('#widget_perfil');
                const cls = widget ? Array.from(widget.classList).find(c => c.startsWith('usuario.')) : null;
                return cls ? cls.slice('usuario.'.length) : null;
            },

            isLoggedIn: function() {
                return !!document.body && document.body.classList.contains('logeado');
            },

            // Tabla de notas del alumno (la comparten la copia de notas y el ponderador)
            findGradesTable: function() {
                return Array.from(document.querySelectorAll('#body table')).find(table =>
                    table.querySelector('thead th') && table.querySelector('tr.separador, tbody tr td h1')
                ) || null;
            },

            // Lectura de foros (la comparten forumInteraction.js y forumDownload.js). Funciona en la
            // página viva y en documentos descargados con DOMParser. Los posts raíz contienen a sus
            // respuestas anidadas, así que todo se busca desde el .container propio de cada post.
            // muchoTexto.js mete el contenido de los posts largos en div.mucho-texto-content.
            Forum: {
                THREAD: 'div[id^="raiz_"]',
                POST: '.msg',

                // Texto con saltos de línea; funciona aunque el post esté colapsado (display: none)
                readContent: function(contentElement) {
                    if (!contentElement) return '';
                    const clone = contentElement.cloneNode(true);
                    clone.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
                    clone.querySelectorAll('p, li, tr, h1, h2, h3').forEach(block => block.append('\n'));
                    clone.querySelectorAll('td').forEach(cell => cell.append('\t'));
                    return clone.textContent.replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
                },

                // .tiempo_rel trae varias versiones de la fecha; la de "excel" es la completa
                readTime: function(timeElement) {
                    if (!timeElement) return '';
                    const full = timeElement.querySelector('.only-excel');
                    return (full || timeElement).textContent.trim();
                },

                contentElement: function(post) {
                    return post.querySelector(':scope > .container > .texto > .ta, :scope > .container > .texto > .mucho-texto-content > .ta');
                },

                // { id, isRoot, type: 'original'|'respuesta', title, author, time, content } ('' si falta)
                parsePost: function(post, thread) {
                    const Forum = window.UcursedntUtils.Ucursos.Forum;
                    const isRoot = post.classList.contains('raiz');
                    const header = isRoot && thread ? thread.querySelector(':scope > .sticky h2') : null;
                    const author = post.querySelector(':scope > .container > .autor .usuario') || (header && header.querySelector('a.usuario'));
                    const time = post.querySelector(':scope > .container > .autor .tiempo_rel') || (header && header.querySelector('.tiempo_rel'));
                    const title = isRoot && thread ? thread.querySelector('#mensaje-titulo') : null;
                    return {
                        id: (post.id || '').replace('mensaje_', ''),
                        isRoot,
                        type: isRoot ? 'original' : 'respuesta',
                        title: title ? title.textContent.trim() : '',
                        author: author ? author.textContent.trim() : '',
                        time: Forum.readTime(time),
                        content: Forum.readContent(Forum.contentElement(post))
                    };
                },

                // { threadId, title, theme, posts: [parsePost…] }
                parseThread: function(thread) {
                    const Forum = window.UcursedntUtils.Ucursos.Forum;
                    const title = thread.querySelector('#mensaje-titulo');
                    const theme = thread.querySelector('.pill.rainbow a');
                    return {
                        threadId: thread.id.replace('raiz_', ''),
                        title: title ? title.textContent.trim() : '',
                        theme: theme ? theme.textContent.trim() : '',
                        posts: Array.from(thread.querySelectorAll(Forum.POST)).map(post => Forum.parsePost(post, thread))
                    };
                },

                parseDocument: function(doc) {
                    const Forum = window.UcursedntUtils.Ucursos.Forum;
                    return Array.from(doc.querySelectorAll(Forum.THREAD)).map(Forum.parseThread);
                }
            },

            getTasksUrl: function(campus, year, semester, courseId, courseSubId) {
                return `https://www.u-cursos.cl/${campus}/${year}/${semester}/${courseId}/${courseSubId}/tareas/`;
            },
            
            // Helper for downloading JSON representations (for forums/ical)
            toJSON: function(data) {
                return JSON.stringify(data, null, 2);
            }
        },

        // ── 5. Date & Time Utilities ─────────────────────────────────────────
        Date: {
            startOfWeek: function(date) {
                const d = new Date(date.getTime());
                const day = d.getDay();
                // Adjust to make Monday the start of the week
                const diff = d.getDate() - day + (day === 0 ? -6 : 1);
                d.setDate(diff);
                d.setHours(0, 0, 0, 0);
                return d;
            }
        },

        // ── 5b. Versiones AA.MM.V (compara número a número; > 0 si a es más nueva) ──
        Version: {
            compare: function(a, b) {
                const pa = String(a || '0').split('.').map(Number);
                const pb = String(b || '0').split('.').map(Number);
                for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
                    const diff = (pa[i] || 0) - (pb[i] || 0);
                    if (diff) return diff;
                }
                return 0;
            }
        },

        // ── 6. Achievements Utilities ────────────────────────────────────────
        // Los logros desbloqueados se guardan como { [id]: timestamp } y nunca se
        // quitan, aunque luego se desactive la función que los otorgó.
        Achievements: {
            STORAGE_KEY: 'unlockedAchievements',

            getUnlocked: async function() {
                const unlocked = await window.UcursedntUtils.Storage.get(window.UcursedntUtils.Achievements.STORAGE_KEY);
                return unlocked && typeof unlocked === 'object' ? unlocked : {};
            },

            unlock: async function(ids) {
                const list = (Array.isArray(ids) ? ids : [ids]).filter(Boolean);
                const unlocked = await window.UcursedntUtils.Achievements.getUnlocked();
                const now = Date.now();
                let changed = false;

                list.forEach(id => {
                    if (!unlocked[id]) {
                        unlocked[id] = now;
                        changed = true;
                    }
                });

                if (changed) {
                    await window.UcursedntUtils.Storage.set(window.UcursedntUtils.Achievements.STORAGE_KEY, unlocked);
                }
                return unlocked;
            }
        },

        // ── 7. Asistentes de IA web ──────────────────────────────────────────
        // En vez de llamar a una API, abre el asistente en una pestaña nueva con el
        // prompt ya escrito (parámetro ?q=). Si el proveedor no acepta prompt por URL,
        // o el texto es demasiado largo para una URL, se copia al portapapeles.
        //
        // Cómo recibe cada proveedor el texto por enlace:
        //   - `url` + `param`: se arma `${url}?${param}=<prompt>`.
        //   - `template`: URL con `%s` donde va el prompt (para URLs que ya traen su propia
        //     consulta, como Google). `url` queda como página a abrir si hay que pegar el texto.
        //   - sin ninguno (Gemini): no acepta texto por enlace, siempre se copia.
        // `maxUrlLength` reemplaza a `MAX_URL_LENGTH` para ese proveedor. `attach: false` lo
        // excluye de adjuntar archivos (eso pide un permiso de sitio que no se puede agregar).
        AI: {
            SETTINGS_KEY: 'aiProviderSettings',
            MAX_URL_LENGTH: 7500,

            PROVIDERS: {
                claude: { label: 'Claude', url: 'https://claude.ai/new', param: 'q' },
                chatgpt: { label: 'ChatGPT', url: 'https://chatgpt.com/', param: 'q' },
                gemini: { label: 'Gemini', url: 'https://gemini.google.com/app', param: null },
                perplexity: { label: 'Perplexity', url: 'https://www.perplexity.ai/search', param: 'q' },
                google: {
                    label: 'Google (Modo IA)',
                    url: 'https://www.google.com/search?udm=50',
                    template: 'https://www.google.com/search?udm=50&q=%s',
                    maxUrlLength: 4000,
                    attach: false
                }
            },

            DEFAULT_INSTRUCTIONS: 'Te comparto contenido de U-Cursos, la plataforma docente de la Universidad de Chile. Respóndeme en español de Chile, de forma clara y concisa.',

            getSettings: async function() {
                const AI = window.UcursedntUtils.AI;
                const stored = await window.UcursedntUtils.Storage.get(AI.SETTINGS_KEY) || {};
                return {
                    provider: AI.PROVIDERS[stored.provider] ? stored.provider : 'claude',
                    instructions: typeof stored.instructions === 'string' ? stored.instructions : AI.DEFAULT_INSTRUCTIONS
                };
            },

            buildPrompt: function(text, instructions) {
                return instructions && instructions.trim() ? `${instructions.trim()}\n\n${text}` : text;
            },

            // ¿Este proveedor recibe el texto en el enlace?
            acceptsLink: function(provider) {
                return Boolean(provider.template || provider.param);
            },

            // ¿Se le puede adjuntar un archivo? (necesita un permiso de sitio propio)
            canAttach: function(providerId) {
                const provider = window.UcursedntUtils.AI.PROVIDERS[providerId];
                return Boolean(provider) && provider.attach !== false;
            },

            // URL que abre el asistente con el prompt ya escrito, o null si no corresponde
            // (no acepta texto por enlace o el enlace queda demasiado largo)
            buildUrl: function(provider, prompt) {
                const AI = window.UcursedntUtils.AI;
                let candidate = null;
                if (provider.template) candidate = provider.template.split('%s').join(encodeURIComponent(prompt));
                else if (provider.param) candidate = `${provider.url}?${provider.param}=${encodeURIComponent(prompt)}`;
                if (candidate === null) return null;
                return candidate.length <= (provider.maxUrlLength || AI.MAX_URL_LENGTH) ? candidate : null;
            },

            // Debe llamarse desde un gesto del usuario (click, change) para que el navegador permita abrir la pestaña
            send: async function(providerId, text) {
                const Utils = window.UcursedntUtils;
                const AI = Utils.AI;
                const settings = await AI.getSettings();
                const provider = AI.PROVIDERS[providerId] || AI.PROVIDERS[settings.provider];
                const prompt = AI.buildPrompt(text, settings.instructions);

                const linked = AI.buildUrl(provider, prompt);
                const url = linked || provider.url;
                const viaClipboard = linked === null;

                // Copiar antes de abrir: con la pestaña nueva enfocada el portapapeles ya no está disponible
                let copied = false;
                if (viaClipboard) copied = await Utils.DOM.copyToClipboard(prompt);

                window.open(url, '_blank', 'noopener');

                if (viaClipboard) {
                    Utils.UI.toast(copied
                        ? { eyebrow: provider.label, title: 'Texto copiado al portapapeles', message: AI.acceptsLink(provider)
                            ? `Es muy largo para enviarlo directo. Pégalo en ${provider.label} con Ctrl+V.`
                            : `${provider.label} no acepta texto por enlace. Pégalo con Ctrl+V.` }
                        : { eyebrow: provider.label, title: 'No se pudo copiar el texto', message: 'Copia el contenido manualmente y pégalo en el asistente.' });
                }

                await Utils.Flags.setOnce('aiProviderFirstUse');
                return { provider: provider.label, viaClipboard, copied };
            },

            // Adjuntar archivos (material docente): el archivo se descarga aquí con la sesión de
            // U-Cursos y el background lo adjunta en la pestaña del asistente (js/aiAttach.js).
            // Requiere el permiso opcional sobre el sitio del asistente; si falta, el background
            // abre aiPermission.html para pedirlo.
            MAX_FILE_BYTES: 30 * 1024 * 1024,

            MIME_TYPES: {
                pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
                txt: 'text/plain', csv: 'text/csv', zip: 'application/zip',
                docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
                xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            },

            sendFile: async function(providerId, file, text) {
                const Utils = window.UcursedntUtils;
                const AI = Utils.AI;
                const settings = await AI.getSettings();
                // Solo los asistentes con permiso de sitio reciben archivos; si el elegido (o el
                // predeterminado) es solo de texto, como Google, se usa Claude
                const id = [providerId, settings.provider].find(candidate => AI.canAttach(candidate)) || 'claude';

                const response = await fetch(file.url, { credentials: 'include' });
                if (!response.ok) throw new Error(`No se pudo descargar el archivo (HTTP ${response.status})`);
                const blob = await response.blob();
                // Con la sesión expirada U-Cursos responde con una página HTML en vez del archivo
                if (blob.type.startsWith('text/html')) throw new Error('U-Cursos no entregó el archivo. ¿Expiró tu sesión?');
                if (blob.size > AI.MAX_FILE_BYTES) throw new Error('El archivo pesa más de 30 MB');

                const extension = (file.name.split('.').pop() || '').toLowerCase();
                const type = blob.type && blob.type !== 'application/octet-stream' ? blob.type : (AI.MIME_TYPES[extension] || 'application/octet-stream');
                const data = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
                    reader.onerror = () => reject(reader.error);
                    reader.readAsDataURL(blob);
                });

                const result = await browser.runtime.sendMessage({
                    type: 'ucd-ai-send-file',
                    provider: id,
                    prompt: AI.buildPrompt(text, settings.instructions),
                    file: { name: file.name, type, data }
                });

                // Solo cuando de verdad se abre el asistente (no si falta el permiso)
                if (result && result.status === 'attaching') await Utils.Flags.setOnce('aiProviderFirstUse');
                return Object.assign({ provider: AI.PROVIDERS[id].label }, result);
            }
        },

        // ── 7b. Exportar tablas (copiar a planillas y descargar CSV) ─────────
        // Google Sheets, Excel y LibreOffice Calc en español usan coma decimal; en ese caso
        // el CSV va separado por ";" (lo que esperan esos programas) y los números con coma.
        Export: {
            DECIMAL_KEY: 'exportDecimalSeparator',

            getDecimal: async function() {
                const value = await window.UcursedntUtils.Storage.get(window.UcursedntUtils.Export.DECIMAL_KEY);
                return value === ',' ? ',' : '.';
            },

            setDecimal: async function(value) {
                await window.UcursedntUtils.Storage.set(window.UcursedntUtils.Export.DECIMAL_KEY, value === ',' ? ',' : '.');
            },

            // Números (o textos numéricos como "3.1") con el separador decimal elegido
            formatNumber: function(value, decimal) {
                if (value === null || value === undefined || value === '') return '';
                const text = String(value).trim();
                if (!/^-?\d+([.,]\d+)?$/.test(text)) return text;
                return decimal === ',' ? text.replace('.', ',') : text.replace(',', '.');
            },

            // rows: string[][] → texto delimitado (TSV para pegar, CSV para descargar)
            toDelimited: function(rows, separator) {
                const escape = (cell) => {
                    const text = String(cell === null || cell === undefined ? '' : cell);
                    if (separator === '\t') return text.replace(/[\t\r\n]+/g, ' ');
                    return /["\r\n]/.test(text) || text.includes(separator) ? `"${text.replace(/"/g, '""')}"` : text;
                };
                return rows.map(row => row.map(escape).join(separator)).join('\r\n');
            },

            csvSeparator: function(decimal) {
                return decimal === ',' ? ';' : ',';
            },

            download: function(content, filename, mime = 'text/csv') {
                // BOM para que Excel detecte UTF-8 (tildes y ñ); solo en formatos de texto (no en JSON)
                const bom = mime.startsWith('text/') ? '﻿' : '';
                const blob = new Blob([bom + content], { type: `${mime};charset=utf-8` });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = filename;
                document.body.appendChild(link);
                link.click();
                setTimeout(() => { link.remove(); URL.revokeObjectURL(url); }, 1000);
            },

            slug: function(text, fallback = 'u-cursos') {
                const clean = String(text || '')
                    .normalize('NFD').replace(/[̀-ͯ]/g, '')
                    .replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_').slice(0, 60);
                return clean || fallback;
            }
        },

        // ── 8. Toasts (estilo notificación de Steam) ────────────────────────
        UI: {
            // Inserta (una sola vez) un <style id="…"> en el <head>
            injectStyles: function(id, css) {
                if (document.getElementById(id)) return;
                const style = document.createElement('style');
                style.id = id;
                style.textContent = css;
                (document.head || document.documentElement).appendChild(style);
            },

            // Insignia con un número (tareas pendientes, novedades por sección). Usa la clase nativa
            // .nuevo de U-Cursos (la de los contadores del menú), así toma los colores del tema.
            // Con count 0 o vacío quita la insignia. Devuelve el elemento o null.
            badge: function(host, count, { className = '', title = '' } = {}) {
                window.UcursedntUtils.UI.injectStyles('ucd-badge-styles', `
                    .nuevo.ucd-badge { display: inline-block; box-sizing: border-box; text-align: center; vertical-align: middle; }
                    .nuevo.ucd-badge.ucd-badge-many { font-size: .5em; }
                `);
                let badge = host.querySelector(':scope > .ucd-badge');
                if (!count || count <= 0) {
                    if (badge) badge.remove();
                    return null;
                }
                if (!badge) {
                    badge = document.createElement('span');
                    host.appendChild(badge);
                }
                badge.className = `nuevo ucd-badge ${className}`.trim();
                badge.classList.toggle('ucd-badge-many', count > 99);
                badge.textContent = count > 99 ? '99+' : String(count);
                if (title) badge.title = title;
                return badge;
            },

            // U-Cursos da a todo <button> el aspecto de .boton (azul). Para botones de solo ícono
            // (colapsar, renombrar, copiar) esta clase lo quita y hereda el color del texto.
            ensureIconButtonStyles: function() {
                window.UcursedntUtils.UI.injectStyles('ucd-icon-btn-styles', `
                    button.ucd-icon-btn, button.ucd-icon-btn:hover, button.ucd-icon-btn:focus {
                        background: none; border: 0; box-shadow: none; margin: 0; padding: 4px;
                        color: inherit; font: inherit; line-height: 1; cursor: pointer; border-radius: 3px;
                        display: inline-flex; align-items: center; gap: .3em; vertical-align: middle;
                    }
                    button.ucd-icon-btn:hover { background: color-mix(in srgb, currentColor 12%, transparent); }
                    button.ucd-icon-btn:focus-visible { outline: 2px solid color-mix(in srgb, currentColor 55%, transparent); outline-offset: 1px; }
                `);
            },

            // Efecto "dock" de macOS: al pasar el cursor por un ítem, él y sus vecinos se agrandan un poco.
            // Lo usa navigationAnimations.js en la barra de módulos y en el menú lateral.
            DOCK_SCALES: [1.1, 1.05, 1.01],

            dockEffect: function(container, items, { onEnter } = {}) {
                const scales = window.UcursedntUtils.UI.DOCK_SCALES;
                if (!container || !items.length) return;
                items.forEach((item, index) => {
                    item.addEventListener('mouseenter', () => {
                        items.forEach((other, i) => {
                            const scale = scales[Math.abs(i - index)] || 1;
                            other.style.transform = scale !== 1 ? `scale(${scale})` : '';
                        });
                        if (onEnter) onEnter(item, index);
                    });
                });
                container.addEventListener('mouseleave', () => items.forEach(item => { item.style.transform = ''; }));
            },

            // Botón en la barra de módulos de U-Cursos (ul.modulos), con el mismo marcado que los
            // nativos: <li class="servicio"><a href><img><span>. Es un enlace real (se puede abrir en
            // otra pestaña). Si se indica flag, el logro por interacción se guarda antes de navegar.
            moduleButton: function({ id, href, icon, label, flag, selected = false }) {
                const menu = document.querySelector('ul.modulos');
                if (!menu || (id && document.getElementById(id))) return null;

                const item = document.createElement('li');
                item.className = 'servicio';
                if (id) item.id = id;
                if (selected) {
                    menu.querySelectorAll(':scope > li.servicio.sel').forEach(li => li.classList.remove('sel'));
                    item.classList.add('sel');
                }

                const link = document.createElement('a');
                link.href = href;
                const img = document.createElement('img');
                img.alt = '';
                img.src = icon;
                const text = document.createElement('span');
                text.textContent = label;
                link.append(img, ' ', text);

                if (flag) {
                    link.addEventListener('click', async (event) => {
                        const newTab = event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
                        if (newTab) {
                            window.UcursedntUtils.Flags.setOnce(flag);
                            return;
                        }
                        // Guardar primero: si se navega antes, la escritura se puede perder
                        event.preventDefault();
                        try { await window.UcursedntUtils.Flags.setOnce(flag); } finally { location.href = link.href; }
                    });
                }

                item.appendChild(link);
                menu.appendChild(item);
                return item;
            },

            // Barra de acciones de la extensión (copiar, CSV…). Usa enlaces y selects nativos de
            // U-Cursos, así toma los colores del tema activo; solo define el espaciado.
            ensureToolbarStyles: function() {
                if (document.getElementById('ucd-toolbar-styles')) return;
                const style = document.createElement('style');
                style.id = 'ucd-toolbar-styles';
                style.textContent = `
                    .ucd-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: .35em 1.1em; margin: .4em 0 .8em; }
                    .ucd-toolbar .ucd-toolbar-group { display: inline-flex; flex-wrap: wrap; align-items: center; gap: .35em 1.1em; }
                    .ucd-toolbar .ucd-toolbar-label { opacity: .7; }
                    .ucd-toolbar a.ucd-tb-action { white-space: nowrap; cursor: pointer; }
                    .ucd-toolbar a.ucd-tb-action > i { margin-right: .3em; }
                    .ucd-toolbar a.file.csv { padding-left: 20px; background-size: 16px 16px; }
                    .ucd-toolbar label { display: inline-flex; align-items: center; gap: .4em; margin: 0; font-weight: inherit; }
                `;
                document.head.appendChild(style);
                window.UcursedntUtils.UI.ensureSelectStyles();
            },

            // Enlace de acción con ícono Font Awesome (incluido en U-Cursos). Al hacer clic muestra
            // un check durante 1,5 s. onClick puede devolver false para no mostrarlo.
            toolbarAction: function({ icon, label, title, className = '', onClick }) {
                const link = document.createElement('a');
                link.href = '#';
                link.setAttribute('role', 'button');
                link.className = `ucd-tb-action ${className}`.trim();
                if (title) link.title = title;
                const iconEl = document.createElement('i');
                if (icon) iconEl.className = icon;
                const text = document.createElement('span');
                text.textContent = label;
                if (icon) link.appendChild(iconEl);
                link.appendChild(text);
                link.addEventListener('click', async (event) => {
                    event.preventDefault();
                    let ok;
                    try { ok = await onClick(event); } catch (error) { console.error(error); ok = false; }
                    if (ok === false || !icon) return;
                    iconEl.className = 'fa-regular fa-check';
                    clearTimeout(link._ucdTimer);
                    link._ucdTimer = setTimeout(() => { iconEl.className = icon; }, 1500);
                });
                return link;
            },

            // Select "Decimales: 3.1 / 3,1" compartido por las funciones de copia
            decimalSelect: async function(onChange) {
                const Export = window.UcursedntUtils.Export;
                const label = document.createElement('label');
                label.title = 'Separador decimal al copiar o descargar. Usa coma si tu planilla está en español.';
                const text = document.createElement('span');
                text.className = 'ucd-toolbar-label';
                text.textContent = 'Decimales';
                const select = document.createElement('select');
                select.className = 'ucd-select';
                [['.', 'Punto (3.5)'], [',', 'Coma (3,5)']].forEach(([value, name]) => {
                    const option = document.createElement('option');
                    option.value = value;
                    option.textContent = name;
                    select.appendChild(option);
                });
                select.value = await Export.getDecimal();
                select.addEventListener('change', async () => {
                    await Export.setDecimal(select.value);
                    if (typeof onChange === 'function') onChange(select.value);
                });
                label.append(text, select);
                return label;
            },

            // Select compacto que conserva el estilo nativo del tema de U-Cursos (como #escala o #id_tema).
            // Lo comparten el selector de temas del footer y las funciones IA del foro.
            ensureSelectStyles: function() {
                if (document.getElementById('ucd-select-styles')) return;
                const style = document.createElement('style');
                style.id = 'ucd-select-styles';
                style.textContent = `
                    select.ucd-select {
                        height: auto; margin: 0; padding: .25em .45em;
                        font-size: inherit; line-height: 1.4; max-width: 100%;
                        vertical-align: middle; cursor: pointer;
                    }
                    select.ucd-select:focus-visible {
                        outline: 2px solid color-mix(in srgb, currentColor 55%, transparent);
                        outline-offset: 2px;
                    }
                `;
                document.head.appendChild(style);
            },

            MAX_VISIBLE: 3,
            _queue: [],
            _visible: 0,

            _ensureContainer: function() {
                let container = document.getElementById('ucd-toasts');
                if (container) return container;

                if (!document.getElementById('ucd-toast-styles')) {
                    const style = document.createElement('style');
                    style.id = 'ucd-toast-styles';
                    style.textContent = `
                        #ucd-toasts {
                            position: fixed; right: 20px; bottom: 92px; z-index: 100001;
                            display: flex; flex-direction: column-reverse; gap: 8px;
                            pointer-events: none;
                        }
                        .ucd-toast {
                            --ucd-toast-accent: #66c0f4;
                            width: 300px; max-width: calc(100vw - 40px); box-sizing: border-box;
                            display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 12px; align-items: center;
                            padding: 12px 14px;
                            background: linear-gradient(180deg, #2e3c4f 0%, #1c2532 100%);
                            color: #e6edf3; border-radius: 4px;
                            box-shadow: 0 10px 28px rgba(0, 0, 0, .45), inset 0 1px 0 rgba(255, 255, 255, .07);
                            font-family: 'Open Sans', 'Segoe UI', Arial, sans-serif; font-size: 13px; line-height: 1.35;
                            pointer-events: auto; cursor: pointer;
                            transform: translateY(24px); opacity: 0;
                            transition: transform .35s cubic-bezier(.2, .8, .2, 1), opacity .35s ease;
                        }
                        .ucd-toast.is-in { transform: translateY(0); opacity: 1; }
                        .ucd-toast.is-out { transform: translateY(12px); opacity: 0; }
                        .ucd-toast-icon { width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; color: var(--ucd-toast-accent); }
                        .ucd-toast-icon > svg { width: 28px; height: 28px; }
                        .ucd-toast-eyebrow { display: block; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: #8fa3b8; }
                        .ucd-toast-title { display: block; font-weight: 700; font-size: 14px; color: #fff; overflow-wrap: anywhere; }
                        .ucd-toast-message { display: block; margin-top: 2px; color: #b8c4d0; overflow-wrap: anywhere; }
                        .ucd-toast-message strong { color: var(--ucd-toast-accent); font-weight: 600; }
                        .ucd-toast-medal { position: relative; width: 48px; height: 52px; }
                        .ucd-toast-medal > svg { position: absolute; inset: 0; width: 100%; height: 100%; }
                        .ucd-toast-medal .ucd-medal-fill { fill: color-mix(in srgb, var(--ucd-toast-accent) 22%, #1c2532); stroke: var(--ucd-toast-accent); stroke-width: 3; }
                        .ucd-toast-medal .ucd-medal-inner { fill: none; stroke: var(--ucd-toast-accent); stroke-width: 1; opacity: .5; }
                        .ucd-toast-medal .ucd-entry-icon {
                            position: absolute; left: 50%; top: 50%; width: 26px; height: 26px; transform: translate(-50%, -50%);
                            display: flex; align-items: center; justify-content: center; color: var(--ucd-toast-accent);
                        }
                        .ucd-toast-medal .ucd-entry-icon svg { width: 18px; height: 18px; }
                        @media (prefers-reduced-motion: reduce) {
                            .ucd-toast { transition: opacity .2s ease; transform: none !important; }
                        }
                    `;
                    document.head.appendChild(style);
                }

                container = document.createElement('div');
                container.id = 'ucd-toasts';
                container.setAttribute('role', 'status');
                container.setAttribute('aria-live', 'polite');
                document.body.appendChild(container);
                return container;
            },

            // options: { eyebrow, title, message (texto), messageHTML (HTML de confianza), iconHTML, accent, duration, onDone }
            toast: function(options) {
                const UI = window.UcursedntUtils.UI;
                if (!document.body) return;
                if (UI._visible >= UI.MAX_VISIBLE) {
                    UI._queue.push(options);
                    return;
                }
                UI._show(options);
            },

            _show: function(options) {
                const Utils = window.UcursedntUtils;
                const UI = Utils.UI;
                const container = UI._ensureContainer();
                const { eyebrow = "U-Cursedn't", title = '', message = '', messageHTML = '', iconHTML, accent, duration = 5500, onDone } = options;

                const toast = document.createElement('div');
                toast.className = 'ucd-toast';
                if (accent) toast.style.setProperty('--ucd-toast-accent', accent);

                const iconBox = document.createElement('div');
                iconBox.className = 'ucd-toast-icon';
                Utils.DOM.setTrustedHTML(iconBox, iconHTML || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/></svg>');

                const text = document.createElement('div');
                const eyebrowEl = document.createElement('span');
                eyebrowEl.className = 'ucd-toast-eyebrow';
                eyebrowEl.textContent = eyebrow;
                const titleEl = document.createElement('span');
                titleEl.className = 'ucd-toast-title';
                titleEl.textContent = title;
                text.append(eyebrowEl, titleEl);
                if (message || messageHTML) {
                    const messageEl = document.createElement('span');
                    messageEl.className = 'ucd-toast-message';
                    if (messageHTML) Utils.DOM.setTrustedHTML(messageEl, messageHTML);
                    else messageEl.textContent = String(message);
                    text.appendChild(messageEl);
                }

                toast.append(iconBox, text);
                container.appendChild(toast);
                UI._visible++;
                requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('is-in')));

                let closed = false;
                const close = () => {
                    if (closed) return;
                    closed = true;
                    toast.classList.add('is-out');
                    setTimeout(() => {
                        toast.remove();
                        UI._visible--;
                        if (typeof onDone === 'function') onDone();
                        const next = UI._queue.shift();
                        if (next) UI._show(next);
                    }, 400);
                };
                toast.addEventListener('click', close);
                setTimeout(close, duration);
            }
        }
    };

    // ── 9. Registro de depuración ────────────────────────────────────────
    // Silencioso por defecto. Para verlo en U-Cursos: localStorage.ucursedntDebug = '1' en la
    // consola de la página y recargar.
    let debugEnabled = false;
    try { debugEnabled = window.localStorage.getItem('ucursedntDebug') === '1'; } catch (e) {}
    window.UcursedntUtils.debug = function(...args) {
        if (debugEnabled) console.debug("[U-Cursedn't]", ...args);
    };

    // ── 10. Alias global (lo usan forumDownload.js y tareaPrefill.js) ────
    // Avisos: toast en vez de alert() bloqueante
    window.showExtensionAlert = function(message) {
        window.UcursedntUtils.UI.toast({ title: String(message) });
    };

})();