import { describe, it, expect } from 'vitest';
import { createPage, CORE } from './helpers/extension.js';

const { window } = createPage({ scripts: [...CORE, 'js/core/textMatch.js', 'js/features/fuzzySearchHelper.js'] });

describe('Version.compare', () => {
    const compare = window.UcursedntUtils.Version.compare;
    it('compara AA.MM.V número a número', () => {
        expect(compare('26.12.1', '26.11.1')).toBeGreaterThan(0);
        expect(compare('26.9.1', '26.10.1')).toBeLessThan(0);
        expect(compare('26.11.1', '26.11.1')).toBe(0);
        expect(compare('26.11', '26.11.0')).toBe(0);
        expect(compare(null, '1')).toBeLessThan(0);
    });
});

describe('FuzzySearchUtils.match', () => {
    const match = window.FuzzySearchUtils.match;
    // Más casos en tests/fuzzySearch.test.js
    it('cada término empieza una palabra, sin importar tildes ni mayúsculas', () => {
        expect(match('MAQ', 'Máquinas')).toBe(true);
        expect(match('maquinas me4240', 'Máquinas ME4240-1')).toBe(true);
        expect(match('mqn', 'Máquinas')).toBe(false);   // ya no acepta letras sueltas en textos largos
        expect(match('xyz', 'Máquinas')).toBe(false);
        expect(match('', 'lo que sea')).toBe(true);
    });
});
