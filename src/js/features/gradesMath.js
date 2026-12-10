// gradesMath.js - Cálculo puro del ponderador y simulador de notas (sin DOM).
// Lo usa gradesWeights.js y lo prueban los tests (tests/grades.test.js).
//     nota = Σ_j W_j · Σ_i ( w_ij · g_i )
// W_j: peso del grupo j; w_ij: peso de la evaluación i dentro del grupo j (en %). Los pesos vacíos
// se reparten en partes iguales el porcentaje libre de su nivel. Con incógnitas x la nota es
// lineal en x (nota = K + C·x) y la nota necesaria es x = (objetivo − 0,05 − K) / C.

(function() {
    'use strict';

    if (!window.UcursedntUtils || window.UcursedntUtils.Grades) return;

    const EPS = 1e-9;

    function parseGrade(text) {
        const clean = (text || '').trim().replace(',', '.').replace('%', '');
        if (!/^-?\d+(\.\d+)?$/.test(clean)) return null;
        return parseFloat(clean);
    }

    function normalizeStored(raw) {
        const stored = Object.assign({}, raw || {});
        stored.groups = stored.groups || {};
        stored.items = stored.items || {};
        stored.grades = stored.grades || {};
        stored.customGroups = Array.isArray(stored.customGroups) ? stored.customGroups : [];
        stored.customItems = Array.isArray(stored.customItems) ? stored.customItems : [];
        if (typeof stored.target !== 'number') delete stored.target;
        return stored;
    }

    // { kind: 'x', pending } o { kind: 'value', value, simulated }
    function effectiveGrade(item, stored) {
        const override = stored.grades[item.key];
        if (override === 'x') return { kind: 'x', pending: false };
        if (typeof override === 'number') return { kind: 'value', value: override, simulated: true };
        if (item.realGrade !== null) return { kind: 'value', value: item.realGrade, simulated: false };
        return { kind: 'x', pending: true };
    }

    // ── Cálculo ─────────────────────────────────────────────────────────────
    // entries: [{ explicit: number|null }] → pesos efectivos en %
    function resolveWeights(entries) {
        const explicitSum = entries.reduce((sum, e) => sum + (e.explicit ?? 0), 0);
        const autoCount = entries.filter(e => e.explicit === null).length;
        const share = autoCount ? Math.max(0, 100 - explicitSum) / autoCount : 0;
        return {
            weights: entries.map(e => e.explicit ?? share),
            explicitSum,
            autoCount
        };
    }

    // nota(x) = K + C·x; covered = peso con nota conocida
    function compute(groups, stored) {
        const warnings = [];

        groups.forEach(group => {
            const itemLevel = resolveWeights(group.items.map(item => ({ explicit: stored.items[item.key] ?? null })));
            group.itemWeights = itemLevel.weights;
            if (itemLevel.explicitSum > 100.0001) {
                warnings.push(`En "${group.name}" los pesos de las evaluaciones suman ${formatNumber(itemLevel.explicitSum)}%.`);
            } else if (!itemLevel.autoCount && Math.abs(itemLevel.explicitSum - 100) > 0.0001) {
                warnings.push(`En "${group.name}" los pesos de las evaluaciones suman ${formatNumber(itemLevel.explicitSum)}%, no 100%.`);
            }

            group.known = 0;    // Σ_i w_ij · g_i  (notas conocidas o simuladas)
            group.knownW = 0;   // Σ_i w_ij        (notas conocidas o simuladas)
            group.xW = 0;       // Σ_i w_ij        (evaluaciones en x)
            group.items.forEach((item, i) => {
                const w = group.itemWeights[i] / 100;
                item.effective = effectiveGrade(item, stored);
                if (item.effective.kind === 'x') {
                    group.xW += w;
                } else {
                    group.known += w * item.effective.value;
                    group.knownW += w;
                }
            });
            group.average = group.knownW ? group.known / group.knownW : null;
        });

        const groupLevel = resolveWeights(groups.map(group => ({
            explicit: stored.groups[group.key] ?? (group.excludedByDefault ? 0 : null)
        })));
        groups.forEach((group, j) => { group.weight = groupLevel.weights[j]; });

        if (groupLevel.explicitSum > 100.0001) {
            warnings.push(`Los pesos de los grupos suman ${formatNumber(groupLevel.explicitSum)}%.`);
        } else if (!groupLevel.autoCount && Math.abs(groupLevel.explicitSum - 100) > 0.0001) {
            warnings.push(`Los pesos de los grupos suman ${formatNumber(groupLevel.explicitSum)}%, no 100%.`);
        }

        let K = 0, C = 0, covered = 0;
        const xItems = [];
        groups.forEach(group => {
            const W = group.weight / 100;
            K += W * group.known;
            C += W * group.xW;
            covered += W * group.knownW;
            group.items.forEach((item, i) => {
                if (item.effective.kind === 'x' && W * group.itemWeights[i] > EPS) xItems.push(item);
            });
        });

        return { K, C, covered, xItems, warnings };
    }

    // Nota mínima en x (a un decimal) para que la nota final redondeada llegue al objetivo
    function solveX(K, C, target) {
        const threshold = target - 0.05;
        const exact = (threshold - K) / C;
        const needed = Math.ceil(exact * 10 - EPS) / 10;
        return { exact, needed: Object.is(needed, -0) ? 0 : needed };
    }

    // Mismo formato que U-Cursos (punto decimal). Las notas usan decimales fijos; los pesos, recortados.
    function formatGrade(value, decimals = 1) {
        return value.toFixed(decimals);
    }

    function formatNumber(value, decimals = 1) {
        return String(Number(value.toFixed(decimals)));
    }

    window.UcursedntUtils.Grades = {
        EPS,
        parseGrade,
        normalizeStored,
        effectiveGrade,
        resolveWeights,
        compute,
        solveX,
        formatGrade,
        formatNumber
    };

})();
