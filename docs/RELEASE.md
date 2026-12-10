# Publicar una versión

## Esquema de versiones

`AA.MM.V`: año en dos dígitos, mes y número de versión dentro del mes. Ejemplos: `26.11.1`
(primera de noviembre de 2026), `26.12.1`, `26.12.2` (segunda de diciembre). Chrome y Firefox
comparan número a número, así que `26.9.1` < `26.10.1`.

## Dónde vive la versión

| Lugar | Qué cambiar |
|---|---|
| `src/manifest.base.json` → `version` | **La fuente de verdad.** `build.py`, `release.yml` y `publish.yml` la leen de aquí. |
| `src/changelog.html` | Una sección nueva arriba: `<span class="version-number">Versión AA.MM.V</span>`. Un test lo exige. |
| `README.md` | La insignia de versión de la primera línea. |

Los manifests por navegador (`manifest.chrome.json`, `manifest.firefox.json`) no llevan versión.

## Pasos

1. Todo lo que va en la versión está en `main` y el check de CI está verde.
2. Agrega la entrada en `src/changelog.html`, arriba de la anterior, copiando el marcado de una
   existente. **No cambies las clases**: `onboarding.js` las lee para mostrar las novedades
   (`.changelog-section`, `.version-number`, `.version-date`, `.version-description`,
   `.change-category`, `.category-title`, `.category-icon`, `.change-text`). Categorías usadas:
   `icon-added` (+), `icon-improved` (↑), `icon-fixed` (✓), `icon-technical` ({}); viñetas
   `bullet-added`, `bullet-improved`, `bullet-fixed`, `bullet-removed`, `bullet-technical`;
   insignias `badge-feature`, `badge-hotfix`, `badge-major`.
3. Sube la versión en `src/manifest.base.json` y en la insignia del README (al final, en su propio
   commit: `chore(release): versión AA.MM.V`).
4. Verifica en local:
   ```sh
   python scripts/build.py
   npm run lint
   npm test
   ```
   y carga `dist/chrome` y `dist/firefox` una última vez.
5. Haz push a `main`.

## Qué hacen los workflows

1. **`release.yml`** (se dispara porque cambió `src/manifest.base.json`):
   - lee la versión; si ya existe el release `v<versión>`, no hace nada;
   - compila con `build.py`, corre `npm run lint` y `npm test` (si fallan, no hay release);
   - crea el release `v<versión>` en GitHub con `chrome_v<versión>.zip` y `firefox_v<versión>.zip`
     y notas generadas;
   - llama a `publish.yml`.
2. **`publish.yml`**: descarga **esos mismos zips** del release, corre `web-ext lint` sobre el de
   Firefox y los envía a revisión en Chrome Web Store y en addons.mozilla.org. Los secretos y la
   configuración están en [`STORE_PUBLISHING.md`](STORE_PUBLISHING.md); si faltan los de una
   tienda, ese paso se salta con un aviso.
3. Las tiendas revisan la versión (de horas a días). Chrome actualiza a los usuarios solo; Firefox
   también, una vez aprobada.

`check.yml` corre en cada pull request y push: compilación, lint y tests, sin secretos.

## Si algo sale mal

- **El workflow falló antes de crear el release**: arregla en `main` y vuelve a hacer push (o
  ejecuta *Build & Release* a mano desde Actions).
- **El release existe pero sus zips están mal**: ejecuta *Build & Release* a mano con
  `overwrite` marcado para reemplazar los archivos, y luego *Publish to stores*.
- **Una tienda rechazó la versión**: corrige, sube a `AA.MM.V+1` y publica de nuevo. Las tiendas no
  aceptan dos veces el mismo número de versión.
- **Hay que volver atrás**: no se puede bajar el número. Publica una versión nueva (más alta) con
  el código anterior (`git revert` de los commits problemáticos). Mientras tanto, Chrome Web Store
  permite retirar la publicación desde el panel y AMO deshabilitar la versión.

## Cambios que necesitan cuidado extra

- **Permisos**: agregar uno nuevo desactiva la extensión en Chrome hasta que cada usuario acepte el
  aviso. Evítalo; quitar permisos no pide nada.
- **Almacenamiento**: si cambiaste claves, la migración tiene que estar en `background.js`
  (`onInstalled` con `reason === 'update'`) y en [`STORAGE.md`](STORAGE.md).
- **Ficha de las tiendas**: el nombre, la descripción del manifest, el id de Gecko
  (`ucursednt@matias-saavedra-g`), `strict_min_version` y `data_collection_permissions` están
  enlazados a las fichas publicadas; no los cambies sin revisar las tiendas.
