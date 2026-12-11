// pendingTasks.js - Insignia con el número de tareas pendientes en el módulo "Mis Tareas".
// Se cuenta en la página de Mis Tareas (tareas "En Plazo") y se guarda en storage.local
// (pendingTasksCount) para mostrarlo en las demás páginas.

(async function() {
    'use strict';

    if (window.pendingTasksLoaded) return;
    window.pendingTasksLoaded = true;

    if (!await UcursedntUtils.Settings.isEnabled('pendingTasks')) return;

    const STORAGE_KEY = 'pendingTasksCount';

    function countPendingTasks() {
        return Array.from(document.querySelectorAll('tbody > tr > td.rel > h1'))
            .filter(status => ['En Plazo', 'On time'].includes(status.textContent.trim()))
            .length;
    }

    const page = UcursedntUtils.Ucursos.parseUrl();
    if (page.kind === 'user' && page.module === 'tareas_usuario') {
        const count = countPendingTasks();
        if (await UcursedntUtils.Storage.local.getMigrated(STORAGE_KEY) !== count) {
            await UcursedntUtils.Storage.local.set(STORAGE_KEY, count);
        }
    }

    // Paleta de comandos (Ctrl+K): Mis Tareas con el número de pendientes, desde cualquier página.
    // En las páginas del usuario se funde con el módulo "Mis tareas" (mismo enlace).
    const hash = UcursedntUtils.Ucursos.userHash();
    if (hash) {
        window.UcursedntCommands?.register({
            id: 'pendingTasks',
            commands: async () => {
                const pending = await UcursedntUtils.Storage.local.getMigrated(STORAGE_KEY) || 0;
                return [{
                    id: 'pendingTasks:open', href: `https://www.u-cursos.cl/usuario/${hash}/tareas_usuario/`,
                    group: 'extension', priority: pending ? 2 : -2,
                    labels: { es: 'Tareas pendientes', en: 'Pending homework' },
                    keywords: { es: ['mis tareas', 'entregas', 'deberes'], en: ['my homework', 'assignments', 'pending tasks', 'to do'] },
                    hint: pending === 1 ? { es: '1 pendiente', en: '1 pending' } : { es: `${pending} pendientes`, en: `${pending} pending` },
                    icon: { service: 'tareas_usuario' }
                }];
            }
        });
    }

    const item = document.querySelector('#navigation-wrapper > ul > li.servicio_tareas_usuario');
    if (!item) return;

    UcursedntUtils.UI.injectStyles('ucd-pending-tasks-styles', `
        #navigation-wrapper > ul > li.servicio_tareas_usuario.ucd-has-badge { position: relative; }
        #navigation-wrapper > ul > li.servicio_tareas_usuario > .ucd-badge { position: absolute; top: 0; right: 0; }
    `);

    const count = await UcursedntUtils.Storage.local.getMigrated(STORAGE_KEY) || 0;
    item.classList.add('ucd-has-badge');
    const badge = UcursedntUtils.UI.badge(item, count, {
        title: count === 1 ? '1 tarea pendiente' : `${count} tareas pendientes`
    });
    if (badge) badge.id = 'pending-tasks-notification';

    // Logro por interacción: primer hover sobre el módulo
    item.addEventListener('mouseover', () => UcursedntUtils.Flags.setOnce('pendingTasksFirstHover'), { once: true });
})();
