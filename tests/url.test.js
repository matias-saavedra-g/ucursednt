import { describe, it, expect } from 'vitest';
import { createPage } from './helpers/extension.js';

const { window } = createPage();
const { parseUrl, isCoursePage } = window.UcursedntUtils.Ucursos;
const at = path => new URL(path, 'https://www.u-cursos.cl');

describe('Ucursos.parseUrl', () => {
    it('cursos', () => {
        expect(parseUrl(at('/ingenieria/2026/2/ME4240/1/notas/'))).toMatchObject({
            kind: 'course', campus: 'ingenieria', year: 2026, semester: 2, code: 'ME4240', section: '1',
            module: 'notas', coursePath: 'ingenieria/2026/2/ME4240/1'
        });
        expect(parseUrl(at('/ingenieria/2026/2/ME4240/1/tareas/detalle')).rest).toEqual(['detalle']);
    });

    it('comunidades (semestre 0)', () => {
        expect(parseUrl(at('/uchile/2026/0/COMUNIDAD/1/foro/')).kind).toBe('community');
    });

    it('usuario y páginas de la extensión', () => {
        expect(parseUrl(at('/usuario/0123abcd/horario/'))).toMatchObject({ kind: 'user', userHash: '0123abcd', module: 'horario' });
        expect(parseUrl(at('/ucursednt/'))).toMatchObject({ kind: 'extension', module: 'ucursednt' });
        expect(parseUrl(at('/logros/'))).toMatchObject({ kind: 'extension', module: 'logros' });
    });

    it('otras páginas', () => {
        expect(parseUrl(at('/uchile/4/foro_institucion/')).kind).toBe('other');
        expect(parseUrl(at('/')).kind).toBe('other');
    });

    it('isCoursePage solo en cursos y comunidades (F42)', () => {
        expect(isCoursePage(at('/ingenieria/2026/2/ME4240/1/'))).toBe(true);
        expect(isCoursePage(at('/usuario/0123abcd/tareas_usuario/'))).toBe(false);
        expect(isCoursePage(at('/ucursednt/'))).toBe(false);
    });
});
