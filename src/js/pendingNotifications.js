(async function() {
    // This script will iterate over menu elements (modulos) and retrieve the pending notifications and will display them in the menu header
    function countPendingNotifications() {
        // Counts the number of pending notifications by iterating over document.querySelectorAll("a.nuevo")
        // and summing the textContent (converted to number) of each element
        const count = Array.from(document.querySelectorAll("a.nuevo")).reduce((acc, el) => acc + Number(el.textContent), 0);
        console.log('Content: Found', count, 'pending notifications on page');
        return count;
    }

    async function notifyPending(count) {
        const modulos = document.querySelector("#modulos");
        modulos.querySelectorAll("div > h1").forEach(async (section) => {
            let notificationElement = section.querySelector("#pending-notifications");
            if (count > 0) {
                if (!notificationElement) {
                    notificationElement = document.createElement("div");
                    notificationElement.id = "pending-notifications";
                    notificationElement.style.cssText = `
                        position: absolute;
                        top: 20px;
                        right: 20px;
                        width: 20px;
                        height: 20px;
                        background-color: red;
                        border-radius: 50%;
                        color: white;
                        text-align: center;
                        text-justify: center;
                        font-size: 12px;
                        line-height: 20px;
                        overflow: hidden;
                        white-space: nowrap;
                        text-overflow: ellipsis;
                    `;
                    if (count > 99) {notificationElement.style.cssText = `
                        position: absolute;
                        top: 20px;
                        right: 20px;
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
                    section.appendChild(notificationElement);
                }
                notificationElement.textContent = count;
            } else if (notificationElement) {
                notificationElement.remove();
            }
        });
        // Logro por interacción: primer hover
        modulos.addEventListener('mouseover', () => UcursedntUtils.Flags.setOnce("pendingNotificationsFirstHover"));
    }

    // Main function to count and notify about pending notifications
    if (await UcursedntUtils.Settings.isEnabled('pendingNotifications')) {
        const currentUrl = /https:\/\/www\.u-cursos\.cl\/+/;
        
        // If we're on the main u-cursos page, count and store locally (no background fetch)
        if (currentUrl.test(window.location.href)) {
            const pendingCount = countPendingNotifications();
            if (await UcursedntUtils.Storage.local.getMigrated("pendingNotificationsCount") !== pendingCount) {
                await UcursedntUtils.Storage.local.set("pendingNotificationsCount", pendingCount);
            }
        }
        
        // Always display current stored count
        const pendingNotificationsCount = await UcursedntUtils.Storage.local.getMigrated("pendingNotificationsCount");
        await notifyPending(pendingNotificationsCount || 0);
    }
})();
