# Agregar una función

Lista de pasos para una función nueva de U-Cursedn't. Las reglas de estilo están en
[`STYLE.md`](STYLE.md) y el contexto en [`ARCHITECTURE.md`](ARCHITECTURE.md).

## 1. Registrarla en el catálogo

En `src/js/core/catalog.js`, agrega una entrada a `FEATURES` dentro del grupo que corresponda:

```js
{ id: 'miFuncion', group: 'courses', service: 'foro', name: 'Mi función',
  description: 'Qué hace, en una frase y en español.',
  achievement: { name: 'Nombre del Logro', rarity: 'rare' } },
```

- `id`: camelCase, estable para siempre (es clave de `settings.features` y del logro). Agrégalo
  también a la lista de `tests/manifest.test.js`.
- `group`: `copy`, `courses`, `tasks`, `interface` o `assistant`.
- Ícono: `service` (ícono de un servicio de U-Cursos), `icon` (uno de `ICON_PATHS`) o `image`.
- `defaultEnabled: false` si no debe estar activa por defecto (por ejemplo, si envía o completa
  datos a nombre del usuario).
- `achievement` es opcional. Si agregas un logro, actualiza el total de 77 en
  `tests/manifest.test.js` y en el README.
- Un logro por interacción va en `INTERACTIONS` (`id` = clave del flag que guardará la función).

## 2. Crear el script

`src/js/features/miFuncion.js`, a partir de esta plantilla:

```js
// miFuncion.js - Qué hace la función, en una o dos líneas.

(async function() {
    'use strict';

    if (window.miFuncionLoaded) return;
    window.miFuncionLoaded = true;

    // ¿Aplica a esta página? (barato, antes de leer el almacenamiento)
    const page = UcursedntUtils.Ucursos.parseUrl();
    if (page.kind !== 'course') return;

    if (!await UcursedntUtils.Settings.isEnabled('miFuncion')) return;

    // Solo layout: colores, bordes y fondos vienen del tema de U-Cursos
    UcursedntUtils.UI.injectStyles('ucd-mi-funcion-styles', `
        .ucd-mi-funcion { display: flex; gap: .5em; }
    `);

    function init() {
        const host = document.querySelector('#body');
        if (!host) return;
        const button = UcursedntUtils.DOM.el('button', { type: 'button', className: 'boton ucd-mi-funcion' }, 'Hacer algo');
        button.addEventListener('click', () => {
            UcursedntUtils.Flags.setOnce('miFuncionFirstUse');   // si tiene logro por interacción
        });
        host.prepend(button);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
```

## 3. Agregarla al manifest

En `src/manifest.base.json`, agrega el archivo a la entrada de `content_scripts` que corresponda
(ver la tabla de [`ARCHITECTURE.md`](ARCHITECTURE.md#manifest-y-content-scripts)). Si ninguna
sirve, crea una nueva que empiece con el núcleo (`js/core/browser-polyfill.min.js`,
`js/core/utilities.js`, `js/core/catalog.js`). No toques los permisos.

## 4. Almacenamiento

Si la función guarda algo, decide el área (sync para intención del usuario, local para cachés) y
regístralo en [`STORAGE.md`](STORAGE.md). Escribe solo cuando el valor cambie.

## 4b. Paleta de comandos

Si la función tiene acciones (copiar, descargar, abrir un panel), regístralas en la paleta desde su
propio script con `window.UcursedntCommands?.register(...)`, con nombres en español y en inglés, y
haz que el `run` pulse el mismo botón con `UcursedntCommands.activate(boton)`. Ver
[Registrar comandos](ARCHITECTURE.md#registrar-comandos). Agrega su nombre en inglés a
`FEATURE_TEXT` de `core/commands.js` (un test lo exige) para que su fila de `/ucursednt/` se
encuentre en los dos idiomas.

## 5. Verificar

1. `python scripts/build.py`, recarga la extensión y prueba en U-Cursos **solo lectura**
   (ver [`CONTRIBUTING.md`](../CONTRIBUTING.md#5-probar-en-u-cursos-solo-lectura)), en tema claro y
   oscuro.
2. Apágala en `/ucursednt/`, recarga y confirma que desaparece.
3. Si tiene lógica pura (cálculos, parseo), sácala a una función que se pueda probar y escribe un
   test en `tests/`.
4. `npm run lint` y `npm test`.

## 6. Contarla

- Recorrido guiado (opcional): un paso en `TASKS` de `features/onboarding.js`.
- `src/changelog.html`: una línea en la próxima versión (respeta las clases del marcado).
- `README.md`: una sección con la descripción y, si corresponde, una captura (agrega su receta en
  `README_SHOTS` de `scripts/screenshot_ucursos.py`; la imagen va en `assets/readme/`).
