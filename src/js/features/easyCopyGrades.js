// easyCopyGrades.js - Copia y exporta las notas del alumno
// Agrega a la barra de acciones de la página de notas: copiar la tabla (para pegar en
// Google Sheets, Excel o LibreOffice Calc), descargar CSV y copiar solo las notas en
// suma (3.1 + 1.5 + …), horizontal (tabuladas) o vertical (una por línea).
// Si el ponderador de notas (gradesWeights.js) está activo, la barra vive dentro de su
// recuadro de resultados; si no, se coloca sobre la tabla.

(async function() {
    'use strict';

    if (window.easyCopyGradesLoaded) return;
    window.easyCopyGradesLoaded = true;

    if (!await UcursedntUtils.Settings.isEnabled('easyCopyGrades')) return;

    const Export = UcursedntUtils.Export;
    const TOOLBAR_ID = 'ucd-grades-copy';

    const findGradesTable = () => UcursedntUtils.Ucursos.findGradesTable();

    function textOf(element, removeSelector) {
        if (!element) return '';
        const clone = element.cloneNode(true);
        if (removeSelector) clone.querySelectorAll(removeSelector).forEach(el => el.remove());
        return clone.textContent.replace(/\s+/g, ' ').trim();
    }

    // Filas nativas de la tabla (ignora las que agrega el ponderador)
    function readGrades(table) {
        const rows = [];
        let group = '';
        table.querySelectorAll('tbody tr').forEach(row => {
            if (row.classList.contains('ucd-gw-added')) return;
            if (row.classList.contains('separador')) {
                group = textOf(row.querySelector('td'), '.ucd-gw-group');
                return;
            }
            const nameCell = row.querySelector(':scope > td.string');
            if (!nameCell || !nameCell.querySelector('h1')) return;
            const gradeEl = row.querySelector(':scope > td.number.gris > h1 > span')
                || (row.cells[1] && row.cells[1].querySelector('h1'));
            const dateEl = nameCell.querySelector('h2 .only-excel');
            rows.push({
                group,
                name: textOf(nameCell.querySelector('h1'), '.opcion'),
                date: dateEl ? dateEl.textContent.trim() : '',
                grade: gradeEl ? gradeEl.textContent.trim() : ''
            });
        });
        return rows;
    }

    function tableRows(grades, decimal) {
        return [['Grupo', 'Evaluación', 'Fecha', 'Nota']].concat(
            grades.map(g => [g.group, g.name, g.date, Export.formatNumber(g.grade, decimal)])
        );
    }

    async function copy(text) {
        return UcursedntUtils.DOM.copyToClipboard(text);
    }

    async function markUsed() {
        await UcursedntUtils.Flags.setOnce('gradesExportFirstUse');
    }

    const actions = {};

    async function buildToolbar(table) {
        UcursedntUtils.UI.ensureToolbarStyles();
        const UI = UcursedntUtils.UI;

        const bar = document.createElement('div');
        bar.id = TOOLBAR_ID;
        bar.className = 'ucd-toolbar-group';

        const onlyGrades = async (separator) => {
            const decimal = await Export.getDecimal();
            const grades = readGrades(table).map(g => Export.formatNumber(g.grade, decimal)).filter(Boolean);
            await markUsed();
            return copy(grades.join(separator));
        };

        actions.table = UI.toolbarAction({
            icon: 'fa-regular fa-table', label: 'Copiar tabla',
            title: 'Copia grupo, evaluación, fecha y nota para pegar en Google Sheets, Excel o LibreOffice Calc',
            onClick: async () => {
                const decimal = await Export.getDecimal();
                await markUsed();
                return copy(Export.toDelimited(tableRows(readGrades(table), decimal), '\t'));
            }
        });
        actions.csv = UI.toolbarAction({
            icon: 'fa-regular fa-file-csv', label: 'CSV', title: 'Descarga las notas como archivo CSV',
            onClick: async () => {
                const decimal = await Export.getDecimal();
                const course = UcursedntUtils.Ucursos.getCourseName() || document.title;
                Export.download(
                    Export.toDelimited(tableRows(readGrades(table), decimal), Export.csvSeparator(decimal)),
                    `notas_${Export.slug(course)}.csv`
                );
                await markUsed();
            }
        });
        actions.sum = UI.toolbarAction({ icon: 'fa-regular fa-plus', label: 'Suma', title: 'Copia las notas como 3.1 + 1.5 + …', onClick: () => onlyGrades(' + ') });
        actions.row = UI.toolbarAction({ icon: 'fa-regular fa-arrows-left-right', label: 'Horizontal', title: 'Copia las notas en una fila (separadas por tabulación)', onClick: () => onlyGrades('\t') });
        actions.column = UI.toolbarAction({ icon: 'fa-regular fa-arrows-up-down', label: 'Vertical', title: 'Copia las notas en una columna (una por línea)', onClick: () => onlyGrades('\n') });
        bar.append(actions.table, actions.csv, actions.sum, actions.row, actions.column, await UI.decimalSelect());
        return bar;
    }

    // Paleta de comandos (Ctrl+K): las mismas acciones de la barra, pulsando sus enlaces
    function registerCommands() {
        const command = (id, key, es, en, kes, ken, icon, hidden = false) => ({
            id: `easyCopyGrades:${id}`, labels: { es, en }, keywords: { es: kes, en: ken },
            hint: { es: 'Notas', en: 'Grades' }, icon: { fa: icon }, group: 'page', hidden, priority: hidden ? 0 : 6,
            run: () => window.UcursedntCommands.activate(actions[key])
        });
        window.UcursedntCommands?.register({
            id: 'easyCopyGrades',
            commands: () => (actions.table && actions.table.isConnected ? [
                command('copy', 'table', 'Copiar notas para una planilla', 'Copy grades for a spreadsheet',
                    ['copiar tabla', 'excel', 'google sheets', 'calc', 'exportar'], ['copy table', 'excel', 'google sheets', 'export'], 'fa-regular fa-table'),
                command('csv', 'csv', 'Descargar notas en CSV', 'Download grades as CSV',
                    ['csv', 'archivo', 'exportar'], ['csv', 'file', 'export'], 'fa-regular fa-file-csv'),
                command('sum', 'sum', 'Copiar notas como suma', 'Copy grades as a sum',
                    ['suma', 'mas'], ['sum', 'plus', 'add'], 'fa-regular fa-plus', true),
                command('row', 'row', 'Copiar notas en una fila', 'Copy grades in a row',
                    ['horizontal', 'fila', 'tabulado'], ['horizontal', 'row', 'tab separated'], 'fa-regular fa-arrows-left-right', true),
                command('column', 'column', 'Copiar notas en una columna', 'Copy grades in a column',
                    ['vertical', 'columna', 'una por linea'], ['vertical', 'column', 'one per line'], 'fa-regular fa-arrows-up-down', true)
            ] : [])
        });
    }

    // Coloca la barra en el recuadro del ponderador si existe; si no, sobre la tabla
    function place(bar, table) {
        const host = document.querySelector('.ucd-gw-summary .ucd-gw-toolbar');
        if (host) {
            host.prepend(bar);
            return;
        }
        let wrapper = document.getElementById('ucd-grades-toolbar');
        if (!wrapper) {
            wrapper = document.createElement('div');
            wrapper.id = 'ucd-grades-toolbar';
            wrapper.className = 'ucd-toolbar';
            const anchor = document.querySelector('.ucd-gw-summary') || table;
            anchor.parentNode.insertBefore(wrapper, anchor);
        }
        wrapper.prepend(bar);
    }

    async function init() {
        const table = findGradesTable();
        if (!table || document.getElementById(TOOLBAR_ID)) return;
        if (!readGrades(table).length) return;
        const bar = await buildToolbar(table);
        place(bar, table);
        registerCommands();

        // El ponderador puede montarse después: mover la barra a su recuadro cuando aparezca
        if (!document.querySelector('.ucd-gw-summary .ucd-gw-toolbar')) {
            const observer = new MutationObserver(() => {
                const host = document.querySelector('.ucd-gw-summary .ucd-gw-toolbar');
                if (!host) return;
                observer.disconnect();
                const wrapper = document.getElementById('ucd-grades-toolbar');
                host.prepend(bar);
                if (wrapper && !wrapper.children.length) wrapper.remove();
            });
            observer.observe(document.getElementById('body') || document.body, { childList: true, subtree: true });
            setTimeout(() => observer.disconnect(), 10000);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
