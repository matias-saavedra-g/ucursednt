// Paleta de comandos: puntaje (core/textMatch.js), comandos de la página y registro (core/commands.js)
import { describe, it, expect } from 'vitest';
import { createPage, CORE } from './helpers/extension.js';

const SCRIPTS = [...CORE, 'js/core/textMatch.js', 'js/core/commands.js'];
const COURSE_URL = 'https://www.u-cursos.cl/ingenieria/2026/2/ME4240/1/notas/alumno';
const BASE = 'https://www.u-cursos.cl/ingenieria/2026/2/ME4240/1';
const USER = 'https://www.u-cursos.cl/usuario/abc123';

// Estructura real de U-Cursos (2026-12), reducida a lo que lee la paleta
const servicio = (slug, text, sel = '') => `<li class="servicio servicio_${slug} ${sel}"><a href="${BASE}/${slug}/"><img src="https://static.u-cursos.cl/images/servicios/${slug}_v1.svg"> <span>${text}</span></a></li>`;
const COURSE_HTML = `<!DOCTYPE html><html lang="en"><head></head><body class="logeado">
<div id="menu">
  <ul id="contenedor_opciones">
    <li id="widget_buscador"><form action="https://www.u-cursos.cl/m/buscador/"><input type="text" name="q" id="__q"><button type="submit"><span>Search</span></button></form></li>
    <li id="widget_perfil" class="usuario abc123"><a class="perfil" href="${USER}/datos_usuario/"><h1><img class="logo"></h1></a></li>
    <li class="contact"><a class="contactar" href="https://www.u-cursos.cl/dev/paginas/contacto"><span>Contact</span></a></li>
    <li class="logout"><a class="salir" href="https://www.u-cursos.cl/logout?csrf=x&accion=salir"><span>Logout</span></a></li>
  </ul>
  <div id="modulos" class="lms">
    <div id="favoritos"><h1></h1><ul id="favs">
      <li class="abc123 tareas_usuario usuario"><a href="${USER}/tareas_usuario/?source=fa"><h1><img class="icono" src="https://static.u-cursos.cl/images/servicios/tareas_usuario.svg"><span>Mis Tareas</span></h1></a></li>
    </ul></div>
    <div id="cursos"><h1>Primavera 2026</h1><ul>
      <li><a href="${BASE}/"><h1><img class="cargo"><span>Máquinas</span></h1><h2>ME4240-1</h2></a></li>
      <li><a href="https://www.u-cursos.cl/ingenieria/2026/2/MA1002/3/"><h1><img class="cargo"><span>Cálculo Diferencial</span></h1><h2>MA1002-3</h2></a></li>
    </ul></div>
    <div id="comunidades"><h1>Communities</h1><ul>
      <li><a href="https://www.u-cursos.cl/uchile/2023/0/COMBCCY89/1/"><h1><img class="cargo"><span>Redes Beauchef</span></h1><h2>2023</h2></a></li>
    </ul></div>
    <div id="instituciones"><h1>Instituciones</h1><ul>
      <li><a href="https://www.u-cursos.cl/ingenieria/2/"><h1><img class="icono"><span>Cs. Físicas y Matemáticas</span></h1></a></li>
    </ul></div>
  </div>
</div>
<div id="navigation-wrapper">
  <div class="curso"><h1>Máquinas <a href="#">Agregar a Favoritos</a></h1><h2>ME4240-1 - Primavera 2026</h2></div>
  <ul class="modulos">
    ${servicio('foro', 'Forum')}${servicio('material_docente', 'Material Docente')}${servicio('notas', 'Notas y Acta', 'sel')}
    ${servicio('tareas', 'Homeworks')}${servicio('integrantes', 'Members')}${servicio('modulo_raro', 'Cosa Rara')}
  </ul>
  <div id="navigation"><h1 class="modulo">Notas y Acta</h1>
    <div id="body"><ul class="modulo">
      <li class="sel"><a href="alumno">Grades</a></li><li><a href="../actas/">Final Grades</a></li>
    </ul></div>
  </div>
</div>
</body></html>`;

function coursePage(options = {}) {
    const page = createPage({ url: COURSE_URL, html: COURSE_HTML, scripts: SCRIPTS, ...options });
    const { UcursedntCommands: Commands, UcursedntMatch: Match, UcursedntUtils: Utils } = page.window;
    const ctx = () => ({ lang: 'en', page: Utils.Ucursos.parseUrl(page.window.location), document: page.document, location: page.window.location });
    return { ...page, Commands, Match, ctx };
}

const { Match } = coursePage();

describe('UcursedntMatch: normalización', () => {
    it('ignora tildes, eñes y mayúsculas', () => {
        expect(Match.normalize('Días')).toBe('dias');
        expect(Match.normalize('CALIFICACIÓN')).toBe('calificacion');
        expect(Match.normalize('Enseñanza')).toBe('ensenanza');
        expect(Match.normalize('Día'.normalize('NFD'))).toBe('dia');
    });

    it('marca inicios de palabra, también entre letras y números', () => {
        const prep = Match.prepare('ME4240-1 Máquinas');
        expect(prep.wordStarts).toEqual([0, 2, 7, 9]);
    });
});

describe('UcursedntMatch: puntaje de un término', () => {
    const score = (token, text) => {
        const match = Match.scoreToken(Match.normalize(token), Match.prepare(text));
        return match ? match.score : 0;
    };

    it('respeta los niveles: exacto > prefijo > inicio de palabra > iniciales > subcadena > en orden', () => {
        const exact = score('notas', 'Notas');
        const prefix = score('not', 'Notas y Acta');
        const word = score('acta', 'Notas y Acta');
        const initials = score('mdo', 'Material Docente');
        const substring = score('cent', 'Material Docente');
        const fuzzy = score('clses', 'Clases');
        expect(exact).toBe(100);
        expect(prefix).toBeLessThan(exact);
        expect(word).toBeLessThan(prefix);
        expect(initials).toBeLessThan(word);
        expect(substring).toBeLessThan(initials);
        expect(fuzzy).toBeGreaterThan(0);
        expect(fuzzy).toBeLessThan(substring);
    });

    it('"dias" encuentra "Días" y "calificacion" encuentra "Calificación"', () => {
        expect(score('dias', '3 Días')).toBeGreaterThanOrEqual(75);
        expect(score('calificacion', 'Calificación')).toBe(100);
        expect(score('días', 'tres dias')).toBeGreaterThanOrEqual(75);
    });

    it('las iniciales usan inicios de palabra en orden', () => {
        const match = Match.scoreToken('mdo', Match.prepare('Material Docente'));
        expect(match.positions).toEqual([0, 9, 10]);
        expect(Match.scoreToken('dm', Match.prepare('Material Docente'))).toBeNull();
    });

    it('rechaza letras sueltas muy dispersas y términos de una letra que no son prefijo', () => {
        expect(score('mtnc', 'Material docente')).toBe(0);
        expect(score('x', 'Máquinas')).toBe(0);
        expect(score('t', 'Notas')).toBe(0);
        expect(score('n', 'Notas')).toBeGreaterThan(0);
    });
});

describe('UcursedntMatch: sin ruido de letras sueltas', () => {
    const score = (token, text, options) => {
        const match = Match.scoreToken(Match.normalize(token), Match.prepare(text), options);
        return match ? match.score : 0;
    };

    it('"copiar" no encuentra la "r" suelta de "Copia fácil de integrantes" ni "COPy grades In A Row"', () => {
        expect(score('copiar', 'Copia fácil de integrantes')).toBe(0);
        expect(score('copiar', 'Copia fácil de datos del curso')).toBe(0);
        expect(score('copiar', 'Copy grades in a row')).toBe(0);
        expect(Match.highlight('copiar', 'Copia fácil de integrantes')).toEqual([]);
        expect(Match.highlight('copiar', 'Copiar notas en una fila')).toEqual([[0, 6]]);
    });

    it('"notas" no encuentra "Notificaciones pendientes"; "grades" no encuentra "Grade weights and simulator"', () => {
        expect(score('notas', 'Notificaciones pendientes')).toBe(0);
        expect(score('grades', 'Grade weights and simulator')).toBe(0);
        expect(score('grades', 'Weight grades')).toBeGreaterThanOrEqual(75);
    });

    it('"mdo" son iniciales de Material docente, no letras sueltas en medio de palabras', () => {
        expect(score('mdo', 'Material docente')).toBeGreaterThanOrEqual(60);
        expect(score('mdo', 'Forum download')).toBe(0);
        expect(score('mdo', 'Paleta de comandos')).toBe(0);
        expect(score('mdo', 'Bien informado')).toBe(0);
        expect(score('mdo', 'forumDownload')).toBe(0);   // ni subcadena de 3 letras en medio de una palabra
        expect(score('cent', 'Material Docente')).toBeGreaterThan(0);
    });

    it('las letras en orden solo valen en etiquetas cortas y con saltos chicos', () => {
        expect(score('clses', 'Clases')).toBeGreaterThan(0);
        expect(score('matrial', 'Material docente')).toBeGreaterThan(0);
        expect(score('matdoc', 'Material docente')).toBeGreaterThan(0);
        expect(score('clses', 'Una etiqueta bastante larga que habla de clases y mucho más')).toBe(0);
        expect(score('lses', 'Clases')).toBe(0);
    });

    it('si el término aparece seguido, se marca ese tramo y no uno disperso', () => {
        expect(Match.highlight('foro', 'Forum download · Descargar foro')).toEqual([[27, 31]]);
        // "ensa" también serían iniciales de "EN Sus Apuntes", pero aparece seguido en "pensar"
        expect(Match.highlight('ensa', 'Pensar en sus apuntes')).toEqual([[1, 5]]);
    });

    it('las descripciones (hint) no aceptan iniciales ni letras sueltas: "csv" no es "cursor sobre un visor"', () => {
        const description = 'Pasa el cursor sobre un visor de PDF redimensionable.';
        expect(score('csv', description)).toBeGreaterThan(0);
        expect(score('csv', description, Match.HINT_OPTIONS)).toBe(0);
        expect(Match.highlight('csv', description, Match.HINT_OPTIONS)).toEqual([]);
        const hover = { id: 'hover', labels: { es: 'Primer hover en redimensionable' }, hint: `Bloqueado · ${description}` };
        expect(Match.scoreCommand('csv', hover, { lang: 'es' })).toBeNull();
        expect(Match.scoreCommand('visor', hover, { lang: 'es' })).not.toBeNull();
        const csv = { id: 'csv', labels: { es: 'Descargar notas en CSV', en: 'Download grades as CSV' } };
        expect(Match.rank('csv', [hover, csv], { lang: 'en' }).map(r => r.command.id)).toEqual(['csv']);
    });

    it('matchWords: cada término debe empezar una palabra, sin tildes', () => {
        expect(Match.matchWords('dias', 'Quedan 3 días')).toBe(true);
        expect(Match.matchWords('not', 'Notas C1')).toBe(true);
        expect(Match.matchWords('not', 'Lo anotado')).toBe(false);
        expect(Match.matchWords('4240', 'ME4240-1')).toBe(true);
        expect(Match.matchWords('aux 2', 'Auxiliares Auxiliar 2.pdf')).toBe(true);
        expect(Match.matchWords('aux 3', 'Auxiliares Auxiliar 2.pdf')).toBe(false);
        expect(Match.matchWords('', 'lo que sea')).toBe(true);
        expect(Match.matchWords('nts', 'Notas')).toBe(false);
    });
});

describe('UcursedntMatch: texto y resaltado', () => {
    it('varias palabras: todas deben coincidir', () => {
        expect(Match.scoreText('mat doc', 'Material Docente')).not.toBeNull();
        expect(Match.scoreText('mat xyz', 'Material Docente')).toBeNull();
        expect(Match.scoreText('', 'Material Docente')).toBeNull();
    });

    it('la frase completa vale como un término', () => {
        expect(Match.scoreText('material docente', 'Material Docente').score).toBe(100);
    });

    it('los rangos apuntan al texto original, con tildes', () => {
        expect(Match.highlight('dias', 'Tres Días')).toEqual([[5, 9]]);
        expect(Match.highlight('mdo', 'Material Docente')).toEqual([[0, 1], [9, 11]]);
        const decomposed = 'Día';
        expect(Match.highlight('dia', decomposed)).toEqual([[0, 4]]);
    });
});

describe('UcursedntMatch: comandos bilingües', () => {
    const notas = { id: 'notas', labels: { es: 'Notas', en: 'Grades' }, keywords: { es: ['calificaciones'], en: ['marks'] } };
    const foro = { id: 'foro', labels: { es: 'Foro', en: 'Forum' }, keywords: { es: ['mensajes'], en: ['posts'] } };

    it('busca en los dos idiomas siempre', () => {
        expect(Match.scoreCommand('grades', notas, { lang: 'es' })).not.toBeNull();
        expect(Match.scoreCommand('notas', notas, { lang: 'en' })).not.toBeNull();
        expect(Match.scoreCommand('calificaciones', notas, { lang: 'en' })).not.toBeNull();
    });

    it('lo que coincide en el idioma principal vale un poco más', () => {
        const es = Match.scoreCommand('notas', notas, { lang: 'es' }).score;
        const en = Match.scoreCommand('notas', notas, { lang: 'en' }).score;
        expect(es).toBeGreaterThan(en);
        expect(en).toBeGreaterThan(80);
    });

    it('avisa cuando la coincidencia viene solo del otro idioma', () => {
        expect(Match.scoreCommand('notas', notas, { lang: 'en' }).alt).toBe(true);
        expect(Match.scoreCommand('grades', notas, { lang: 'en' }).alt).toBe(false);
        expect(Match.scoreCommand('marks', notas, { lang: 'en' }).alt).toBe(false);
    });

    it('las palabras clave no aceptan letras sueltas en orden (solo las etiquetas)', () => {
        const material = { id: 'm', labels: { es: 'Material docente', en: 'Course material' }, keywords: { es: ['diapositivas'] } };
        expect(Match.scoreCommand('dias', material, { lang: 'es' })).toBeNull();
        expect(Match.scoreCommand('diap', material, { lang: 'es' })).not.toBeNull();
        expect(Match.scoreCommand('matrial', material, { lang: 'es' })).not.toBeNull();
    });

    it('rank ordena por puntaje y suma priority', () => {
        const ranked = Match.rank('fo', [notas, foro], { lang: 'es' });
        expect(ranked.map(r => r.command.id)).toEqual(['foro']);
        const boosted = Match.rank('f', [{ ...foro, id: 'a' }, { ...foro, id: 'b', priority: 5 }], { lang: 'es' });
        expect(boosted[0].command.id).toBe('b');
    });
});

describe('UcursedntCommands: idioma y configuración', () => {
    it('detecta el idioma de U-Cursos por <html lang>', () => {
        const { Commands, document } = coursePage();
        expect(Commands.detectLanguage(document)).toBe('en');
        document.documentElement.lang = 'es';
        expect(Commands.detectLanguage(document)).toBe('es');
        expect(Commands.resolveLanguage('auto', document)).toBe('es');
        expect(Commands.resolveLanguage('en', document)).toBe('en');
    });

    it('valida lo guardado', async () => {
        const { Commands } = coursePage({ storage: { sync: { commandPaletteSettings: { language: 'fr' } } } });
        expect(await Commands.getSettings()).toEqual({ language: 'auto' });
        expect(Commands.sanitizeSettings({ language: 'en' })).toEqual({ language: 'en' });
        expect(Commands.sanitizeSettings(null)).toEqual({ language: 'auto' });
    });
});

describe('UcursedntCommands: comandos de la página', () => {
    it('lee módulos, pestañas, menú lateral, cuenta y enlaces de la extensión', async () => {
        const { Commands, ctx } = coursePage();
        const commands = await Commands.collect(ctx());
        const byId = id => commands.find(c => c.id === id);

        const notas = byId('module:ingenieria/2026/2/ME4240/1:notas');
        expect(notas.labels).toEqual({ es: 'Notas', en: 'Grades' });
        expect(notas.href).toBe(`${BASE}/notas/`);
        expect(notas.hint).toBe('Máquinas');
        expect(notas.keywords.any).toContain('Notas y Acta');
        expect(notas.icon.src).toContain('notas_v1.svg');

        // Slug desconocido: el texto de la página en los dos idiomas
        expect(byId('module:ingenieria/2026/2/ME4240/1:modulo_raro').labels).toEqual({ es: 'Cosa Rara', en: 'Cosa Rara' });

        const tab = commands.find(c => c.group === 'page' && c.href.endsWith('/actas/'));
        expect(tab.labels).toEqual({ es: 'Actas', en: 'Final grades' });

        const course = commands.find(c => c.group === 'courses' && c.labels.es === 'Cálculo Diferencial');
        expect(course.hint).toBe('MA1002-3 · Primavera 2026');
        expect(commands.find(c => c.group === 'communities').labels.es).toBe('Redes Beauchef');
        expect(commands.find(c => c.group === 'institutions').labels.es).toBe('Cs. Físicas y Matemáticas');
        expect(commands.find(c => c.group === 'favorites').labels.es).toBe('Mis Tareas');

        const logout = byId('account:logout');
        expect(logout.hidden).toBe(true);
        expect(logout.priority).toBeLessThan(0);
        expect(byId('ucd:settings').href).toBe('https://www.u-cursos.cl/ucursednt/');
        expect(byId('ucd:achievements').flag).toBe('achievementsBotonFirstClick');
    });

    it('hrefKey ignora ?source= y la / final, pero no el #', () => {
        const { Commands } = coursePage();
        expect(Commands.hrefKey(`${USER}/tareas_usuario/?source=fa`)).toBe(`${USER}/tareas_usuario/`);
        expect(Commands.hrefKey(`${USER}/tareas_usuario`)).toBe(`${USER}/tareas_usuario/`);
        expect(Commands.hrefKey('https://www.u-cursos.cl/ucursednt/#ucd-command-palette')).not.toBe(Commands.hrefKey('https://www.u-cursos.cl/ucursednt/'));
    });

    it('no repite destinos: el atajo al curso actual se funde con su módulo', async () => {
        const { Commands, ctx } = coursePage();
        const commands = await Commands.collect(ctx());
        const notasHere = commands.filter(c => Commands.hrefKey(c.href) === `${BASE}/notas/`);
        expect(notasHere).toHaveLength(1);
        expect(notasHere[0].group).toBe('modules');
        // El del otro curso sí está, escondido hasta escribir
        const other = commands.find(c => c.id === 'shortcut:https://www.u-cursos.cl/ingenieria/2026/2/MA1002/3/:notas');
        expect(other.hidden).toBe(true);
        expect(other.hint).toBe('Cálculo Diferencial · MA1002-3');
    });

    it('"grades" y "notas" llevan a Notas en inglés y en español', async () => {
        const { Commands, Match, ctx } = coursePage();
        const commands = await Commands.collect(ctx());
        for (const lang of ['es', 'en']) {
            for (const query of ['grades', 'notas', 'calificaciones']) {
                const [top] = Match.rank(query, commands, { lang });
                expect(Commands.hrefKey(top.command.href), `${query} (${lang})`).toBe(`${BASE}/notas/`);
            }
        }
        const [doc] = Match.rank('material docente', commands, { lang: 'es' });
        expect(doc.command.href).toBe(`${BASE}/material_docente/`);
        const [shortcut] = Match.rank('notas calculo', commands, { lang: 'es' });
        expect(shortcut.command.href).toBe('https://www.u-cursos.cl/ingenieria/2026/2/MA1002/3/notas/');
        const [salir] = Match.rank('salir', commands, { lang: 'es' });
        expect(salir.command.id).toBe('account:logout');
    });
});

describe('UcursedntCommands: registro', () => {
    it('agrega, reemplaza y quita proveedores; uno que falla no rompe a los demás', async () => {
        const { Commands, ctx, window } = coursePage();
        const warn = window.console.warn;
        const original = console.warn;
        console.warn = () => {};
        try {
            const remove = Commands.register({
                id: 'test:copy', group: 'extension',
                commands: () => [{ id: 'test:copy-grades', labels: { es: 'Copiar notas', en: 'Copy grades' }, run: () => {} }]
            });
            Commands.register('test:broken', () => { throw new Error('boom'); });
            Commands.register({ id: 'test:invalid', commands: [{ labels: { es: 'Sin destino' } }, null] });
            let commands = await Commands.collect(ctx());
            const copy = commands.find(c => c.id === 'test:copy-grades');
            expect(copy.group).toBe('extension');
            expect(copy.provider).toBe('test:copy');
            expect(commands.some(c => c.labels.es === 'Sin destino')).toBe(false);
            remove();
            commands = await Commands.collect(ctx());
            expect(commands.some(c => c.id === 'test:copy-grades')).toBe(false);
            expect(() => Commands.register({ id: 'x' })).toThrow();
        } finally {
            console.warn = original;
            window.console.warn = warn;
        }
    });

    it('completa la etiqueta que falta con la del otro idioma', async () => {
        const { Commands, ctx } = coursePage();
        Commands.register('test:one', () => [{ id: 'one', labels: { es: 'Solo español' }, href: 'https://www.u-cursos.cl/x/' }]);
        const commands = await Commands.collect(ctx());
        expect(commands.find(c => c.id === 'one').labels).toEqual({ es: 'Solo español', en: 'Solo español' });
    });
});

describe('Paleta: interfaz y teclado', () => {
    const tick = () => new Promise(resolve => setTimeout(resolve, 0));

    async function palettePage(storage) {
        const page = coursePage({ scripts: [...SCRIPTS, 'js/features/commandPalette.js'], storage });
        const { window } = page;
        // jsdom no implementa <dialog> modal ni scrollIntoView
        window.HTMLDialogElement.prototype.showModal = function() { this.open = true; };
        window.HTMLDialogElement.prototype.close = function() { this.open = false; this.dispatchEvent(new window.Event('close')); };
        window.HTMLElement.prototype.scrollIntoView = () => {};
        for (let i = 0; i < 5; i++) await tick();
        const press = (target, key, init = {}) => target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
        const type = async value => {
            const input = page.document.querySelector('.ucd-cmdk-input');
            input.value = value;
            input.dispatchEvent(new window.Event('input', { bubbles: true }));
        };
        const selected = () => page.document.querySelector('.ucd-cmdk [role="option"][aria-selected="true"]');
        return { ...page, press, type, selected };
    }

    it('Ctrl+K abre y cierra; el primer resultado de "notas" es Notas, con el otro idioma atenuado', async () => {
        const { document, press, type, selected } = await palettePage();
        expect(document.getElementById('ucd-cmdk-widget')).not.toBeNull();
        press(document.body, 'k', { ctrlKey: true });
        await tick(); await tick();
        const dialog = document.querySelector('dialog.ucd-cmdk');
        expect(dialog.open).toBe(true);
        expect(dialog.querySelectorAll('[role="option"]').length).toBeGreaterThan(5);

        await type('notas');
        const top = selected();
        expect(top.getAttribute('href')).toBe(`${BASE}/notas/`);
        expect(top.querySelector('.ucd-cmdk-label').textContent).toBe('Grades');   // <html lang="en">
        expect(top.querySelector('.ucd-cmdk-alt').textContent).toBe('· Notas');
        expect(top.querySelector('.ucd-cmdk-alt mark').textContent).toBe('Notas');
        const input = document.querySelector('.ucd-cmdk-input');
        expect(input.getAttribute('aria-activedescendant')).toBe(top.id);

        press(input, 'ArrowDown');
        expect(selected()).not.toBe(top);
        press(input, 'Home');
        expect(selected()).toBe(top);
        press(input, 'End');
        expect(selected().textContent).toContain('U-Cursos');   // "Search “notas” on U-Cursos"

        press(input, 'k', { ctrlKey: true });
        expect(dialog.open).toBe(false);
    });

    it('sigue el idioma guardado y busca con tildes o sin ellas', async () => {
        const { document, press, type, selected } = await palettePage({ sync: { commandPaletteSettings: { language: 'es' } } });
        press(document.body, 'k', { metaKey: true });
        await tick(); await tick();
        expect(document.querySelector('.ucd-cmdk-input').placeholder).toMatch(/^Ir a/);
        await type('grades');
        expect(selected().querySelector('.ucd-cmdk-label').textContent).toBe('Notas');
        expect(selected().querySelector('.ucd-cmdk-alt').textContent).toBe('· Grades');
        await type('calculo');
        expect(selected().querySelector('.ucd-cmdk-label').textContent).toBe('Cálculo Diferencial');
    });

    it('Ctrl+K se abre desde un campo de texto, pero no dentro de un editor enriquecido', async () => {
        const { document, window, press } = await palettePage();
        const editor = document.createElement('div');
        editor.setAttribute('contenteditable', 'true');
        editor.append(document.createElement('p'));
        document.body.append(editor);
        const event = new window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true });
        editor.firstChild.dispatchEvent(event);
        await tick();
        expect(event.defaultPrevented).toBe(false);
        expect(document.querySelector('dialog.ucd-cmdk')).toBeNull();

        press(document.querySelector('#__q'), 'k', { ctrlKey: true });
        await tick();
        expect(document.querySelector('dialog.ucd-cmdk').open).toBe(true);
    });

    it('no se carga si la función está desactivada', async () => {
        const { document, press } = await palettePage({ sync: { settings: { features: { commandPalette: false } } } });
        press(document.body, 'k', { ctrlKey: true });
        await tick();
        expect(document.querySelector('dialog.ucd-cmdk')).toBeNull();
        expect(document.getElementById('ucd-cmdk-widget')).toBeNull();
    });
});

describe('UcursedntCommands: módulos de cada curso (courseModules)', () => {
    const DAY = 24 * 60 * 60 * 1000;
    const NOW = Date.UTC(2026, 11, 11);
    const ME = 'ingenieria/2026/2/ME4240/1';
    const MA = 'ingenieria/2026/2/MA1002/3';

    it('lee los slugs de la barra de módulos sin los botones de la extensión', () => {
        const { Commands, document } = coursePage();
        const extra = document.createElement('li');
        extra.className = 'servicio';
        extra.id = 'ucd-module-otras-realizaciones';
        document.querySelector('ul.modulos').append(extra);
        expect(Commands.moduleSlugs(document)).toEqual(['foro', 'material_docente', 'notas', 'tareas', 'integrantes', 'modulo_raro']);
    });

    it('guarda, refresca a lo más una vez al día, descarta lo vencido o inválido y limita la cantidad', () => {
        const { Commands } = coursePage();
        const first = Commands.updateModuleCache(undefined, ME, ['foro', 'notas'], NOW);
        expect(first).toEqual({ changed: true, cache: { [ME]: { modules: ['foro', 'notas'], seen: NOW } } });
        // Igual y del mismo día: no se reescribe
        expect(Commands.updateModuleCache(first.cache, ME, ['foro', 'notas'], NOW + 1000).changed).toBe(false);
        // Al día siguiente sí (orden de "más reciente"), y también si cambian los módulos
        expect(Commands.updateModuleCache(first.cache, ME, ['foro', 'notas'], NOW + DAY).changed).toBe(true);
        expect(Commands.updateModuleCache(first.cache, ME, ['foro'], NOW + 1000).cache[ME].modules).toEqual(['foro']);

        const messy = {
            [ME]: { modules: ['foro', '<script>', 42], seen: NOW - DAY },
            [MA]: { modules: ['notas'], seen: NOW - 500 * DAY },   // vencido
            broken: 'x'
        };
        const cleaned = Commands.updateModuleCache(messy, null, [], NOW);
        expect(cleaned.changed).toBe(true);
        expect(cleaned.cache).toEqual({ [ME]: { modules: ['foro'], seen: NOW - DAY } });

        let cache = {};
        for (let i = 0; i < 45; i++) cache = Commands.updateModuleCache(cache, `ingenieria/2026/2/C${i}/1`, ['foro'], NOW + i).cache;
        expect(Object.keys(cache)).toHaveLength(40);
        expect(cache['ingenieria/2026/2/C0/1']).toBeUndefined();
        expect(cache['ingenieria/2026/2/C44/1']).toBeDefined();
    });

    it('un curso visitado ofrece sus módulos; uno sin visitar, solo los comunes y con menos puntaje', async () => {
        const { Commands, ctx } = coursePage({ storage: { local: { courseModules: { [MA]: { modules: ['foro', 'tareas', 'asistencias2', 'modulo_raro'], seen: Date.now() } } } } });
        expect(Commands.shortcutServices(MA, { [MA]: { modules: ['foro', 'modulo_raro'], seen: 1 } })).toEqual({ slugs: ['foro'], verified: true });
        expect(Commands.shortcutServices(ME, {})).toEqual({ slugs: Commands.COMMON_COURSE_SERVICES, verified: false });

        const commands = await Commands.collect(ctx());
        const shortcuts = base => commands.filter(c => c.group === 'shortcuts' && c.href.startsWith(base)).map(c => c.href.slice(base.length));
        expect(shortcuts('https://www.u-cursos.cl/ingenieria/2026/2/MA1002/3/')).toEqual(['foro/', 'tareas/', 'asistencias2/']);
        expect(commands.find(c => c.id === `shortcut:https://www.u-cursos.cl/${MA}/:tareas`).priority).toBe(-15);
        // ME4240 no está en la caché: módulos comunes (sin tareas ni calendario), con menos puntaje.
        // Es el curso de esta página, así que los que ya están en su barra se funden con ella.
        const me = commands.filter(c => c.id.startsWith(`shortcut:https://www.u-cursos.cl/${ME}/:`));
        expect(me.map(c => c.id.split(':').pop())).toEqual(['novedades']);
        expect(me[0].priority).toBe(-18);
    });

    it('la paleta guarda los módulos del curso al cargar, y no vuelve a escribir si no cambiaron', async () => {
        const { Commands, document, store, writes, window } = coursePage();
        const page = window.UcursedntUtils.Ucursos.parseUrl(window.location);
        expect(await Commands.rememberCourseModules(document, page)).toBe(true);
        expect(store.local.courseModules[ME].modules).toContain('notas');
        const before = writes.local;
        expect(await Commands.rememberCourseModules(document, page)).toBe(false);
        expect(writes.local).toBe(before);
        // Páginas que no son de un curso no guardan nada
        expect(await Commands.rememberCourseModules(document, { kind: 'user' })).toBe(false);
    });
});

describe('UcursedntCommands: configuración y logros de la extensión', () => {
    it('cada función visible tiene nombre en inglés y lleva a su fila de /ucursednt/', async () => {
        const { Commands, ctx, window } = coursePage();
        const Catalog = window.UcursedntCatalog;
        const visible = Catalog.FEATURES.filter(f => !f.hidden && f.group);
        visible.forEach(feature => expect(Commands.FEATURE_TEXT[feature.id], feature.id).toBeDefined());
        const commands = await Commands.collect(ctx());
        const rows = commands.filter(c => c.id.startsWith('settings:') && c.href.includes('#ucd-feature-'));
        expect(rows).toHaveLength(visible.length);
        expect(rows.every(c => c.hidden && c.group === 'settings')).toBe(true);
        expect(commands.some(c => c.id === 'settings:easterEggs')).toBe(false);

        for (const lang of ['es', 'en']) {
            for (const query of ['ponderador', 'weights']) {
                const [top] = Match.rank(query, commands, { lang });
                expect(top.command.href, `${query} (${lang})`).toBe('https://www.u-cursos.cl/ucursednt/#ucd-feature-gradesWeights');
            }
        }
    });

    it('un comando por logro de /logros/, con su estado, que lleva a su tarjeta', async () => {
        const { Commands, ctx, window } = coursePage({ storage: { sync: { unlockedAchievements: { ucSearch: 1 } } } });
        const Catalog = window.UcursedntCatalog;
        const total = Catalog.featureAchievements().length + Catalog.INTERACTIONS.length + Catalog.UCURSOS_ACTIONS.length;
        const commands = await Commands.collect(ctx());
        const achievements = commands.filter(c => c.group === 'achievements');
        expect(achievements).toHaveLength(total);
        const detective = achievements.find(c => c.id === 'achievement:ucSearch');
        expect(detective.href).toBe('https://www.u-cursos.cl/logros/#logro-ucSearch');
        expect(detective.hint.en).toMatch(/^Unlocked · /);
        expect(achievements.find(c => c.id === 'achievement:ucStar').hint.es).toMatch(/^Bloqueado · /);
        const [top] = Match.rank('detective', commands, { lang: 'es' });
        expect(top.command.id).toBe('achievement:ucSearch');
    });

    it('activate muestra y pulsa el botón de la función', () => {
        const { Commands, document, window } = coursePage();
        window.HTMLElement.prototype.scrollIntoView = () => {};
        const button = document.createElement('button');
        let clicks = 0;
        button.addEventListener('click', () => clicks++);
        document.body.append(button);
        expect(Commands.activate(button)).toBe(true);
        expect(clicks).toBe(1);
        expect(button.classList.contains('ucd-cmdk-flash')).toBe(true);
        const input = document.createElement('input');
        document.body.append(input);
        Commands.activate(input, { click: false, focus: true });
        expect(document.activeElement).toBe(input);
        expect(Commands.activate(document.createElement('button'))).toBe(false);   // fuera de la página
    });
});
