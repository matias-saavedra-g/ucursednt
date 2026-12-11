// fuzzySearchHelper.js - Lógica del filtro de "Búsqueda en navegación" (sin interfaz)
// Decide qué elementos de la página se filtran y cuáles coinciden con la consulta. La comparación
// es la de core/textMatch.js (UcursedntMatch): sin tildes ni mayúsculas ("dias" = "días").
//   - Barra de módulos (ul.modulos, hermana de div.curso): etiquetas cortas, acepta prefijos,
//     iniciales ("mdo" → Material Docente) y erratas; también los nombres del módulo en español e
//     inglés y el slug de la URL (la interfaz de U-Cursos mezcla idiomas).
//   - Listados de #body (hilos del foro, filas de tablas, listas de objetos): textos largos, así
//     que cada término debe empezar una palabra (matchWords); nada de letras sueltas.
// En las tablas, el texto de la fila separadora (tr.separador, el título del grupo) cuenta como
// parte de cada fila del grupo, y el separador queda visible si alguna fila de su grupo coincide.
// FuzzySearchUtils.match(query, text) se mantiene por compatibilidad (= matchWords).

(function() {
    'use strict';

    if (window.FuzzySearchUtils) return;

    const Match = window.UcursedntMatch;

    const HIDDEN_CLASS = 'ucd-fuzzy-hidden';

    // Elementos de cada listado de #body
    const ITEM_SELECTORS = [
        'div[id^="raiz_"]',              // hilos del foro (el post raíz contiene sus respuestas)
        'ul.objetos > li',               // estrellas, novedades y otros listados de objetos
        'ul[class^="c_"] > li'           // historiales paginados (los que carga autoPreload)
    ];
    // Tablas que no son listados: horarios y calendarios, formularios
    const SKIP_TABLES = 'table.dhorario, table.form';
    // Interfaz de la extensión: nunca se filtra (páginas /ucursednt/ y /logros/, simulador de notas…)
    // (ojo: la extensión también pone clases ucd-* en elementos nativos, como esta misma de ocultar)
    const EXTENSION_UI = '#ucd-page, .ucd-gw-added';
    // Texto que no describe al elemento: menús de opciones, tooltips, selects, botones y la copia
    // oculta para Excel de las fechas (span.only-excel "2026-03-18 13:05:18")
    const IGNORED_TEXT = 'script, style, select, button, .opciones, .tooltip, .only-excel, .show-more-button, '
        + '.ucd-forum-ai, .ucd-badge, .ucd-gw-cell, [id^="ucd-"]';

    function isExtensionUI(element) {
        return !!(element.closest && element.closest(EXTENSION_UI));
    }

    // Texto visible de un elemento sin menús de opciones, tooltips ni agregados de la extensión
    function itemText(element) {
        const doc = element.ownerDocument;
        const walker = doc.createTreeWalker(element, 4 /* NodeFilter.SHOW_TEXT */);
        const parts = [];
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const ignored = node.parentElement && node.parentElement.closest(IGNORED_TEXT);
            if (ignored && ignored !== element && element.contains(ignored)) continue;
            parts.push(node.nodeValue);
        }
        return parts.join(' ').replace(/\s+/g, ' ').trim();
    }

    // Consulta contra un texto largo: cada término debe empezar una palabra
    function match(query, text) {
        return Match.matchWords(query, text);
    }

    // Slug del módulo desde la clase servicio_<slug>
    function moduleSlug(li) {
        const cls = Array.from(li.classList || []).find(c => c.startsWith('servicio_'));
        return cls ? cls.slice('servicio_'.length) : '';
    }

    // Consulta contra un módulo de la barra: etiqueta y nombres conocidos (puntaje completo),
    // slug y palabras clave (inicio de palabra)
    function matchModule(query, li) {
        if (!Match.tokenize(query).length) return true;
        const slug = moduleSlug(li);
        const known = window.UcursedntCommands && typeof window.UcursedntCommands.service === 'function'
            ? window.UcursedntCommands.service(slug) : null;
        const labels = [itemText(li)];
        const words = [slug.replace(/_/g, ' ')];
        if (known) {
            labels.push(known.es, known.en);
            const keywords = known.keywords || {};
            words.push(...(keywords.es || []), ...(keywords.en || []));
        }
        return labels.some(text => text && Match.scoreText(query, text))
            || words.some(text => text && Match.matchWords(query, text));
    }

    // Grupos de una tabla: [{ separator: tr | null, rows: [tr] }]. Solo filas propias de la tabla
    // (no de tablas anidadas) dentro de tbody; sin la fila del buscador nativo (tr.search) ni las
    // filas que agrega la extensión.
    function tableGroups(table) {
        const groups = [];
        let current = { separator: null, rows: [] };
        Array.from(table.tBodies || []).forEach(tbody => {
            Array.from(tbody.rows).forEach(row => {
                if (row.classList.contains('search') || isExtensionUI(row)) return;
                if (row.classList.contains('separador')) {
                    if (current.separator || current.rows.length) groups.push(current);
                    current = { separator: row, rows: [] };
                } else {
                    current.rows.push(row);
                }
            });
        });
        if (current.separator || current.rows.length) groups.push(current);
        return groups;
    }

    // Lo que se filtra en la página: módulos, elementos de listados y tablas
    function collect(root) {
        const doc = root.ownerDocument || root;
        const modules = Array.from(doc.querySelectorAll('ul.modulos > li'));
        const body = doc.querySelector('#body');
        if (!body || isExtensionUI(body)) return { modules, items: [], tables: [] };
        const items = Array.from(body.querySelectorAll(ITEM_SELECTORS.join(', ')))
            .filter(element => !isExtensionUI(element));
        // Un elemento dentro de otro (respuesta dentro de un hilo) lo decide su contenedor
        const topItems = items.filter(element => !items.some(other => other !== element && other.contains(element)));
        const tables = Array.from(body.querySelectorAll('table'))
            .filter(table => !table.matches(SKIP_TABLES) && !isExtensionUI(table)
                && !topItems.some(item => item.contains(table)));
        return { modules, items: topItems, tables };
    }

    function setVisible(element, visible) {
        element.classList.toggle(HIDDEN_CLASS, !visible);
    }

    // Aplica la consulta a la página. Devuelve { shown, total } de los elementos de listados y
    // tablas (sin contar módulos ni separadores) y { modulesShown, modules }.
    function apply(query, root) {
        const { modules, items, tables } = collect(root || document);
        const empty = !Match.tokenize(query).length;
        let shown = 0;
        let total = 0;
        let modulesShown = 0;
        modules.forEach(li => {
            const visible = empty || matchModule(query, li);
            setVisible(li, visible);
            if (visible) modulesShown++;
        });
        items.forEach(element => {
            const visible = empty || match(query, itemText(element));
            setVisible(element, visible);
            total++;
            if (visible) shown++;
        });
        tables.forEach(table => {
            tableGroups(table).forEach(({ separator, rows }) => {
                // El título del grupo cuenta como parte de cada fila: "aux 2" → "Auxiliar 2.pdf"
                // dentro de "Auxiliares"; "controles" solo → el grupo entero
                const heading = separator ? itemText(separator) : '';
                let any = false;
                rows.forEach(row => {
                    const visible = empty || match(query, `${heading} ${itemText(row)}`);
                    setVisible(row, visible);
                    total++;
                    if (visible) { shown++; any = true; }
                });
                if (separator) setVisible(separator, empty || any || (!rows.length && match(query, heading)));
            });
        });
        return { shown, total, modulesShown, modules: modules.length };
    }

    window.FuzzySearchUtils = {
        HIDDEN_CLASS,
        match,
        matchModule,
        itemText,
        tableGroups,
        collect,
        apply
    };
})();
