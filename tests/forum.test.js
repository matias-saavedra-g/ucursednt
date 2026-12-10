import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createPage } from './helpers/extension.js';

const html = fs.readFileSync(new URL('./fixtures/forum.html', import.meta.url), 'utf8');

describe('Ucursos.Forum', () => {
    const { window, document } = createPage({ url: 'https://www.u-cursos.cl/ingenieria/2026/2/XX0000/1/foro/', html });
    const { Forum, isForumPage } = window.UcursedntUtils.Ucursos;

    it('reconoce las páginas de foro', () => {
        expect(isForumPage()).toBe(true);
        expect(isForumPage('/uchile/4/foro_institucion/')).toBe(true);
        expect(isForumPage('/ingenieria/2026/2/XX0000/1/notas/')).toBe(false);
    });

    it('lee el hilo, el post raíz y una respuesta recortada por Mucho Texto (F06)', () => {
        const [thread] = Forum.parseDocument(document);
        expect(thread.threadId).toBe('1001');
        expect(thread.title).toBe('Notas C1');
        expect(thread.theme).toBe('Evaluaciones');
        expect(thread.posts).toHaveLength(2);

        const [root, reply] = thread.posts;
        expect(root).toMatchObject({ id: '1001', isRoot: true, type: 'original', author: 'Estudiante Uno', time: '2026-10-06 12:45:06', content: 'Hola,\n¿cuándo entregan las notas?' });
        expect(reply).toMatchObject({ id: '1002', isRoot: false, type: 'respuesta', author: 'Auxiliar Dos', time: '2026-10-06 13:15:06', content: 'Primer párrafo.\nSegundo párrafo.' });
        expect(reply.title).toBe('');
    });

    it('funciona igual en un documento descargado con DOMParser', () => {
        const doc = new window.DOMParser().parseFromString(html, 'text/html');
        expect(Forum.parseDocument(doc)[0].posts[1].content).toBe('Primer párrafo.\nSegundo párrafo.');
    });
});
