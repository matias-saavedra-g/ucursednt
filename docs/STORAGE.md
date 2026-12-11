# Almacenamiento de U-Cursedn't

Registro de todas las claves que guarda la extensión. **Si agregas, cambias o dejas de usar una
clave, actualiza este archivo en el mismo commit.**

## Reglas

1. **Nunca renombres una clave ni cambies su forma en silencio.** Los usuarios tienen datos
   guardados con el formato anterior (y en `storage.sync` llegan desde otros equipos con versiones
   viejas). Si hace falta cambiarla, migra:
   - en `src/js/background.js`, dentro de `onInstalled` con `reason === 'update'` (corre una vez
     por actualización), y
   - de forma perezosa en el content script que la lee (ver `Storage.local.getMigrated` o las
     traducciones de claves en `renameCourses.js` y `collapsableMenus.js`), porque una página
     puede leerla antes de que termine la migración del background.
2. Los ids de `catalog.js` son claves: `settings.features.<id>` usa los ids de `FEATURES`, y los
   ids de `INTERACTIONS` son a la vez flags en `storage.sync` y ids de `unlockedAchievements`.
   `tests/manifest.test.js` falla si cambian.
3. **`storage.sync` es para intención del usuario** (configuración, logros, nombres, simulador):
   llega a todos sus equipos con la misma cuenta. Sus cuotas son chicas: **100 KB en total, 8 KB
   por clave, 512 claves, 120 escrituras por minuto y 1800 por hora**. Al pasarse, la escritura
   falla (`Storage.set` solo lo anota en la consola). Escribe solo si el valor cambió y usa
   `Flags.setOnce` para los flags.
4. **`storage.local` es para cachés y contadores** que se pueden recalcular.
5. Las claves que ya nada lee se borran en `background.js` (`DEPRECATED_KEYS`), no se reutilizan.

Acceso desde el código: `UcursedntUtils.Storage.get/set/remove/getAll/clear` (sync) y
`UcursedntUtils.Storage.local.get/getMigrated/set/remove/getAll/clear`. La página `/ucursednt/`
→ *Datos guardados* muestra ambas áreas y permite borrar claves.

## `storage.sync`

| Clave | Forma | Quién la escribe / lee | Notas |
|---|---|---|---|
| `settings` | `{ features: { [idFunción]: boolean } }` | Escribe `pages/menuGen.js`; leen todos con `Settings.isEnabled` | Si falta la clave o el id, vale `defaultEnabled` del catálogo. `/ucursednt/` la crea con los valores por defecto en la primera visita. Los cambios se aplican al recargar la página. |
| `unlockedAchievements` | `{ [idLogro]: timestamp }` | `Achievements.unlock` (en `utilities.js`) | Nunca se quitan logros, aunque se desactive la función. |
| Flags de interacción (`menuBotonFirstClick`, `showMoreFirstClick`, `resizableFirstHover`, `otherRealizationsFirstClick`, `pendingTasksFirstHover`, `achievementsBotonFirstClick`, `scheduleDateFirstHover`, `collapsableMenusFirstClick`, `taskSubmissionSoundFirstClick`, `navigationAnimationsDiscovered`, `forumDownloadFirstUse`, `systemThemeFirstUse`, `gradesWeightsFirstUse`, `gradesSimulatorFirstUse`, `gradesExportFirstUse`, `membersExportFirstUse`, `aiProviderFirstUse`, `onboardingCompleted`, `commandPaletteFirstUse`) | `true` | `Flags.setOnce` en cada función | `core/achievementToast.js` convierte cada flag nuevo en un logro permanente. Son los ids de `INTERACTIONS`. |
| `pendingNotificationsFirstHover` | `true` | `features/pendingNotifications.js` | Flag sin logro asociado; se conserva por compatibilidad. |
| `courseMappings` | `{ [rutaDelCurso]: nombreNuevo }`, ruta como `ingenieria/2026/2/ME4240/1` | `features/renameCourses.js` | Hasta 26.11.1 la clave era el nombre mostrado; esas claves se traducen a la ruta la primera vez que se ve el curso. |
| `aiProviderSettings` | `{ provider: 'claude'\|'chatgpt'\|'gemini'\|'perplexity'\|'google', instructions: string }` | `pages/menuGen.js`, `features/askAI.js`; lee `AI.getSettings` | `google` (Google en Modo IA, desde 26.12.1) solo recibe texto: no adjunta archivos, así que `AI.sendFile` usa Claude si el elegido o el predeterminado es `google`. Un valor desconocido se lee como `claude`. |
| `commandPaletteSettings` | `{ language: 'auto' \| 'es' \| 'en' }` | `pages/menuGen.js`; lee `UcursedntCommands.getSettings` (`features/commandPalette.js`) | Idioma principal de la paleta de comandos. `auto` (o si falta la clave) = el de la interfaz de U-Cursos (`<html lang>`). Se escribe solo si cambió. |
| `taskSubmissionSoundSettings` | `{ videoId: string \| null }` | `pages/menuGen.js`; lee `features/taskSubmissionSound.js` | `null` o el id antiguo por defecto (`_Z3ra0CxCE0`) = sonido incluido. |
| `systemThemeSettings` | `{ mode: 'focus' \| 'classic' \| null }` | `features/systemTheme.js` | |
| `exportDecimalSeparator` | `'.' \| ','` | `Export.setDecimal` | Separador decimal de la copia de notas e integrantes. |
| `onboarding` | `{ seenVersion, tour: 'new'\|'active'\|'done'\|'skipped', tasks: { [idPaso]: 'done'\|'skipped' }, forumUrl, collapsed }` | `features/onboarding.js`, `pages/popup.js` | |
| `gradesWeights_<rutaDelCurso>` | `{ groups: {clave: peso}, items: {clave: peso}, grades: {clave: número\|'x'}, customGroups: [{id, name}], customItems: [{id, group, name}], target? }` | `features/gradesWeights.js` | Una clave por curso; no se borran solas. Se escribe solo si cambió (con 400 ms de espera). |
| `collapsableState` | `{ [idSección]: 'collapsed' \| 'expanded' }`, ids `favoritos`, `cursos`, `comunidades`, `instituciones` | `features/collapsableMenus.js` | Se escribe solo al colapsar o expandir. Hasta 26.11.1 la clave era el texto del encabezado; se traduce al id. |
| `userId` | `string` (hash del usuario) | Legado: lo escribía `userDataCapture.js` (eliminado) | `weekCounter.js` lo lee solo como respaldo. No lo reutilices. |
| `firstVisit` | cualquiera | Legado (versiones muy antiguas) | `onboarding.js` lo lee para no mostrar la bienvenida a usuarios antiguos. |

## `storage.local`

| Clave | Forma | Quién | Notas |
|---|---|---|---|
| `ucursosActivity` | `{ lastDay, streak, modules: [], communities: [], gradesVisits: { day, course, count }, forumPosts, downloads }` | `core/ucursosActivity.js` | Contadores de los logros por acciones de U-Cursos. Migrada desde sync en 26.12.1. |
| `courseModules` | `{ [rutaDelCurso]: { modules: [slug], seen: timestamp } }`, ruta como `ingenieria/2026/2/ME4240/1`; máximo 40 cursos y 30 slugs por curso | Escribe `features/commandPalette.js` (`UcursedntCommands.rememberCourseModules`); lee `core/commands.js` | Módulos que tiene cada curso visitado (solo los slugs de `ul.modulos`), para que los atajos de la paleta a otros cursos no ofrezcan módulos que no existen. Se escribe si cambiaron los módulos o a lo más una vez al día; al escribir se borran los cursos no visitados en 400 días y, pasados 40, los más antiguos. |
| `commandPaletteRecent` | `[{ id, labels: { es, en }, href?, hint?, icon? }]`, máximo 8, el más reciente primero | `features/commandPalette.js` | Recientes de la paleta. Los enlaces se guardan completos para mostrarlos en otras páginas; las acciones (`run`), solo `id` y nombres. No se escribe si el primero no cambió. |
| `pendingTasksCount` | `number` | `features/pendingTasks.js` | Se cuenta en *Mis Tareas*. Migrada desde sync en 26.12.1. |
| `weekCache_user_<hash>_<año>_<semestre>`, `weekCache_course_<inst>_<código>_<sección>_<año>_<semestre>`, `weekCache_fallback_<año>_<semestre>` | `{ class_weeks: number[], savedAt: number }` | `features/weekCounter.js` | Semanas con clases del semestre. `background.js` borra las de más de un año. Migradas desde sync en 26.12.1. |

## `storage.session` (solo el background)

| Clave | Forma | Notas |
|---|---|---|
| `ucdPendingAttachment_<token>` | `{ provider, prompt, file: { name, type, data(base64) } }` | Archivo esperando el permiso de un asistente IA. También está en memoria; se guarda aquí si cabe (unos 10 MB) para sobrevivir a que el service worker se detenga. Se borra al leerlo. |

## `sessionStorage` de la página (por pestaña)

| Clave | Para qué |
|---|---|
| `ucursedntPendingAchievementToasts` | Toasts de logros que quedaron pendientes por una navegación (`achievementToast.js`). |
| `ucursedntActivityQueue` | Cola de eventos de `ucursosActivity.js` (clics y envíos que navegan antes de que termine la escritura). |
| `ucursedntSystemThemeAttempt` | Evita bucles de recarga en `systemTheme.js`. |
| `ucursedntSubmissionSound` | `{ ts }`: "se acaba de entregar una tarea" (`taskSubmissionSound.js`); vence al minuto. |

`localStorage.ucursedntDebug = '1'` (de la página) activa `UcursedntUtils.debug`. Es solo para
desarrollo.

## Claves eliminadas

`background.js` las borra al actualizar. No las vuelvas a usar con otro significado.

| Clave | Área | Desde | Motivo |
|---|---|---|---|
| `aiChatSettings`, `aiChatHistory` | sync | 26.10.1 | Chat con API de Gemini retirado (incluía la API key). |
| `ucursitos_*` | local | 26.10.1 | Ídem. |
| `pendingSubmissionSound` | sync/local | 26.12.1 | Pasó a `sessionStorage` con vencimiento. |
| `pendingNotificationsCount` | sync/local | 26.12.1 | La insignia se calcula en cada página desde el menú. |
| `campus`, `lastCourseInfo`, `currentAcademicInfo`, `userDataCaptured` | sync | 26.12.1 | Los escribía `userDataCapture.js` (eliminado); nadie los leía. |

## Migración de 26.12.1

Al actualizar a 26.12.1, `background.js`:

1. Copia `pendingTasksCount`, `ucursosActivity` y `weekCache_*` de sync a local (si local no tiene
   ya un valor) y los borra de sync.
2. Borra las claves eliminadas de la tabla anterior.
3. Borra las cachés del contador de semanas de más de un año.

Además, `courseMappings` y `collapsableState` traducen sus claves antiguas la primera vez que se
usan.
