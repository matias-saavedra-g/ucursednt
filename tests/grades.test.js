import { describe, it, expect } from 'vitest';
import { createPage, CORE } from './helpers/extension.js';

const { window } = createPage({ scripts: [...CORE, 'js/features/gradesMath.js'] });
const Grades = window.UcursedntUtils.Grades;

const item = (key, realGrade) => ({ key, name: key, realGrade, fictional: false });

describe('resolveWeights', () => {
    it('reparte el porcentaje libre entre los pesos vacíos', () => {
        const { weights, explicitSum, autoCount } = Grades.resolveWeights([{ explicit: 30 }, { explicit: null }, { explicit: null }]);
        expect(weights).toEqual([30, 35, 35]);
        expect(explicitSum).toBe(30);
        expect(autoCount).toBe(2);
    });

    it('no reparte porcentaje negativo si los explícitos pasan de 100', () => {
        expect(Grades.resolveWeights([{ explicit: 80 }, { explicit: 40 }, { explicit: null }]).weights).toEqual([80, 40, 0]);
    });
});

describe('compute + solveX', () => {
    it('calcula la nota lineal en x y la nota necesaria', () => {
        const groups = [
            { key: 'Controles', name: 'Controles', items: [item('c1', 5.0), item('c2', 3.0)], excludedByDefault: false },
            { key: 'Examen', name: 'Examen', items: [item('ex', null)], excludedByDefault: false }
        ];
        const { K, C, covered, xItems, warnings } = Grades.compute(groups, Grades.normalizeStored());
        expect(K).toBeCloseTo(2.0);
        expect(C).toBeCloseTo(0.5);
        expect(covered).toBeCloseTo(0.5);
        expect(xItems.map(i => i.key)).toEqual(['ex']);
        expect(warnings).toEqual([]);
        expect(Grades.solveX(K, C, 4.0).needed).toBe(3.9);
    });

    it('excluye por defecto el grupo con la nota del acta', () => {
        const groups = [
            { key: 'Notas', name: 'Notas', items: [item('n1', 6.0)], excludedByDefault: false },
            { key: 'Acta', name: 'Notas para el acta', items: [item('a', 6.0)], excludedByDefault: true }
        ];
        const result = Grades.compute(groups, Grades.normalizeStored());
        expect(groups.map(g => g.weight)).toEqual([100, 0]);
        expect(result.K).toBeCloseTo(6.0);
    });

    it('usa notas simuladas y x explícitas', () => {
        const groups = [{ key: 'G', name: 'G', items: [item('a', 2.0), item('b', 6.0)], excludedByDefault: false }];
        const stored = Grades.normalizeStored({ grades: { a: 'x', b: 4.0 }, items: { a: 60, b: 40 } });
        const { K, C } = Grades.compute(groups, stored);
        expect(K).toBeCloseTo(1.6);   // 0,4 · 4,0
        expect(C).toBeCloseTo(0.6);
    });

    it('avisa cuando los pesos explícitos no suman 100', () => {
        const groups = [{ key: 'G', name: 'G', items: [item('a', 5), item('b', 5)], excludedByDefault: false }];
        const { warnings } = Grades.compute(groups, Grades.normalizeStored({ items: { a: 70, b: 50 } }));
        expect(warnings).toEqual(['En "G" los pesos de las evaluaciones suman 120%.']);
    });

    it('redondea hacia arriba a un decimal sin errores de coma flotante', () => {
        expect(Grades.solveX(3.0, 0.25, 4.0).needed).toBe(3.8);
        expect(Grades.solveX(5.0, 0.5, 4.0).needed).toBeLessThan(1);
    });
});

describe('formato', () => {
    it('parseGrade acepta coma o punto y rechaza texto', () => {
        expect(Grades.parseGrade('5,5')).toBe(5.5);
        expect(Grades.parseGrade(' 4.0 ')).toBe(4.0);
        expect(Grades.parseGrade('NSP')).toBeNull();
    });

    it('formatNumber recorta ceros y formatGrade fija decimales', () => {
        expect(Grades.formatNumber(33.333333)).toBe('33.3');
        expect(Grades.formatNumber(50)).toBe('50');
        expect(Grades.formatGrade(4, 1)).toBe('4.0');
    });
});
