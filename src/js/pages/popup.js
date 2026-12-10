// popup.js - Popup de la extensión (versión y accesos rápidos)

document.addEventListener('DOMContentLoaded', () => {
    // Populate extension version
    const versionEl = document.getElementById('version-info');
    if (versionEl) {
        const manifest = browser.runtime.getManifest();
        versionEl.textContent = `v${manifest.version}`;
    }

    // Reinicia el recorrido guiado (onboarding.js lo muestra en U-Cursos)
    const tourBtn = document.getElementById('start-tour');
    if (tourBtn) {
        tourBtn.addEventListener('click', async () => {
            const { onboarding } = await browser.storage.sync.get('onboarding');
            await browser.storage.sync.set({ onboarding: Object.assign({ seenVersion: browser.runtime.getManifest().version }, onboarding, { tour: 'active', tasks: {}, collapsed: false }) });
            const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
            if (!tab || !/^https:\/\/www\.u-cursos\.cl\//.test(tab.url || '')) {
                await browser.tabs.create({ url: 'https://www.u-cursos.cl/' });
            }
            window.close();
        });
    }
});
