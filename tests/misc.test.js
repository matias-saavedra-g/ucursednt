import { describe, it, expect } from 'vitest';
import { createPage, CORE } from './helpers/extension.js';

const { window } = createPage({ scripts: [...CORE, 'js/features/fuzzySearchHelper.js'] });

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
    it('busca las letras en orden, sin importar espacios ni mayúsculas', () => {
        expect(match('mqn', 'Máquinas')).toBe(true);
        expect(match('MAQ INAS', 'máquinas')).toBe(false);   // la "á" no es "a"
        expect(match('mq nas', 'Máquinas')).toBe(true);
        expect(match('xyz', 'Máquinas')).toBe(false);
        expect(match('', 'lo que sea')).toBe(true);
    });
});
