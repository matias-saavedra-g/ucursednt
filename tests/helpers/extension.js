// extension.js - Carga los scripts de la extensión (IIFE clásicos) en una ventana jsdom con un
// `browser` falso (storage.sync/local en memoria), igual que el navegador los inyecta en U-Cursos.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src');

export const CORE = ['js/core/utilities.js', 'js/core/catalog.js'];

function fakeArea(store, name, listeners) {
    return {
        async get(keys) {
            const area = store[name];
            if (keys === null || keys === undefined) return structuredClone(area);
            const list = Array.isArray(keys) ? keys : [keys];
            return Object.fromEntries(list.filter(key => key in area).map(key => [key, structuredClone(area[key])]));
        },
        async set(items) {
            const changes = {};
            for (const [key, value] of Object.entries(items)) {
                changes[key] = { oldValue: store[name][key], newValue: structuredClone(value) };
                store[name][key] = structuredClone(value);
            }
            listeners.forEach(listener => listener(changes, name));
        },
        async remove(keys) {
            for (const key of [].concat(keys)) delete store[name][key];
        },
        async clear() {
            store[name] = {};
        }
    };
}

export function fakeBrowser({ sync = {}, local = {} } = {}) {
    const store = { sync: structuredClone(sync), local: structuredClone(local) };
    const listeners = [];
    const writes = { sync: 0, local: 0 };
    const browser = {
        runtime: {
            id: 'ucursednt-test',
            getURL: file => `chrome-extension://ucursednt-test/${file}`,
            getManifest: () => ({ version: '26.12.1' })
        },
        storage: {
            sync: fakeArea(store, 'sync', listeners),
            local: fakeArea(store, 'local', listeners),
            onChanged: { addListener: listener => listeners.push(listener) }
        }
    };
    for (const name of ['sync', 'local']) {
        const set = browser.storage[name].set;
        browser.storage[name].set = async items => { writes[name]++; return set(items); };
    }
    return { browser, store, writes };
}

// Crea una ventana con la URL y el HTML dados y carga los scripts indicados (rutas relativas a src/)
export function createPage({ url = 'https://www.u-cursos.cl/', html = '<!DOCTYPE html><html><head></head><body></body></html>', storage, scripts = CORE } = {}) {
    const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true });
    const fake = fakeBrowser(storage);
    dom.window.browser = fake.browser;
    for (const file of scripts) dom.window.eval(fs.readFileSync(path.join(SRC, file), 'utf8'));
    return { window: dom.window, document: dom.window.document, ...fake };
}

export function readSource(file) {
    return fs.readFileSync(path.join(SRC, file), 'utf8');
}
