import { describe, it, expect } from 'vitest';
import { createPage } from './helpers/extension.js';

describe('Settings.isEnabled', () => {
    it('usa los valores por defecto del catálogo si no hay "settings" (F01)', async () => {
        const { window } = createPage();
        const Settings = window.UcursedntUtils.Settings;
        expect(await Settings.isEnabled('easyCopyGrades')).toBe(true);
        expect(await Settings.isEnabled('pendingNotifications')).toBe(true);
        expect(await Settings.isEnabled('tareaPrefill')).toBe(false);   // defaultEnabled: false
        expect(await Settings.isEnabled('easterEggs')).toBe(true);      // oculta, activa por defecto
        expect(await Settings.isEnabled('funcionDesconocida')).toBe(true);
    });

    it('respeta lo guardado cuando es booleano', async () => {
        const { window } = createPage({ storage: { sync: { settings: { features: { easyCopyGrades: false, tareaPrefill: true } } } } });
        const Settings = window.UcursedntUtils.Settings;
        expect(await Settings.isEnabled('easyCopyGrades')).toBe(false);
        expect(await Settings.isEnabled('tareaPrefill')).toBe(true);
        // Clave ausente (función posterior a la última visita a /ucursednt/): valor por defecto
        expect(await Settings.isEnabled('muchoTexto')).toBe(true);
    });

    it('tolera "settings" sin "features"', async () => {
        const { window } = createPage({ storage: { sync: { settings: {} } } });
        expect(await window.UcursedntUtils.Settings.isEnabled('collapsableMenus')).toBe(true);
    });

    it('isEnabledIn coincide con catalog.isFeatureEnabled', () => {
        const { window } = createPage();
        const { Settings } = window.UcursedntUtils;
        const Catalog = window.UcursedntCatalog;
        const features = { fuzzySearch: false };
        Catalog.FEATURES.forEach(feature => {
            expect(Settings.isEnabledIn(features, feature.id)).toBe(Catalog.isFeatureEnabled(features, feature));
        });
    });
});

describe('Flags.setOnce', () => {
    it('escribe el flag una sola vez', async () => {
        const { window, store, writes } = createPage();
        const { Flags } = window.UcursedntUtils;
        expect(await Flags.setOnce('menuBotonFirstClick')).toBe(true);
        expect(await Flags.setOnce('menuBotonFirstClick')).toBe(false);
        expect(store.sync.menuBotonFirstClick).toBe(true);
        expect(writes.sync).toBe(1);
    });

    it('no escribe si el flag ya estaba en true', async () => {
        const { window, writes } = createPage({ storage: { sync: { showMoreFirstClick: true } } });
        expect(await window.UcursedntUtils.Flags.setOnce('showMoreFirstClick')).toBe(false);
        expect(writes.sync).toBe(0);
    });
});

describe('Storage.local.getMigrated', () => {
    it('mueve una clave antigua de sync a local', async () => {
        const { window, store } = createPage({ storage: { sync: { pendingTasksCount: 3 } } });
        expect(await window.UcursedntUtils.Storage.local.getMigrated('pendingTasksCount')).toBe(3);
        expect(store.local.pendingTasksCount).toBe(3);
        expect('pendingTasksCount' in store.sync).toBe(false);
    });

    it('prefiere el valor de local si existe', async () => {
        const { window, store } = createPage({ storage: { sync: { ucursosActivity: { streak: 1 } }, local: { ucursosActivity: { streak: 9 } } } });
        expect(await window.UcursedntUtils.Storage.local.getMigrated('ucursosActivity')).toEqual({ streak: 9 });
        expect(store.sync.ucursosActivity).toEqual({ streak: 1 });
    });
});
