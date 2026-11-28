// gradesWeights.js - Ponderador y simulador de notas
// Agrega a la tabla de notas una columna "Simular" y otra "Peso", un peso por grupo en cada
// fila separadora y, arriba, un recuadro con la nota final ponderada:
//     nota = Σ_j W_j · Σ_i ( w_ij · g_i )
// donde W_j es el peso del grupo j y w_ij el peso de la evaluación i dentro del grupo j (en %).
// Los pesos vacíos se reparten en partes iguales el porcentaje que queda libre en su nivel.
//
// Simulación: cualquier nota se puede reemplazar por un valor inventado o por "x". También se
// pueden agregar evaluaciones ficticias a un grupo (p. ej. los controles que faltan) y secciones
// nuevas (p. ej. "Examen"). Todas las "x" son la misma incógnita, y las evaluaciones sin nota
// también cuentan como x. Como la nota es lineal en x (nota = K + C·x), la nota necesaria para
// aprobar es x = (objetivo − 0,05 − K) / C, redondeada hacia arriba a un decimal.
// Ejemplo: un control justificado que se reemplaza por el examen → marcar ese control con x y
// agregar la sección "Examen" (también x).

(async function() {
    'use strict';

    if (window.gradesWeightsLoaded) return;
    window.gradesWeightsLoaded = true;

    const settings = await UcursedntUtils.Storage.get("settings");
    if (settings && settings.features && settings.features.gradesWeights === false) {
        return; // Feature is disabled
    }

    // Grupos que contienen la nota oficial: se excluyen por defecto para no contarla dos veces
    const EXCLUDED_BY_DEFAULT = /notas?\s+para\s+el\s+acta|final\s+grades/i;
    const DEFAULT_TARGET = 4.0;
    const SCALE = { min: 1, max: 7 };
    const EPS = 1e-9;

    // ── Lectura de la tabla ─────────────────────────────────────────────────
    function findGradesTable() {
        return Array.from(document.querySelectorAll('#body table')).find(table =>
            table.querySelector('thead th') && table.querySelector('tr.separador, tbody tr td h1')
        ) || null;
    }

    function parseGrade(text) {
        const clean = (text || '').trim().replace(',', '.').replace('%', '');
        if (!/^-?\d+(\.\d+)?$/.test(clean)) return null;
        return parseFloat(clean);
    }

    function getItemName(row) {
        const h1 = row.querySelector('td h1');
        if (!h1) return '';
        const clone = h1.cloneNode(true);
        clone.querySelectorAll('.opcion').forEach(el => el.remove());
        return clone.textContent.replace(/\s+/g, ' ').trim();
    }

    function getItemKey(row, name) {
        const stats = row.querySelector('a.stats[href*="id_evaluacion="]');
        if (stats) {
            const match = stats.getAttribute('href').match(/id_evaluacion=(\d+)/);
            if (match) return match[1];
        }
        return `name:${name}`;
    }

    // Recorre las filas nativas en orden: cada tr.separador abre un grupo
    function readNativeStructure(table) {
        const groups = [];
        let current = null;

        table.querySelectorAll('tr').forEach(row => {
            if (row.closest('thead')) return;

            if (row.classList.contains('separador')) {
                const cell = row.querySelector('td');
                const name = cell ? cell.textContent.replace(/\s+/g, ' ').trim() : `Grupo ${groups.length + 1}`;
                current = { key: name, name, custom: false, row, cell, items: [], excludedByDefault: EXCLUDED_BY_DEFAULT.test(name) };
                groups.push(current);
                return;
            }

            const cells = row.querySelectorAll(':scope > td');
            if (cells.length < 2 || !row.querySelector('td h1')) return;

            if (!current) {
                current = { key: 'General', name: 'General', custom: false, row: null, cell: null, items: [], excludedByDefault: false };
                groups.push(current);
            }

            const name = getItemName(row);
            const gradeSpan = cells[cells.length - 1].querySelector('h1 span');
            current.items.push({
                row,
                name,
                key: getItemKey(row, name),
                realGrade: parseGrade(gradeSpan ? gradeSpan.textContent : ''),
                fictional: false
            });
        });

        return groups.filter(group => group.items.length);
    }

    // ── Estado guardado y modelo ────────────────────────────────────────────
    // stored = { groups: {clave: peso}, items: {clave: peso}, grades: {clave: número|'x'},
    //            customGroups: [{id, name}], customItems: [{id, group, name}], target }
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

    function uid() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    }

    // Grupos nativos + secciones propias, con las evaluaciones ficticias dentro
    function buildModel(nativeGroups, stored) {
        const groups = nativeGroups.map(group => Object.assign({}, group, { items: group.items.slice() }));
        stored.customGroups.forEach(cg => {
            groups.push({ key: `custom:${cg.id}`, id: cg.id, name: cg.name, custom: true, items: [], excludedByDefault: false });
        });
        stored.customItems.forEach(ci => {
            const group = groups.find(g => g.key === ci.group);
            if (group) group.items.push({ key: `fict:${ci.id}`, id: ci.id, name: ci.name, realGrade: null, fictional: true });
        });
        return groups;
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

    // ── Interfaz ────────────────────────────────────────────────────────────
    // Casi todo el aspecto viene de U-Cursos (.box, .boton, .warn, .wrong, inputs nativos);
    // aquí solo hay espaciado, tamaños y el tachado de las notas reemplazadas.
    function addStyles() {
        if (document.getElementById('ucd-grades-weights-styles')) return;
        const style = document.createElement('style');
        style.id = 'ucd-grades-weights-styles';
        style.textContent = `
            .ucd-gw-cell { white-space: nowrap; vertical-align: middle; }
            .ucd-gw-field { display: inline-flex; align-items: center; gap: .3em; }
            input.ucd-gw-input {
                width: 4.2em; height: auto; margin: 0; padding: .2em .4em;
                text-align: right; font-variant-numeric: tabular-nums;
            }
            input.ucd-gw-input::placeholder { font-style: italic; opacity: .55; }
            input.ucd-gw-input[aria-invalid="true"] { outline: 2px solid #e74c3c; outline-offset: 1px; }
            input.ucd-gw-name { width: 16em; max-width: 100%; height: auto; margin: 0; padding: .2em .4em; font-size: inherit; }
            a.ucd-gw-x {
                display: inline-block; min-width: 1.4em; text-align: center; cursor: pointer;
                font: italic 600 1.05em/1 Georgia, 'Times New Roman', serif; text-decoration: none; opacity: .45;
            }
            a.ucd-gw-x:hover, a.ucd-gw-x.is-on { opacity: 1; }
            tr.ucd-gw-overridden > td.number.gris > h1 > span { text-decoration: line-through; opacity: .5; }
            tr.ucd-gw-fict td.string h2 { margin-top: .2em; }
            .ucd-gw-link { cursor: pointer; white-space: nowrap; font-size: .9em; }
            .ucd-gw-link > i { margin-right: .25em; }
            .ucd-gw-group {
                float: right; display: inline-flex; align-items: center; gap: .6em;
                font-size: 14px; font-family: inherit; font-weight: 400;
            }
            .ucd-gw-group > * { margin: 0; }
            .ucd-gw-group .ucd-gw-avg { opacity: .7; font-variant-numeric: tabular-nums; margin-right: .6em; }
            .ucd-gw-summary.box {
                display: flex; flex-wrap: wrap; align-items: flex-start; gap: 1em 2.5em;
                box-sizing: border-box; width: 100%; margin: .5em 0 1.5em; padding: 1em 1.5em;
            }
            .ucd-gw-figures { display: flex; flex-wrap: wrap; gap: 1em 2.5em; }
            .ucd-gw-figure { display: flex; flex-direction: column; min-width: 9em; }
            .ucd-gw-figure[hidden] { display: none; }
            .ucd-gw-label { font-size: .85em; text-transform: uppercase; letter-spacing: .05em; opacity: .7; }
            .ucd-gw-value { font-size: 2.6em; font-weight: 300; line-height: 1.1; font-variant-numeric: tabular-nums; }
            .ucd-gw-value span { padding: 0 .1em; border-radius: 4px; }
            .ucd-gw-value .ucd-gw-var { font: italic 400 .7em Georgia, 'Times New Roman', serif; opacity: .75; }
            .ucd-gw-exact { font-size: .85em; opacity: .7; font-variant-numeric: tabular-nums; }
            .ucd-gw-details { flex: 1 1 24em; min-width: 0; display: flex; flex-direction: column; gap: .5em; }
            .ucd-gw-details p { margin: 0; }
            .ucd-gw-hint { opacity: .75; font-size: .92em; }
            .ucd-gw-details div.warn { margin: 0; }
            .ucd-gw-target { display: inline-flex; align-items: center; gap: .5em; margin: 0; font-weight: inherit; }
            .ucd-gw-summary .ucd-gw-target input.ucd-gw-input { width: 4.2em; flex: 0 0 auto; }
            .ucd-gw-group .ucd-gw-link { margin-right: .9em; }
            .ucd-gw-group .ucd-gw-link:last-child { margin: 0 0 0 .6em; }
            input.ucd-gw-name { max-width: 60%; }
            .ucd-gw-actions { display: flex; flex-wrap: wrap; gap: .5em; }
            .ucd-gw-actions .boton { margin: 0; }
            .ucd-gw-summary .ucd-toolbar { margin: 0; }
        `;
        document.head.appendChild(style);
    }

    function createNumberInput(id, label, { suffix = '%', className = '' } = {}) {
        const input = document.createElement('input');
        input.type = 'text';
        input.inputMode = 'decimal';
        input.autocomplete = 'off';
        input.id = id;
        input.className = `ucd-gw-input ${className}`.trim();
        input.setAttribute('aria-label', label);

        const field = document.createElement('span');
        field.className = 'ucd-gw-field';
        field.appendChild(input);
        if (suffix) {
            const suffixEl = document.createElement('span');
            suffixEl.textContent = suffix;
            field.appendChild(suffixEl);
        }
        return { field, input };
    }

    function createLink(icon, text, title) {
        const link = document.createElement('a');
        link.href = '#';
        link.setAttribute('role', 'button');
        link.className = 'ucd-gw-link';
        if (title) link.title = title;
        if (icon) {
            const i = document.createElement('i');
            i.className = icon;
            link.appendChild(i);
        }
        link.appendChild(document.createTextNode(text));
        return link;
    }

    function readWeightValue(input) {
        if (input.value.trim() === '') return null;
        const value = parseFloat(input.value.replace(',', '.'));
        return Number.isFinite(value) ? Math.max(0, value) : null;
    }

    // '' → null (sin simulación), 'x' → 'x', número → número; inválido → undefined
    function readGradeValue(input) {
        const text = input.value.trim();
        if (text === '') return null;
        if (/^x$/i.test(text)) return 'x';
        const value = parseFloat(text.replace(',', '.'));
        return /^\d+([.,]\d+)?$/.test(text) && Number.isFinite(value) ? value : undefined;
    }

    async function init() {
        const table = findGradesTable();
        if (!table || table.dataset.ucdGradesWeights) return;
        const nativeGroups = readNativeStructure(table);
        if (!nativeGroups.length) return;
        table.dataset.ucdGradesWeights = 'true';

        const headRow = table.querySelector('thead tr');
        const nativeCols = headRow ? headRow.cells.length : 2;

        const courseKey = location.pathname.split('/notas')[0].replace(/^\/|\/$/g, '');
        const storageKey = `gradesWeights_${courseKey}`;
        const stored = normalizeStored(await UcursedntUtils.Storage.get(storageKey));

        addStyles();

        let groups = [];
        let mounted = [];        // elementos agregados a la tabla (para desmontar)
        let itemControls = [];   // { item, gradeInput, xLink, weightInput }
        let groupControls = [];  // { group, input, average }
        let lastResult = null;

        // ── Recuadro de resultados (se crea una vez) ──
        const summary = document.createElement('div');
        summary.className = 'box ucd-gw-summary';
        summary.setAttribute('aria-live', 'polite');
        UcursedntUtils.DOM.safeSetHTML(summary, `
            <div class="ucd-gw-figures">
                <div class="ucd-gw-figure ucd-gw-fig-final">
                    <span class="ucd-gw-label">Nota final ponderada</span>
                    <span class="ucd-gw-value"><span></span></span>
                    <span class="ucd-gw-exact"></span>
                </div>
                <div class="ucd-gw-figure ucd-gw-fig-x" hidden>
                    <span class="ucd-gw-label">Necesitas en <em>x</em></span>
                    <span class="ucd-gw-value"><span></span></span>
                    <span class="ucd-gw-exact"></span>
                </div>
            </div>
            <div class="ucd-gw-details">
                <p class="ucd-gw-coverage"></p>
                <p class="ucd-gw-xinfo"></p>
                <label class="ucd-gw-target">Nota para aprobar</label>
                <p class="ucd-gw-hint">Pesos en % en la columna "Peso" y en cada grupo; los vacíos se reparten el porcentaje libre. En "Simular" escribe una nota inventada o <em>x</em> (incógnita). Las evaluaciones sin nota también cuentan como <em>x</em>.</p>
                <div class="ucd-gw-warnings"></div>
                <div class="ucd-toolbar ucd-gw-toolbar"></div>
                <div class="ucd-gw-actions">
                    <button type="button" class="boton ucd-gw-add-group"><i class="fa-regular fa-plus"></i> Agregar sección</button>
                    <button type="button" class="boton ucd-gw-clear-sim">Borrar simulación</button>
                    <button type="button" class="boton ucd-gw-reset">Restablecer pesos</button>
                </div>
            </div>
        `);
        const anchor = table.previousElementSibling && table.previousElementSibling.matches('form.filtros')
            ? table.previousElementSibling.nextSibling
            : table;
        table.parentNode.insertBefore(summary, anchor);

        // Si la copia de notas ya puso su barra sobre la tabla, traerla al recuadro
        const copyBar = document.getElementById('ucd-grades-copy');
        if (copyBar) {
            const oldWrapper = document.getElementById('ucd-grades-toolbar');
            summary.querySelector('.ucd-gw-toolbar').prepend(copyBar);
            if (oldWrapper && !oldWrapper.children.length) oldWrapper.remove();
        }

        const finalFig = summary.querySelector('.ucd-gw-fig-final');
        const finalLabel = finalFig.querySelector('.ucd-gw-label');
        const finalValue = finalFig.querySelector('.ucd-gw-value > span');
        const finalExact = finalFig.querySelector('.ucd-gw-exact');
        const xFig = summary.querySelector('.ucd-gw-fig-x');
        const xValue = xFig.querySelector('.ucd-gw-value > span');
        const xExact = xFig.querySelector('.ucd-gw-exact');
        const coverageEl = summary.querySelector('.ucd-gw-coverage');
        const xInfoEl = summary.querySelector('.ucd-gw-xinfo');
        const warningsEl = summary.querySelector('.ucd-gw-warnings');

        const targetLabel = summary.querySelector('.ucd-gw-target');
        const { field: targetField, input: targetInput } = createNumberInput('ucd-gw-target', 'Nota para aprobar', { suffix: '' });
        targetInput.placeholder = formatGrade(DEFAULT_TARGET);
        if (typeof stored.target === 'number') targetInput.value = stored.target;
        targetLabel.appendChild(targetField);

        function getTarget() {
            return typeof stored.target === 'number' ? stored.target : DEFAULT_TARGET;
        }

        // ── Guardado ──
        let saveTimer = null;
        function scheduleSave() {
            clearTimeout(saveTimer);
            saveTimer = setTimeout(async () => {
                await UcursedntUtils.Storage.set(storageKey, stored);
                await UcursedntUtils.Storage.set('gradesWeightsFirstUse', true);
                if (lastResult && lastResult.C > EPS) {
                    await UcursedntUtils.Storage.set('gradesSimulatorFirstUse', true);
                }
            }, 400);
        }

        // ── Montaje de la tabla ──
        function track(element) {
            mounted.push(element);
            return element;
        }

        function unmount() {
            mounted.forEach(el => el.remove());
            mounted = [];
            itemControls = [];
            groupControls = [];
            table.querySelectorAll('[data-ucd-colspan]').forEach(cell => {
                cell.colSpan = Number(cell.dataset.ucdColspan);
                delete cell.dataset.ucdColspan;
            });
            table.querySelectorAll('tr.ucd-gw-overridden').forEach(row => row.classList.remove('ucd-gw-overridden'));
        }

        function gradeCell(item, j, i) {
            const td = document.createElement('td');
            td.className = 'ucd-gw-cell';
            const { field, input } = createNumberInput(`ucd-gw-grade-${j}-${i}`, `Nota simulada de ${item.name}`, { suffix: '' });
            const override = stored.grades[item.key];
            if (override !== undefined) input.value = override;

            const xLink = document.createElement('a');
            xLink.href = '#';
            xLink.setAttribute('role', 'button');
            xLink.className = 'ucd-gw-x';
            xLink.textContent = 'x';
            xLink.title = 'Usar x: la nota que quieres calcular (todas las x son la misma nota)';
            field.appendChild(xLink);
            td.appendChild(field);

            input.addEventListener('input', () => {
                const value = readGradeValue(input);
                input.setAttribute('aria-invalid', value === undefined ? 'true' : 'false');
                if (value === null || value === undefined) delete stored.grades[item.key];
                else stored.grades[item.key] = value;
                render();
                scheduleSave();
            });
            xLink.addEventListener('click', (event) => {
                event.preventDefault();
                input.value = stored.grades[item.key] === 'x' ? '' : 'x';
                input.dispatchEvent(new Event('input'));
            });
            return { td, input, xLink };
        }

        function weightCell(item, j, i) {
            const td = document.createElement('td');
            td.className = 'ucd-gw-cell';
            const { field, input } = createNumberInput(`ucd-gw-item-${j}-${i}`, `Peso de ${item.name}`);
            td.appendChild(field);
            if (stored.items[item.key] !== undefined) input.value = stored.items[item.key];
            input.addEventListener('input', () => {
                const value = readWeightValue(input);
                if (value === null) delete stored.items[item.key];
                else stored.items[item.key] = value;
                render();
                scheduleSave();
            });
            return { td, input };
        }

        // Controles a la derecha de cada fila separadora
        function groupControl(group, j) {
            const control = document.createElement('span');
            control.className = 'ucd-gw-group';
            const average = document.createElement('span');
            average.className = 'ucd-gw-avg';

            const addItem = createLink('fa-regular fa-plus', 'Evaluación', `Agregar una evaluación ficticia a ${group.name}`);
            addItem.addEventListener('click', (event) => {
                event.preventDefault();
                const count = group.items.length + 1;
                const base = group.items.length ? group.items[0].name.replace(/\s*\d+\s*$/, '') : group.name;
                const id = uid();
                stored.customItems.push({ id, group: group.key, name: `${base || 'Evaluación'} ${count}` });
                scheduleSave();
                rebuild(`fict:${id}`);
            });

            const { field, input } = createNumberInput(`ucd-gw-group-${j}`, `Peso del grupo ${group.name}`);
            const label = document.createElement('label');
            label.htmlFor = input.id;
            label.textContent = 'Peso del grupo';
            if (stored.groups[group.key] !== undefined) input.value = stored.groups[group.key];
            input.addEventListener('input', () => {
                const value = readWeightValue(input);
                if (value === null) delete stored.groups[group.key];
                else stored.groups[group.key] = value;
                render();
                scheduleSave();
            });

            control.append(average, addItem, label, field);

            if (group.custom) {
                const remove = createLink('fa-regular fa-trash-can', '', `Quitar la sección ${group.name}`);
                remove.addEventListener('click', (event) => {
                    event.preventDefault();
                    stored.customGroups = stored.customGroups.filter(cg => cg.id !== group.id);
                    stored.customItems = stored.customItems.filter(ci => ci.group !== group.key);
                    delete stored.groups[group.key];
                    scheduleSave();
                    rebuild();
                });
                control.appendChild(remove);
            }

            groupControls.push({ group, input, average });
            return control;
        }

        function nameInput(value, label, onChange) {
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'ucd-gw-name';
            input.style.width = '16em';   // en línea: U-Cursos da min-width: 50% a los inputs de las filas separadoras
            input.style.minWidth = '0';
            input.value = value;
            input.setAttribute('aria-label', label);
            input.addEventListener('input', () => {
                onChange(input.value.trim());
                render();
                scheduleSave();
            });
            return input;
        }

        function fictionalRow(group, item, j, i) {
            const row = document.createElement('tr');
            row.className = 'ucd-gw-added ucd-gw-fict';
            row.dataset.key = item.key;

            const nameTd = document.createElement('td');
            nameTd.className = 'string';
            const h1 = document.createElement('h1');
            const input = nameInput(item.name, 'Nombre de la evaluación ficticia', (name) => {
                const entry = stored.customItems.find(ci => ci.id === item.id);
                if (entry) entry.name = name || 'Evaluación';
                item.name = name || 'Evaluación';
            });
            const remove = createLink('fa-regular fa-trash-can', '', 'Quitar esta evaluación ficticia');
            remove.addEventListener('click', (event) => {
                event.preventDefault();
                stored.customItems = stored.customItems.filter(ci => ci.id !== item.id);
                delete stored.items[item.key];
                delete stored.grades[item.key];
                scheduleSave();
                rebuild();
            });
            h1.append(input, ' ', remove);
            const h2 = document.createElement('h2');
            h2.textContent = 'Ficticia';
            nameTd.append(h1, h2);
            row.appendChild(nameTd);

            for (let c = 1; c < nativeCols; c++) {
                const td = document.createElement('td');
                td.className = 'number gris';
                row.appendChild(td);
            }
            return row;
        }

        function customSeparator(group, j) {
            const row = document.createElement('tr');
            row.className = 'separador sticky ucd-gw-added';
            const td = document.createElement('td');
            td.className = 'string';
            td.colSpan = nativeCols + 2;
            const input = nameInput(group.name, 'Nombre de la sección', (name) => {
                const entry = stored.customGroups.find(cg => cg.id === group.id);
                if (entry) entry.name = name || 'Sección';
                group.name = name || 'Sección';
            });
            td.append(input, groupControl(group, j));
            row.appendChild(td);
            return row;
        }

        function mount(focusKey) {
            groups = buildModel(nativeGroups, stored);

            if (headRow) {
                const thSim = track(document.createElement('th'));
                thSim.className = 'number ucd-gw-cell';
                thSim.textContent = 'Simular';
                thSim.title = 'Nota inventada para simular, o x para calcular la nota que necesitas';
                const thW = track(document.createElement('th'));
                thW.className = 'number ucd-gw-cell';
                thW.textContent = 'Peso';
                thW.title = 'Peso de cada evaluación dentro de su grupo (%)';
                headRow.append(thSim, thW);
            }

            let customBody = null;
            groups.forEach((group, j) => {
                let lastRow = null;

                if (group.custom) {
                    if (!customBody) {
                        customBody = track(document.createElement('tbody'));
                        customBody.className = 'ucd-gw-added';
                        table.appendChild(customBody);
                    }
                    lastRow = customSeparator(group, j);
                    customBody.appendChild(lastRow);
                } else if (group.cell) {
                    group.cell.dataset.ucdColspan = group.cell.colSpan;
                    group.cell.colSpan = group.cell.colSpan + 2;
                    group.cell.appendChild(track(groupControl(group, j)));
                }

                group.items.forEach((item, i) => {
                    let row = item.row;
                    if (item.fictional) {
                        row = track(fictionalRow(group, item, j, i));
                        const ref = lastRow || group.items.filter(it => !it.fictional).slice(-1)[0]?.row;
                        if (ref) ref.after(row);
                        else (customBody || table.tBodies[table.tBodies.length - 1]).appendChild(row);
                    }
                    lastRow = row;

                    const grade = gradeCell(item, j, i);
                    const weight = weightCell(item, j, i);
                    row.append(track(grade.td), track(weight.td));
                    itemControls.push({ item, row, gradeInput: grade.input, xLink: grade.xLink, weightInput: weight.input });
                });
            });

            if (focusKey) {
                const control = itemControls.find(c => c.item.key === focusKey);
                const name = control && control.row.querySelector('input.ucd-gw-name');
                if (name) { name.focus(); name.select(); }
            }
        }

        function rebuild(focusKey) {
            unmount();
            mount(focusKey);
            render();
        }

        // ── Render ──
        function render() {
            const result = compute(groups, stored);
            lastResult = result;
            const { K, C, covered, xItems, warnings } = result;
            const target = getTarget();

            const known = groups.flatMap(g => g.items.map(i => i.effective)).filter(e => e.kind === 'value').map(e => e.value);
            const isChileanScale = known.every(v => v >= SCALE.min && v <= SCALE.max);

            itemControls.forEach(({ item, row, gradeInput, xLink, weightInput }) => {
                const group = groups.find(g => g.items.includes(item));
                weightInput.placeholder = formatNumber(group.itemWeights[group.items.indexOf(item)]);
                gradeInput.placeholder = item.realGrade !== null ? formatGrade(item.realGrade) : 'x';
                const override = stored.grades[item.key];
                xLink.classList.toggle('is-on', override === 'x');
                row.classList.toggle('ucd-gw-overridden', !item.fictional && override !== undefined);
            });
            groupControls.forEach(({ group, input, average }) => {
                input.placeholder = formatNumber(group.weight);
                average.textContent = group.average === null ? 'Sin notas' : `Promedio ${formatGrade(group.average, 2)}`;
            });

            const hasX = C > EPS;

            // Cifra principal: nota final (sin x) o promedio de lo que tiene nota (con x)
            if (!hasX) {
                finalLabel.textContent = 'Nota final ponderada';
                if (covered <= EPS) {
                    finalValue.textContent = '—';
                    finalValue.className = '';
                    finalExact.textContent = '';
                } else {
                    finalValue.textContent = formatGrade(K, 1);
                    finalValue.className = isChileanScale && covered >= 0.9999 && K < target - 0.05 ? 'wrong' : '';
                    finalExact.textContent = `Exacta: ${formatGrade(K, 3)}`;
                }
            } else {
                finalLabel.textContent = 'Promedio de lo evaluado';
                if (covered <= EPS) {
                    finalValue.textContent = '—';
                    finalExact.textContent = '';
                } else {
                    finalValue.textContent = formatGrade(K / covered, 2);
                    finalExact.textContent = `Sobre el ${formatNumber(covered * 100)}% del peso`;
                }
                finalValue.className = '';
            }

            if (!hasX) {
                coverageEl.textContent = covered <= EPS
                    ? 'Todavía no hay notas con peso asignado.'
                    : covered >= 0.9999 ? 'Calculada con el 100% del peso.'
                    : `Las notas cubren el ${formatNumber(covered * 100)}% del peso; revisa los pesos.`;
            } else {
                coverageEl.textContent = `Las notas conocidas aportan ${formatGrade(K, 2)} puntos; lo que está en x pesa el ${formatNumber(C * 100)}%.`;
            }

            // Cifra x: nota necesaria para aprobar
            xFig.hidden = !hasX;
            if (hasX) {
                const { exact, needed } = solveX(K, C, target);
                const withNeeded = K + C * needed;
                if (isChileanScale && needed <= SCALE.min) {
                    xValue.textContent = formatGrade(SCALE.min);
                    xValue.className = '';
                    xExact.textContent = `Apruebas aunque saques ${formatGrade(SCALE.min)} (terminas con ${formatGrade(K + C * SCALE.min)})`;
                } else if (isChileanScale && needed > SCALE.max) {
                    xValue.textContent = formatGrade(needed);
                    xValue.className = 'wrong';
                    xExact.textContent = `No alcanza: con ${formatGrade(SCALE.max)} terminas con ${formatGrade(K + C * SCALE.max)}`;
                } else {
                    xValue.textContent = formatGrade(needed);
                    xValue.className = '';
                    xExact.textContent = `Con ${formatGrade(needed)} terminas con ${formatGrade(withNeeded)} (exacta: ${formatGrade(exact, 3)})`;
                }

                const named = xItems.map(item => item.name + (item.effective.pending ? ' (sin nota)' : ''));
                const shown = named.slice(0, 6).join(', ') + (named.length > 6 ? ` y ${named.length - 6} más` : '');
                xInfoEl.textContent = `x es la misma nota en: ${shown}.`;
                xInfoEl.hidden = false;
            } else {
                xInfoEl.textContent = '';
                xInfoEl.hidden = true;
            }

            warningsEl.replaceChildren();
            warnings.forEach(text => {
                const warn = document.createElement('div');
                warn.className = 'warn';
                warn.textContent = text;
                warningsEl.appendChild(warn);
            });
        }

        // ── Acciones del recuadro ──
        targetInput.addEventListener('input', () => {
            const value = readWeightValue(targetInput);
            if (value === null) delete stored.target;
            else stored.target = value;
            render();
            scheduleSave();
        });

        summary.querySelector('.ucd-gw-add-group').addEventListener('click', () => {
            const names = new Set(buildModel(nativeGroups, stored).map(g => g.name.toLowerCase()));
            const name = names.has('examen') ? 'Nueva sección' : 'Examen';
            const id = uid();
            stored.customGroups.push({ id, name });
            const itemId = uid();
            stored.customItems.push({ id: itemId, group: `custom:${id}`, name });
            scheduleSave();
            rebuild(`fict:${itemId}`);
        });

        summary.querySelector('.ucd-gw-clear-sim').addEventListener('click', () => {
            stored.grades = {};
            stored.customGroups = [];
            stored.customItems = [];
            Object.keys(stored.groups).forEach(key => { if (key.startsWith('custom:')) delete stored.groups[key]; });
            Object.keys(stored.items).forEach(key => { if (key.startsWith('fict:')) delete stored.items[key]; });
            scheduleSave();
            rebuild();
        });

        summary.querySelector('.ucd-gw-reset').addEventListener('click', () => {
            stored.groups = {};
            stored.items = {};
            scheduleSave();
            rebuild();
        });

        mount();
        render();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
