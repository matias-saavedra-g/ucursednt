// background.js - Tareas de ciclo de vida de la extensión

// En Chrome el service worker no recibe el polyfill desde el manifest
if (typeof browser === 'undefined' && typeof importScripts === 'function') {
    importScripts('browser-polyfill.min.js');
}

console.log('U-Cursedn\'t background loaded');

// Datos del antiguo chat IA con API de Gemini (retirado en 26.10.1).
// Se borran al actualizar para no dejar la API key ni el historial guardados.
const DEPRECATED_SYNC_KEYS = ['aiChatSettings', 'aiChatHistory'];
const DEPRECATED_LOCAL_PREFIXES = ['ucursitos_'];

async function cleanupDeprecatedAIData() {
    try {
        await browser.storage.sync.remove(DEPRECATED_SYNC_KEYS);

        const local = await browser.storage.local.get(null);
        const localKeys = Object.keys(local).filter(key => DEPRECATED_LOCAL_PREFIXES.some(prefix => key.startsWith(prefix)));
        if (localKeys.length) await browser.storage.local.remove(localKeys);
    } catch (error) {
        console.warn('Could not clean deprecated AI data:', error);
    }
}

// ── Migración de almacenamiento (26.12.1) ───────────────────────────────────
// Cachés y contadores pasan de storage.sync (cuotas chicas, se sincroniza entre equipos)
// a storage.local. Se copian solo si local no tiene ya un valor (una página pudo migrarlos
// antes con Storage.local.getMigrated) y luego se borran de sync. Ver docs/STORAGE.md.
const SYNC_TO_LOCAL_KEYS = ['pendingTasksCount', 'ucursosActivity'];
const SYNC_TO_LOCAL_PREFIXES = ['weekCache_'];
const WEEK_CACHE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

async function migrateSyncToLocal() {
    try {
        const sync = await browser.storage.sync.get(null);
        const keys = Object.keys(sync).filter(key =>
            SYNC_TO_LOCAL_KEYS.includes(key) || SYNC_TO_LOCAL_PREFIXES.some(prefix => key.startsWith(prefix)));
        if (!keys.length) return;
        const local = await browser.storage.local.get(keys);
        const toCopy = {};
        keys.forEach(key => { if (local[key] === undefined) toCopy[key] = sync[key]; });
        if (Object.keys(toCopy).length) await browser.storage.local.set(toCopy);
        await browser.storage.sync.remove(keys);
    } catch (error) {
        console.warn('Could not migrate storage to local:', error);
    }
}

// Claves que ya nada lee (en sync o local, según la versión que las escribió):
// pendingSubmissionSound pasó a sessionStorage, pendingNotificationsCount se calcula en cada página
// y las cuatro últimas las escribía userDataCapture.js (eliminado en 26.12.1).
const DEPRECATED_KEYS = ['pendingSubmissionSound', 'pendingNotificationsCount', 'campus', 'lastCourseInfo', 'currentAcademicInfo', 'userDataCaptured'];

async function removeDeprecatedKeys() {
    try {
        await browser.storage.sync.remove(DEPRECATED_KEYS);
        await browser.storage.local.remove(DEPRECATED_KEYS);
    } catch (error) {
        console.warn('Could not remove deprecated keys:', error);
    }
}

// Las cachés del contador de semanas se acumulan (una por curso y semestre): borrar las viejas
async function cleanupOldWeekCaches() {
    try {
        const local = await browser.storage.local.get(null);
        const now = Date.now();
        const stale = Object.keys(local).filter(key => key.startsWith('weekCache_')
            && !(local[key] && typeof local[key].savedAt === 'number' && now - local[key].savedAt < WEEK_CACHE_MAX_AGE_MS));
        if (stale.length) await browser.storage.local.remove(stale);
    } catch (error) {
        console.warn('Could not clean old week caches:', error);
    }
}

// Handle extension lifecycle
browser.runtime.onInstalled.addListener(async (details) => {
    if (details.reason === 'update') {
        await cleanupDeprecatedAIData();
        await migrateSyncToLocal();
        await removeDeprecatedKeys();
        await cleanupOldWeekCaches();
    }
    // La bienvenida y el recorrido guiado (onboarding.js) se muestran en U-Cursos
    if (details.reason === 'install') browser.tabs.create({ url: 'https://www.u-cursos.cl/' });
});

// ── Adjuntar archivos en asistentes IA ──────────────────────────────────────
// materialAI.js descarga el archivo en U-Cursos y lo manda aquí; se abre el asistente y se
// inyecta aiAttach.js para adjuntarlo. El acceso a los sitios de los asistentes es un permiso
// opcional: si falta, aiPermission.html lo pide y devuelve la solicitud para continuar.
const AI_PROVIDERS = {
    claude: { label: 'Claude', url: 'https://claude.ai/new', origin: 'https://claude.ai/*' },
    chatgpt: { label: 'ChatGPT', url: 'https://chatgpt.com/', origin: 'https://chatgpt.com/*' },
    gemini: { label: 'Gemini', url: 'https://gemini.google.com/app', origin: 'https://gemini.google.com/*' },
    perplexity: { label: 'Perplexity', url: 'https://www.perplexity.ai/', origin: 'https://www.perplexity.ai/*' }
};

// Solicitudes esperando permiso. aiPermission.js las retira apenas carga. Se guardan en memoria
// y, si caben (unos 10 MB), también en storage.session: el service worker de MV3 se detiene tras
// ~30 s sin actividad y la memoria se pierde, pero storage.session dura toda la sesión del navegador.
const pendingAttachments = new Map();
const SESSION_PREFIX = 'ucdPendingAttachment_';

async function savePendingAttachment(token, payload) {
    pendingAttachments.set(token, payload);
    try {
        if (browser.storage.session) await browser.storage.session.set({ [SESSION_PREFIX + token]: payload });
    } catch (error) {
        // Archivo demasiado grande para storage.session: queda solo en memoria
    }
}

async function takePendingAttachment(token) {
    const key = SESSION_PREFIX + token;
    let payload = pendingAttachments.get(token) || null;
    pendingAttachments.delete(token);
    try {
        if (browser.storage.session) {
            if (!payload) payload = (await browser.storage.session.get(key))[key] || null;
            await browser.storage.session.remove(key);
        }
    } catch (error) {
        console.warn('Could not read pending attachment:', error);
    }
    return payload;
}

function waitForTabLoad(tabId, origin, timeoutMs = 30000) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { cleanup(); reject(new Error('El asistente tardó demasiado en cargar')); }, timeoutMs);
        const listener = (id, info, tab) => {
            if (id === tabId && info.status === 'complete' && tab.url && tab.url.startsWith(origin)) {
                cleanup();
                resolve();
            }
        };
        function cleanup() {
            clearTimeout(timer);
            browser.tabs.onUpdated.removeListener(listener);
        }
        browser.tabs.onUpdated.addListener(listener);
    });
}

async function openAndAttach(payload, { reuseTabId, openerTab } = {}) {
    const target = AI_PROVIDERS[payload.provider];
    const tab = reuseTabId != null
        ? await browser.tabs.update(reuseTabId, { url: target.url, active: true })
        : await browser.tabs.create({ url: target.url, index: openerTab ? openerTab.index + 1 : undefined, openerTabId: openerTab ? openerTab.id : undefined });

    await waitForTabLoad(tab.id, new URL(target.url).origin);
    await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ['js/aiAttach.js'] });
    const [injection] = await browser.scripting.executeScript({
        target: { tabId: tab.id },
        func: data => window.ucdAttachFile(data),
        args: [payload]
    });
    return injection && injection.result;
}

function validAttachment(message) {
    const file = message && message.file;
    if (!AI_PROVIDERS[message.provider] || !file || typeof file.data !== 'string' || typeof file.name !== 'string') return null;
    return {
        provider: message.provider,
        prompt: typeof message.prompt === 'string' ? message.prompt : '',
        file: { name: file.name, type: typeof file.type === 'string' ? file.type : 'application/octet-stream', data: file.data }
    };
}

async function handleSendFile(message, sender) {
    const payload = validAttachment(message);
    if (!payload) throw new Error('Solicitud inválida');

    if (await browser.permissions.contains({ origins: [AI_PROVIDERS[payload.provider].origin] })) {
        // No se espera a que cargue el asistente: aiAttach.js avisa allá si algo falla
        openAndAttach(payload, { openerTab: sender.tab }).catch(error => console.warn('AI attach failed:', error));
        return { status: 'attaching' };
    }

    const token = crypto.randomUUID();
    await savePendingAttachment(token, payload);
    await browser.tabs.create({
        url: browser.runtime.getURL(`aiPermission.html#${token}`),
        index: sender.tab ? sender.tab.index + 1 : undefined
    });
    return { status: 'permission' };
}

browser.runtime.onMessage.addListener((message, sender) => {
    if (!message || sender.id !== browser.runtime.id) return;

    if (message.type === 'ucd-ai-send-file') {
        return handleSendFile(message, sender);
    }

    if (message.type === 'ucd-ai-pending') {
        return takePendingAttachment(message.token).then(payload => payload && {
            payload,
            providerLabel: AI_PROVIDERS[payload.provider].label,
            // Solo el sitio del asistente elegido: los demás se piden si algún día se usan
            origins: [AI_PROVIDERS[payload.provider].origin]
        });
    }

    if (message.type === 'ucd-ai-granted') {
        const payload = validAttachment(message.payload || {});
        if (!payload || !sender.tab) return;
        openAndAttach(payload, { reuseTabId: sender.tab.id }).catch(error => console.warn('AI attach failed:', error));
        return Promise.resolve({ status: 'attaching' });
    }
});
