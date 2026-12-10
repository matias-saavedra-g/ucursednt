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

    const courseName = UcursedntUtils.Ucursos.getCourseName();
    if (nameElement && courseName) {
        // Se lee al copiar: "Renombrar cursos" puede haber cambiado el nombre mostrado
        nameElement.appendChild(copyButton('Copiar el nombre del curso', () => UcursedntUtils.Ucursos.getCourseName()));
    }
    const courseCode = getCourseCode();
    if (codeElement && courseCode) {
        codeElement.appendChild(copyButton('Copiar el código del curso', () => courseCode));
    }

})();
