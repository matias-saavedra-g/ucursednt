// Búsqueda en navegación: qué se filtra y cómo (features/fuzzySearchHelper.js) y el campo
// "Filtrar…" (features/fuzzySearch.js)
import { describe, it, expect } from 'vitest';
import { createPage, CORE } from './helpers/extension.js';

const HELPER = [...CORE, 'js/core/textMatch.js', 'js/features/fuzzySearchHelper.js'];
const URL = 'https://www.u-cursos.cl/ingenieria/2026/2/ME4240/1/foro/';
const BASE = 'https://www.u-cursos.cl/ingenieria/2026/2/ME4240/1';

const servicio = (slug, text) => `<li class="servicio servicio_${slug}"><a href="${BASE}/${slug}/"><img> <span>${text}</span></a></li>`;
const thread = (id, title, author, body) => `<div id="raiz_${id}">
  <div class="sticky objetoflex"><div><h1><a href="javascript:toggleTopico(${id})">${title}</a><em class="lecturas">57</em></h1>
    <h2><a class="usuario" href="#">${author}</a><a class="star off opcion" href="#"><span class="tooltip">Agregar a mis Estrellas</span></a></h2></div></div>
  <div id="mensaje_${id}" class="msg raiz"><div class="container"><div class="texto"><span class="ta">${body}</span>
    <ul class="opciones"><li><a href="#">Responder</a></li><li><a href="#">Copiar post</a></li></ul></div></div>
    <div class="msg hijo"><div class="container"><div class="texto"><span class="ta">Respuesta sobre el horario</span></div></div></div>
  </div>
</div>`;
const row = (title, extra = '') => `<tr${extra}><td class="string"><h1><a href="#">${title}</a></h1><h2>588 kb</h2>`
    + '<span class="no-movil">August 31 at 18:50</span><span class="only-excel">2026-08-31 18:50:31</span></td></tr>';

// Estructura real de U-Cursos (2026-12): ul.modulos es hermana de div.curso, no hija
const HTML = `<!DOCTYPE html><html lang="en"><head></head><body class="logeado">
<div id="navigation-wrapper">
  <div class="curso"><h1>Máquinas</h1><h2>ME4240-1 - Primavera 2026</h2></div>
  <ul class="modulos">
    ${servicio('foro', 'Forum')}${servicio('material_docente', 'Material Docente')}${servicio('notas', 'Notas y Acta')}
    ${servicio('integrantes', 'Members')}${servicio('calendario', 'Calendar')}
  </ul>
  <div id="navigation">
    <ul id="navbar"><li>Forum</li></ul>
    <h1 class="modulo">Forum</h1>
    <div id="body">
      <ul class="modulo"><li class="sel"><a href=".">All Posts</a></li><li><a href="mis_mensajes">My Posts</a></li></ul>
      <ul id="oauth" class="oauth"><li class="opcion"><a href="#"><span class="tooltip">Sincronizar con Dropbox</span></a></li></ul>
      <div>
        ${thread(1, 'Fecha examen', 'Catalina Bórquez', 'El examen es el lunes')}
        ${thread(2, 'Notas C1', 'Francisco Serey', 'Hola, ¿cuándo entregan las notas?')}
        ${thread(3, 'Clase de los días jueves', 'Catalina Bórquez', 'Tendremos clase auxiliar')}
      </div>
      <table id="materiales">
        <thead><tr><th>Title</th></tr></thead>
        <tbody><tr class="search"><td><input></td></tr></tbody>
        <tbody><tr class="separador"><td>Auxiliares</td></tr></tbody>
        <tbody>${row('Auxiliar 1.pdf')}${row('Auxiliar 2.pdf')}${row('Pauta auxiliar 2.pdf')}</tbody>
        <tbody><tr class="separador"><td>Tablas y Gráficos</td></tr></tbody>
        <tbody>${row('Tablas de vapor.pdf')}${row('Diagrama de Mollier.pdf')}${row('Evaluación ficticia', ' class="ucd-gw-added"')}</tbody>
      </table>
      <table class="dhorario"><tbody><tr><td>08:30</td></tr><tr><td>10:15</td></tr></tbody></table>
      <ul class="objetos"><li><h1><a href="#">Correos profesores</a></h1></li><li><h1><a href="#">Calendario de pruebas</a></h1></li></ul>
    </div>
  </div>
</div>
</body></html>`;

function page(scripts = HELPER, storage) {
    const p = createPage({ url: URL, html: HTML, scripts, storage });
    return { ...p, Filter: p.window.FuzzySearchUtils };
}

const isHidden = el => el.classList.contains('ucd-fuzzy-hidden');
const visibleText = (document, selector) => Array.from(document.querySelectorAll(selector))
    .filter(el => !el.closest('.ucd-fuzzy-hidden')).map(el => el.textContent.trim().replace(/\s+/g, ' '));

describe('FuzzySearchUtils: comparación', () => {
    const { Filter } = page();

    it('match ignora tildes y exige que cada término empiece una palabra', () => {
        expect(Filter.match('dias', 'Clase de los días jueves')).toBe(true);
        expect(Filter.match('DÍAS', 'clase de los dias')).toBe(true);
        expect(Filter.match('notas', 'Notificaciones pendientes')).toBe(false);
        expect(Filter.match('xmn', 'Examen')).toBe(false);
        expect(Filter.match('', 'lo que sea')).toBe(true);
    });

    it('el texto de un elemento omite menús de opciones, tooltips y scripts', () => {
        const { document } = page();
        const text = Filter.itemText(document.getElementById('raiz_1'));
        expect(text).toContain('Fecha examen');
        expect(text).toContain('Catalina Bórquez');
        expect(text).toContain('El examen es el lunes');
        expect(text).not.toContain('Copiar post');
        expect(text).not.toContain('Estrellas');
    });

    it('los módulos coinciden por etiqueta, iniciales, slug y, si está la paleta, por su nombre en otro idioma', () => {
        const { document } = page();
        const mod = slug => document.querySelector(`.servicio_${slug}`);
        expect(Filter.matchModule('mdo', mod('material_docente'))).toBe(true);
        expect(Filter.matchModule('docente', mod('material_docente'))).toBe(true);
        expect(Filter.matchModule('integrantes', mod('integrantes'))).toBe(true);
        expect(Filter.matchModule('notas', mod('foro'))).toBe(false);
        const withCommands = page([...HELPER, 'js/core/commands.js']);
        const notas = withCommands.document.querySelector('.servicio_notas');
        expect(withCommands.Filter.matchModule('grades', notas)).toBe(true);
        expect(withCommands.Filter.matchModule('calificaciones', notas)).toBe(true);
    });
});

describe('FuzzySearchUtils: qué se filtra', () => {
    it('toma la barra de módulos (hermana de .curso), hilos, listas de objetos y tablas de listados', () => {
        const { document, Filter } = page();
        const { modules, items, tables } = Filter.collect(document);
        expect(modules).toHaveLength(5);
        expect(items.map(el => el.id || el.textContent.trim())).toEqual(['raiz_1', 'raiz_2', 'raiz_3', 'Correos profesores', 'Calendario de pruebas']);
        // Ni el horario (table.dhorario) ni las pestañas del módulo ni otras listas de la interfaz
        expect(tables.map(t => t.id)).toEqual(['materiales']);
    });

    it('agrupa las filas bajo su separador, sin la fila del buscador ni las filas de la extensión', () => {
        const { document, Filter } = page();
        const groups = Filter.tableGroups(document.getElementById('materiales'));
        expect(groups.map(g => [g.separator && g.separator.textContent.trim(), g.rows.length])).toEqual([
            ['Auxiliares', 3],
            ['Tablas y Gráficos', 2]
        ]);
    });
});

describe('FuzzySearchUtils: aplicar la consulta', () => {
    it('filtra módulos y listados, pero no las pestañas del módulo ni otras listas', () => {
        const { document, Filter } = page();
        const result = Filter.apply('notas', document);
        expect(visibleText(document, 'ul.modulos > li')).toEqual(['Notas y Acta']);
        expect(visibleText(document, 'div[id^="raiz_"] h1 a')).toEqual(['Notas C1']);
        expect(visibleText(document, 'ul.modulo > li')).toEqual(['All Posts', 'My Posts']);
        expect(document.querySelectorAll('ul.opciones .ucd-fuzzy-hidden, #oauth .ucd-fuzzy-hidden, ul.modulo .ucd-fuzzy-hidden')).toHaveLength(0);
        expect(result).toMatchObject({ shown: 1, total: 10, modulesShown: 1, modules: 5 });
    });

    it('"dias" encuentra "días"; el texto de los posts y respuestas también cuenta', () => {
        const { document, Filter } = page();
        Filter.apply('dias', document);
        expect(visibleText(document, 'div[id^="raiz_"] h1 a')).toEqual(['Clase de los días jueves']);
        Filter.apply('horario', document);
        expect(visibleText(document, 'div[id^="raiz_"] h1 a')).toHaveLength(3);
        Filter.apply('copiar', document);
        expect(visibleText(document, 'div[id^="raiz_"] h1 a')).toEqual([]);
    });

    it('el separador sigue visible si alguna fila de su grupo coincide, y su título cuenta para sus filas', () => {
        const { document, Filter } = page();
        const separators = () => visibleText(document, '#materiales tr.separador');
        const rows = () => visibleText(document, '#materiales tr:not(.separador):not(.search):not(.ucd-gw-added) h1');

        Filter.apply('vapor', document);
        expect(separators()).toEqual(['Tablas y Gráficos']);
        expect(rows()).toEqual(['Tablas de vapor.pdf']);

        Filter.apply('aux 2', document);
        expect(separators()).toEqual(['Auxiliares']);
        expect(rows()).toEqual(['Auxiliar 2.pdf', 'Pauta auxiliar 2.pdf']);

        Filter.apply('graficos', document);
        expect(separators()).toEqual(['Tablas y Gráficos']);
        expect(rows()).toEqual(['Tablas de vapor.pdf', 'Diagrama de Mollier.pdf']);

        // La fila del buscador nativo, las de la extensión y el horario nunca se ocultan
        expect(isHidden(document.querySelector('#materiales tr.search'))).toBe(false);
        expect(isHidden(document.querySelector('tr.ucd-gw-added'))).toBe(false);
        expect(document.querySelectorAll('table.dhorario .ucd-fuzzy-hidden')).toHaveLength(0);
    });

    it('una consulta vacía muestra todo de nuevo', () => {
        const { document, Filter } = page();
        Filter.apply('zzz', document);
        expect(document.querySelectorAll('.ucd-fuzzy-hidden').length).toBeGreaterThan(0);
        Filter.apply('  ', document);
        expect(document.querySelectorAll('.ucd-fuzzy-hidden')).toHaveLength(0);
    });

    it('no toca la interfaz de la extensión en /ucursednt/ y /logros/', () => {
        const { document, Filter } = page();
        const own = document.createElement('div');
        own.id = 'ucd-page';
        own.innerHTML = '<table><tbody><tr><td>Función</td></tr></tbody></table>';
        document.getElementById('body').replaceChildren(own);
        Filter.apply('zzz', document);
        expect(own.querySelectorAll('.ucd-fuzzy-hidden')).toHaveLength(0);
    });
});

describe('Búsqueda en navegación: campo "Filtrar…"', () => {
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const SCRIPTS = [...HELPER, 'js/features/fuzzySearch.js'];

    it('agrega el campo en #navigation, filtra al escribir, muestra la cuenta y Esc lo borra', async () => {
        const { window, document } = page(SCRIPTS);
        await wait(0);
        const input = document.getElementById('__fuzzy_q');
        expect(input).not.toBeNull();
        expect(input.closest('#navigation')).not.toBeNull();
        input.value = 'auxiliar';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        await wait(200);
        expect(visibleText(document, 'div[id^="raiz_"] h1 a')).toEqual(['Clase de los días jueves']);
        expect(document.querySelector('.ucd-fuzzy-status').textContent).toBe('4 de 10');
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        expect(input.value).toBe('');
        expect(document.querySelectorAll('.ucd-fuzzy-hidden')).toHaveLength(0);
    });

    it('vuelve a filtrar lo que se agrega después (autoPreload, respuestas cargadas)', async () => {
        const { window, document } = page(SCRIPTS);
        await wait(0);
        const input = document.getElementById('__fuzzy_q');
        input.value = 'examen';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        await wait(200);
        const holder = document.getElementById('raiz_1').parentElement;
        holder.insertAdjacentHTML('beforeend', thread(4, 'Otro tema', 'Alguien', 'Nada que ver'));
        await wait(300);
        expect(isHidden(document.getElementById('raiz_4'))).toBe(true);
        expect(isHidden(document.getElementById('raiz_1'))).toBe(false);
    });

    it('no se agrega si la función está desactivada', async () => {
        const { document } = page(SCRIPTS, { sync: { settings: { features: { fuzzySearch: false } } } });
        await wait(0);
        expect(document.getElementById('__fuzzy_q')).toBeNull();
    });
});
