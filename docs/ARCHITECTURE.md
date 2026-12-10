# Arquitectura de U-Cursedn't

U-Cursedn't es una extensión Manifest V3 para Chrome, Edge y Firefox que agrega funciones a
U-Cursos (https://www.u-cursos.cl). Casi todo ocurre en **content scripts** que modifican las
páginas de U-Cursos; un **background** pequeño se encarga del ciclo de vida, las migraciones y el
envío de archivos a asistentes de IA. No hay bundler: cada archivo de `src/js/` es un script
clásico (una IIFE) que el navegador carga tal cual.

## Mapa de carpetas

```
src/
  manifest.base.json        manifest común (versión incluida: es el único lugar donde vive)
  manifest.chrome.json      solo lo propio de Chrome (background.service_worker)
  manifest.firefox.json     solo lo propio de Firefox (background.scripts, browser_specific_settings)
  popup.html  changelog.html  aiPermission.html   páginas propias de la extensión
  css/                      estilos del popup y del changelog
  icons/  images/  sounds/  recursos empaquetados (íconos, mascota UCursitos, sonido de entrega)
  js/
    background.js           service worker (Chrome) / event page (Firefox)
    core/                   se carga en todas las entradas: polyfill, utilities.js, catalog.js,
                            y la infraestructura siempre activa (achievementToast, ucursosActivity,
                            moduleButtons)
    features/               un archivo por función del catálogo (más gradesMath.js y fuzzySearchHelper.js)
    pages/                  /ucursednt/ y /logros/ (dibujadas dentro de U-Cursos), popup, permiso IA
    injected/aiAttach.js    se inyecta en la pestaña del asistente IA para adjuntar el archivo
scripts/
  build.py                  compila dist/chrome y dist/firefox (ver CONTRIBUTING.md)
  crawl_ucursos.py          crawler de solo lectura para revisar selectores
  screenshot_ucursos.py     regenera las capturas del README (assets/readme/)
assets/readme/  assets/store/   imágenes del README y de las tiendas (no se empaquetan)
tests/                      Vitest + jsdom
docs/                       esta documentación; docs/archive/ es historial
```

## Manifest y content scripts

`build.py` fusiona `manifest.base.json` con el archivo del navegador (objetos clave a clave, listas
reemplazadas) y escribe `dist/<navegador>/manifest.json`. Los `content_scripts` viven solo en la
base, agrupados por tipo de página. Cada entrada empieza con el **núcleo**
(`core/browser-polyfill.min.js`, `core/utilities.js`, `core/catalog.js`); Chromium no vuelve a
ejecutar un archivo que ya cargó otra entrada con el mismo `run_at`.

| # | Páginas | `run_at` | Scripts (además del núcleo) |
|---|---|---|---|
| 1 | `*.u-cursos.cl/*` | end | `achievementToast`, `ucursosActivity`, `resizePreviewPDF`, `fuzzySearchHelper`, `fuzzySearch`, `autoPreload` |
| 2 | `www.u-cursos.cl/*` | end | `moduleButtons`, `otrasRealizaciones`, `onboarding`, `pendingTasks`, `pendingNotifications`, `collapsableMenus`, `easyCopyCourseDetails`, `renameCourses`, `muchoTexto`, `forumInteraction`, `forumDownload`, `taskSubmissionSound`, `systemTheme`, `askAI`, `footerCredit`, `easterEgg` |
| 3 | `www.u-cursos.cl/*` | idle | `navigationAnimations` (después de que los demás agregan botones a la barra de módulos) |
| 4 | `…/notas/*` | end | `easyCopyGrades`, `gradesMath`, `gradesWeights`, `popupGrading` |
| 5 | `…/integrantes/*` | end | `easyCopyMembers` |
| 6 | `usuario/*/horario/*`, `…/horario_curso/*` | end | `weekCounter` |
| 7 | `…/material_docente/*`, `…/material_alumnos/*` | end | `materialAI` |
| 8 | `…/tareas/detalle*` | end | `tareaPrefill` |
| 9 | `/ucursednt/*`, `/logros/*` | end | `pages/extensionPages`, `pages/menuGen`, `pages/achievementsGen` |

Los scripts de las entradas amplias deciden por sí mismos si aplican: `Ucursos.isForumPage()`,
`Ucursos.parseUrl().kind === 'course'`, etc.

## Núcleo: espacios de nombres compartidos

Todos los content scripts de la extensión en una pestaña comparten el mismo *isolated world*, así
que lo que `core/` pone en `window` lo ven todas las funciones (la página de U-Cursos no lo ve).

- **`UcursedntUtils`** (`core/utilities.js`):
  - `Storage` (storage.sync) y `Storage.local` (storage.local, con `getMigrated`). Ver
    [`STORAGE.md`](STORAGE.md).
  - `Settings.isEnabled(id)` / `isEnabledIn(features, id)` / `ready()` / `onChange()`: **la única
    regla** para saber si una función está activa (lo guardado si es booleano; si no,
    `defaultEnabled` del catálogo). `ready()` lee `settings` una vez por página.
  - `Flags.setOnce(key)`: flags de "primera vez" para los logros por interacción.
  - `Ucursos`: `parseUrl`, `isCoursePage`, `isForumPage`, `isLoggedIn`, `userHash`,
    `getCourseName`, `findGradesTable` y `Forum` (parser de hilos y posts, lo usan el menú
    Funciones IA y Descargar Foro).
  - `DOM`: `copyToClipboard`, `escapeHTML`, `el()` (constructor de nodos para datos dinámicos),
    `setTrustedHTML`/`appendTrustedHTML` (solo HTML constante o escapado: no es un sanitizador).
  - `UI`: `injectStyles`, `toast` (estilo Steam), `badge`, `moduleButton`, `dockEffect`,
    `toolbarAction`, `decimalSelect`, `ensureToolbarStyles`, `ensureSelectStyles`,
    `ensureIconButtonStyles`.
  - `Export` (copiar a planillas y CSV), `AI` (asistentes web), `Achievements`, `Version.compare`,
    `Date`, `debug()` y, en la página de notas, `Grades` (de `features/gradesMath.js`).
- **`UcursedntCatalog`** (`core/catalog.js`): funciones (`FEATURES`), grupos, logros
  (`INTERACTIONS`, `UCURSOS_ACTIONS` y uno por función con `achievement`), rarezas e íconos SVG.
- **`UcursedntPages`** (`pages/extensionPages.js`): estructura y estilos de `/ucursednt/` y `/logros/`.
- **`UcursedntOnboarding`** (`features/onboarding.js`): `startTour()`, `showWhatsNew()`.
- **`FuzzySearchUtils`** (`features/fuzzySearchHelper.js`).

Cada función se protege contra una segunda carga con `window.<función>Loaded` y empieza con
`if (!await UcursedntUtils.Settings.isEnabled('<id>')) return;`. Los cambios en `/ucursednt/` se
aplican al recargar la página de U-Cursos (es a propósito).

### Eventos entre funciones

- `ucd:content-added` en `document`, `{ detail: { nodes } }`: lo emite `autoPreload.js` al agregar
  elementos de la página siguiente; lo escuchan `muchoTexto.js` y `forumInteraction.js`.

## Páginas propias

- `/ucursednt/` (configuración) y `/logros/` son URLs de U-Cursos que responden con su página 404;
  `pages/menuGen.js` y `pages/achievementsGen.js` la reemplazan por la interfaz de la extensión
  usando los componentes nativos (`h2`, `.box`, `.boton`, `div.pill`, `div.porcentaje`,
  `table.form`), así siguen el tema activo.
- `popup.html` (botón de la barra de herramientas), `changelog.html` (historial de versiones,
  también lo lee el onboarding) y `aiPermission.html` (pide el permiso opcional de un asistente IA)
  son páginas de la extensión. No cargan nada remoto.

## Background (`js/background.js`)

- `onInstalled`:
  - `install`: abre U-Cursos para mostrar la bienvenida del recorrido guiado.
  - `update`: borra datos retirados, migra claves de sync a local y limpia cachés viejas
    ([`STORAGE.md`](STORAGE.md#migración-de-26121)).
- Adjuntar archivos en asistentes IA (`features/materialAI.js`): el content script descarga el
  archivo con la sesión de U-Cursos y manda un mensaje al background, que abre el asistente e
  inyecta `injected/aiAttach.js`. Si falta el permiso opcional del sitio, abre `aiPermission.html`.

| Mensaje | De → a | Qué hace |
|---|---|---|
| `ucd-ai-send-file` | content script → background | Abre el asistente y adjunta, o pide el permiso. Responde `{ status: 'attaching' \| 'permission' }`. |
| `ucd-ai-pending` | `aiPermission.js` → background | Retira la solicitud pendiente (memoria o `storage.session`). |
| `ucd-ai-granted` | `aiPermission.js` → background | Con el permiso dado, abre el asistente en esa pestaña y adjunta. |

## Logros

1. **De funciones**: cada función del catálogo con `achievement` se desbloquea al estar activa
   (al cambiar `settings` o al abrir `/ucursednt/` o `/logros/`).
2. **Por interacción**: cada función llama a `Flags.setOnce('<id>')`; `core/achievementToast.js`
   escucha `storage.onChanged` y convierte cada flag nuevo en logro.
3. **Por acciones de U-Cursos**: `core/ucursosActivity.js` (ver
   [`UCURSOS_ACHIEVEMENTS.md`](UCURSOS_ACHIEVEMENTS.md)).

Todos terminan en `unlockedAchievements` (`Achievements.unlock`), y `achievementToast.js` muestra
un toast en la pestaña visible. El toast imita a Steam a propósito y no sigue el tema de U-Cursos.

## Onboarding y novedades

`features/onboarding.js` muestra la bienvenida y el recorrido guiado la primera vez, y las novedades
al actualizar. Las novedades se leen de `changelog.html` con `fetch(runtime.getURL(...))`; por eso
sus clases (`.changelog-section`, `.version-number`, `.version-date`, `.version-description`,
`.change-category`, `.category-title`, `.category-icon`, `.change-text`) no se pueden cambiar.

## Chrome y Firefox

| Tema | Chrome / Edge | Firefox |
|---|---|---|
| Background | `service_worker`; carga el polyfill con `importScripts` | `background.scripts` (event page) con el polyfill antes |
| API | `chrome.*` con promesas; se usa `browser.*` vía `webextension-polyfill` | `browser.*` nativo |
| Ajustes propios | — | `browser_specific_settings.gecko` (id `ucursednt@matias-saavedra-g`, `strict_min_version` 142, `data_collection_permissions`) |

## Permisos

`activeTab`, `clipboardWrite`, `storage`, `scripting`; host `*://*.u-cursos.cl/*`; opcionales los
sitios de Claude, ChatGPT, Gemini y Perplexity (se piden de a uno, al usarlos). **No agregues
permisos**: Chrome desactiva la extensión hasta que el usuario acepte el aviso nuevo.

## Easter eggs

Hay algunas sorpresas escondidas (`features/easterEgg.js`, función oculta `easterEggs` del
catálogo). No las documentes en detalle ni cambies cómo se disparan.
