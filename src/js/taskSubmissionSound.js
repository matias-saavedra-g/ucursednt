// taskSubmissionSound.js - Sonido de recompensa al entregar una tarea.
// En el detalle de la tarea, al hacer clic en "Entregar" con el formulario válido se deja una marca
// en sessionStorage (con la hora). En la página de tareas a la que U-Cursos redirige después de
// entregar, si la marca tiene menos de un minuto, suena el sonido incluido en la extensión
// (sounds/entrega.wav) o el audio del video de YouTube que el usuario eligió en /ucursednt/.
// Si el navegador bloquea el audio, se muestra un aviso en su lugar.
// Si la entrega falla, U-Cursos vuelve al detalle (no suena) y la marca vence sola.

(async function() {
    'use strict';

    if (window.taskSubmissionSoundLoaded) return;
    window.taskSubmissionSoundLoaded = true;

    const page = UcursedntUtils.Ucursos.parseUrl();
    if ((page.kind !== 'course' && page.kind !== 'community') || page.module !== 'tareas') return;
    if (!await UcursedntUtils.Settings.isEnabled('taskSubmissionSound')) return;

    const FLAG_KEY = 'ucursedntSubmissionSound';
    const FLAG_MAX_AGE_MS = 60 * 1000;
    const SOUND_FILE = 'sounds/entrega.wav';
    // Video que se usaba por defecto hasta 26.11.1: guardado así significa "sin video propio"
    const LEGACY_DEFAULT_VIDEO_ID = '_Z3ra0CxCE0';
    const isDetailPage = page.rest[0] === 'detalle';

    function readFlag() {
        try {
            const flag = JSON.parse(sessionStorage.getItem(FLAG_KEY));
            return flag && typeof flag.ts === 'number' && Date.now() - flag.ts < FLAG_MAX_AGE_MS ? flag : null;
        } catch (e) {
            return null;
        }
    }

    function clearFlag() {
        try { sessionStorage.removeItem(FLAG_KEY); } catch (e) {}
    }

    async function customVideoId() {
        const settings = await UcursedntUtils.Storage.get('taskSubmissionSoundSettings');
        const videoId = settings && settings.videoId;
        return videoId && videoId !== LEGACY_DEFAULT_VIDEO_ID ? videoId : null;
    }

    // Audio de un video de YouTube en un iframe oculto (solo si el usuario eligió uno)
    function playYouTubeAudio(videoId) {
        const iframe = document.createElement('iframe');
        iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1`;
        iframe.width = '1';
        iframe.height = '1';
        iframe.style.cssText = 'position:fixed;bottom:0;right:0;opacity:0;pointer-events:none;';
        iframe.allow = 'autoplay; encrypted-media';
        iframe.title = 'Sonido de entrega';
        document.body.appendChild(iframe);
        setTimeout(() => iframe.remove(), 15000);
    }

    async function playBundledSound() {
        try {
            await new Audio(browser.runtime.getURL(SOUND_FILE)).play();
            return true;
        } catch (e) {
            return false;   // autoplay bloqueado
        }
    }

    // ── Página siguiente a la entrega: sonar si corresponde ───────────────
    if (!isDetailPage) {
        const flag = readFlag();
        clearFlag();
        if (!flag) return;
        const videoId = await customVideoId();
        if (videoId) {
            playYouTubeAudio(videoId);
        } else if (!await playBundledSound()) {
            UcursedntUtils.UI.toast({ eyebrow: 'Tarea entregada', title: '¡Bien hecho!', message: 'Tu navegador bloqueó el sonido de entrega.' });
        }
        return;
    }

    // ── Detalle de la tarea: marcar la entrega al hacer clic en "Entregar" ──
    function addSoundHandler(button) {
        if (button.dataset.soundAdded) return;
        button.dataset.soundAdded = 'true';

        button.addEventListener('click', () => {
            // Si el formulario no pasa la validación del navegador no hay entrega
            if (button.form && !button.form.checkValidity()) return;
            try { sessionStorage.setItem(FLAG_KEY, JSON.stringify({ ts: Date.now() })); } catch (e) {}

            // Visual feedback
            const originalTransform = button.style.transform;
            button.style.transform = 'scale(0.95)';
            setTimeout(() => { button.style.transform = originalTransform; }, 150);

            // Logro por interacción
            UcursedntUtils.Flags.setOnce('taskSubmissionSoundFirstClick');
        });

        button.addEventListener('mouseenter', () => {
            button.style.transition = 'all 0.2s ease';
            button.style.transform = 'translateY(-2px)';
            button.style.boxShadow = '0 4px 8px rgba(0,0,0,0.2)';
        });

        button.addEventListener('mouseleave', () => {
            button.style.transform = '';
            button.style.boxShadow = '';
        });
    }

    function findSubmitButtons(root) {
        return Array.from(root.querySelectorAll('input[type="submit"]')).filter(button => button.value === 'Entregar');
    }

    function init() {
        const preferred = document.querySelector('#body > form > input[type=submit]:nth-child(4)');
        (preferred ? [preferred] : findSubmitButtons(document).slice(0, 1)).forEach(addSoundHandler);

        // El botón puede aparecer después (formularios que U-Cursos carga dinámicamente)
        new MutationObserver(mutations => {
            mutations.forEach(mutation => mutation.addedNodes.forEach(node => {
                if (node.nodeType === Node.ELEMENT_NODE) findSubmitButtons(node).forEach(addSoundHandler);
            }));
        }).observe(document.body, { childList: true, subtree: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
