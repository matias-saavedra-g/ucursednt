// easyCopyCourseDetails.js - Botones para copiar el nombre y el código del curso, junto al
// encabezado del curso. Solo en páginas de cursos y comunidades.

(async function() {
    'use strict';

    if (window.easyCopyCourseDetailsLoaded) return;
    window.easyCopyCourseDetailsLoaded = true;

    if (!UcursedntUtils.Ucursos.isCoursePage()) return;
    if (!await UcursedntUtils.Settings.isEnabled('easyCopyCourseDetails')) return;

    const HEADER = '#navigation-wrapper > div.curso > div > div';
    const nameElement = document.querySelector(`${HEADER} > h1`);
    const codeElement = document.querySelector(`${HEADER} > h2`);

    // "ME4240-1 - Primavera 2026" → "ME4240-1"
    function getCourseCode() {
        if (!codeElement || !codeElement.firstChild) return null;
        return codeElement.firstChild.textContent.trim().split(' ')[0] || null;
    }

    function copyButton(label, getText) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ucd-icon-btn ucd-copy-course';
        button.title = label;
        button.setAttribute('aria-label', label);
        const icon = document.createElement('i');
        icon.className = 'fa-regular fa-paste';
        icon.setAttribute('aria-hidden', 'true');
        button.appendChild(icon);
        button.addEventListener('click', async () => {
            const copied = await UcursedntUtils.DOM.copyToClipboard(getText());
            if (!copied) return;
            icon.className = 'fa-regular fa-check';
            setTimeout(() => { icon.className = 'fa-regular fa-paste'; }, 1000);
        });
        return button;
    }

    UcursedntUtils.UI.ensureIconButtonStyles();
    UcursedntUtils.UI.injectStyles('ucd-copy-course-styles', `
        ${HEADER} > h1 > button.ucd-copy-course { font-size: .6em; margin-left: .3em; }
        ${HEADER} > h2 > button.ucd-copy-course { font-size: .9em; margin-left: .2em; padding: 2px; }
    `);

    const buttons = {};
    const courseName = UcursedntUtils.Ucursos.getCourseName();
    if (nameElement && courseName) {
        // Se lee al copiar: "Renombrar cursos" puede haber cambiado el nombre mostrado
        buttons.name = copyButton('Copiar el nombre del curso', () => UcursedntUtils.Ucursos.getCourseName());
        nameElement.appendChild(buttons.name);
    }
    const courseCode = getCourseCode();
    if (codeElement && courseCode) {
        buttons.code = copyButton('Copiar el código del curso', () => courseCode);
        codeElement.appendChild(buttons.code);
    }

    // Paleta de comandos (Ctrl+K): pulsa los mismos botones
    window.UcursedntCommands?.register({
        id: 'easyCopyCourseDetails',
        commands: () => [
            buttons.name && {
                id: 'easyCopyCourseDetails:name', group: 'page', priority: 1,
                labels: { es: 'Copiar el nombre del curso', en: 'Copy the course name' },
                keywords: { es: ['nombre del ramo', 'copiar curso'], en: ['course title', 'copy course'] },
                hint: UcursedntUtils.Ucursos.getCourseName() || '', icon: { fa: 'fa-regular fa-paste' },
                run: () => window.UcursedntCommands.activate(buttons.name)
            },
            buttons.code && {
                id: 'easyCopyCourseDetails:code', group: 'page', priority: 1,
                labels: { es: 'Copiar el código del curso', en: 'Copy the course code' },
                keywords: { es: ['codigo', 'sigla', 'seccion'], en: ['code', 'section'] },
                hint: courseCode, icon: { fa: 'fa-regular fa-paste' },
                run: () => window.UcursedntCommands.activate(buttons.code)
            }
        ].filter(Boolean)
    });

})();
