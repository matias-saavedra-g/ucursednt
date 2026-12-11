// forumInteraction.js - Forum interaction features for U-Cursos
// Agrega a cada post un <select> nativo "Funciones IA" para copiar el post o el hilo,
// o enviarlo a un asistente web (Claude, ChatGPT, Gemini, Perplexity o Google en Modo IA).

(async function() {
    'use strict';

    // Check if already loaded to prevent duplicate initialization
    if (window.forumInteractionLoaded) {
        return;
    }
    window.forumInteractionLoaded = true;

    // La lectura de hilos y posts vive en UcursedntUtils.Ucursos.Forum (la comparte forumDownload.js)
    const Forum = UcursedntUtils.Ucursos.Forum;
    const SELECTORS = {
        thread: Forum.THREAD,
        post: Forum.POST,
        postOptions: ':scope > .container > .texto > ul.opciones'
    };

    // Check extension settings
    function checkSettings() {
        return UcursedntUtils.Settings.isEnabled('forumInteraction');
    }

    // Datos del post para copiar o enviar (con textos por defecto si falta algo)
    function extractPostData(postElement, threadElement) {
        const post = Forum.parsePost(postElement, threadElement);
        return {
            title: post.title,
            author: post.author || 'Autor desconocido',
            time: post.time || 'Fecha desconocida',
            content: post.content || 'Contenido no disponible',
            isRoot: post.isRoot
        };
    }

    // Format post data as plain text
    function formatPostAsText(postData, includePrefix = true) {
        const prefix = postData.isRoot ? '[HILO ORIGINAL]' : '[RESPUESTA]';
        const lines = [];
        if (includePrefix) lines.push(prefix);
        if (postData.title) lines.push(`Título: ${postData.title}`);
        lines.push(`Autor: ${postData.author}`, `Fecha: ${postData.time}`, '', postData.content);
        return lines.join('\n');
    }

    // Format thread data as plain text
    function formatThreadAsText(threadData) {
        return '=== HILO COMPLETO ===\n\n' + threadData.map(post => formatPostAsText(post, true)).join('\n\n--- --- ---\n\n');
    }

    function getThreadData(threadElement) {
        return Array.from(threadElement.querySelectorAll(SELECTORS.post))
            .map(post => extractPostData(post, threadElement));
    }

    // Feedback breve en la primera opción del select
    function showSelectFeedback(select, text) {
        const placeholder = select.options[0];
        const original = placeholder.dataset.label;
        placeholder.textContent = text;
        select.value = '';
        setTimeout(() => { placeholder.textContent = original; }, 2000);
    }

    async function runAction(action, postElement, threadElement, select) {
        const [kind, target] = action.split(':');
        const isThread = kind === 'thread';
        const text = isThread
            ? formatThreadAsText(getThreadData(threadElement))
            : formatPostAsText(extractPostData(postElement, threadElement), false);

        if (target === 'copy') {
            const success = await UcursedntUtils.DOM.copyToClipboard(text);
            showSelectFeedback(select, success ? '✓ Copiado' : 'No se pudo copiar');
            return;
        }

        const intro = isThread ? 'Hilo del foro de U-Cursos:' : 'Post del foro de U-Cursos:';
        const result = await UcursedntUtils.AI.send(target, `${intro}\n\n${text}`);
        showSelectFeedback(select, `✓ Abierto en ${result.provider}`);
    }

    function createOption(value, label) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        return option;
    }

    // <select> nativo con las acciones del post (y del hilo, en el post raíz)
    function createActionsSelect(postElement, threadElement) {
        const isRoot = postElement.classList.contains('raiz') && threadElement;
        const providers = UcursedntUtils.AI.PROVIDERS;

        const select = document.createElement('select');
        select.className = 'ucd-select ucd-forum-ai';
        select.setAttribute('aria-label', 'Funciones IA del post');

        const placeholder = createOption('', 'Funciones IA');
        placeholder.dataset.label = 'Funciones IA';
        select.appendChild(placeholder);

        const copyGroup = document.createElement('optgroup');
        copyGroup.label = 'Copiar';
        copyGroup.appendChild(createOption('post:copy', 'Copiar post'));
        if (isRoot) copyGroup.appendChild(createOption('thread:copy', 'Copiar hilo completo'));
        select.appendChild(copyGroup);

        const scopes = isRoot ? [['post', 'Enviar post a'], ['thread', 'Enviar hilo a']] : [['post', 'Enviar post a']];
        scopes.forEach(([scope, label]) => {
            const group = document.createElement('optgroup');
            group.label = label;
            Object.entries(providers).forEach(([id, provider]) => {
                group.appendChild(createOption(`${scope}:${id}`, provider.label));
            });
            select.appendChild(group);
        });

        select.addEventListener('change', () => {
            const action = select.value;
            if (!action) return;
            runAction(action, postElement, threadElement, select).catch(error => {
                console.error('Forum action failed:', error);
                showSelectFeedback(select, 'Error');
            });
        });

        return select;
    }

    // Inserta el select al inicio de la lista nativa de opciones del post (Reply, Permalink...)
    function addPostActions(postElement, threadElement) {
        const optionsList = postElement.querySelector(SELECTORS.postOptions);
        if (!optionsList || optionsList.querySelector('.ucd-forum-ai')) return;

        const listItem = document.createElement('li');
        listItem.className = 'ucd-forum-ai-item';
        listItem.appendChild(createActionsSelect(postElement, threadElement));
        optionsList.insertBefore(listItem, optionsList.firstChild);
    }

    function addForumInteractionStyles() {
        UcursedntUtils.UI.ensureSelectStyles();
        if (document.querySelector('#forum-interaction-styles')) return;

        const style = document.createElement('style');
        style.id = 'forum-interaction-styles';
        style.textContent = `
            ul.opciones > li.ucd-forum-ai-item { display: inline-block; vertical-align: middle; }
            select.ucd-forum-ai { font-size: 12px; }
        `;
        document.head.appendChild(style);
    }

    // Helper function to process threads
    function processThreads(threads) {
        threads.forEach(thread => {
            thread.querySelectorAll(SELECTORS.post).forEach(post => addPostActions(post, thread));
        });
    }

    let enabled = false;

    // Initialize forum interaction features
    async function initializeForumInteraction() {
        if (!UcursedntUtils.Ucursos.isForumPage()) return;
        if (!await checkSettings()) return;
        enabled = true;

        addForumInteractionStyles();

        const threads = document.querySelectorAll(SELECTORS.thread);
        if (threads.length === 0) {
            // If no threads found immediately, wait a bit and try again
            setTimeout(() => processThreads(document.querySelectorAll(SELECTORS.thread)), 2000);
            return;
        }
        processThreads(threads);
    }

    // Hilo "actual": el único de la página, el único abierto (U-Cursos le pone .activo al
    // expandirlo, también en el enlace permanente /foro/o/<id>) o el del enlace permanente
    function currentThread() {
        const threads = Array.from(document.querySelectorAll(SELECTORS.thread));
        if (threads.length === 1) return threads[0];
        const open = threads.filter(thread => thread.classList.contains('activo'));
        if (open.length === 1) return open[0];
        const match = location.pathname.match(/\/foro\/o\/(\d+)/) || location.hash.match(/^#mensaje_(\d+)$/);
        const post = match && document.getElementById(`mensaje_${match[1]}`);
        return post ? post.closest(SELECTORS.thread) : null;
    }

    // Paleta de comandos (Ctrl+K): copiar el hilo actual o enviarlo a un asistente, con las
    // mismas acciones del menú «Funciones IA» de su post raíz
    function threadCommands() {
        const thread = currentThread();
        if (!thread) return [];
        const root = thread.querySelector(`${SELECTORS.post}.raiz`) || thread.querySelector(SELECTORS.post);
        const select = root && root.querySelector(':scope > .container > .texto > ul.opciones select.ucd-forum-ai');
        if (!select) return [];
        const title = (thread.querySelector('#mensaje-titulo') || {}).textContent || '';
        const run = action => () => {
            window.UcursedntCommands.activate(select, { click: false });
            return runAction(action, root, thread, select);
        };
        const commands = [{
            id: 'forumInteraction:copy-thread', group: 'page', priority: 5, hint: title.trim(),
            labels: { es: 'Copiar hilo completo', en: 'Copy the whole thread' },
            keywords: { es: ['copiar post', 'copiar mensajes', 'funciones ia'], en: ['copy post', 'copy messages', 'ai functions'] },
            icon: { fa: 'fa-regular fa-copy' }, run: run('thread:copy')
        }];
        return UcursedntUtils.AI.getSettings().then(settings => commands.concat(
            Object.entries(UcursedntUtils.AI.PROVIDERS).map(([id, provider]) => ({
                id: `forumInteraction:send-thread:${id}`, group: 'page', hint: title.trim(),
                // El asistente por defecto se ve sin escribir; los demás, al buscarlos
                priority: id === settings.provider ? 4 : 0, hidden: id !== settings.provider,
                labels: { es: `Enviar hilo a ${provider.label}`, en: `Send thread to ${provider.label}` },
                keywords: { es: ['preguntar a la ia', 'resumir hilo', 'asistente', 'funciones ia'], en: ['ask ai', 'summarize thread', 'assistant', 'ai functions'], any: [provider.label] },
                icon: { svg: 'send' }, run: run(`thread:${id}`)
            }))
        ));
    }

    window.UcursedntCommands?.register({ id: 'forumInteraction', commands: () => (enabled ? threadCommands() : []) });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeForumInteraction);
    } else {
        initializeForumInteraction();
    }

    // Hilos cargados después por la autocarga de páginas (autoPreload.js) también reciben el select
    document.addEventListener('ucd:content-added', event => {
        if (!enabled) return;
        const nodes = (event.detail && event.detail.nodes) || [];
        processThreads(nodes.filter(node => node.nodeType === 1 && node.matches(SELECTORS.thread)));
    });

})();
