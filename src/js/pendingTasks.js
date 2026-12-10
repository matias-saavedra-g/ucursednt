(async function() {
    // Function to count pending tasks (used when on the tasks page)
    function countPendingTasks() {
        const pendingTasks = document.querySelectorAll("tbody > tr > td.rel > h1");
        let count = 0;
        pendingTasks.forEach(task => {
            const text = task.innerText.trim();
            if (text === "En Plazo" || text === "On time") {
                count++;
            }
        });
        console.log('Content: Found', count, 'pending tasks on page');
        return count;
    }

    // Function to notify about pending tasks
    async function notifyPendingTasks(count) {
        const navigationItem = document.querySelector("#navigation-wrapper > ul > li.servicio_tareas_usuario");
        if (!navigationItem) return;

        // Ensure parent has position: relative for absolute positioning context
        if (!navigationItem.style.position || navigationItem.style.position === 'static') {
            navigationItem.style.position = 'relative';
        }

        let notificationElement = navigationItem.querySelector("#pending-tasks-notification");
        if (count > 0) {
            if (!notificationElement) {
                notificationElement = document.createElement("div");
                notificationElement.id = "pending-tasks-notification";
                notificationElement.style.cssText = `
                    position: absolute;
                    top: 0;
                    right: 0;
                    width: 20px;
                    height: 20px;
                    background-color: red;
                    border-radius: 50%;
                    color: white;
                    text-align: center;
                    font-size: 12px;
                    line-height: 20px;
                    overflow: hidden;
                    white-space: nowrap;
                    text-overflow: ellipsis;
                `;
                if (count > 99) {notificationElement.style.cssText = `
                    position: absolute;
                    top: 0;
                    right: 0;
                    width: 20px;
                    height: 20px;
                    background-color: red;
                    border-radius: 50%;
                    color: white;
                    text-align: center;
                    font-size: 8px;
                    line-height: 20px;
                    overflow: hidden;
                    white-space: nowrap;
                    text-overflow: ellipsis;
                    `};
                navigationItem.appendChild(notificationElement);
            }
            notificationElement.textContent = count;
        } else if (notificationElement) {
            notificationElement.remove();
        }

        // Logro por interacción: primer hover
        navigationItem.addEventListener('mouseover', () => UcursedntUtils.Flags.setOnce("pendingTasksFirstHover"));
    }

    if (await UcursedntUtils.Settings.isEnabled('pendingTasks')) {
        // URL pattern for tasks page (user ID format only)
        const tasksUrlPattern = /https:\/\/www\.u-cursos\.cl\/usuario\/[a-f0-9]+\/tareas_usuario/;
        
        // Check if we're on the tasks page
        const isOnTasksPage = tasksUrlPattern.test(window.location.href);
        
        // If we're on the tasks page, count and store locally (no background fetch)
        if (isOnTasksPage) {
            console.log('On tasks page, counting local tasks');
            const pendingCount = countPendingTasks();
            // Contador en storage.local, y solo se escribe si cambió
            if (await UcursedntUtils.Storage.local.getMigrated("pendingTasksCount") !== pendingCount) {
                await UcursedntUtils.Storage.local.set("pendingTasksCount", pendingCount);
            }
        }
        
        // Always display current stored count
        const pendingTasksCount = await UcursedntUtils.Storage.local.getMigrated("pendingTasksCount");
        await notifyPendingTasks(pendingTasksCount || 0);
    }
})();
