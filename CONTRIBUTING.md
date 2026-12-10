# Cómo contribuir a U-Cursedn't

Guía para empezar a trabajar en la extensión en unos 15 minutos. Si eres un agente de IA, lee
también [`AGENTS.md`](AGENTS.md).

## 1. Requisitos

- **Python 3.12 o más nuevo**: compila la extensión (`scripts/build.py`, sin dependencias).
- **Node.js 22.12 o más nuevo** (CI usa 24): solo para el lint y los tests. La extensión no usa
  dependencias de Node en tiempo de ejecución.
- Chrome, Edge o Firefox (142 o más nuevo) para probar.

```sh
git clone https://github.com/matias-saavedra-g/ucursednt.git
cd ucursednt
npm ci
```

## 2. Compilar

```sh
python scripts/build.py
```

Genera `dist/chrome/`, `dist/firefox/` y los zips `dist/chrome_v<versión>.zip` y
`dist/firefox_v<versión>.zip` (los anteriores se mueven a `archive/`). En Windows, la salida del
script tiene emojis y la consola cp1252 los rechaza; define `PYTHONIOENCODING=utf-8` antes:

| Shell | Comando |
|---|---|
| bash / Git Bash | `PYTHONIOENCODING=utf-8 python scripts/build.py` |
| PowerShell | `$env:PYTHONIOENCODING = 'utf-8'; python scripts/build.py` |
| Nushell | `$env.PYTHONIOENCODING = "utf-8"; python scripts/build.py` |

Qué hace `build.py`:

1. Valida los JSON y busca un par de errores comunes en los `.js`.
2. Copia a `dist/<navegador>/` solo lo que está en la lista permitida (`PACKAGE_ALLOWLIST`: HTML,
   `css/`, `js/`, íconos, la mascota y los sonidos). Las imágenes del README y de las tiendas viven
   en `assets/` y no se empaquetan.
3. Escribe `manifest.json` fusionando `src/manifest.base.json` con `src/manifest.chrome.json` o
   `src/manifest.firefox.json`.
4. Crea los zips.

## 3. Cargar la extensión sin empaquetar

`build.py` borra y vuelve a crear `dist/`. El navegador recuerda la carpeta: después de cada
compilación basta con **recargar** la extensión.

- **Chrome**: `chrome://extensions` → activa *Modo de desarrollador* → *Cargar descomprimida* →
  elige `dist/chrome`. Para recargar, el botón ↻ de la tarjeta.
- **Edge**: `edge://extensions` → *Modo de desarrollador* → *Cargar desempaquetada* → `dist/chrome`.
- **Firefox**: `about:debugging#/runtime/this-firefox` → *Cargar complemento temporal…* → elige
  `dist/firefox/manifest.json` (se quita al cerrar Firefox). También sirve
  `npx web-ext run --source-dir dist/firefox`.

Si ya tienes instalada la versión de la tienda, desactívala mientras pruebas: las dos copias
inyectan su interfaz en U-Cursos y verás todo dos veces.

## 4. Lint y tests

```sh
python scripts/build.py   # web-ext lint revisa dist/firefox, así que compila antes
npm run lint              # ESLint sobre todo el repo + web-ext lint (el linter de AMO)
npm test                  # Vitest + jsdom
```

- `eslint.config.js` declara los globales del proyecto (`UcursedntUtils`, `UcursedntCatalog`…).
  Los avisos (warnings) no bloquean; los errores sí.
- Los tests (`tests/`) cargan los scripts de `src/` en una ventana jsdom con un `browser` falso
  (`tests/helpers/extension.js`). Prueban lógica pura: ajustes, flags, migraciones, ponderador,
  exportación, parser de foros, URLs y guardas del manifest y del catálogo.
- `.github/workflows/check.yml` corre compilación, lint y tests en cada pull request y en cada push
  a `main`. No usa secretos.

## 5. Probar en U-Cursos: solo lectura

Se prueba con tu propia cuenta, así que **nada de lo que hagas al probar puede cambiar algo en
U-Cursos**:

- No publiques en foros, no entregues tareas, no subas archivos, no envíes correos, no votes ni
  respondas encuestas, no reacciones ni marques estrellas o favoritos.
- No cambies preferencias de U-Cursos (tampoco el tema: para ver el modo oscuro cambia en la
  consola el `href` de `link#css_ucampus` de `focus.style` a `focus-dark.style`).
- No envíes contenido real a los asistentes de IA. El flujo de adjuntar se puede probar hasta la
  página de permiso.
- Si una prueba copia al portapapeles o escribe en el almacenamiento de la extensión, respáldalo
  antes y restáuralo después (la página `/ucursednt/` → *Datos guardados* muestra y borra claves).
- `scripts/crawl_ucursos.py` y `scripts/screenshot_ucursos.py` ya aplican estas reglas (bloquean
  peticiones que no son GET y las que llevan `csrf`, `accion`, `theme` o `logout`).

Para ver los mensajes de depuración de la extensión en una página de U-Cursos:
`localStorage.ucursedntDebug = '1'` en la consola y recarga.

## 6. Commits y pull requests

- Commits en español con [Conventional Commits](https://www.conventionalcommits.org/es/):
  `tipo(ámbito): descripción en minúscula`. Tipos usados: `feat`, `fix`, `refactor`, `docs`,
  `test`, `build`, `ci`, `chore`. Ejemplos del historial:
  `fix(notifications): insignia por sección con su propio conteo (F02)`,
  `feat(storage): cachés y contadores a storage.local, con migración`.
- El cuerpo explica el porqué y cualquier cambio de comportamiento que el usuario vaya a notar.
- Para contribuir: haz un fork, trabaja en una rama (`fix/…`, `feat/…`) y abre un pull request
  contra `main`. El check de CI tiene que pasar.
- No subas la versión en tu PR: eso es parte del lanzamiento ([`docs/RELEASE.md`](docs/RELEASE.md)).

## 7. Capturas de pantalla

- Las del README están en `assets/readme/` y se regeneran con
  `python scripts/screenshot_ucursos.py` (ver el README). Revisa `git diff --stat assets/readme`
  antes de hacer commit.
- Las de las tiendas están en `assets/store/`.
- No pongas capturas en `src/`: todo lo de `src/` que esté en la lista permitida se empaqueta.

## 8. Más documentación

| Documento | Para qué |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Cómo encajan las piezas: manifest, núcleo, funciones, background, logros. |
| [`docs/STORAGE.md`](docs/STORAGE.md) | Registro de todas las claves de almacenamiento y reglas para cambiarlas. |
| [`docs/ADDING_A_FEATURE.md`](docs/ADDING_A_FEATURE.md) | Lista de pasos y plantilla para una función nueva. |
| [`docs/STYLE.md`](docs/STYLE.md) | Estilo de código y reglas de CSS nativo de U-Cursos. |
| [`docs/RELEASE.md`](docs/RELEASE.md) | Cómo se publica una versión. |
| [`docs/STORE_PUBLISHING.md`](docs/STORE_PUBLISHING.md) | Secretos y configuración de la publicación en las tiendas. |
| [`docs/UCURSOS_ACHIEVEMENTS.md`](docs/UCURSOS_ACHIEVEMENTS.md) | Cómo se detectan los logros por acciones de U-Cursos. |
| [`docs/audit/`](docs/audit/) | Auditoría de 2026-12-10 y su plan. |
