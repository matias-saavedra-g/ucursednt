// easyCopyMembers.js - Copia y exporta los integrantes del curso o grupo
// Barra sobre la tabla: copiar la tabla completa (para pegar en Google Sheets, Excel o
// LibreOffice Calc) y descargar CSV. En cada cargo (Profesor, Auxiliar, Alumno…) hay enlaces
// para copiar solo esos nombres en horizontal (tabulados) o vertical (uno por línea).

(async function() {
    'use strict';

    if (window.easyCopyMembersLoaded) return;
    window.easyCopyMembersLoaded = true;

    if (!await UcursedntUtils.Settings.isEnabled('easyCopyMembers')) return;

    const Export = UcursedntUtils.Export;

    function cleanText(element) {
        return element ? element.textContent.replace(/\s+/g, ' ').trim() : '';
    }

    function findTable() {
        return document.getElementById('integrantes')
            || Array.from(document.querySelectorAll('#body table')).find(t => t.querySelector('tr.separador') && t.querySelector('td.responsive-main'))
            || null;
    }

    // Cargo de una fila separadora, sin los enlaces que agrega la extensión
    function roleName(separatorCell) {
        const clone = separatorCell.cloneNode(true);
        clone.querySelectorAll('.ucd-members-role-copy').forEach(el => el.remove());
        return cleanText(clone);
    }

    // [{ role, members: [{ n, name, detail }] }] en el orden de la tabla
    function readMembers(table) {
        const roles = [];
        let current = null;
        table.querySelectorAll('tbody > tr').forEach(row => {
            if (row.classList.contains('separador')) {
                const cell = row.querySelector('td');
                current = { role: cell ? roleName(cell) : '', cell, members: [] };
                roles.push(current);
                return;
            }
            const main = row.querySelector('td.responsive-main');
            const nameEl = main && main.querySelector('h1 a');
            if (!nameEl) return;
            if (!current) {
                current = { role: '', cell: null, members: [] };
                roles.push(current);
            }
            const numberCell = row.querySelector('td.number');
            current.members.push({
                n: cleanText(numberCell),
                name: cleanText(nameEl),
                detail: cleanText(main.querySelector('h1 + h2, div > h2'))
            });
        });
        return roles;
    }

    function tableRows(roles) {
        const withDetail = roles.some(r => r.members.some(m => m.detail));
        const header = ['Cargo', 'Nº', 'Nombre'].concat(withDetail ? ['Detalle'] : []);
        const rows = [header];
        roles.forEach(r => r.members.forEach(m => {
            rows.push([r.role, m.n, m.name].concat(withDetail ? [m.detail] : []));
        }));
        return rows;
    }

    async function markUsed() {
        await UcursedntUtils.Flags.setOnce('membersExportFirstUse');
    }

    function addStyles() {
        if (document.getElementById('ucd-members-copy-styles')) return;
        const style = document.createElement('style');
        style.id = 'ucd-members-copy-styles';
        style.textContent = `
            .ucd-members-role-copy { float: right; display: inline-flex; gap: 1em; font-weight: 400; font-size: .9em; }
            .ucd-members-role-copy a { cursor: pointer; opacity: .7; padding: 0 .35em; }
            .ucd-members-role-copy a + a { margin-left: .5em; }
            .ucd-members-role-copy a:hover { opacity: 1; }
        `;
        document.head.appendChild(style);
    }

    async function init() {
        const table = findTable();
        if (!table || document.getElementById('ucd-members-toolbar')) return;
        const roles = readMembers(table);
        if (!roles.some(r => r.members.length)) return;

        UcursedntUtils.UI.ensureToolbarStyles();
        addStyles();
        const UI = UcursedntUtils.UI;

        // ── Barra sobre la tabla ──
        const toolbar = document.createElement('div');
        toolbar.id = 'ucd-members-toolbar';
        toolbar.className = 'ucd-toolbar';
        const actions = {};
        actions.table = UI.toolbarAction({
            icon: 'fa-regular fa-table', label: 'Copiar tabla',
            title: 'Copia cargo, número y nombre para pegar en Google Sheets, Excel o LibreOffice Calc',
            onClick: async () => {
                await markUsed();
                return UcursedntUtils.DOM.copyToClipboard(Export.toDelimited(tableRows(readMembers(table)), '\t'));
            }
        });
        actions.csv = UI.toolbarAction({
            icon: 'fa-regular fa-file-csv', label: 'CSV', title: 'Descarga los integrantes como archivo CSV',
            onClick: async () => {
                const decimal = await Export.getDecimal();
                const course = UcursedntUtils.Ucursos.getCourseName() || document.title;
                Export.download(
                    Export.toDelimited(tableRows(readMembers(table)), Export.csvSeparator(decimal)),
                    `integrantes_${Export.slug(course)}.csv`
                );
                await markUsed();
            }
        });
        actions.names = UI.toolbarAction({
            icon: 'fa-regular fa-arrows-up-down', label: 'Solo nombres',
            title: 'Copia todos los nombres en una columna (uno por línea)',
            onClick: async () => {
                await markUsed();
                const names = readMembers(table).flatMap(r => r.members.map(m => m.name));
                return UcursedntUtils.DOM.copyToClipboard(names.join('\n'));
            }
        });
        toolbar.append(actions.table, actions.csv, actions.names);
        // El separador del CSV depende del decimal elegido (coma → ";"), por eso también aquí
        const decimalLabel = await UI.decimalSelect();
        decimalLabel.title = 'Separador del CSV: coma para planillas en inglés, punto y coma para planillas en español';
        decimalLabel.querySelector('.ucd-toolbar-label').textContent = 'Planilla';
        decimalLabel.querySelectorAll('option').forEach(option => {
            option.textContent = option.value === ',' ? 'Español (;)' : 'Inglés (,)';
        });
        toolbar.appendChild(decimalLabel);
        table.parentNode.insertBefore(toolbar, table);

        // ── Enlaces por cargo ──
        roles.forEach(role => {
            if (!role.cell || !role.members.length) return;
            const box = document.createElement('span');
            box.className = 'ucd-members-role-copy';
            const copyRole = (separator) => async (event) => {
                event.preventDefault();
                // currentTarget vale null después del primer await: leerlo antes
                const icon = event.currentTarget.querySelector('i');
                const fresh = readMembers(table).find(r => r.cell === role.cell);
                const names = (fresh ? fresh.members : role.members).map(m => m.name);
                if (!await UcursedntUtils.DOM.copyToClipboard(names.join(separator))) return;
                await markUsed();
                const original = icon.className;
                icon.className = 'fa-regular fa-check';
                setTimeout(() => { icon.className = original; }, 1500);
            };
            [['fa-regular fa-arrows-left-right', '\t', `Copiar ${role.role} en una fila`],
             ['fa-regular fa-arrows-up-down', '\n', `Copiar ${role.role} en una columna`]].forEach(([icon, sep, title]) => {
                const link = document.createElement('a');
                link.href = '#';
                link.setAttribute('role', 'button');
                link.title = title;
                link.setAttribute('aria-label', title);
                const i = document.createElement('i');
                i.className = icon;
                link.appendChild(i);
                link.addEventListener('click', copyRole(sep));
                box.appendChild(link);
            });
            role.cell.appendChild(box);
        });

        // ── Paleta de comandos (Ctrl+K): las mismas acciones de la barra ──
        const command = (id, key, es, en, kes, ken, icon) => ({
            id: `easyCopyMembers:${id}`, labels: { es, en }, keywords: { es: kes, en: ken },
            hint: { es: 'Integrantes', en: 'Members' }, icon: { fa: icon }, group: 'page', priority: 6,
            run: () => window.UcursedntCommands.activate(actions[key])
        });
        window.UcursedntCommands?.register({
            id: 'easyCopyMembers',
            commands: () => (!toolbar.isConnected ? [] : [
                command('copy', 'table', 'Copiar integrantes para una planilla', 'Copy members for a spreadsheet',
                    ['copiar tabla', 'lista de curso', 'alumnos', 'excel', 'google sheets'], ['copy table', 'class list', 'roster', 'students', 'excel'], 'fa-regular fa-table'),
                command('csv', 'csv', 'Descargar integrantes en CSV', 'Download members as CSV',
                    ['csv', 'archivo', 'exportar'], ['csv', 'file', 'export'], 'fa-regular fa-file-csv'),
                command('names', 'names', 'Copiar solo los nombres de los integrantes', 'Copy member names only',
                    ['nombres', 'una por linea', 'columna'], ['names', 'one per line', 'column'], 'fa-regular fa-arrows-up-down')
            ])
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
