# Instrucciones para agentes

U-Cursedn't es una extensión de navegador (Manifest V3, Chrome/Edge y Firefox) que agrega
funciones a U-Cursos, la plataforma docente de la Universidad de Chile: copiar notas e integrantes a
planillas, ponderar y simular notas, descargar foros, enviar posts y material a asistentes de IA,
renombrar cursos, contador de semanas, logros, recorrido guiado y más. Casi todo son content
scripts que modifican las páginas de U-Cursos; no hay bundler ni dependencias en tiempo de
ejecución. La guía para humanos es [`CONTRIBUTING.md`](CONTRIBUTING.md); la arquitectura está en
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Mapa rápido

| Ruta | Qué hay |
|---|---|
| `src/manifest.base.json` | Manifest común; **la versión vive solo aquí**. `manifest.chrome.json` / `manifest.firefox.json` agregan lo propio de cada navegador. |
| `src/js/core/` | Núcleo cargado en todas las entradas: `utilities.js` (`UcursedntUtils`), `catalog.js` (funciones, logros, íconos), polyfill, y `achievementToast`, `ucursosActivity`, `moduleButtons`. |
| `src/js/features/` | Un archivo por función del catálogo. |
| `src/js/pages/` | `/ucursednt/` (configuración) y `/logros/` dibujadas dentro de U-Cursos, popup y página de permiso IA. |
| `src/js/background.js` | Ciclo de vida, migraciones de almacenamiento, adjuntar archivos en asistentes IA. |
| `scripts/build.py` | Compila `dist/chrome` y `dist/firefox`. |
| `tests/` | Vitest + jsdom (lógica pura y guardas del manifest/catálogo). |
| `docs/` | Arquitectura, almacenamiento, estilo, agregar funciones, publicación. `docs/archive/` es historial obsoleto. |

## Comandos

```sh
npm ci                                            # una vez (solo herramientas de desarrollo)
PYTHONIOENCODING=utf-8 python scripts/build.py    # compila (sin la variable, la consola de Windows falla con los emojis)
npm run lint                                      # ESLint + web-ext lint (compila antes: revisa dist/firefox)
npm test                                          # Vitest
```

Después de compilar, recarga la extensión sin empaquetar (`dist/chrome` en `chrome://extensions` o
`edge://extensions`; `dist/firefox/manifest.json` en `about:debugging`). Antes de dar algo por
terminado: compila, `npm run lint` sin errores, `npm test` en verde y prueba en el navegador.

## Reglas obligatorias

1. **Texto para el usuario en español de Chile.**
2. **Heredar el tema de U-Cursos** (claro y oscuro): clases nativas `.box`, `.boton`, `.warn`,
   `.wrong`, `div.pill`, `div.porcentaje`, `table.form`, `a.file.csv`, `.nuevo`;
   `select.ucd-select` para selects. **Sin colores fijos**: usa `var(--body-bg, Canvas)` y
   `color-mix(in srgb, currentColor N%, transparent)`. Todo `<button>` recibe el aspecto de
   `.boton` (para botones de solo ícono usa `.ucd-icon-btn`); los `input` dentro de
   `tr.separador` reciben `min-width: 50%` (sobrescríbelo en línea si hace falta). Detalles en
   [`docs/STYLE.md`](docs/STYLE.md). Excepción: el toast de logros imita a Steam a propósito.
3. **Nunca `innerHTML` (ni `setTrustedHTML`) con datos dinámicos**: usa `UcursedntUtils.DOM.el()`
   o `textContent`. Nada de atributos `on*`.
4. **Nada remoto**: ni scripts, ni fuentes, ni íconos de CDNs.
5. **Cada función se registra en `src/js/core/catalog.js` y se activa con
   `UcursedntUtils.Settings.isEnabled('<id>')`.** Nunca leas `settings.features` a mano. Los cambios
   de configuración se aplican al recargar la página (es a propósito). Ver
   [`docs/ADDING_A_FEATURE.md`](docs/ADDING_A_FEATURE.md).
6. **El almacenamiento es compatible hacia atrás**: no renombres claves ni cambies su forma;
   migra en `background.js` y registra todo en [`docs/STORAGE.md`](docs/STORAGE.md). Caches y
   contadores en `storage.local`; `storage.sync` tiene cuotas chicas: escribe solo si cambió y usa
   `Flags.setOnce` para flags.
7. **No agregues permisos** al manifest (Chrome desactiva la extensión hasta que el usuario acepte).
8. **No cambies**: ids del catálogo (son claves de storage y de logros), textos y rarezas de los
   logros, las clases del marcado de `src/changelog.html` (las lee el onboarding), el nombre y la
   descripción de la extensión, el id de Gecko y los demás datos de la ficha de AMO, ni el
   comportamiento de los easter eggs.
9. **Easter eggs**: existen; no los documentes en detalle ni cambies cómo se disparan.
10. **No subas la versión ni publiques** salvo que te lo pidan (ver [`docs/RELEASE.md`](docs/RELEASE.md)).
    Nunca hagas push, tags ni releases por tu cuenta.

## Probar en U-Cursos: estrictamente solo lectura

Se prueba con la cuenta real del usuario. Puedes navegar y leer páginas, pero **nunca**: publicar
en foros, entregar tareas, subir archivos, enviar correos, votar o responder encuestas, reaccionar,
marcar estrellas o favoritos, cambiar preferencias de U-Cursos (tampoco el tema: para el modo
oscuro cambia el `href` de `link#css_ucampus` en el cliente) ni enviar contenido real a asistentes
de IA (el flujo de adjuntar se prueba hasta la página de permiso). Respalda y restaura el
portapapeles y el almacenamiento de la extensión si una prueba los cambia. Si el perfil tiene
también la versión de la tienda, desactívala mientras pruebas (inyecta todo dos veces).

## Commits

Conventional Commits en español: `tipo(ámbito): descripción` (`feat`, `fix`, `refactor`, `docs`,
`test`, `build`, `ci`, `chore`). Un commit por cambio lógico; el cuerpo explica el porqué y los
cambios de comportamiento visibles.
