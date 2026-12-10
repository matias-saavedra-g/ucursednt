import { describe, it, expect } from 'vitest';
import { createPage } from './helpers/extension.js';

const { window } = createPage();
const Export = window.UcursedntUtils.Export;

describe('Export', () => {
    it('formatNumber usa el separador decimal elegido solo en números', () => {
        expect(Export.formatNumber('3.1', ',')).toBe('3,1');
        expect(Export.formatNumber('3,1', '.')).toBe('3.1');
        expect(Export.formatNumber('NSP', ',')).toBe('NSP');
        expect(Export.formatNumber(null, ',')).toBe('');
    });

    it('toDelimited escapa comillas, separadores y saltos de línea en CSV', () => {
        const csv = Export.toDelimited([['a', 'b,c'], ['d "e"', 'f\ng']], ',');
        expect(csv).toBe('a,"b,c"\r\n"d ""e""","f\ng"');
    });

    it('toDelimited aplana tabulaciones y saltos en TSV (para pegar en planillas)', () => {
        expect(Export.toDelimited([['a\tb', 'c\nd']], '\t')).toBe('a b\tc d');
    });

    it('csvSeparator usa ";" con coma decimal', () => {
        expect(Export.csvSeparator(',')).toBe(';');
        expect(Export.csvSeparator('.')).toBe(',');
    });

    it('slug quita tildes y símbolos', () => {
        expect(Export.slug('Máquinas Sección 1!')).toBe('Maquinas_Seccion_1');
        expect(Export.slug('')).toBe('u-cursos');
    });
});

describe('DOM', () => {
    it('escapeHTML escapa también la comilla simple', () => {
        expect(window.UcursedntUtils.DOM.escapeHTML(`<a href='x'>"&"</a>`)).toBe('&lt;a href=&#39;x&#39;&gt;&quot;&amp;&quot;&lt;/a&gt;');
    });

    it('el() inserta texto como texto y rechaza atributos on*', () => {
        const { el } = window.UcursedntUtils.DOM;
        const node = el('a', { href: '#', className: 'x', dataset: { id: '7' } }, '<b>no es HTML</b>');
        expect(node.outerHTML).toBe('<a href="#" class="x" data-id="7">&lt;b&gt;no es HTML&lt;/b&gt;</a>');
        expect(() => el('div', { onclick: 'alert(1)' })).toThrow();
    });
});
