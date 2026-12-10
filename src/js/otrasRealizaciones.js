(async function() {

    if (!await UcursedntUtils.Settings.isEnabled('otrasRealizaciones')) return;

    // Verificar si estamos en la URL del curso
    const currentUrl = window.location.href;
    const regex = /https:\/\/www\.u-cursos\.cl\/[^\/]+\/\d{4}\/[12]\/[^\/]+\/.*/;

    if (regex.test(currentUrl)) {
        // Crear el botón
        const listItem = document.createElement('li');
        listItem.className = 'servicio';

        const button = document.createElement('a');
        button.href = 'javascript:void(0)';
        UcursedntUtils.DOM.safeSetHTML(button, `
            <img alt src="https://static.u-cursos.cl/images/servicios/todos_cursos_v8677.svg">
            <span>Otras Realizaciones</span>
        `);

        // Añadir funcionalidad al botón
        button.addEventListener('click', async () => {
            // Obtener partes de la URL actual
            const parts = currentUrl.split('/');
            const faculty = parts[3];
            const courseCode = parts[6];
            const newUrl = `https://www.u-cursos.cl/${faculty}/${courseCode}/datos_ramo/`;

            // Redirigir a la nueva URL
            window.location.href = newUrl;

            // Logro por interacción: primer clic en el botón
            await UcursedntUtils.Flags.setOnce("otherRealizationsFirstClick");
        });

        listItem.appendChild(button);

        // Insertar el botón en el contenedor de módulos
        const menu = document.querySelector('ul.modulos');
        if (menu) {
            menu.appendChild(listItem);
        }
    }

})();