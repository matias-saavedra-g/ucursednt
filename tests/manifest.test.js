// Guardas de lo que no debe cambiar sin querer (ver "Do NOT change" en docs/audit y docs/STORAGE.md)
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPage } from './helpers/extension.js';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const json = file => JSON.parse(fs.readFileSync(path.join(SRC, file), 'utf8'));
const base = json('manifest.base.json');
const firefox = json('manifest.firefox.json');
const CORE = ['js/core/browser-polyfill.min.js', 'js/core/utilities.js', 'js/core/catalog.js'];

describe('manifest', () => {
    it('cada archivo referenciado existe', () => {
        const files = [
            ...base.content_scripts.flatMap(cs => cs.js),
            ...base.web_accessible_resources.flatMap(war => war.resources),
            ...firefox.background.scripts,
            json('manifest.chrome.json').background.service_worker
        ];
        files.forEach(file => expect(fs.existsSync(path.join(SRC, file)), file).toBe(true));
    });

    it('cada entrada de content scripts empieza con el núcleo', () => {
        base.content_scripts.forEach(cs => expect(cs.js.slice(0, 3)).toEqual(CORE));
    });

    it('la versión vive solo en la base y tiene formato AA.MM.V', () => {
        expect(base.version).toMatch(/^\d{2}\.\d{1,2}\.\d+$/);
        expect(firefox.version).toBeUndefined();
        expect(json('manifest.chrome.json').version).toBeUndefined();
    });

    it('no pide permisos de más (F13) y conserva el id de Gecko', () => {
        expect(base.permissions).not.toContain('tabs');
        expect(base.web_accessible_resources.flatMap(war => war.matches)).not.toContain('<all_urls>');
        expect(firefox.browser_specific_settings.gecko.id).toBe('ucursednt@matias-saavedra-g');
        expect(base.name).toBe("U-Cursedn't");
    });

    it('changelog.html tiene una entrada para la versión del manifest', () => {
        const changelog = fs.readFileSync(path.join(SRC, 'changelog.html'), 'utf8');
        expect(changelog).toContain(`<span class="version-number">Versión ${base.version}</span>`);
    });
});

describe('catálogo', () => {
    const { window } = createPage();
    const Catalog = window.UcursedntCatalog;

    // Los ids son claves de settings.features y de los logros guardados: no se renombran
    it('ids de funciones', () => {
        expect(Catalog.FEATURES.map(f => f.id)).toEqual([
            'easyCopyGrades', 'easyCopyMembers', 'easyCopyCourseDetails', 'forumDownload',
            'forumInteraction', 'materialAI', 'muchoTexto', 'otrasRealizaciones', 'popupGrading',
            'resizePreviewPDF', 'gradesWeights', 'renameCourses',
            'weekCounter', 'pendingTasks', 'pendingNotifications', 'tareaPrefill', 'taskSubmissionSound',
            'commandPalette', 'collapsableMenus', 'fuzzySearch', 'autoPreloadPages', 'navigationAnimations', 'systemTheme', 'footerCredit',
            'aiChatPopup', 'whatsNew', 'easterEggs'
        ]);
    });

    it('ids de logros por interacción (también son claves de storage)', () => {
        expect(Catalog.INTERACTIONS.map(a => a.id)).toEqual([
            'menuBotonFirstClick', 'showMoreFirstClick', 'resizableFirstHover', 'otherRealizationsFirstClick',
            'pendingTasksFirstHover', 'achievementsBotonFirstClick', 'scheduleDateFirstHover', 'collapsableMenusFirstClick',
            'taskSubmissionSoundFirstClick', 'navigationAnimationsDiscovered', 'forumDownloadFirstUse', 'systemThemeFirstUse',
            'gradesWeightsFirstUse', 'gradesSimulatorFirstUse', 'gradesExportFirstUse', 'membersExportFirstUse',
            'aiProviderFirstUse', 'onboardingCompleted', 'commandPaletteFirstUse'
        ]);
    });

    it('77 logros en total', () => {
        expect(Catalog.featureAchievements().length + Catalog.INTERACTIONS.length + Catalog.UCURSOS_ACTIONS.length).toBe(77);
    });
});
