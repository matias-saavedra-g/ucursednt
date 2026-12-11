<img align="left" height=64 src="src/icons/icon.png"/><h1><a href="https://github.com/matias-saavedra-g/ucursednt">U-Cursedn't</a></h1>

Extensión multiplataforma (Chromium y Firefox) que agrega funciones adicionales a la plataforma de [U-Cursos](https://www.u-cursos.cl/) y respectivos logros por hacer cada una de ellas. Desarrollado por [matias-saavedra-g](https://github.com/matias-saavedra-g/), basado en la idea de [Eric K](https://github.com/Nyveon), [PuntitOWO](https://github.com/PuntitOwO), [sebcp](https://github.com/sebcp), [vmkovacs](https://github.com/vmkovacs), y [TaconeoMental](https://github.com/TaconeoMental): [tU-Cursos](https://github.com/Nyveon/tU-Cursos).

<p align="left">
<a href="https://addons.mozilla.org/en-US/firefox/addon/u-cursedn-t/">
    <img alt="Firefox Add-Ons" src="https://blog.mozilla.org/addons/files/2015/11/get-the-addon.png" height="50">

</a>

<a href="https://chromewebstore.google.com/detail/u-cursednt/jappfnpemaaconilafnlhdkndccfkgen">
    <img height="50" alt="image" src="https://developer.chrome.com/static/docs/webstore/branding/image/YT2Grfi9vEBa2wAPzhWa.png" />
</a>
</p>
<br>


![Version](https://img.shields.io/badge/versión-26.12.2-blue) ![Manifest](https://img.shields.io/badge/manifest-v3-green) ![License](https://img.shields.io/github/license/matias-saavedra-g/ucursednt)

---

# Índice - [Funcionalidades](#funcionalidades)
- [Índice - Funcionalidades](#índice---funcionalidades)
- [Funcionalidades](#funcionalidades)
  - [🤖 Preguntar a la IA (Claude, ChatGPT, Gemini, Perplexity)](#-preguntar-a-la-ia-claude-chatgpt-gemini-perplexity)
  - [📋 Utilidades de Copia Fácil](#-utilidades-de-copia-fácil)
      - [Copia Fácil de Notas](#copia-fácil-de-notas)
      - [Copia Fácil de Miembros](#copia-fácil-de-miembros)
      - [Copia Fácil de Datos del Curso](#copia-fácil-de-datos-del-curso)
      - [📥 Descargar Foro](#-descargar-foro)
  - [✨ Mejoras de Interfaz y Experiencia de Usuario](#-mejoras-de-interfaz-y-experiencia-de-usuario)
      - [⚡ Paleta de Comandos (Ctrl+K)](#-paleta-de-comandos-ctrlk)
      - [🖌 Renombrar Cursos](#-renombrar-cursos)
      - [🔍 Filtro Rápido en Navegación (Fuzzy Search)](#-filtro-rápido-en-navegación-fuzzy-search)
      - [💥 Secciones Colapsables](#-secciones-colapsables)
      - [🔄 Autocarga de Páginas (Infinite Scroll)](#-autocarga-de-páginas-infinite-scroll)
      - [💬 Interacción con Foros](#-interacción-con-foros)
      - [📚 Material Docente con IA](#-material-docente-con-ia)
      - [🧮 Ponderador y Simulador de Notas](#-ponderador-y-simulador-de-notas)
      - [📖 Recortar Texto Largo ("Mucho Texto")](#-recortar-texto-largo-mucho-texto)
      - [📐 Redimensionar Vista Previa de PDF](#-redimensionar-vista-previa-de-pdf)
      - [🔊 Sonido de Entrega de Tareas](#-sonido-de-entrega-de-tareas)
      - [✍️ Autocompletar Tareas](#️-autocompletar-tareas)
      - [✨ Animaciones de Navegación](#-animaciones-de-navegación)
      - [🌓 Tema según el Sistema](#-tema-según-el-sistema)
      - [❤️ Crédito en el Pie de Página](#️-crédito-en-el-pie-de-página)
  - [🔔 Notificaciones y Atajos](#-notificaciones-y-atajos)
      - [Notificación de Tareas y Pendientes](#notificación-de-tareas-y-pendientes)
      - [📆 Contador de Semanas Inteligente](#-contador-de-semanas-inteligente)
      - [🔘 Otras Realizaciones del Curso](#-otras-realizaciones-del-curso)
      - [✔ Ventana Emergente de Calificaciones](#-ventana-emergente-de-calificaciones)
  - [🏆 Sistema de Logros](#-sistema-de-logros)
  - [🗺️ Recorrido Guiado y Novedades](#️-recorrido-guiado-y-novedades)
  - [⚙️ Menú de Configuración](#️-menú-de-configuración)
- [Instalación Local](#instalación-local)
  - [Chrome](#chrome)
  - [Firefox](#firefox)
  - [Opera](#opera)
  - [Microsoft Edge](#microsoft-edge)
  - [Verificar selectores de U-Cursos](#verificar-selectores-de-u-cursos)
  - [Actualizar las capturas del README](#actualizar-las-capturas-del-readme)
- [Contribuir](#contribuir)

---

# Funcionalidades

## 🤖 Preguntar a la IA (Claude, ChatGPT, Gemini, Perplexity)
<img src="src/images/ucursitos.png" width="120"/>

<img src="assets/readme/askAI.gif"/>

> 📍 **Dónde:** la mascota UCursitos, abajo a la derecha de cualquier página de U-Cursos con la sesión iniciada.

> Archivos: `askAI.js`, `utilities.js` (`UcursedntUtils.AI`)

- **UCursitos:** La mascota flotante abre un panel donde escribes tu pregunta, eliges el asistente y se abre en una pestaña nueva con el texto ya escrito, usando tu propia sesión. No se necesita API key.
- **Contexto de la página:** Opcionalmente (casilla desmarcada por defecto) incluye el texto de la página de U-Cursos que estás viendo. Al marcarla se avisa que ese texto viaja en el enlace al asistente.
- Solo aparece con la sesión iniciada.
- **Proveedores:** Claude (`claude.ai/new?q=`), ChatGPT (`chatgpt.com/?q=`), Perplexity y Google en Modo IA (`google.com/search?udm=50&q=`) reciben el texto en el enlace; Google (Modo IA) solo sirve para texto, no para adjuntar archivos del material docente. Gemini no acepta texto por enlace, así que se copia al portapapeles para pegarlo; lo mismo ocurre con textos muy largos en cualquier proveedor.
- **Configuración:** Elige el asistente por defecto y las instrucciones que se anteponen a cada envío desde el menú de configuración.

> El antiguo chat con API de Gemini, el panel lateral y el popup de IA fueron retirados en la versión 26.10.1. Al actualizar, la extensión borra la API key y el historial que tenían guardados.

---

## 📋 Utilidades de Copia Fácil

#### Copia Fácil de Notas
<img src="assets/readme/easyCopyGrades.png"/>

> 📍 **Dónde:** **Notas y Acta** de cada curso, en el recuadro sobre la tabla de notas.

> Archivo: `easyCopyGrades.js`

- **Copiar tabla** (grupo, evaluación, fecha y nota) para pegar directo en Google Sheets, Excel o LibreOffice Calc, o descargarla en **CSV**.
- Copia solo las notas en horizontal, vertical o como suma (para calculadoras como Wolfram Alpha).
- Selector de decimales (punto o coma) para planillas en inglés o en español. Los botones viven en la barra del ponderador de notas.

#### Copia Fácil de Miembros
<img src="assets/readme/easyCopyMembers.png"/>

> 📍 **Dónde:** **Integrantes** de cada curso: la barra sobre la tabla y los íconos ↔ ↕ en cada cargo.

> Archivo: `easyCopyMembers.js`

- Barra sobre la tabla para **copiar la tabla** (cargo, número y nombre) para una planilla, descargarla en **CSV** o copiar solo los nombres.
- En cada cargo (Profesor, Auxiliar, Alumno…) hay enlaces para copiar esos nombres en horizontal o vertical.

#### Copia Fácil de Datos del Curso
<img src="assets/readme/easyCopyCourseDetails.png"/>

> 📍 **Dónde:** el encabezado de cualquier página de un curso, junto al nombre y al código.

> Archivo: `easyCopyCourseDetails.js`

- Añade un botón de copiado rápido junto al nombre y código del curso para pegarlos fácilmente donde necesites.

#### 📥 Descargar Foro
<img src="assets/readme/forumDownload.png"/>

> 📍 **Dónde:** el enlace **Descargar Foro** sobre la lista de hilos, en el foro de un curso, una comunidad o la facultad.

> Archivo: `forumDownload.js`

- Descarga los hilos del foro por rango de páginas, en **TXT**, **JSON** o **CSV**, con una barra de progreso y la opción de cancelar.

---

## ✨ Mejoras de Interfaz y Experiencia de Usuario

#### ⚡ Paleta de Comandos (Ctrl+K)
<img src="assets/readme/commandPalette.gif"/>

> 📍 **Dónde:** en cualquier página de U-Cursos: pulsa **Ctrl+K** (⌘K en Mac) o el botón del rayo junto al buscador.

> Archivos: `commandPalette.js`, `commands.js`, `textMatch.js`

- **Abre cualquier cosa desde el teclado:** Pulsa Ctrl+K (⌘K en Mac) o el botón del rayo junto al buscador de U-Cursos y escribe. Encuentra los módulos y pestañas de la página actual, tus cursos, favoritos, comunidades e instituciones del menú lateral, y atajos a los módulos de tus cursos ("notas máquinas" desde cualquier página).
- **Funciones de la extensión:** Copiar notas o integrantes para una planilla, descargar CSV, ponderar notas y "¿cuánto necesito para aprobar?", descargar el foro, copiar un hilo o enviarlo a la IA, preguntarle a UCursitos, copiar el nombre o el código del curso, renombrarlo, cambiar el tema, otras realizaciones, tareas pendientes, el recorrido guiado y las novedades. Cada función aparece solo si está activa y aplica a la página.
- **Configuración y logros:** "ponderador" o "weights" llevan directo a la opción de esa función en la configuración, y el nombre de un logro lleva a su medalla en la página de logros.
- **Bilingüe:** Busca siempre en español y en inglés, con o sin tildes ("notas" y "grades" llevan al mismo lugar). El idioma principal, que decide qué nombres se muestran, sigue al de U-Cursos o se elige en la configuración.
- **Atajos que no fallan:** Al visitar un curso se recuerda qué módulos tiene, así los atajos a ese curso solo ofrecen módulos que existen. Para un curso que aún no visitas, solo los que tiene casi todo curso.
- **Teclado y estilo nativo:** ↑/↓ para moverte, Enter para abrir, Ctrl+Enter en otra pestaña, Esc para cerrar. Recuerda lo último que abriste y sigue el tema de U-Cursos, claro u oscuro.

#### 🖌 Renombrar Cursos
<img src="assets/readme/renameCourses.gif"/>

> 📍 **Dónde:** el botón **Renombrar** bajo el nombre del curso, en cualquier página del curso.

> Archivo: `renameCourses.js`

- ¿Nombres de cursos muy largos o poco descriptivos? Ahora puedes renombrarlos para una mejor organización. La extensión recordará tus nombres personalizados.
- El botón "Renombrar" aparece en las páginas de cada curso; el nombre nuevo se ve en el encabezado, el título de la pestaña y el menú lateral, y "Restaurar nombre" vuelve al original.

#### 🔍 Filtro Rápido en Navegación (Fuzzy Search)
<img src="assets/readme/fuzzySearch.gif"/>

> 📍 **Dónde:** el campo **Filtrar…** sobre el título de cada módulo, en las páginas de cursos, comunidades y las tuyas.

> Archivos: `fuzzySearchHelper.js`, `fuzzySearch.js`

- **Búsqueda Difusa:** Se añade un campo "Filtrar…" con el estilo nativo de U-Cursos al inicio de la navegación de cada curso y de tus páginas de usuario. Filtra al instante la barra de módulos (por nombre, iniciales como "mdo" → Material Docente, o el nombre en español o inglés) y los listados de la página: hilos del foro, archivos del material, integrantes, notas, cursos y estrellas. No importan las tildes ni las mayúsculas ("dias" encuentra "días"); en los listados cada palabra que escribes debe ser el comienzo de una palabra del elemento, y el título de cada grupo de una tabla cuenta para sus filas ("aux 2" encuentra "Auxiliar 2" dentro de "Auxiliares"). Lo que se carga después (páginas siguientes, respuestas) también se filtra, y `Esc` borra el filtro.

#### 💥 Secciones Colapsables
<img src="assets/readme/collapsableMenus.gif"/>

> 📍 **Dónde:** el menú lateral (se abre al pasar el cursor por el borde izquierdo): el botón − / + junto al título de cada sección.

> Archivo: `collapsableMenus.js`

- Organiza tu página de inicio colapsando las secciones que no necesitas ver. La extensión guarda el estado (abierto/cerrado) de cada sección.
- Las secciones que crecen después de cargar (por ejemplo, con insignias) ya no quedan recortadas.

#### 🔄 Autocarga de Páginas (Infinite Scroll)
<img src="assets/readme/autoPreload.gif"/>

> 📍 **Dónde:** al llegar al final de un foro o del historial de un curso: la paginación se atenúa mientras carga y los hilos de la página siguiente aparecen debajo.

> Archivo: `autoPreload.js`

- **Infinite Scroll:** Detecta mediante un `IntersectionObserver` cuándo te aproximas al final del historial de un curso o un foro. Carga de manera asíncrona (1 por 1) las siguientes páginas, previniendo duplicaciones o sobrecargas y respetando la codificación nativa (UTF-8/ISO-8859-1) para tildes y eñes. Los nuevos elementos se incorporan en tiempo real al Filtro Rápido.

#### 💬 Interacción con Foros
<img src="assets/readme/forumInteraction.png"/>

> 📍 **Dónde:** el menú **Funciones IA** junto a "Responder" en cada post del foro (abre un hilo para verlo).

> Archivo: `forumInteraction.js`

- **Funciones IA:** Un menú desplegable nativo junto a "Reply" y "Permalink" permite copiar un post o el hilo completo, o enviarlo a Claude, ChatGPT, Gemini, Perplexity o Google (Modo IA) para resumirlo o analizarlo.

#### 📚 Material Docente con IA
<img src="assets/readme/materialAI.png"/>

> 📍 **Dónde:** el menú **Funciones IA** bajo cada archivo de **Material Docente** y **Material Alumnos**.

> Archivo: `materialAI.js`

- Envía un archivo del material, ya adjunto, a Claude, ChatGPT, Gemini o Perplexity, sin pasar por la carpeta de descargas. Antes de enviar, la extensión pide permiso para el sitio del asistente.

#### 🧮 Ponderador y Simulador de Notas
<img src="assets/readme/gradesWeights.gif"/>

> 📍 **Dónde:** **Notas y Acta** de cada curso: las columnas **Simular** y **Peso**, y el recuadro con la nota final sobre la tabla.

> Archivos: `gradesWeights.js`, `gradesMath.js`

- Agrega una columna **Peso** a la tabla de notas y un campo **Peso del grupo** en cada grupo de evaluaciones (Casos prácticos, Tareas, Test...).
- Muestra arriba de la tabla tu **nota final ponderada**, calculada como $\sum_j W_j \sum_i w_{ij}\, g_i$, donde $W_j$ es el peso del grupo $j$ y $w_{ij}$ el peso de la evaluación $i$ dentro de ese grupo.
- Los campos vacíos se reparten en partes iguales el porcentaje que queda libre, así que funciona sin configurar nada. El grupo "Notas para el Acta" parte en 0% para no contar dos veces la nota oficial.
- Si aún faltan notas, indica qué porcentaje del peso llevas evaluado y tu promedio sobre lo evaluado. Avisa cuando los pesos no suman 100%.
- **Simulador:** en la columna **Simular** puedes reemplazar cualquier nota por una inventada o por $x$. Con **+ Evaluación** agregas evaluaciones ficticias a un grupo (los controles que faltan) y con **Agregar sección** creas grupos nuevos, como el Examen.
- Todas las $x$ son la misma nota, y las evaluaciones sin nota también cuentan como $x$. Como la nota final es $K + C\,x$, calcula la nota mínima que necesitas en $x$ para aprobar (4,0 por defecto, editable). Ejemplo: un control justificado que se reemplaza por el examen → marca ese control con $x$ y agrega la sección Examen.
- Los pesos y la simulación se guardan por curso.

#### 📖 Recortar Texto Largo ("Mucho Texto")
<img src="assets/readme/muchoTexto.gif"/>

> 📍 **Dónde:** los posts largos de cualquier foro: haz clic en **Es Mucho Texto** para leerlo completo.

> Archivo: `muchoTexto.js`

- Oculta automáticamente los posts de foros que son muy largos detrás de un botón "Mucho Texto", manteniendo la interfaz más limpia y legible.

#### 📐 Redimensionar Vista Previa de PDF
<img src="assets/readme/resizePreviewPDF.gif"/>

> 📍 **Dónde:** la vista previa de un PDF en **Material Docente**: arrastra la esquina inferior derecha del visor.

> Archivo: `resizePreviewPDF.js`

- Permite ajustar verticalmente el tamaño del visor de PDF, ideal para aprovechar mejor el espacio en pantallas verticales.

#### 🔊 Sonido de Entrega de Tareas
<img src="assets/readme/taskSubmissionSound.png"/>

> 📍 **Dónde:** suena al volver a la lista de tareas tras entregar una. En la configuración (`/ucursednt/`) puedes probar el sonido o elegir un video de YouTube.

> Archivo: `taskSubmissionSound.js`

- Suena una breve confirmación al entregar una tarea (en la página a la que U-Cursos te lleva después de entregar).
- Usa un sonido incluido en la extensión; desde la configuración puedes elegir en su lugar el audio de un video de YouTube.
- Si el navegador bloquea el audio, se muestra un aviso en su lugar. Si la entrega falla, no suena.

#### ✍️ Autocompletar Tareas
<img src="assets/readme/tareaPrefill.png"/>

> 📍 **Dónde:** el formulario de entrega en el detalle de una tarea abierta. Viene desactivada: actívala en la configuración (`/ucursednt/`).

> Archivo: `tareaPrefill.js`

- Rellena automáticamente el tiempo invertido y un comentario base al abrir el formulario de entrega de una tarea.
  - Se usa " $(\Delta \text{Días}) \cdot (60 \, \text{min/día}) \cdot [\text{random}(0.8, 1.2)]$ " para el tiempo invertido.
  - Se usa el formato "Se hace entrega de <título de la tarea>".
- Solo actúa en la vista de detalle de tareas y respeta lo que el usuario ya haya escrito.
- **Desactivada por defecto** (completa datos que se envían a la universidad); se activa desde el menú de configuración de la extensión.

#### ✨ Animaciones de Navegación
<img src="assets/readme/navigationAnimations.gif"/>

> 📍 **Dónde:** la barra de módulos de cada curso y el menú lateral: pasa el cursor por encima.

> Archivo: `navigationAnimations.js`

- Añade un efecto de magnificación al estilo del Dock de macOS a la barra de módulos y al menú lateral: los ítems se escalan suavemente al pasar el cursor. Se omite si tu sistema pide reducir el movimiento.

#### 🌓 Tema según el Sistema
<img src="assets/readme/systemTheme.png"/>

> 📍 **Dónde:** el selector **Tema** en el pie de cada página de U-Cursos.

> Archivo: `systemTheme.js`

- Reemplaza la lista de temas del pie de página de U-Cursos por un menú desplegable que agrega **Focus (Sistema)** y **Clásico (Sistema)** a los cuatro temas nativos.
- Detecta la preferencia de tu sistema operativo (`prefers-color-scheme`) y aplica automáticamente la variante clara u oscura del tema elegido (`focus` / `focus-dark` o `classic` / `classic-dark`).
- Reacciona en vivo: si tu sistema cambia de claro a oscuro (o viceversa), el tema de U-Cursos se actualiza solo.
- Elegir manualmente cualquier tema nativo (Focus, Focus Oscuro, Claro, Oscuro) desactiva el modo automático.
- Se puede activar o desactivar desde el menú de configuración de la extensión.

#### ❤️ Crédito en el Pie de Página
<img src="assets/readme/footerCredit.png"/>

> 📍 **Dónde:** al final de cada página de U-Cursos, bajo los enlaces del pie.

> Archivo: `footerCredit.js`

- Agrega el crédito del desarrollador al pie de página. Se puede desactivar desde la configuración.

---

## 🔔 Notificaciones y Atajos

#### Notificación de Tareas y Pendientes
<img src="assets/readme/pendingTasks.png"/> <img src="assets/readme/pendingNotifications.png"/>

> 📍 **Dónde:** el módulo **Mis Tareas** y los títulos de las secciones del menú lateral (Favoritos, Cursos, Comunidades, Instituciones).

> Archivos: `pendingTasks.js`, `pendingNotifications.js`

- Muestra una insignia con el número de tareas pendientes en el módulo "Mis Tareas", y en cada sección del menú lateral (Favoritos, Cursos, Comunidades, Instituciones) la suma de sus novedades sin leer.

#### 📆 Contador de Semanas Inteligente
<img src="assets/readme/weekCounter.png"/>

> 📍 **Dónde:** **Horario** (el tuyo o el de un curso), bajo la semana que estás viendo. "Contar semanas" vuelve a calcularla.

> Archivo: `weekCounter.js`

- **Precisión Multi-vista:** Muestra el número de la semana lectiva actual en las 4 pestañas de horario (Agenda, Día, Semana y Mes) extrayendo la fecha de manera segura. Resuelve errores para usuarios con días libres o clases en fines de semana mediante un escaneo exhaustivo de la cuadrícula, y persiste localmente la información por semestre para cargas instantáneas.

#### 🔘 Otras Realizaciones del Curso
<img src="assets/readme/otrasRealizaciones.png"/>

> 📍 **Dónde:** el último ítem de la barra de módulos de cada curso.

> Archivo: `otrasRealizaciones.js`

- Agrega un atajo en el menú de cada curso para acceder rápidamente a la página de "Otras Realizaciones".

#### ✔ Ventana Emergente de Calificaciones
<img src="assets/readme/popupGrading.png"/>

> 📍 **Dónde:** **Notas y Acta**, en los enlaces al historial de cada evaluación (visibles para quienes editan calificaciones). Se activa o desactiva en la configuración.

> Archivo: `popupGrading.js`

- Abre el historial de calificaciones en una ventana emergente en lugar de redirigirte a otra página.

---

## 🏆 Sistema de Logros
<img src="assets/readme/achievementsGen.png"/>

<img src="assets/readme/achievementToast.gif"/>

> 📍 **Dónde:** el módulo **Logros** en tus páginas de usuario (`/logros/`), y el aviso abajo a la derecha al desbloquear uno.

> Archivos: `achievementsGen.js`, `moduleButtons.js`, `achievementToast.js`, `ucursosActivity.js`, `catalog.js`, `extensionPages.js`

- **Gamificación:** 77 logros en tres familias: 19 por activar funciones de la extensión, 19 por interactuar con ellas y 39 por hacer lo de siempre en U-Cursos.
- **Logros de U-Cursos:** `ucursosActivity.js` detecta acciones típicas de un estudiante de la U. de Chile, agrupadas en cuatro categorías:
  - **Foros:** entrar al foro de un curso o de la facultad, publicar tu primer mensaje (y 10 más), abrir un hilo con 10 o más respuestas, leer un hilo de compraventa ("Vendo mi TI-Nspire") o uno preguntando por las notas.
  - **Ramos, notas y tareas:** revisar las notas 5 veces el mismo día ("F5 a las Notas"), entregar una tarea (o entregarla entre las 23:00 y las 23:59), abrir Mis Tareas sin pendientes, descargar 10 archivos de material, responder una encuesta, revisar asistencias, historial o Clase Virtual.
  - **Comunidad y perfil:** marcar estrellas, reaccionar, agregar Favoritos o una página de inicio, votar, subir un afiche, enviar un correo, visitar 3 comunidades o el perfil de otra persona.
  - **Hábitos y exploración:** temas oscuros, U-Cursos en inglés, el buscador, cursos de hace 5 años o más, la página 50 de un listado, 12 módulos distintos, trasnoches, fines de semana, Fiestas Patrias y rachas de 7 y 30 días.
- **Privacidad:** Todo se calcula en tu navegador con contadores guardados en el almacenamiento de la extensión (`ucursosActivity`); no se envía nada a ningún servidor.
- **Página de Logros:** Accede a una página dedicada desde el menú principal para ver tu progreso, el total de logros y los que te faltan por descubrir, como medallas por rareza (común, raro, épico, legendario).
- **Logros permanentes:** Cada logro se guarda con su fecha de desbloqueo y se mantiene aunque después desactives la función que lo otorgó.
- **Notificaciones:** Al desbloquear un logro aparece un aviso en la esquina inferior derecha, al estilo de Steam, con la medalla y su rareza.
- **Estilo nativo:** La página usa los componentes de U-Cursos y sigue el tema activo, claro u oscuro.

---

## 🗺️ Recorrido Guiado y Novedades
<img src="assets/readme/onboarding.gif"/>

<img src="assets/readme/whatsNew.png" width="480"/>

> 📍 **Dónde:** el panel **Recorrido** arriba a la derecha (se repite desde la configuración o el popup) y el diálogo de novedades al actualizar.

> Archivo: `onboarding.js`

- **Bienvenida:** Al instalar la extensión, U-Cursos muestra un diálogo con lo que hace la extensión, todas sus funciones y las novedades de la versión.
- **Recorrido guiado:** Un panel flotante propone pasos cortos, casi todos en el foro de uno de tus cursos (copiar un post con Funciones IA, expandir un post largo, abrir Descargar Foro, preguntarle a UCursitos, abrir la paleta de comandos y revisar la configuración). Cada paso se marca solo al hacerlo y resalta el elemento en la página. Se puede saltar un paso o salir en cualquier momento, y repetir desde la configuración o el popup.
- **Novedades al actualizar:** Si ya viste la bienvenida, cada actualización muestra los cambios desde la última versión que viste, leídos desde `changelog.html`. Se desactiva con la opción "Novedades al actualizar".
- **Estilo nativo:** Usa los componentes de U-Cursos (`.boton`, `div.info`, `div.pill`, `div.porcentaje`) y sigue el tema activo.

---

## ⚙️ Menú de Configuración
<img src="assets/readme/menuGen.gif"/>

> 📍 **Dónde:** el módulo **U-Cursedn't** en tus páginas de usuario (`/ucursednt/`), o el popup de la extensión.

> Archivos: `menuGen.js`, `moduleButtons.js`, `extensionPages.js`

- **Control Total:** Activa o desactiva cualquier funcionalidad de la extensión desde un menú agrupado por categoría, con filtro de búsqueda y el estilo nativo de U-Cursos (sigue el tema claro u oscuro).
- **Gestión de Datos:** Visualiza y gestiona los datos que la extensión guarda en tu navegador.

---

# Instalación Local

## Chrome

> Tutorial en [video](https://www.youtube.com/watch?v=oswjtLwCUqg) (24s).

1. Clonar el repositorio desde GitHub.
2. Ejecutar el script de compilación (en Windows, antes `$env:PYTHONIOENCODING = 'utf-8'` en PowerShell; ver [CONTRIBUTING.md](CONTRIBUTING.md)):
   ```bash
   python scripts/build.py
   ```
3. Abrir Chrome y navegar a `chrome://extensions/`.
4. Habilitar el modo desarrollador (Developer Mode) en la esquina superior derecha de la página.
5. Click en "Load unpacked" (Cargar extensión sin empaquetar), luego seleccionar la carpeta generada **`dist/chrome/`**.

## Firefox

1. Clonar el repositorio desde GitHub.
2. Ejecutar el script de compilación:
   ```bash
   python scripts/build.py
   ```
3. Abrir Firefox y navegar a `about:debugging#/runtime/this-firefox`.
4. Click en "Load Temporary Add-on..." (Cargar complemento temporal).
5. Seleccionar el archivo **`dist/firefox/manifest.json`** (el complemento temporal se quita al cerrar Firefox).

## Opera

1. Realizar los pasos de compilación con `python scripts/build.py`.
2. Abrir Opera y visitar `opera://extensions/`.
3. Activar Modo Desarrollador y cargar la carpeta descomprimida **`dist/chrome/`**.

## Microsoft Edge

1. Realizar los pasos de compilación con `python scripts/build.py`.
2. Abrir Microsoft Edge y navegar a `edge://extensions/`.
3. Activar Modo Desarrollador y cargar la carpeta descomprimida **`dist/chrome/`**.

---

## Verificar selectores de U-Cursos

`scripts/crawl_ucursos.py` recorre tus cursos, comunidades y módulos con tu sesión y genera un reporte con los formularios y selectores que usa `ucursosActivity.js`. Solo hace peticiones GET y nunca sigue enlaces con `csrf`, `accion`, `subaccion` o `logout`, así que no publica, no vota ni cierra tu sesión.

```bash
pip install requests beautifulsoup4
python scripts/crawl_ucursos.py                                          # cookies del perfil de Zen Browser
python scripts/crawl_ucursos.py --cookies scripts/logs/ucursos_cookies.json  # export JSON de cookies
```

El HTML de cada página y `report.md` quedan en `scripts/logs/ucursos_crawl_<fecha>/`. Guarda el archivo de cookies dentro de `scripts/logs/`, que está ignorado por git: esas cookies dan acceso a tu cuenta.

## Actualizar las capturas del README

`scripts/screenshot_ucursos.py` abre U-Cursos en Chromium con la extensión de `dist/chrome` cargada y tu sesión, saca una captura de cada página que recorre y regenera las imágenes de `assets/readme/`. Usa las mismas reglas de solo lectura que `crawl_ucursos.py` y además bloquea en el navegador cualquier petición con `csrf`, `accion`, `theme` o `logout`, incluidas las de la extensión.

```bash
pip install playwright beautifulsoup4 requests
python -m playwright install chromium
python scripts/build.py
python scripts/screenshot_ucursos.py                          # crawl + imágenes del README
python scripts/screenshot_ucursos.py --only readme            # solo las páginas guardadas, sin crawl
python scripts/screenshot_ucursos.py --only readme --images forumInteraction --url forumInteraction=https://www.u-cursos.cl/...
```

- La URL de donde salió cada imagen queda en `scripts/logs/readme_sources.json` (ignorado por git, porque incluye tu id de usuario). `--only readme` abre solo esas páginas y las fijas (`/logros/`, `/ucursednt/`, la portada), con el recorte y el difuminado de cada imagen. `--url NOMBRE=URL` fija a mano la página de una imagen.

- Las capturas usan el tema Focus claro solo en ese navegador (`--theme focus-dark`, `classic`, `classic-dark` o `cuenta`); tu preferencia en U-Cursos no cambia.
- Difumina tu nombre y los nombres y fotos de otras personas (`--no-blur` lo desactiva), oculta los avisos de logros y reemplaza tus notas por notas inventadas antes de que la extensión las lea, así el ponderador también calcula sobre valores falsos (`--real-grades` lo desactiva).
- Si una imagen no se puede generar (por ejemplo, no tienes tareas pendientes para `pendingTasks.png`), se conserva la anterior y el motivo queda en `scripts/logs/ucursos_screens_<fecha>/report.md`.
- El script solo regenera las capturas estáticas de páginas (notas, integrantes, encabezado del curso, Funciones IA del foro, horario, menú de módulos, insignias, logros). Los GIF y las capturas que necesitan abrir un menú o un diálogo (`forumDownload`, `materialAI`, `systemTheme`, `footerCredit`, `whatsNew`, `tareaPrefill`, `popupGrading`, `taskSubmissionSound`) se graban a mano en un navegador con la extensión, con las mismas reglas: solo lectura, nombres y fotos de otras personas difuminados. Revisa los cambios con `git diff --stat assets/readme` antes de hacer commit.

---

> **Nota sobre el versionado:** U-Cursedn't usa un esquema de versión basado en fecha: **`AA.MM.V`**, donde `AA` es el año (dos dígitos), `MM` el mes, y `V` el número de versión dentro del mes Por ejemplo, `26.6.1` corresponde a la primera versión de junio de 2026.

> **Integración Continua y Validación:** Cada pull request y cada push a `main` compilan la extensión y corren ESLint, `web-ext lint` (el mismo linter de addons.mozilla.org) y los tests con Vitest. Al publicar una versión, el mismo paquete del release de GitHub se envía a Chrome Web Store y a Firefox Add-ons ([docs/RELEASE.md](docs/RELEASE.md)).

## Contribuir

¿Quieres agregar una función o arreglar algo? Lee [CONTRIBUTING.md](CONTRIBUTING.md): cómo compilar, cargar la extensión, correr el lint y los tests, y las reglas para probar en U-Cursos sin modificar nada. La arquitectura y el registro de claves de almacenamiento están en [`docs/`](docs/ARCHITECTURE.md).
