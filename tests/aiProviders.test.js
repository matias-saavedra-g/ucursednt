import { describe, it, expect } from 'vitest';
import { createPage } from './helpers/extension.js';

const ids = ['claude', 'chatgpt', 'gemini', 'perplexity', 'google'];

function setup(storage) {
    const { window } = createPage(storage ? { storage } : {});
    const opened = [];
    window.open = (url) => { opened.push(url); return null; };
    // Sin portapapeles real: registra lo que se copiaría
    const copied = [];
    window.UcursedntUtils.DOM.copyToClipboard = async text => { copied.push(text); return true; };
    window.UcursedntUtils.UI.toast = () => {};
    return { window, AI: window.UcursedntUtils.AI, opened, copied };
}

describe('AI.PROVIDERS', () => {
    it('conserva los proveedores anteriores y suma google', () => {
        const { AI } = setup();
        expect(Object.keys(AI.PROVIDERS)).toEqual(ids);
        expect(AI.PROVIDERS.google.template).toBe('https://www.google.com/search?udm=50&q=%s');
    });

    it('los proveedores con parámetro arman la URL como siempre', () => {
        const { AI } = setup();
        expect(AI.buildUrl(AI.PROVIDERS.claude, 'hola mundo')).toBe('https://claude.ai/new?q=hola%20mundo');
        expect(AI.buildUrl(AI.PROVIDERS.chatgpt, 'a&b')).toBe('https://chatgpt.com/?q=a%26b');
        expect(AI.buildUrl(AI.PROVIDERS.perplexity, 'x')).toBe('https://www.perplexity.ai/search?q=x');
        expect(AI.buildUrl(AI.PROVIDERS.gemini, 'x')).toBeNull();
    });

    it('la plantilla de google reemplaza %s por el texto codificado', () => {
        const { AI } = setup();
        expect(AI.buildUrl(AI.PROVIDERS.google, 'Resume esto: ñandú & café?')).toBe(
            'https://www.google.com/search?udm=50&q=Resume%20esto%3A%20%C3%B1and%C3%BA%20%26%20caf%C3%A9%3F');
    });

    it('un %s dentro del texto no se vuelve a reemplazar', () => {
        const { AI } = setup();
        expect(AI.buildUrl({ template: 'https://x.test/?q=%s&r=%s', url: 'https://x.test/' }, '%s')).toBe('https://x.test/?q=%25s&r=%25s');
    });

    it('respeta el largo máximo propio del proveedor', () => {
        const { AI } = setup();
        const google = AI.PROVIDERS.google;
        expect(google.maxUrlLength).toBeLessThan(AI.MAX_URL_LENGTH);
        expect(AI.buildUrl(google, 'a'.repeat(google.maxUrlLength - google.template.length + 2 - 1))).not.toBeNull();
        expect(AI.buildUrl(google, 'a'.repeat(google.maxUrlLength))).toBeNull();
        // Claude sigue usando el límite general
        expect(AI.buildUrl(AI.PROVIDERS.claude, 'a'.repeat(google.maxUrlLength))).not.toBeNull();
        expect(AI.buildUrl(AI.PROVIDERS.claude, 'a'.repeat(AI.MAX_URL_LENGTH))).toBeNull();
    });
});

describe('AI.send con google', () => {
    it('abre la búsqueda en Modo IA con el prompt en el enlace', async () => {
        const { AI, opened, copied } = setup({ sync: { aiProviderSettings: { provider: 'google', instructions: '' } } });
        const result = await AI.send('google', 'hola');
        expect(opened).toEqual(['https://www.google.com/search?udm=50&q=hola']);
        expect(result).toMatchObject({ provider: 'Google (Modo IA)', viaClipboard: false });
        expect(copied).toEqual([]);
    });

    it('si el texto es muy largo copia al portapapeles y abre el Modo IA vacío', async () => {
        const { AI, opened, copied } = setup({ sync: { aiProviderSettings: { provider: 'claude', instructions: '' } } });
        const long = 'a'.repeat(AI.PROVIDERS.google.maxUrlLength);
        const result = await AI.send('google', long);
        expect(opened).toEqual(['https://www.google.com/search?udm=50']);
        expect(copied).toEqual([long]);
        expect(result.viaClipboard).toBe(true);
    });
});

describe('adjuntar archivos', () => {
    it('google no se puede adjuntar; el resto sí', () => {
        const { AI } = setup();
        expect(ids.filter(id => AI.canAttach(id))).toEqual(['claude', 'chatgpt', 'gemini', 'perplexity']);
        expect(AI.canAttach('desconocido')).toBe(false);
    });

    it('con google (pedido o por defecto) sendFile usa Claude', async () => {
        const { window, AI } = setup({ sync: { aiProviderSettings: { provider: 'google', instructions: '' } } });
        const sent = [];
        window.browser.runtime.sendMessage = async message => { sent.push(message.provider); return { status: 'attaching' }; };
        window.fetch = async () => ({ ok: true, blob: async () => new window.Blob(['x'], { type: 'application/pdf' }) });
        await AI.sendFile('google', { name: 'a.pdf', url: 'https://www.u-cursos.cl/a' }, 'hola');
        await AI.sendFile('perplexity', { name: 'a.pdf', url: 'https://www.u-cursos.cl/a' }, 'hola');
        expect(sent).toEqual(['claude', 'perplexity']);
    });
});

describe('aiProviderSettings guardado', () => {
    it('google es un valor válido y uno desconocido vuelve a claude', async () => {
        expect((await setup({ sync: { aiProviderSettings: { provider: 'google' } } }).AI.getSettings()).provider).toBe('google');
        expect((await setup({ sync: { aiProviderSettings: { provider: 'bing' } } }).AI.getSettings()).provider).toBe('claude');
    });
});
