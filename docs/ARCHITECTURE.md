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
                            y la infraestructura siempre activa (textMatch, commands,
                            achievementToast, ucursosActivity, moduleButtons)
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
| 1 | `*.u-cursos.cl/*` | end | `core/textMatch`, `achievementToast`, `ucursosActivity`, `resizePreviewPDF`, `fuzzySearchHelper`, `fuzzySearch`, `autoPreload` |
| 2 | `www.u-cursos.cl/*` | end | `core/textMatch`, `core/commands`, `moduleButtons`, `otrasRealizaciones`, `onboarding`, `pendingTasks`, `pendingNotifications`, `collapsableMenus`, `easyCopyCourseDetails`, `renameCourses`, `muchoTexto`, `forumInteraction`, `forumDownload`, `taskSubmissionSound`, `systemTheme`, `askAI`, `commandPalette`, `footerCredit`, `easterEgg` |
| 3 | `www.u-cursos.cl/*` | idle | `navigationAnimations` (después de que los demás agregan botones a la barra de módulos) |
| 4 | `…/notas/*` | end | `easyCopyGrades`, `gradesMath`, `gradesWeights`, `popupGrading` |
| 5 | `…/integrantes/*` | end | `easyCopyMembers` |
| 6 | `usuario/*/horario/*`, `…/horario_curso/*` | end | `weekCounter` |
| 7 | `…/material_docente/*`, `…/material_alumnos/*` | end | `materialAI` |
| 8 | `…/tareas/detalle*` | end | `tareaPrefill` |
| 9 | `/ucursednt/*`, `/logros/*` | end | `core/commands`, `pages/extensionPages`, `pages/menuGen`, `pages/achievementsGen` |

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
- **`UcursedntMatch`** (`core/textMatch.js`): normalizador y puntaje de búsqueda, funciones puras
  (ver [Paleta de comandos](#paleta-de-comandos)). Úsalo para cualquier búsqueda nueva en vez de
  otro comparador.
- **`UcursedntCommands`** (`core/commands.js`): registro de comandos de la paleta, diccionario de
  servicios de U-Cursos (`SERVICES`) en español e inglés e idioma de la paleta.
- **`UcursedntPalette`** (`features/commandPalette.js`, solo si la función está activa): `open()`,
  `close()`, `toggle()`.
- **`UcursedntPages`** (`pages/extensionPages.js`): estructura y estilos de `/ucursednt/` y `/logros/`.
- **`UcursedntOnboarding`** (`features/onboarding.js`): `startTour()`, `showWhatsNew()`.
- **`FuzzySearchUtils`** (`features/fuzzySearchHelper.js`, sobre `UcursedntMatch`): lógica del filtro
  "Filtrar…" de la búsqueda en navegación. `apply(query, document)` oculta con la clase
  `ucd-fuzzy-hidden` los módulos de `ul.modulos` (hermana de `div.curso`, no hija) y los elementos
  de los listados de `#body` (hilos `div[id^="raiz_"]`, `ul.objetos > li`, `ul[class^="c_"] > li`,
  filas de tablas salvo `table.dhorario`/`table.form`, agrupadas bajo su `tr.separador`); no toca
  las pestañas del módulo (`ul.modulo`) ni `#ucd-page`. `match` = `UcursedntMatch.matchWords`.

Cada función se protege contra una segunda carga con `window.<función>Loaded` y empieza con
`if (!await UcursedntUtils.Settings.isEnabled('<id>')) return;`. Los cambios en `/ucursednt/` se
aplican al recargar la página de U-Cursos (es a propósito).

### Eventos entre funciones

- `ucd:content-added` en `document`, `{ detail: { nodes } }`: lo emite `autoPreload.js` al agregar
  elementos de la página siguiente; lo escuchan `muchoTexto.js` y `forumInteraction.js`.

## Paleta de comandos

`Ctrl+K` / `⌘K` (o el botón con el rayo junto al buscador de la barra superior) abre un `<dialog>`
modal con un combobox ARIA. Tres piezas:

- **`core/textMatch.js` → `UcursedntMatch`** (puro, probado en `tests/commandPalette.test.js`).
  `normalize` quita tildes y mayúsculas (`"dias"` = `"Días"`); `scoreToken` da niveles: exacto 100 ·
  prefijo 90 · inicio de palabra 75 · iniciales 60 (`"mdo"` → *M*aterial *do*cente; trozos de una
  letra solo en términos de hasta 4 letras) · subcadena 45 (desde 4 letras) · letras en orden 20 a
  35 (solo en etiquetas de hasta 48 caracteres, empezando en una palabra y con saltos de a lo más
  2 letras salvo que el tramo siguiente empiece una palabra). Las palabras clave no aceptan letras
  en orden y los hints (descripciones) tampoco iniciales (`HINT_OPTIONS`, también para resaltar).
  `matchWords` es el filtro estricto para textos largos (cada término empieza una palabra). Varias
  palabras = todas deben coincidir.
  `scoreCommand(query, comando, { lang })` busca en los dos idiomas y multiplica por 0,92 lo que
  coincide solo en el otro; `rank` ordena y suma `priority`; `highlight` da los rangos del texto
  original para los `<mark>`.
- **`core/commands.js` → `UcursedntCommands`**: proveedores de comandos, `GROUPS`, `SERVICES` (slug
  de la URL → nombres `es`/`en` y palabras clave; la interfaz de U-Cursos mezcla idiomas, así que el
  slug es la clave estable), `SUBTABS` (pestañas internas por el último segmento del enlace) y el
  idioma: `resolveLanguage('auto' | 'es' | 'en')`, donde `auto` sigue `<html lang>` de U-Cursos.
  Incluye los proveedores de la página: pestañas del módulo y migas (`page`), barra de módulos
  (`modules`), menú lateral (`favorites`, `courses`, `communities`, `institutions`), cuenta
  (perfil, contacto y cerrar sesión, este último solo al escribir), enlaces de la extensión
  (configuración, logros, idioma de la paleta, semana lectiva), una fila por función de
  `/ucursednt/` (`settings`, enlaza a `#ucd-feature-<id>`) y un comando por logro de `/logros/`
  (`achievements`, enlaza a `#logro-<id>`), los dos solo al escribir, y atajos a los módulos de los
  cursos del semestre (`shortcuts`, solo al escribir). Los atajos usan `courseModules`
  (storage.local): al cargar una página de curso, la paleta guarda los slugs de su barra de
  módulos; un curso visitado ofrece exactamente sus módulos y uno sin visitar solo los que tiene
  casi todo curso (`COMMON_COURSE_SERVICES`: novedades, foro, material docente, notas e
  integrantes), con un poco menos de puntaje. `/ucursednt/` y `/logros/` siguen el `#hash` al
  dibujarse y en `hashchange` (`UcursedntPages.followHash`): bajan al elemento y lo resaltan.
- **`features/commandPalette.js`**: la interfaz, el teclado (↑/↓, Ctrl+N/P, Re Pág/Av Pág,
  Inicio/Fin, Enter, Ctrl/⌘/Shift+Enter o clic central para otra pestaña, Esc), los recientes
  (`commandPaletteRecent`) y el último resultado, "Buscar «…» en U-Cursos", que usa el formulario del
  buscador nativo. No intercepta Ctrl+K dentro de un `contenteditable` (ahí es "insertar enlace") ni
  durante una composición (IME). Los textos de la paleta siguen el idioma elegido; los de
  `/ucursednt/` siguen en español.

### Registrar comandos

Cualquier content script de `www.u-cursos.cl` puede aportar comandos. Los proveedores se llaman
cada vez que se abre la paleta (leen la página en ese momento):

```js
// Guardar el retorno permite quitarlo después. Registrar un id existente lo reemplaza.
const quitar = window.UcursedntCommands?.register({
    id: 'gradesExport',               // único
    group: 'extension',               // grupo por defecto de sus comandos (ver GROUPS)
    commands: ctx => [                // puede ser async o un arreglo fijo
        {
            id: 'gradesExport:copy',  // estable: los recientes se guardan por id
            labels: { es: 'Copiar notas', en: 'Copy grades' },
            keywords: { es: ['planilla', 'excel'], en: ['spreadsheet'], any: ['csv'] },  // o un arreglo sin idioma
            hint: 'Notas',            // texto secundario (string o { es, en })
            icon: { svg: 'copy' },    // { service: 'notas' } | { src } | { fa: 'fa-regular fa-copy' } | { svg } | { image }
            run: ({ newTab, lang, query, page }) => { /* … */ },   // o href: 'https://…'
            flag: 'gradesExportFirstUse',  // opcional: Flags.setOnce antes de ejecutar
            priority: 0,              // suma al puntaje (la página actual usa 2 a 5)
            hidden: false             // true: solo aparece al escribir
        }
    ]
});
```

- `ctx` = `{ lang, page: Ucursos.parseUrl(), document, location }`.
- Un comando necesita `labels.es` o `labels.en` (el que falte se copia del otro) y `href` o `run`.
  Los `href` repetidos se funden: queda el del primer proveedor y los nombres del otro pasan a
  palabras clave. Los proveedores incorporados se registran primero.
- `run` recibe `newTab` (Ctrl+Enter o clic central) por si la acción abre algo. Un proveedor o un
  `run` que falla queda en la consola y no rompe la paleta.
- Los comandos con `href` se guardan completos en los recientes y aparecen en otras páginas; los de
  `run`, solo en las páginas donde su proveedor los vuelve a dar. `noRecent: true` no los guarda.
- Usa `?.`: la paleta solo carga en `www.u-cursos.cl` (las entradas de `notas`, `integrantes`, etc.
  también corren en otros subdominios).
- Registra desde el script de la función, después de `Settings.isEnabled`, y devuelve `[]` si la
  acción no aplica a la página en ese momento (el botón no existe, no hay un hilo abierto…).
- Para que la acción sea la misma del botón, el `run` lo pulsa con
  `UcursedntCommands.activate(boton)` (lo muestra con scroll y un resaltado breve) o lo enfoca con
  `activate(campo, { click: false, focus: true })`. El Enter de la paleta es un gesto del usuario
  y `run` corre dentro de él, así que copiar al portapapeles o abrir una pestaña funciona.
- Grupos: `page` para lo que actúa sobre la página (prioridad 4 a 6 para que salga primero sin
  escribir), `extension` para lo general; lo secundario o peligroso de ejecutar sin querer va con
  `hidden: true`.

Acciones registradas hoy: copiar notas para planilla, CSV, suma, fila y columna
(`easyCopyGrades`); ponderar, "¿cuánto necesito?" y agregar sección (`gradesWeights`); copiar
integrantes, CSV y solo nombres (`easyCopyMembers`); copiar nombre y código del curso
(`easyCopyCourseDetails`); renombrar el curso (`renameCourses`); otras realizaciones
(`otrasRealizaciones`); descargar foro (`forumDownload`); copiar el hilo abierto o enviarlo a cada
asistente (`forumInteraction`); preguntar a UCursitos, con o sin la página (`askAI`); temas
(`systemTheme`); recorrido, novedades e historial de versiones (`onboarding`); tareas pendientes
(`pendingTasks`); volver a contar las semanas (`weekCounter`, en el horario).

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
sitios de Claude, ChatGPT, Gemini y Perplexity (se piden de a uno, al usarlos; Google en Modo IA solo recibe texto por enlace y no necesita permiso). **No agregues
permisos**: Chrome desactiva la extensión hasta que el usuario acepte el aviso nuevo.

## Easter eggs

Hay algunas sorpresas escondidas (`features/easterEgg.js`, función oculta `easterEggs` del
catálogo). No las documentes en detalle ni cambies cómo se disparan.
