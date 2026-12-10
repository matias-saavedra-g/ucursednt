# Estilo de código

## JavaScript

- Un archivo por función, envuelto en una IIFE con `'use strict'`. Nada a nivel superior: los
  content scripts clásicos comparten el ámbito global entre sí y una constante repetida rompe el
  archivo entero.
- Guarda contra una segunda carga: `if (window.miFuncionLoaded) return; window.miFuncionLoaded = true;`.
- Primero lo barato (¿aplica a esta URL?), después `await UcursedntUtils.Settings.isEnabled('<id>')`.
  Nunca leas `settings.features` a mano.
- Reutiliza `UcursedntUtils` (`Storage`, `Flags`, `Ucursos`, `DOM`, `UI`, `Export`) en vez de
  copiar helpers. Si algo se repite en dos funciones, va a `core/utilities.js`.
- Nada de `console.log` en el flujo normal: usa `UcursedntUtils.debug(...)` (se ve con
  `localStorage.ucursedntDebug = '1'`). `console.warn`/`console.error` solo para fallas reales.
- Sin `alert()`, `confirm()` ni `prompt()` nuevos: usa `UcursedntUtils.UI.toast` o un editor en
  línea.
- Comentarios en español, explicando el porqué. Los comentarios en inglés que ya existen se
  pueden quedar.
- ESLint (`npm run lint`) no debe dar errores.

## HTML dinámico

- **Nunca** pongas datos de la página, del usuario o de la red en `innerHTML`,
  `insertAdjacentHTML` ni `setTrustedHTML`. Construye los nodos con `UcursedntUtils.DOM.el()` o
  usa `textContent`.
- `setTrustedHTML`/`appendTrustedHTML` son solo para HTML constante o con valores pasados por
  `UcursedntUtils.DOM.escapeHTML`.
- Sin atributos `on*` en el HTML: `addEventListener`.
- Nada remoto: ni scripts, ni fuentes, ni íconos de CDNs. Los íconos propios son SVG en línea
  (`UcursedntCatalog.icon()`); en las páginas de U-Cursos se puede usar el Font Awesome 6 que ya
  trae el sitio (`fa-regular fa-…`).

## CSS: heredar el tema de U-Cursos

La interfaz que se inyecta en U-Cursos tiene que seguir el tema activo (claro, oscuro, Focus o
Clásico; "Tema según el sistema" lo cambia solo de noche).

- Usa las clases nativas: `.box` (panel), `.boton` (botón), `.warn` y `.wrong` (avisos),
  `div.pill`, `div.porcentaje`, `table.form`, `a.file.csv` (ícono de archivo) y `.nuevo`
  (contador rojo). Para selects compactos, `select.ucd-select` (`UI.ensureSelectStyles`).
- **Sin colores fijos** (`#fff`, `red`…). Si necesitas un color propio:
  `var(--body-bg, Canvas)` para fondos y `color-mix(in srgb, currentColor N%, transparent)` para
  líneas, tintes y texto atenuado.
- Peculiaridades de U-Cursos:
  - Todo `<button>` recibe el aspecto azul de `.boton`. Para un botón de solo ícono usa la clase
    `.ucd-icon-btn` (`UI.ensureIconButtonStyles()`), que lo quita y hereda el color del texto.
  - Los `input` dentro de `tr.separador` reciben `min-width: 50%`; si necesitas otro ancho,
    sobrescríbelo en línea (`style.minWidth = '0'`).
  - `table caption` contiene los enlaces nativos a Excel/ODS.
- Inyecta los estilos con `UcursedntUtils.UI.injectStyles(id, css)` (una sola vez por id) y define
  solo layout y espaciado.
- Excepción intencional: el toast de logros imita a Steam y tiene colores propios.
- Respeta `prefers-reduced-motion` en animaciones nuevas.

## Nombres

- Prefijo `ucd-` para clases, ids y estilos nuevos (`ucd-toolbar`, `#ucd-page`).
- Hay prefijos heredados (`fdt-`, `ucursednt-`, `matias-credit`, `easter-egg-`, `mucho-texto-`,
  `collapsable-`, `show-more-`). No los renombres sin motivo: los usan las capturas del README y
  los tests en vivo.
- Ids de funciones y claves de almacenamiento: camelCase y estables (ver [`STORAGE.md`](STORAGE.md)).

## Textos

- Todo lo que ve el usuario, en español de Chile, claro y breve.
- Nombres de la interfaz como los muestra U-Cursos ("Material docente", "Mis Tareas").
