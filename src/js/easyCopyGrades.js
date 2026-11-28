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

    const settings = await UcursedntUtils.Storage.get('settings');
    if (!settings || !settings.features || !settings.features.easyCopyGrades) return;

    const Export = UcursedntUtils.Export;
    const TOOLBAR_ID = 'ucd-grades-copy';

    function findGradesTable() {
        return Array.from(document.querySelectorAll('#body table')).find(table =>
            table.querySelector('thead th') && table.querySelector('tr.separador, tbody tr td h1')
        ) || null;
    }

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
        await UcursedntUtils.Storage.set('gradesExportFirstUse', true);
    }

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

        bar.append(
            UI.toolbarAction({
                icon: 'fa-regular fa-table', label: 'Copiar tabla',
                title: 'Copia grupo, evaluación, fecha y nota para pegar en Google Sheets, Excel o LibreOffice Calc',
                onClick: async () => {
                    const decimal = await Export.getDecimal();
                    await markUsed();
                    return copy(Export.toDelimited(tableRows(readGrades(table), decimal), '\t'));
                }
            }),
            UI.toolbarAction({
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
            }),
            UI.toolbarAction({ icon: 'fa-regular fa-plus', label: 'Suma', title: 'Copia las notas como 3.1 + 1.5 + …', onClick: () => onlyGrades(' + ') }),
            UI.toolbarAction({ icon: 'fa-regular fa-arrows-left-right', label: 'Horizontal', title: 'Copia las notas en una fila (separadas por tabulación)', onClick: () => onlyGrades('\t') }),
            UI.toolbarAction({ icon: 'fa-regular fa-arrows-up-down', label: 'Vertical', title: 'Copia las notas en una columna (una por línea)', onClick: () => onlyGrades('\n') }),
            await UI.decimalSelect()
        );
        return bar;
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
