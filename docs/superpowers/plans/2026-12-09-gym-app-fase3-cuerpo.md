# App de gimnasio — Fase 3: cuerpo (peso, medidas y fotos) — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sustituir el aviso "Muy pronto" de la pestaña Cuerpo por el registro rápido del peso (con gráfica, media móvil de 7 días y cambio frente a hace 30 días), el formulario de medidas y % de grasa por fecha con una gráfica por medida, y las fotos de progreso (cámara o galería, comprimidas, en una cuadrícula por fecha y con un comparador antes/después).

**Architecture:** Igual que las fases 1 y 2. Todo lo que se calcula (días en hora local, media móvil, cambio en 30 días, series de medidas, tamaño de las fotos, agrupación por día, pareja por defecto del comparador) son funciones puras en `src/domain/body.ts` y `src/domain/photos.ts`. Las lecturas y escrituras viven en un repositorio nuevo, `src/db/body.ts`, y las pantallas leen con `useLiveQuery`. Lo único que toca APIs de imagen del navegador (`createImageBitmap`, `<img>`, `<canvas>`) está aislado en `src/features/body/imageCanvas.ts`: los tests lo sustituyen con `vi.mock` y la prueba E2E lo ejercita en Chromium. Las gráficas reutilizan `TrendChart` (ampliado con una segunda línea opcional para la media) a través de `LazyTrendChart`, que lo carga con `React.lazy` para que Recharts no entre en el bundle principal.

**Tech Stack:** lo de las fases 1 y 2, sin dependencias nuevas: React 19, React Router 7 (modo hash), Dexie 4 + dexie-react-hooks 4, Vite 8, TypeScript 7, `vite-plugin-pwa` 2, Recharts 3 (verificado con la 3.11.3), Vitest 5 + jsdom 31 + fake-indexeddb 6 + Testing Library, Playwright 1.63.

**Alcance:** este plan es la **fase 3** del diseño `docs/superpowers/specs/2026-12-08-gym-app-design.md` (sección 5.4, con el modelo de la sección 4 y las reglas de las secciones 6, 7 y 8). Parte de `main` con la fase 2 fusionada y corregida (`95e7ab1`: Progreso con `TrendChart`, `chartTheme`, `SegmentedControl` y `BackButton`). Las tablas `bodyLogs` y `photos` **ya existen** en `src/db/db.ts` (versión 1 del esquema, ambas con índice `date`) y los tipos `BodyLog`, `MeasurementKey` y `ProgressPhoto` ya están en `src/db/types.ts`: esta fase **no cambia el esquema ni añade migraciones**. La copia de seguridad (`src/domain/backup.ts`, `src/db/backup.ts`) ya exporta e importa las dos tablas (las fotos en base64); aquí solo se endurece la validación y se prueba la ida y vuelta.

## Decisiones de esta fase

1. **Organización de Cuerpo.** `/body` tiene un control segmentado **Peso · Medidas · Fotos**. La sección va en la URL (`/body?vista=medidas`, con `replace`); sin `vista` (o con un valor desconocido) se muestra Peso. Una pantalla de detalle, `/body/compare`, compara dos fotos; su **Volver** (`BackButton`) regresa a donde se estaba o, si se entró directamente, a `/body?vista=fotos`.
2. **Un registro corporal por día.** `BodyLog.date` es el **mediodía local** del día elegido (`dayBounds(day).noon`). El mediodía, y no la medianoche, hace que un cambio de zona horaria (un viaje, o restaurar una copia en otro móvil) no mueva el registro al día anterior. El peso y las medidas del mismo día comparten registro: guardar otra vez el peso de un día lo **sustituye**, y guardar las medidas de un día sustituye su % de grasa y sus perímetros sin tocar el peso. Un registro que se queda sin datos se borra. Las búsquedas por día usan el rango `[medianoche, medianoche siguiente)`. Nunca se guarda en un día futuro.
3. **Registro rápido del peso (dos toques).** El campo viene relleno con el último peso registrado: abrir Cuerpo y pulsar **Guardar peso** son dos toques. Al tocar el campo se selecciona el valor, así que escribir el peso nuevo lo sustituye. Los botones **−** y **+** ajustan de 0,1 en 0,1 (en la unidad de los ajustes) y se desactivan con el campo vacío. La fecha es hoy por defecto y se puede cambiar para apuntar un día olvidado. La confirmación nombra el día: «Peso del mié, 9 dic guardado: 80,5 kg.». El peso se guarda en kg y se muestra en kg o lb; las medidas van **siempre en cm** y la grasa en %.
4. **Formularios con botón Guardar: campos de texto que se leen al enviar.** El peso y las medidas usan `<input inputMode="decimal">` controlados que se validan con `parseDecimal` al pulsar Guardar, y marcan el campo con `aria-invalid` y un `ErrorAlert`. No se usa `NumberInput`, que guarda al perder el foco: está pensado para editar series en el sitio, y en iOS tocar un botón no siempre quita el foco antes del clic. **Límites:** peso de 20 a 400 kg, % de grasa de 2 a 70 y perímetros de 5 a 300 cm (`BODY_LIMITS`).
5. **Media móvil de 7 días.** Para cada pesaje, la media de los pesajes de ese día y los 6 días naturales anteriores (`daysBetween` compara fechas de calendario, así que los cambios de hora no la descuadran). Se calcula con todo el historial y **después** se recorta al periodo, para que el primer punto del periodo tenga su media bien hecha. Periodo **1M · 3M · 1A · Todo** (por defecto 3M), reutilizando `RANGES` y `rangeStart` de la fase 2.
6. **Gráfica del peso.** `TrendChart` recibe una prop opcional `average`: los pesajes se dibujan **solo** como puntos tenues (`--chart-muted`, sin línea que los una) y la media como la única línea (`--chart-series`), con una leyenda en HTML, el tooltip con los dos valores y una tercera columna en la tabla oculta. Sin `average`, `TrendChart` se dibuja exactamente igual que en la fase 2 (la gráfica de ejercicios no cambia).
7. **Cambio en 30 días y media actual.** El último pesaje frente al pesaje más reciente que tenga **al menos 30 días naturales** menos (`weightChange`). Se enseña la fecha y el peso de referencia («Frente a tu peso del dom, 8 nov 2026 (82,4 kg)»). Si esa referencia tiene **más de 45 días**, la cifra no se titula «En 30 días» sino con su fecha («Desde el 1 oct»). Si aún no hay un pesaje tan antiguo se muestra «—» y se explica cuándo aparecerá. Se compara el peso real, no la media. La cifra «Media 7 días» enseña «—» si el último pesaje tiene más de 7 días: una media vieja no dice nada de hoy.
8. **Medidas y % de grasa.** Un formulario por fecha con los 7 perímetros del modelo (cintura, cadera, pecho, brazo, muslo, gemelo y cuello) y el % de grasa. Al cambiar la fecha se cargan los valores guardados de ese día; vaciar un campo y guardar lo borra. Debajo, una gráfica por medida (un `<select>` con solo las medidas que tienen datos) y la lista de días con medidas: tocar uno lo abre en el formulario para corregirlo.
9. **Fotos.** Antes de elegir la foto se escoge la postura (**Frente · Lado · Espalda**, control segmentado) y la fecha (hoy por defecto). Hay dos botones: **Hacer foto** (`<input type="file" accept="image/*" capture="environment">`, abre la cámara) y **Elegir de la galería** (sin `capture`). Se muestran en una cuadrícula de 3 columnas agrupada por día (del más reciente al más antiguo; dentro del día, frente, lado y espalda). Con fotos, **Comparar fotos** y la cuadrícula van arriba y el formulario «Nueva foto» debajo; sin fotos, el formulario y un estado vacío con el siguiente paso. Mientras se guarda hay una sola región `role="status"` («Guardando foto…» y luego «Foto de frente del mié, 9 dic guardada.») y los botones llevan `aria-busy`. Tocar una foto abre una hoja con la foto grande y los botones **Comparar** y **Borrar** (con confirmación). Sin editar fotos ni cambiarles la fecha (YAGNI: se borra y se vuelve a añadir).
10. **Compresión.** Toda foto se vuelve a codificar como **JPEG de calidad 0,82** con el **lado largo de 1280 px como máximo** y sin agrandar nunca. Se aplica la orientación EXIF (`createImageBitmap(file, { imageOrientation: 'from-image' })`, con `<img>` como respaldo si el navegador no decodifica ese formato), se pinta sobre fondo blanco (JPEG no tiene transparencia) y, al recodificar, se pierden los metadatos EXIF, también la ubicación GPS. El cálculo del tamaño (`fitWithin`) es puro y está en `src/domain/photos.ts`; `src/features/body/imageCanvas.ts` es la única pieza con APIs de imagen; `compressPhoto` lo orquesta, libera siempre la imagen decodificada y traduce los fallos a mensajes en español.
11. **Errores de las fotos.** Si no queda espacio (`QuotaExceededError`, también cuando Dexie lo envuelve en `inner` al abortar la transacción), `addPhoto` lanza un error con el mensaje claro `QUOTA_MESSAGE` («No queda espacio en el móvil para guardar la foto…»). Un archivo que no es imagen, una foto que no se puede decodificar o un JPEG que no se puede crear dan su propio mensaje. El de la foto que no se puede decodificar (casi siempre HEIC en un navegador que no lo abre) dice cómo arreglarlo: elegir otra foto o poner la cámara en JPEG (en el iPhone, Ajustes › Cámara › Formatos › «Más compatible»). En todos los casos no se guarda nada.
12. **Comparador.** Por defecto compara la foto más reciente («Después») con la más antigua de **la misma postura** («Antes»); si no la hay, con la más antigua de las demás (`defaultComparison`). Dos `<select>` (Antes y Después) cambian cada lado y se guardan en la URL (`?antes=…&despues=…`, con `replace`). Debajo, los días que separan las dos fotos. «Comparar» desde la hoja de una foto abre `/body/compare?despues=<id>`.
13. **URLs de objeto.** Las fotos se pintan con `BlobImage`, que crea la URL con `URL.createObjectURL` en un efecto y la revoca en su limpieza (al desmontarse o al cambiar de foto). El efecto depende del **id** de la foto, no del Blob: cada cambio en la tabla hace que `useLiveQuery` devuelva Blobs nuevos con el mismo contenido, y las miniaturas no se rehacen por eso (las fotos no se editan). Así funciona también con `StrictMode` (el efecto se monta, se limpia y se vuelve a montar). Las miniaturas llevan `loading="lazy"` y todas las fotos `decoding="async"`. El respaldo con `<img>` de `imageCanvas` también revoca su URL.
14. **Recharts sigue siendo perezoso.** Las pantallas de Cuerpo no importan `TrendChart`, sino `LazyTrendChart` (`React.lazy` + `Suspense`, con un hueco del alto de la gráfica mientras carga). Medido sobre `main`: el bundle principal pasa de 467,76 kB a 492,90 kB (las pantallas nuevas) y Recharts queda en un trozo `TrendChart-*.js` de ~409 kB que comparten Cuerpo y el progreso de ejercicios (`ExerciseProgressPage-*.js` baja de ~411 kB a ~3,6 kB). Workbox precachea todos los `.js`, así que todo sigue funcionando sin conexión.
15. **El service worker no toca las fotos.** Las fotos viven en IndexedDB y nunca pasan por la red. Workbox solo precachea los archivos de `dist` que casan con `globPatterns`, su única ruta es la de navegación a `index.html` y la app no tiene `runtimeCaching`, así que no hay nada que excluir. Esta fase no cambia `vite.config.ts`.
16. **Copia de seguridad.** Ya incluye `bodyLogs` y `photos`. `validateBackup` pasa a comprobar también los registros corporales (`date` numérica y `weightKg`, `bodyFatPct` y medidas numéricas si existen) y las fotos (`date` numérica y postura válida), porque ahora hay pantallas que los pintan. Un test nuevo hace la ida y vuelta exportar → JSON → importar con una foto JPEG y comprueba sus bytes.
17. **«Hoy» sigue al reloj.** Una PWA instalada puede quedarse abierta en Cuerpo de un día para otro. Por eso la fecha de los tres formularios no se congela al montarse: `day` es `null` mientras sea «hoy» y el campo muestra `day ?? today`, con `today = useToday()` (`isoDate(Date.now())` calculado en cada render y repintado al volver a la app con `visibilitychange` o `focus`). Al volver por la mañana, el campo y su `max` ya son el día nuevo y «Guardar peso» no sustituye el peso de ayer. Los repositorios reciben `Date.now()` al guardar, y cada confirmación dice el día guardado.
18. **Ayuda para principiantes.** Cada estado vacío dice qué hacer después y dónde: «Escribe tu peso arriba y pulsa Guardar peso», «Empieza por la cintura, a la altura del ombligo», «Hazte la primera de frente con Hacer foto», «Necesitas al menos dos fotos» con un botón a Fotos. Los términos llevan un `Hint` corto: la media móvil de 7 días, el % de grasa, cómo medir con la cinta, cómo hacer fotos comparables y cómo corregir un registro.

## Global Constraints

- Todas las rutas de este plan son relativas a la raíz del repositorio `gym-app`. Rama de trabajo nueva desde `main` (fase 2 fusionada, `95e7ab1`).
- Node 22. Versiones mayores fijas de las fases anteriores (`react@19`, `react-dom@19`, `react-router-dom@7`, `dexie@4`, `dexie-react-hooks@4`, `recharts@3`, `react-is@19`, `vite@8`, `typescript@7`, `vite-plugin-pwa@2`, `vitest@5`, `jsdom@31`, `fake-indexeddb@6`, `@testing-library/react@16`, `@testing-library/user-event@14`, `@testing-library/jest-dom@8`, `@playwright/test@1.63.0`). **No se añade ninguna dependencia** (ni librerías de compresión de imágenes ni de fechas).
- Toda la interfaz está en **español**, y también los mensajes de error.
- Los pesos se guardan **siempre en kg**. Se muestran con `toDisplay`/`formatWeight`/`formatNumber` (`src/domain/units.ts`) y la unidad de `useSettings().unit`, y se leen de los campos con `parseDecimal` + `fromDisplay`. Las medidas, siempre en cm; la grasa, en %.
- `src/domain/**` no importa React ni Dexie, y de `src/db/types.ts` solo importa *tipos*.
- Todas las escrituras pasan por funciones de `src/db/body.ts`; las de varios pasos (leer el registro del día y actualizarlo), dentro de `db.transaction('rw', …)`.
- La media móvil, el cambio en 30 días y las series de las gráficas **nunca se guardan**: se calculan en cada lectura.
- `useLiveQuery` devuelve el resultado anterior mientras cambian sus dependencias. Las consultas de esta fase no dependen de parámetros de ruta (`getBodyLogs` y `getPhotos` lo leen todo y la pantalla elige), así que no hay ids que se queden atrás. Si una consulta futura dependiera de un parámetro, devolvería ese id con el resultado y la pantalla no pintaría nada hasta que coincidiera (`if (!data || data.id !== id) return null`).
- **"Ahora" en Cuerpo.** El día de hoy no se captura una sola vez (como en las pantallas de la fase 2), porque la PWA puede quedarse abierta de un día para otro:
  - los formularios guardan `day: string | null`, con `null` = hoy, y muestran `day ?? today`, con `today = useToday()` (`src/components/useToday.ts`). El `max` de los campos de fecha es `today`. Elegir hoy o vaciar el campo vuelve a `null`;
  - los repositorios reciben `now` como parámetro, y las pantallas les pasan `Date.now()` en el momento de guardar (`logWeight(day, kg, Date.now())`, `saveMeasurements(day, values, Date.now())`, `addPhoto(photo, Date.now())`);
  - lo que depende de "ahora" al pintar (periodo de la gráfica, media actual) usa un `now` capturado una vez por día: `useMemo(() => Date.now(), [today])`;
  - las confirmaciones dicen el día guardado (`formatDayLabel`: «Peso del mié, 9 dic guardado: 80,5 kg.»).
- **Componentes compartidos y tokens del sistema de diseño.** La interfaz se construye con lo que ya existe en `src/components/`:
  - `ErrorAlert` (errores, `role="alert"`), `Hint` (ayudas), `EmptyState` (estados vacíos con título `h2` y siguiente paso), `Stat` (cifras con `valueLabel` como nombre accesible), `Icon` (se añaden `camera` e `image`), `Sheet` (hojas), `SegmentedControl` (secciones, periodo y postura), `BackButton` (comparador), `TrendChart` + `chartTheme` (gráficas) y, nuevos en este plan, `LazyTrendChart`, `BlobImage` y el hook `useToday`.
  - Nada de `<p role="alert" className="btn-danger">`, bloques `.stats` hechos a mano ni glifos como «←», «−» o «✕» en botones: los iconos son `Icon`.
  - Clases existentes: `btn` (`btn-primary`, `btn-ghost`, `btn-icon`, `btn-block`, `btn-lg`, `btn-danger`), `card`, `stats`, `list`/`list-item`/`list-title`/`list-meta` (y `button.link` dentro de `list-item`), `chevron`, `section-title`, `page-header`/`detail-header`, `detail-actions`, `field`, `input`/`input-num`/`select`, `grid-2`, `stack`, `notice` (confirmación verde, dentro de una región `role="status"`), `muted`/`small`/`block`/`mb-0`, `visually-hidden`.
- Campos y selects con letra de al menos 16 px. Objetivos táctiles de al menos 44 px (`--tap`), también los botones de archivo (son `<label className="btn">` con el `input` oculto con `visually-hidden`, nunca `display: none`, para que el teclado llegue a ellos). Los errores se muestran con `ErrorAlert` y texto en español. Ninguna promesa queda sin manejar: los manejadores usan `.then(ok, error)` o `try/catch` y muestran el error, y `void f()` solo se usa cuando `f` ya captura sus errores.
- Confirmaciones con `window.confirm`, como en las fases anteriores.
- **Estilos.** `src/app/styles/index.css` importa cuatro hojas; cada regla nueva va en la que le corresponde, con comentarios de sección en español y solo tokens:
  - `tokens.css`: `--chart-muted: var(--text-3)` junto a los `--chart-*` de la fase 2.
  - `components.css`: `.chart-legend`/`.legend-*`, `.chart-placeholder` y `.file-button`.
  - `screens.css`: secciones «Fase 3: Cuerpo — peso / medidas / fotos / comparador».
  
  Este plan **sí copia el CSS** (es poco y está comprobado a 375 px). Nada de hex nuevos ni colores en línea en TSX; las únicas propiedades `style` en línea permitidas son el tamaño de la gráfica y de su hueco de carga (`width`/`height`).
- **Gráficas:** Recharts solo se importa en `src/components/TrendChart.tsx`. Las pantallas nuevas usan `LazyTrendChart` y **nunca** importan `TrendChart` ni `recharts` directamente (si lo hicieran, Recharts entraría en el bundle principal). Se mantienen las reglas de la fase 2: prop `responsive` (no `ResponsiveContainer`), colores leídos de `--chart-*` con `chartTheme`, `<figure>` con nombre, resumen visible en texto, tabla oculta con todos los puntos, tooltip que nunca es la única vía, sin dos ejes, `isAnimationActive={false}`. Con dos series (peso y media) hay leyenda en HTML.
- **Imágenes:** toda URL de objeto se revoca (`BlobImage`, y el respaldo con `<img>` de `imageCanvas`). Las fotos guardadas son siempre JPEG con el lado largo ≤ 1280 px.
- **Tests:** van junto al archivo (`x.ts` → `x.test.ts`). Se usan Vitest (con `restoreMocks: true`), Testing Library y el helper `renderAt` de `src/test/render.tsx`. Los datos se crean con `resetAndSeed` y con las funciones del repositorio (`logWeight`, `saveMeasurements`) o `db.photos.add`. Los tests son deterministas:
  - fechas explícitas con `const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime()` (hora local, mes de 1 a 12; las 12 son la hora a la que se guardan registros y fotos);
  - **cambio de día con la app abierta**: se monta la pantalla, se adelanta el `Date` fingido un día (`vi.setSystemTime(at(2026, 12, 10, 8))`), se lanza `visibilitychange` (o `focus`) dentro de `act` y se espera que el campo Fecha y su `max` sean el día nuevo;
  - **ningún test depende del reloj real**: los repositorios reciben `now` (`NOW = at(2026, 12, 9, 9)`) y los componentes que usan "ahora" se prueban con `vi.useFakeTimers({ toFake: ['Date'] })` + `vi.setSystemTime(NOW)` y `afterEach(() => vi.useRealTimers())` (los temporizadores reales siguen funcionando para Dexie y user-event);
  - **zonas horarias**: la suite pasa con `TZ=Europe/Madrid` y `TZ=America/New_York`. Los casos de cambio de hora usan fechas que lo cruzan de verdad en Europa (28–30 de marzo y 24–26 de octubre de 2026);
  - **jsdom no tiene `createImageBitmap` ni canvas**: `compressPhoto.test.ts` sustituye `./imageCanvas` con `vi.mock`, y `PhotosView.test.tsx` sustituye `compressPhoto`. La compresión real se comprueba en la prueba E2E (Chromium);
  - **fake-indexeddb en jsdom no conserva el contenido de un `Blob`** (vuelve como `{}`): los tests de repositorio comprueban los metadatos de las fotos; la ida y vuelta de la copia finge `db.photos.toArray` y espía `db.photos.bulkPut`; los tests de componentes fingen `URL.createObjectURL` (`blob:foto-1`, `blob:foto-2`…) y `URL.revokeObjectURL` con `vi.spyOn`;
  - la primera importación de `TrendChart` (con Recharts) puede tardar más de 1 s: `findByRole('figure', …, { timeout: 5000 })`;
  - tras una escritura, se espera a la interfaz con `waitFor`/`findBy…` (la consulta en vivo tarda un ciclo).
- Comandos de verificación: `npm test` (también con `TZ=Europe/Madrid` y `TZ=America/New_York`), `npm run typecheck`, `npm run build` y `npm run e2e`.

## Estructura de archivos

```
src/
  domain/body.ts                Días en hora local (mediodía), validación, media móvil, cambio en 30 días, series y formulario de medidas
  domain/photos.ts              Posturas, tamaño máximo (1280 px), agrupar por día, pareja por defecto del comparador
  domain/backup.ts              (modificar) valida registros corporales y fotos
  db/body.ts                    Repositorio: registros por día (peso, medidas), fotos, error de espacio
  components/chartTheme.ts      (modificar) + color `muted`
  components/TrendChart.tsx     (modificar) + segunda línea opcional (media) con leyenda; exporta TrendChartProps
  components/LazyTrendChart.tsx TrendChart cargado con React.lazy (Recharts fuera del bundle principal)
  components/BlobImage.tsx      <img> de un Blob con URL de objeto ligada al id de la foto, que se revoca
  components/useToday.ts        Día de hoy (AAAA-MM-DD) que se recalcula al volver a la app
  components/Icon.tsx           (modificar) + iconos camera e image
  features/body/imageCanvas.ts  Decodificar (createImageBitmap / <img>) y codificar JPEG en canvas: lo único que tocan los mocks
  features/body/compressPhoto.ts  Foto → JPEG ≤ 1280 px, con mensajes de error en español
  features/body/WeightView.tsx  Registro rápido, cifras, gráfica con media móvil y registros del periodo
  features/body/MeasurementsView.tsx  Formulario por fecha, gráfica por medida y registros
  features/body/PhotosView.tsx  Postura, fecha, cámara o galería y cuadrícula por día
  features/body/PhotoSheet.tsx  Hoja con la foto grande, Comparar y Borrar
  features/body/ComparePhotosPage.tsx  Antes / después lado a lado
  features/body/BodyPage.tsx    (reescribir) Control segmentado + sección según ?vista=
  app/App.tsx                   (modificar) ruta /body/compare
  app/styles/tokens.css         (modificar) --chart-muted
  app/styles/components.css     (modificar) leyenda y hueco de las gráficas, botón de archivo
  app/styles/screens.css        (modificar) secciones «Fase 3: Cuerpo»
e2e/body.spec.ts                Prueba de humo de Cuerpo: peso, medidas, fotos comprimidas y comparador
```

Los tests viven junto al archivo que prueban. No cambian `src/db/db.ts`, `src/db/types.ts`, `src/db/backup.ts` ni `vite.config.ts`.

---

### Task 1: Dominio — días, validación, media móvil, cambio en 30 días y medidas

**Files:**
- Create: `src/domain/body.ts`
- Test: `src/domain/body.test.ts`

**Interfaces:**
- Consumes: `rangeStart(range, now)`, `ChartPoint`, `RangeId` de `src/domain/exerciseProgress.ts`; `isoDate`, `formatShortDate` de `src/domain/format.ts`; `formatNumber`, `formatWeight`, `toDisplay`, `Unit` de `src/domain/units.ts`; `parseDecimal` de `src/domain/validation.ts`; los tipos `BodyLog` y `MeasurementKey` de `src/db/types.ts`.
- Produces:
  - `type BodyMetric = MeasurementKey | 'grasa'`; `BODY_METRICS: { id: BodyMetric; label: string; unit: 'cm' | '%' }[]` (cintura, cadera, pecho, brazo, muslo, gemelo, cuello y `% de grasa`).
  - `BODY_LIMITS`, `isValidBodyWeight(kg)`, `isValidBodyFat(pct)`, `isValidMeasurement(cm)`.
  - `interface DayBounds { start; end; noon }` y `dayBounds(day: string): DayBounds | null` (`day` es `AAAA-MM-DD`); `daysBetween(from, to): number` (días naturales, hora local); `logDay(log): string`; `formatDayLabel(day: string): string` («mié, 9 dic», para los mensajes de «guardado»).
  - `cleanLog(log: BodyLog): BodyLog | null` (quita campos vacíos; `null` si no queda nada).
  - `interface WeightEntry { id; date; weightKg }`, `weightEntries(logs): WeightEntry[]` (orden de fecha), `movingAverage(entries, days = 7): { date; avgKg }[]`, `interface WeightChart { points: ChartPoint[]; average: ChartPoint[] }`, `weightChart(entries, range, now, unit): WeightChart`, `currentAverage(entries, now, days = 7): number | null` (`null` si el último pesaje tiene más de 7 días), `CHANGE_DAYS = { min: 30, max: 45 }`, `interface WeightChange { changeKg; fromDate; fromKg; days }`, `weightChange(entries): WeightChange | null`, `weightChangeTitle(change): string` («En 30 días» o «Desde el 8 oct»), `formatSignedWeight(kg, unit): string`.
  - `bodyMetricValue(log, metric)`, `hasMeasurements(log)`, `measurementSeries(logs, metric): ChartPoint[]`, `describeSince(series, format): string`, `formatMetric(value, metric)`, `describeMeasurements(log)`.
  - `type MeasurementForm = Record<BodyMetric, string>`, `measurementForm(log?)`, `interface MeasurementValues { bodyFatPct?; measurements }`, `parseMeasurementForm(form): { ok: true; values } | { ok: false; invalid: BodyMetric[] }`.

- [ ] **Step 1: Escribir el test que falla**

`src/domain/body.test.ts` (nuevo):

```ts
import {
  cleanLog, currentAverage, dayBounds, daysBetween, describeMeasurements, describeSince, formatDayLabel, formatSignedWeight, hasMeasurements, isValidBodyFat, isValidBodyWeight,
  isValidMeasurement, measurementForm, measurementSeries, movingAverage, parseMeasurementForm, weightChange, weightChangeTitle, weightChart, weightEntries,
  type WeightEntry,
} from './body';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const entry = (y: number, m: number, d: number, weightKg: number): WeightEntry => ({ id: `${y}-${m}-${d}`, date: at(y, m, d), weightKg });

test('dayBounds da medianoche, mediodía y el día siguiente en hora local', () => {
  expect(dayBounds('2026-12-08')).toEqual({ start: at(2026, 12, 8, 0), end: at(2026, 12, 9, 0), noon: at(2026, 12, 8) });
  // El día del cambio de hora en Europa (25 de octubre de 2026) dura 25 h en Madrid: el final es igualmente la medianoche siguiente
  expect(dayBounds('2026-10-25')?.end).toBe(at(2026, 10, 26, 0));
  expect(dayBounds('2026-02-30')).toBeNull();
  expect(dayBounds('8/12/2026')).toBeNull();
  expect(dayBounds('')).toBeNull();
});

test('daysBetween cuenta días naturales aunque cambie la hora', () => {
  expect(daysBetween(at(2026, 12, 1), at(2026, 12, 8))).toBe(7);
  expect(daysBetween(at(2026, 12, 8, 23), at(2026, 12, 9, 0))).toBe(1);
  expect(daysBetween(at(2026, 3, 28), at(2026, 3, 30))).toBe(2); // cruza el cambio de hora de marzo
  expect(daysBetween(at(2026, 10, 24), at(2026, 10, 26))).toBe(2); // y el de octubre
  expect(daysBetween(at(2026, 12, 8), at(2026, 12, 1))).toBe(-7);
});

test('validación de peso, % de grasa y medidas', () => {
  expect(isValidBodyWeight(72.5)).toBe(true);
  expect(isValidBodyWeight(19.9)).toBe(false);
  expect(isValidBodyWeight(400.1)).toBe(false);
  expect(isValidBodyWeight(Number.NaN)).toBe(false);
  expect(isValidBodyFat(18)).toBe(true);
  expect(isValidBodyFat(1)).toBe(false);
  expect(isValidBodyFat(71)).toBe(false);
  expect(isValidMeasurement(82.5)).toBe(true);
  expect(isValidMeasurement(4)).toBe(false);
  expect(isValidMeasurement(301)).toBe(false);
});

test('cleanLog quita los campos vacíos y devuelve null si no queda nada', () => {
  expect(cleanLog({ id: 'a', date: 1, weightKg: 80, bodyFatPct: undefined, measurements: { cintura: undefined } })).toEqual({ id: 'a', date: 1, weightKg: 80 });
  expect(cleanLog({ id: 'a', date: 1, measurements: { brazo: 35 } })).toEqual({ id: 'a', date: 1, measurements: { brazo: 35 } });
  expect(cleanLog({ id: 'a', date: 1, measurements: {} })).toBeNull();
  expect(cleanLog({ id: 'a', date: 1 })).toBeNull();
});

test('weightEntries se queda con los registros con peso, en orden de fecha', () => {
  const logs = [
    { id: 'b', date: at(2026, 12, 8), weightKg: 80 },
    { id: 'x', date: at(2026, 12, 7), measurements: { cintura: 82 } },
    { id: 'a', date: at(2026, 12, 1), weightKg: 81 },
  ];
  expect(weightEntries(logs)).toEqual([
    { id: 'a', date: at(2026, 12, 1), weightKg: 81 },
    { id: 'b', date: at(2026, 12, 8), weightKg: 80 },
  ]);
});

test('movingAverage usa los últimos 7 días naturales de cada registro', () => {
  const entries = [entry(2026, 12, 1, 80), entry(2026, 12, 2, 82), entry(2026, 12, 7, 78), entry(2026, 12, 8, 79), entry(2026, 12, 20, 76)];
  expect(movingAverage(entries).map((a) => a.avgKg)).toEqual([
    80, // solo él
    81, // 1 y 2 de diciembre
    80, // del 1 al 7: 80, 82, 78
    (82 + 78 + 79) / 3, // del 2 al 8: el día 1 ya queda fuera
    76, // nada en los 6 días anteriores
  ]);
  expect(movingAverage([])).toEqual([]);
});

test('movingAverage no se descuadra con el cambio de hora de octubre', () => {
  // del 19 al 25 de octubre de 2026 son 7 días naturales aunque el 25 dure 25 h en Madrid
  const entries = [entry(2026, 10, 19, 80), entry(2026, 10, 25, 78), entry(2026, 10, 26, 77)];
  expect(movingAverage(entries).map((a) => a.avgKg)).toEqual([80, 79, 77.5]);
});

test('weightChart recorta al rango pero la media cuenta los días anteriores', () => {
  const now = at(2026, 12, 9);
  const entries = [entry(2026, 9, 1, 90), entry(2026, 9, 5, 84), entry(2026, 9, 9, 82), entry(2026, 12, 8, 80)];
  const oneMonth = weightChart(entries, '1M', now, 'kg');
  expect(oneMonth.points).toEqual([{ t: at(2026, 12, 8), value: 80 }]);
  expect(oneMonth.average).toEqual([{ t: at(2026, 12, 8), value: 80 }]);
  const all = weightChart(entries, 'todo', now, 'kg');
  expect(all.points.map((p) => p.value)).toEqual([90, 84, 82, 80]);
  expect(all.average.map((p) => p.value)).toEqual([90, 87, 83, 80]);
  // 3 meses desde el 9 de diciembre empiezan el 9 de septiembre a mediodía: entran el 9 de sept. (la media incluye el día 5)
  const threeMonths = weightChart(entries, '3M', now, 'kg');
  expect(threeMonths.points.map((p) => p.value)).toEqual([82, 80]);
  expect(threeMonths.average.map((p) => p.value)).toEqual([83, 80]);
  expect(weightChart([entry(2026, 12, 8, 80)], 'todo', now, 'lb').points[0].value).toBe(176.4);
});

test('weightChange compara con el registro más reciente de hace al menos 30 días', () => {
  expect(weightChange([])).toBeNull();
  expect(weightChange([entry(2026, 11, 20, 82), entry(2026, 12, 8, 80)])).toBeNull(); // solo 18 días
  const entries = [entry(2026, 10, 1, 85), entry(2026, 11, 5, 82.4), entry(2026, 11, 20, 81), entry(2026, 12, 8, 80.1)];
  expect(weightChange(entries)).toEqual({ changeKg: -2.3, fromDate: at(2026, 11, 5), fromKg: 82.4, days: 33 });
  expect(weightChange([entry(2026, 11, 8, 79), entry(2026, 12, 8, 80)])).toEqual({ changeKg: 1, fromDate: at(2026, 11, 8), fromKg: 79, days: 30 });
});

test('weightChangeTitle: «En 30 días» hasta 45 días; más atrás, la fecha de la referencia', () => {
  const change = (days: number, fromDate: number) => ({ changeKg: -1, fromDate, fromKg: 81, days });
  expect(weightChangeTitle(change(30, at(2026, 11, 8)))).toBe('En 30 días');
  expect(weightChangeTitle(change(45, at(2026, 10, 24)))).toBe('En 30 días');
  expect(weightChangeTitle(change(68, at(2026, 10, 1)))).toBe('Desde el 1 oct');
  // con pesajes solo en octubre y diciembre, la referencia es la de octubre (68 días)
  const gap = weightChange([entry(2026, 10, 1, 85), entry(2026, 12, 8, 80)]);
  expect(gap && weightChangeTitle(gap)).toBe('Desde el 1 oct');
});

test('currentAverage: la media de 7 días solo si el último pesaje tiene 7 días o menos', () => {
  const entries = [entry(2026, 12, 1, 81), entry(2026, 12, 2, 80)];
  expect(currentAverage([], at(2026, 12, 9))).toBeNull();
  expect(currentAverage(entries, at(2026, 12, 9, 9))).toBe(80.5); // 7 días después del 2
  expect(currentAverage(entries, at(2026, 12, 10, 9))).toBeNull(); // 8 días: ya no es «actual»
});

test('formatDayLabel', () => {
  expect(formatDayLabel('2026-12-09')).toBe('mié, 9 dic');
  expect(formatDayLabel('2026-03-29')).toBe('dom, 29 mar');
});

test('formatSignedWeight', () => {
  expect(formatSignedWeight(-2.3, 'kg')).toBe('−2,3 kg');
  expect(formatSignedWeight(1, 'kg')).toBe('+1 kg');
  expect(formatSignedWeight(0, 'kg')).toBe('0 kg');
  expect(formatSignedWeight(-1, 'lb')).toBe('−2,2 lb');
});

test('series y resumen de medidas', () => {
  const logs = [
    { id: 'b', date: at(2026, 12, 8), measurements: { cintura: 82 }, bodyFatPct: 18 },
    { id: 'a', date: at(2026, 11, 8), measurements: { cintura: 84.5, brazo: 35 } },
    { id: 'c', date: at(2026, 12, 9), weightKg: 80 },
  ];
  expect(measurementSeries(logs, 'cintura')).toEqual([
    { t: at(2026, 11, 8), value: 84.5 },
    { t: at(2026, 12, 8), value: 82 },
  ]);
  expect(measurementSeries(logs, 'grasa')).toEqual([{ t: at(2026, 12, 8), value: 18 }]);
  expect(measurementSeries(logs, 'cuello')).toEqual([]);
  expect(hasMeasurements(logs[0])).toBe(true);
  expect(hasMeasurements(logs[2])).toBe(false);
  expect(describeMeasurements(logs[1])).toBe('Cintura 84,5 cm · Brazo 35 cm');
  expect(describeMeasurements(logs[0])).toBe('Cintura 82 cm · % de grasa 18 %');
});

test('formulario de medidas: valores iniciales y lectura', () => {
  const form = measurementForm({ id: 'a', date: 1, measurements: { cintura: 84.5 }, bodyFatPct: 18 });
  expect(form.cintura).toBe('84,5');
  expect(form.grasa).toBe('18');
  expect(form.brazo).toBe('');
  expect(measurementForm(undefined).cintura).toBe('');

  expect(parseMeasurementForm({ ...form, brazo: ' 35,25 ' })).toEqual({
    ok: true,
    values: { bodyFatPct: 18, measurements: { cintura: 84.5, brazo: 35.25 } },
  });
  expect(parseMeasurementForm({ ...form, grasa: '' })).toEqual({ ok: true, values: { measurements: { cintura: 84.5 } } });
  expect(parseMeasurementForm({ ...form, cintura: 'mucho', grasa: '90' })).toEqual({ ok: false, invalid: ['cintura', 'grasa'] });
  expect(parseMeasurementForm(measurementForm(undefined))).toEqual({ ok: true, values: { measurements: {} } });
});

test('describeSince resume el último valor y el cambio desde el primero', () => {
  const cm = (v: number) => `${String(v).replace('.', ',')} cm`;
  expect(describeSince([], cm)).toBe('Sin registros');
  expect(describeSince([{ t: at(2026, 11, 8), value: 84.5 }], cm)).toBe('Último: 84,5 cm · primer registro');
  expect(describeSince([{ t: at(2026, 11, 8), value: 84.5 }, { t: at(2026, 12, 8), value: 82 }], cm)).toBe('Último: 82 cm · −2,5 cm desde el 8 nov');
  expect(describeSince([{ t: at(2026, 11, 8), value: 35 }, { t: at(2026, 12, 8), value: 35.5 }], cm)).toBe('Último: 35,5 cm · +0,5 cm desde el 8 nov');
  expect(describeSince([{ t: at(2026, 11, 8), value: 35 }, { t: at(2026, 12, 8), value: 35 }], cm)).toBe('Último: 35 cm · sin cambios desde el 8 nov');
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/domain/body.test.ts`
Expected: FAIL (`Failed to resolve import "./body"`).

- [ ] **Step 3: Implementar**

`src/domain/body.ts` (nuevo):

```ts
import type { BodyLog, MeasurementKey } from '../db/types';
import { rangeStart, type ChartPoint, type RangeId } from './exerciseProgress';
import { formatShortDate, isoDate } from './format';
import { formatNumber, formatWeight, toDisplay, type Unit } from './units';
import { parseDecimal } from './validation';

const DAY_MS = 86_400_000;

/** Lo que se puede dibujar en la gráfica de medidas: un perímetro (cm) o el % de grasa. */
export type BodyMetric = MeasurementKey | 'grasa';

/** Perímetros en el orden del formulario y de la gráfica, y al final el % de grasa. */
export const BODY_METRICS: { id: BodyMetric; label: string; unit: 'cm' | '%' }[] = [
  { id: 'cintura', label: 'Cintura', unit: 'cm' },
  { id: 'cadera', label: 'Cadera', unit: 'cm' },
  { id: 'pecho', label: 'Pecho', unit: 'cm' },
  { id: 'brazo', label: 'Brazo', unit: 'cm' },
  { id: 'muslo', label: 'Muslo', unit: 'cm' },
  { id: 'gemelo', label: 'Gemelo', unit: 'cm' },
  { id: 'cuello', label: 'Cuello', unit: 'cm' },
  { id: 'grasa', label: '% de grasa', unit: '%' },
];

/** Límites de lo que se acepta al guardar (el peso, en kg). */
export const BODY_LIMITS = {
  weightKg: { min: 20, max: 400 },
  bodyFatPct: { min: 2, max: 70 },
  cm: { min: 5, max: 300 },
} as const;

const within = (n: number, { min, max }: { min: number; max: number }) => Number.isFinite(n) && n >= min && n <= max;
export const isValidBodyWeight = (kg: number): boolean => within(kg, BODY_LIMITS.weightKg);
export const isValidBodyFat = (pct: number): boolean => within(pct, BODY_LIMITS.bodyFatPct);
export const isValidMeasurement = (cm: number): boolean => within(cm, BODY_LIMITS.cm);

export interface DayBounds {
  /** Medianoche local del día. */
  start: number;
  /** Medianoche local del día siguiente (excluida). */
  end: number;
  /** Mediodía local: la hora con la que se guardan registros y fotos. */
  noon: number;
}

/** Límites del día `AAAA-MM-DD` en hora local; `null` si el día no existe. */
export function dayBounds(day: string): DayBounds | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const noon = new Date(y, mo, d, 12);
  if (noon.getFullYear() !== y || noon.getMonth() !== mo || noon.getDate() !== d) return null;
  return { start: new Date(y, mo, d).getTime(), end: new Date(y, mo, d + 1).getTime(), noon: noon.getTime() };
}

/** Días naturales (hora local) de `from` a `to`; los cambios de hora no lo descuadran. */
export function daysBetween(from: number, to: number): number {
  const a = new Date(from);
  const b = new Date(to);
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY_MS);
}

/** El registro sin campos vacíos; `null` si ya no le queda ningún dato. */
export function cleanLog(log: BodyLog): BodyLog | null {
  const measurements = Object.fromEntries(Object.entries(log.measurements ?? {}).filter(([, v]) => v !== undefined));
  const out: BodyLog = { id: log.id, date: log.date };
  if (log.weightKg !== undefined) out.weightKg = log.weightKg;
  if (log.bodyFatPct !== undefined) out.bodyFatPct = log.bodyFatPct;
  if (Object.keys(measurements).length > 0) out.measurements = measurements;
  return out.weightKg === undefined && out.bodyFatPct === undefined && !out.measurements ? null : out;
}

export interface WeightEntry {
  id: string;
  date: number;
  weightKg: number;
}

/** Registros con peso, del más antiguo al más reciente. */
export function weightEntries(logs: BodyLog[]): WeightEntry[] {
  return logs
    .flatMap((l) => (l.weightKg === undefined ? [] : [{ id: l.id, date: l.date, weightKg: l.weightKg }]))
    .sort((a, b) => a.date - b.date);
}

/**
 * Media móvil: para cada registro, la media de los registros de sus últimos `days` días naturales (él incluido).
 * Recibe los registros en orden de fecha.
 */
export function movingAverage(entries: WeightEntry[], days = 7): { date: number; avgKg: number }[] {
  return entries.map((e, i) => {
    let sum = 0;
    let count = 0;
    for (let j = i; j >= 0 && daysBetween(entries[j].date, e.date) < days; j--) {
      sum += entries[j].weightKg;
      count++;
    }
    return { date: e.date, avgKg: sum / count };
  });
}

export interface WeightChart {
  points: ChartPoint[];
  average: ChartPoint[];
}

/** Pesos y media móvil de 7 días dentro del rango, en la unidad de visualización. La media usa también los días previos al rango. */
export function weightChart(entries: WeightEntry[], range: RangeId, now: number, unit: Unit): WeightChart {
  const from = rangeStart(range, now);
  const avg = movingAverage(entries);
  return {
    points: entries.filter((e) => e.date >= from).map((e) => ({ t: e.date, value: toDisplay(e.weightKg, unit) })),
    average: avg.filter((a) => a.date >= from).map((a) => ({ t: a.date, value: toDisplay(a.avgKg, unit) })),
  };
}

/** Media de 7 días del último pesaje, o `null` si ese pesaje tiene más de 7 días: entonces ya no dice nada de hoy. */
export function currentAverage(entries: WeightEntry[], now: number, days = 7): number | null {
  const last = entries[entries.length - 1];
  if (!last || daysBetween(last.date, now) > days) return null;
  const avg = movingAverage(entries, days);
  return avg[avg.length - 1].avgKg;
}

/**
 * Ventana del cambio de peso: la referencia es el pesaje más reciente de hace al menos 30 días, y solo se presenta
 * como «En 30 días» si no tiene más de 45. Si es más antigua, la cifra se titula con su fecha («Desde el 8 oct»).
 */
export const CHANGE_DAYS = { min: 30, max: 45 } as const;

export interface WeightChange {
  changeKg: number;
  fromDate: number;
  fromKg: number;
  /** Días naturales entre la referencia y el último pesaje. */
  days: number;
}

/** Cambio del último peso frente al registro más reciente de al menos 30 días antes; `null` si aún no lo hay. */
export function weightChange(entries: WeightEntry[]): WeightChange | null {
  const last = entries[entries.length - 1];
  if (!last) return null;
  const ref = [...entries].reverse().find((e) => daysBetween(e.date, last.date) >= CHANGE_DAYS.min);
  if (!ref) return null;
  return {
    changeKg: Math.round((last.weightKg - ref.weightKg) * 100) / 100,
    fromDate: ref.date,
    fromKg: ref.weightKg,
    days: daysBetween(ref.date, last.date),
  };
}

/** Título de la cifra del cambio: «En 30 días» si la referencia tiene de 30 a 45 días; si no, «Desde el 8 oct». */
export function weightChangeTitle(change: WeightChange): string {
  return change.days <= CHANGE_DAYS.max ? 'En 30 días' : `Desde el ${formatShortDate(change.fromDate)}`;
}

/** «+0,4 kg», «−1,2 kg» o «0 kg». */
export function formatSignedWeight(kg: number, unit: Unit): string {
  const shown = toDisplay(Math.abs(kg), unit);
  if (shown === 0) return formatWeight(0, unit);
  return `${kg > 0 ? '+' : '−'}${formatNumber(shown)} ${unit}`;
}

export function bodyMetricValue(log: BodyLog, metric: BodyMetric): number | undefined {
  return metric === 'grasa' ? log.bodyFatPct : log.measurements?.[metric];
}

export function hasMeasurements(log: BodyLog): boolean {
  return BODY_METRICS.some((m) => bodyMetricValue(log, m.id) !== undefined);
}

/** Puntos de una medida, del más antiguo al más reciente. */
export function measurementSeries(logs: BodyLog[], metric: BodyMetric): ChartPoint[] {
  return logs
    .flatMap((l) => {
      const v = bodyMetricValue(l, metric);
      return v === undefined ? [] : [{ t: l.date, value: v }];
    })
    .sort((a, b) => a.t - b.t);
}

/** «Último: 82 cm · −2,5 cm desde el 8 nov»: último valor y cambio desde el primer registro. */
export function describeSince(series: ChartPoint[], format: (value: number) => string): string {
  if (series.length === 0) return 'Sin registros';
  const last = series[series.length - 1].value;
  if (series.length === 1) return `Último: ${format(last)} · primer registro`;
  const change = Math.round((last - series[0].value) * 100) / 100;
  const since = `desde el ${formatShortDate(series[0].t)}`;
  if (change === 0) return `Último: ${format(last)} · sin cambios ${since}`;
  return `Último: ${format(last)} · ${change > 0 ? '+' : '−'}${format(Math.abs(change))} ${since}`;
}

export function formatMetric(value: number, metric: BodyMetric): string {
  return `${formatNumber(value)} ${metric === 'grasa' ? '%' : 'cm'}`;
}

/** «Cintura 82 cm · Brazo 35,5 cm · % de grasa 18 %» */
export function describeMeasurements(log: BodyLog): string {
  return BODY_METRICS.flatMap((m) => {
    const v = bodyMetricValue(log, m.id);
    return v === undefined ? [] : [`${m.label} ${formatMetric(v, m.id)}`];
  }).join(' · ');
}

export type MeasurementForm = Record<BodyMetric, string>;

const toText = (v: number | undefined): string => (v === undefined ? '' : String(v).replace('.', ','));

/** Valores del formulario de un día (vacíos si no hay registro). */
export function measurementForm(log: BodyLog | undefined): MeasurementForm {
  return Object.fromEntries(BODY_METRICS.map((m) => [m.id, toText(log && bodyMetricValue(log, m.id))])) as MeasurementForm;
}

export interface MeasurementValues {
  bodyFatPct?: number;
  measurements: Partial<Record<MeasurementKey, number>>;
}

export type MeasurementParse = { ok: true; values: MeasurementValues } | { ok: false; invalid: BodyMetric[] };

/** Lee el formulario: los campos vacíos se omiten; los no válidos se devuelven para marcarlos. */
export function parseMeasurementForm(form: MeasurementForm): MeasurementParse {
  const values: MeasurementValues = { measurements: {} };
  const invalid: BodyMetric[] = [];
  for (const m of BODY_METRICS) {
    const text = form[m.id].trim();
    if (text === '') continue;
    const n = parseDecimal(text);
    if (m.id === 'grasa') {
      if (n === null || !isValidBodyFat(n)) invalid.push(m.id);
      else values.bodyFatPct = n;
    } else if (n === null || !isValidMeasurement(n)) invalid.push(m.id);
    else values.measurements[m.id] = n;
  }
  return invalid.length ? { ok: false, invalid } : { ok: true, values };
}

/** «mié, 9 dic»: el día de un formulario (`AAAA-MM-DD`) en los mensajes de «guardado». */
export function formatDayLabel(day: string): string {
  const bounds = dayBounds(day);
  return bounds ? new Date(bounds.noon).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }) : day;
}

/** Clave del día de un registro (hora local). */
export const logDay = (log: Pick<BodyLog, 'date'>): string => isoDate(log.date);
```

Notas:
- `dayBounds` construye las fechas con `new Date(año, mes, día, …)` en hora local y comprueba que el día existe (el 30 de febrero da `null`). `end` es la medianoche siguiente, no `start + 24 h`: el día del cambio de hora dura 23 o 25 horas.
- `daysBetween` compara fechas de calendario pasándolas a `Date.UTC`, así un día de 23 o 25 horas sigue contando como uno.
- `weightChart` calcula la media con **todos** los registros y luego recorta al periodo: el primer punto de «1M» lleva la media de sus 7 días aunque algunos caigan fuera del periodo.
- `weightChange` toma como referencia el pesaje más reciente de hace **30 días o más** y devuelve también cuántos días los separan. Si son más de 45 (`CHANGE_DAYS.max`), «En 30 días» sería engañoso: `weightChangeTitle` titula la cifra con la fecha de la referencia («Desde el 1 oct»).
- `currentAverage` da la media de 7 días del último pesaje solo si ese pesaje tiene 7 días o menos respecto a `now`; si no, la pantalla enseña «—» en vez de una media que ya no dice nada de hoy.

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/domain/body.test.ts && TZ=Europe/Madrid npx vitest run src/domain/body.test.ts && TZ=America/New_York npx vitest run src/domain/body.test.ts`
Expected: PASS en las tres zonas. Los casos de cambio de hora solo cruzan un cambio real con `TZ=Europe/Madrid`.

- [ ] **Step 5: Commit**

```bash
git add src/domain/body.ts src/domain/body.test.ts
git commit -m "feat: días en hora local, media móvil de 7 días, cambio en 30 días y medidas"
```

---

### Task 2: Dominio — fotos (tamaño, cuadrícula y comparador) y validación de la copia

**Files:**
- Create: `src/domain/photos.ts`
- Modify: `src/domain/backup.ts` (importar `POSES` y validar registros corporales y fotos)
- Test: `src/domain/photos.test.ts` (nuevo), `src/domain/backup.test.ts` (añadir)

**Interfaces:**
- Consumes: `isoDate` de `src/domain/format.ts`; el tipo `ProgressPhoto` de `src/db/types.ts`.
- Produces:
  - `type Pose = ProgressPhoto['pose']`; `POSES: { id: Pose; label: string }[]` (Frente, Lado, Espalda), `poseLabel(pose)`.
  - `PHOTO_MAX_SIDE = 1280`, `PHOTO_QUALITY = 0.82`, `fitWithin(width, height, maxSide = 1280): { width; height } | null` (nunca agranda; `null` con medidas no válidas).
  - `interface PhotoDay<T> { day; date; photos: T[] }`, `photosByDay(photos): PhotoDay<T>[]` (día más reciente primero; dentro, frente, lado, espalda).
  - `defaultComparison(photos, afterId?): { beforeId; afterId } | null` y `describeGap(days): string`.
  - `validateBackup` rechaza con `'Registros corporales no válidos'` y `'Fotos no válidas'`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/domain/photos.test.ts` (nuevo):

```ts
import { defaultComparison, describeGap, fitWithin, photosByDay, poseLabel } from './photos';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

test('fitWithin limita el lado largo a 1280 px sin agrandar', () => {
  expect(fitWithin(4032, 3024)).toEqual({ width: 1280, height: 960 });
  expect(fitWithin(3024, 4032)).toEqual({ width: 960, height: 1280 });
  expect(fitWithin(1280, 720)).toEqual({ width: 1280, height: 720 });
  expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  expect(fitWithin(5000, 3)).toEqual({ width: 1280, height: 1 });
  expect(fitWithin(2000, 1000, 500)).toEqual({ width: 500, height: 250 });
  expect(fitWithin(0, 600)).toBeNull();
  expect(fitWithin(Number.NaN, 600)).toBeNull();
});

test('photosByDay agrupa por día, del más reciente, y ordena las posturas', () => {
  const photos = [
    { id: 'l1', date: at(2026, 12, 1), pose: 'lado' as const },
    { id: 'f8', date: at(2026, 12, 8), pose: 'frente' as const },
    { id: 'f1', date: at(2026, 12, 1), pose: 'frente' as const },
    { id: 'e1', date: at(2026, 12, 1), pose: 'espalda' as const },
  ];
  expect(photosByDay(photos).map((g) => [g.day, g.photos.map((p) => p.id)])).toEqual([
    ['2026-12-08', ['f8']],
    ['2026-12-01', ['f1', 'l1', 'e1']],
  ]);
  expect(photosByDay([])).toEqual([]);
});

test('defaultComparison: la más reciente frente a la más antigua de la misma postura', () => {
  const photos = [
    { id: 'f-oct', date: at(2026, 10, 1), pose: 'frente' as const },
    { id: 'l-sep', date: at(2026, 9, 1), pose: 'lado' as const },
    { id: 'f-nov', date: at(2026, 11, 1), pose: 'frente' as const },
    { id: 'f-dic', date: at(2026, 12, 1), pose: 'frente' as const },
  ];
  expect(defaultComparison(photos)).toEqual({ beforeId: 'f-oct', afterId: 'f-dic' });
  expect(defaultComparison(photos, 'f-nov')).toEqual({ beforeId: 'f-oct', afterId: 'f-nov' });
  // sin otra foto de lado anterior: la más antigua de las demás
  expect(defaultComparison(photos, 'l-sep')).toEqual({ beforeId: 'f-oct', afterId: 'l-sep' });
  expect(defaultComparison(photos, 'no-existe')).toEqual({ beforeId: 'f-oct', afterId: 'f-dic' });
  expect(defaultComparison([photos[0]])).toBeNull();
});

test('poseLabel y describeGap', () => {
  expect(poseLabel('espalda')).toBe('Espalda');
  expect(describeGap(0)).toBe('Las dos fotos son del mismo día');
  expect(describeGap(1)).toBe('1 día entre las dos fotos');
  expect(describeGap(-61)).toBe('61 días entre las dos fotos');
});
```

Añadir al final de `src/domain/backup.test.ts`:

```ts
test('rechaza registros corporales y fotos que la pestaña Cuerpo no podría mostrar', () => {
  const b = valid();
  const withData = (patch: Record<string, unknown>) => validateBackup({ ...b, data: { ...b.data, ...patch } });
  const log = { id: 'l', date: 1, weightKg: 80, bodyFatPct: 18, measurements: { cintura: 82 } };
  const photo = { id: 'p', date: 1, pose: 'frente', dataUrl: 'data:image/jpeg;base64,aG9sYQ==' };
  expect(withData({ bodyLogs: [log, { id: 'm', date: 2 }], photos: [photo] }).ok).toBe(true);
  const badLogs = 'Registros corporales no válidos';
  expect(withData({ bodyLogs: [{ ...log, date: '1' }] })).toEqual({ ok: false, error: badLogs });
  expect(withData({ bodyLogs: [{ ...log, weightKg: '80' }] })).toEqual({ ok: false, error: badLogs });
  expect(withData({ bodyLogs: [{ ...log, bodyFatPct: null }] })).toEqual({ ok: false, error: badLogs });
  expect(withData({ bodyLogs: [{ ...log, measurements: { cintura: '82' } }] })).toEqual({ ok: false, error: badLogs });
  expect(withData({ bodyLogs: [{ ...log, measurements: [82] }] })).toEqual({ ok: false, error: badLogs });
  expect(withData({ photos: [{ ...photo, pose: 'perfil' }] })).toEqual({ ok: false, error: 'Fotos no válidas' });
  expect(withData({ photos: [{ ...photo, date: undefined }] })).toEqual({ ok: false, error: 'Fotos no válidas' });
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/domain/photos.test.ts src/domain/backup.test.ts`
Expected: FAIL (`Failed to resolve import "./photos"` y, en `backup.test.ts`, el test nuevo: hoy se aceptan registros con `date: '1'`).

- [ ] **Step 3: Implementar**

`src/domain/photos.ts` (nuevo):

```ts
import type { ProgressPhoto } from '../db/types';
import { isoDate } from './format';

export type Pose = ProgressPhoto['pose'];
export const POSES: { id: Pose; label: string }[] = [
  { id: 'frente', label: 'Frente' },
  { id: 'lado', label: 'Lado' },
  { id: 'espalda', label: 'Espalda' },
];
export const poseLabel = (pose: Pose): string => POSES.find((p) => p.id === pose)?.label ?? pose;

/** Lado largo máximo de una foto guardada, en píxeles. */
export const PHOTO_MAX_SIDE = 1280;
/** Calidad JPEG (0–1): buen detalle con unos 150–300 kB por foto. */
export const PHOTO_QUALITY = 0.82;

/** Tamaño para que el lado largo no pase de `maxSide`, sin agrandar nunca; `null` si las medidas no son válidas. */
export function fitWithin(width: number, height: number, maxSide = PHOTO_MAX_SIDE): { width: number; height: number } | null {
  if (!(width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height))) return null;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

type PhotoRef = Pick<ProgressPhoto, 'id' | 'date' | 'pose'>;

const poseOrder = (p: Pose) => POSES.findIndex((x) => x.id === p);
/** Del más reciente al más antiguo; el mismo día, en el orden frente, lado, espalda. */
const newestFirst = (a: PhotoRef, b: PhotoRef) => b.date - a.date || poseOrder(a.pose) - poseOrder(b.pose);

export interface PhotoDay<T> {
  day: string;
  date: number;
  photos: T[];
}

/** Fotos agrupadas por día (hora local), del día más reciente al más antiguo. */
export function photosByDay<T extends PhotoRef>(photos: T[]): PhotoDay<T>[] {
  const groups: PhotoDay<T>[] = [];
  for (const p of [...photos].sort(newestFirst)) {
    const day = isoDate(p.date);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.photos.push(p);
    else groups.push({ day, date: p.date, photos: [p] });
  }
  return groups;
}

/**
 * Pareja por defecto del comparador. «Después» es `afterId` si existe o la foto más reciente; «antes», la foto más
 * antigua con la misma postura y fecha anterior o, si no la hay, la más antigua de las demás. `null` con menos de dos fotos.
 */
export function defaultComparison(photos: PhotoRef[], afterId?: string): { beforeId: string; afterId: string } | null {
  if (photos.length < 2) return null;
  const sorted = [...photos].sort(newestFirst);
  const after = sorted.find((p) => p.id === afterId) ?? sorted[0];
  const others = sorted.filter((p) => p.id !== after.id).reverse(); // de la más antigua a la más reciente
  const before = others.find((p) => p.pose === after.pose && p.date < after.date) ?? others[0];
  return { beforeId: before.id, afterId: after.id };
}

/** Texto con los días que separan dos fotos. */
export function describeGap(days: number): string {
  const n = Math.abs(days);
  if (n === 0) return 'Las dos fotos son del mismo día';
  return n === 1 ? '1 día entre las dos fotos' : `${n} días entre las dos fotos`;
}
```

En `src/domain/backup.ts`, sustituir:

```ts
import { isoDate } from './format';
```

por:

```ts
import { isoDate } from './format';
import { POSES } from './photos';
```

En `src/domain/backup.ts`, sustituir:

```ts
  const photos = data.photos as Record<string, unknown>[];
  if (!photos.every((p) => typeof p.dataUrl === 'string')) return { ok: false, error: 'Fotos no válidas' };
```

por:

```ts
  const bodyLogs = data.bodyLogs as Record<string, unknown>[];
  const optionalNumber = (v: unknown) => v === undefined || (typeof v === 'number' && Number.isFinite(v));
  const validMeasurements = (m: unknown) => m === undefined || (isObject(m) && Object.values(m).every(optionalNumber));
  if (!bodyLogs.every((l) => typeof l.date === 'number' && optionalNumber(l.weightKg) && optionalNumber(l.bodyFatPct) && validMeasurements(l.measurements))) {
    return { ok: false, error: 'Registros corporales no válidos' };
  }
  const poses: string[] = POSES.map((p) => p.id);
  const photos = data.photos as Record<string, unknown>[];
  if (!photos.every((p) => typeof p.dataUrl === 'string' && typeof p.date === 'number' && typeof p.pose === 'string' && poses.includes(p.pose))) {
    return { ok: false, error: 'Fotos no válidas' };
  }
```

La comprobación siguiente (`PHOTO_DATA_URL`, «La copia tiene fotos dañadas.») se queda como está. `POSES` es un valor de `src/domain`, no de `src/db/types.ts`, así que la regla de importar solo tipos de `types.ts` se sigue cumpliendo.

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run src/domain && TZ=Europe/Madrid npx vitest run src/domain && TZ=America/New_York npx vitest run src/domain`
Expected: PASS en las tres zonas (también los tests de copia que ya existían).

- [ ] **Step 5: Commit**

```bash
git add src/domain/photos.ts src/domain/photos.test.ts src/domain/backup.ts src/domain/backup.test.ts
git commit -m "feat: tamaño máximo de las fotos, cuadrícula por día, pareja del comparador y validación de la copia"
```

---

### Task 3: Repositorio — registros corporales por día y fotos

**Files:**
- Create: `src/db/body.ts`
- Test: `src/db/body.test.ts` (nuevo), `src/db/backup.test.ts` (añadir la ida y vuelta con fotos)

**Interfaces:**
- Consumes: `db` (`bodyLogs` y `photos`, índice `date`), `newId`; `cleanLog`, `dayBounds`, `isValidBodyWeight`, `isValidBodyFat`, `isValidMeasurement`, `DayBounds`, `MeasurementValues` (tarea 1); `POSES`, `Pose` (tarea 2); `isoDate`.
- Produces:
  - `getBodyLogs(): Promise<BodyLog[]>` (del más antiguo al más reciente).
  - `logWeight(day: string, weightKg: number, now = Date.now()): Promise<void>` (crea o actualiza el registro del día; errores `'Peso no válido'`, `'Elige una fecha válida'`, `'La fecha no puede ser futura'`).
  - `saveMeasurements(day: string, values: MeasurementValues, now = Date.now()): Promise<void>` (sustituye grasa y medidas del día, conserva el peso; errores `'% de grasa no válido'`, `'Medida no válida'` y los de fecha).
  - `deleteWeight(id: string): Promise<void>`.
  - `QUOTA_MESSAGE`, `isQuotaError(e: unknown): boolean`.
  - `getPhotos(): Promise<ProgressPhoto[]>` (de la más reciente a la más antigua), `addPhoto({ day, pose, blob }, now = Date.now()): Promise<string>` (devuelve el id; error `'Postura no válida'`, los de fecha y `QUOTA_MESSAGE` sin espacio), `deletePhoto(id): Promise<void>`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/db/body.test.ts` (nuevo):

```ts
import Dexie from 'dexie';
import { addPhoto, deletePhoto, deleteWeight, getBodyLogs, getPhotos, isQuotaError, logWeight, QUOTA_MESSAGE, saveMeasurements } from './body';
import { db } from './db';
import { resetAndSeed } from '../test/db';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const NOW = at(2026, 12, 9, 9); // miércoles 9 de diciembre de 2026, 09:00

beforeEach(resetAndSeed);

test('logWeight guarda un registro por día, a mediodía, y actualiza si ya existe', async () => {
  await logWeight('2026-12-08', 80.4, NOW);
  await logWeight('2026-12-09', 80, NOW);
  await logWeight('2026-12-08', 80.2, NOW);
  const logs = await getBodyLogs();
  expect(logs.map((l) => [l.date, l.weightKg])).toEqual([
    [at(2026, 12, 8), 80.2],
    [at(2026, 12, 9), 80],
  ]);
});

test('logWeight conserva las medidas del día', async () => {
  await saveMeasurements('2026-12-08', { measurements: { cintura: 82 } }, NOW);
  await logWeight('2026-12-08', 80, NOW);
  const [log] = await getBodyLogs();
  expect(log).toMatchObject({ weightKg: 80, measurements: { cintura: 82 } });
});

test('logWeight valida el peso y la fecha', async () => {
  await expect(logWeight('2026-12-09', 10, NOW)).rejects.toThrow('Peso no válido');
  await expect(logWeight('2026-12-10', 80, NOW)).rejects.toThrow('La fecha no puede ser futura');
  await expect(logWeight('2026-02-30', 80, NOW)).rejects.toThrow('Elige una fecha válida');
  expect(await db.bodyLogs.count()).toBe(0);
});

test('saveMeasurements sustituye las medidas del día y conserva el peso', async () => {
  await logWeight('2026-12-08', 80, NOW);
  await saveMeasurements('2026-12-08', { bodyFatPct: 18, measurements: { cintura: 82, brazo: 35 } }, NOW);
  await saveMeasurements('2026-12-08', { measurements: { cintura: 81.5 } }, NOW);
  const [log] = await getBodyLogs();
  expect(log).toEqual({ id: log.id, date: at(2026, 12, 8), weightKg: 80, measurements: { cintura: 81.5 } });
});

test('saveMeasurements vacío borra el registro si no tiene peso', async () => {
  await saveMeasurements('2026-12-08', { bodyFatPct: 18, measurements: {} }, NOW);
  expect(await db.bodyLogs.count()).toBe(1);
  await saveMeasurements('2026-12-08', { measurements: {} }, NOW);
  expect(await db.bodyLogs.count()).toBe(0);
  await saveMeasurements('2026-12-07', { measurements: {} }, NOW); // sin registro: no crea nada
  expect(await db.bodyLogs.count()).toBe(0);
});

test('saveMeasurements valida los valores', async () => {
  await expect(saveMeasurements('2026-12-08', { bodyFatPct: 90, measurements: {} }, NOW)).rejects.toThrow('% de grasa no válido');
  await expect(saveMeasurements('2026-12-08', { measurements: { cintura: 2 } }, NOW)).rejects.toThrow('Medida no válida');
  await expect(saveMeasurements('2026-12-10', { measurements: { cintura: 80 } }, NOW)).rejects.toThrow('La fecha no puede ser futura');
});

test('deleteWeight quita el peso y borra el registro si queda vacío', async () => {
  await logWeight('2026-12-08', 80, NOW);
  await saveMeasurements('2026-12-08', { measurements: { cintura: 82 } }, NOW);
  await logWeight('2026-12-09', 79.8, NOW);
  const [withMeasures, onlyWeight] = await getBodyLogs();
  await deleteWeight(withMeasures.id);
  await deleteWeight(onlyWeight.id);
  await deleteWeight('no-existe');
  expect(await getBodyLogs()).toEqual([{ id: withMeasures.id, date: at(2026, 12, 8), measurements: { cintura: 82 } }]);
});

test('addPhoto guarda la foto con la fecha del día y getPhotos las da de la más reciente a la más antigua', async () => {
  // En jsdom, fake-indexeddb no conserva el contenido de un Blob: aquí se comprueban los metadatos
  const blob = new Blob(['jpeg'], { type: 'image/jpeg' });
  const older = await addPhoto({ day: '2026-11-08', pose: 'frente', blob }, NOW);
  const newer = await addPhoto({ day: '2026-12-09', pose: 'lado', blob }, NOW);
  const photos = await getPhotos();
  expect(photos.map((p) => [p.id, p.date, p.pose])).toEqual([
    [newer, at(2026, 12, 9), 'lado'],
    [older, at(2026, 11, 8), 'frente'],
  ]);
  await deletePhoto(older);
  expect((await getPhotos()).map((p) => p.id)).toEqual([newer]);
});

test('addPhoto valida la postura y la fecha', async () => {
  const blob = new Blob(['jpeg'], { type: 'image/jpeg' });
  await expect(addPhoto({ day: '2026-12-10', pose: 'frente', blob }, NOW)).rejects.toThrow('La fecha no puede ser futura');
  await expect(addPhoto({ day: '2026-12-09', pose: 'perfil' as 'frente', blob }, NOW)).rejects.toThrow('Postura no válida');
});

test('sin espacio, addPhoto lanza un mensaje claro', async () => {
  vi.spyOn(db.photos, 'add').mockRejectedValue(new Dexie.QuotaExceededError('quota'));
  await expect(addPhoto({ day: '2026-12-09', pose: 'frente', blob: new Blob(['x']) }, NOW)).rejects.toThrow(QUOTA_MESSAGE);
});

test('isQuotaError reconoce el error directo y el envuelto por Dexie', () => {
  expect(isQuotaError(new DOMException('lleno', 'QuotaExceededError'))).toBe(true);
  expect(isQuotaError(new Dexie.AbortError('abortada', new DOMException('lleno', 'QuotaExceededError')))).toBe(true);
  expect(isQuotaError(new Error('otro'))).toBe(false);
  expect(isQuotaError(undefined)).toBe(false);
});
```

En `src/db/backup.test.ts`, sustituir:

```ts
import { getSettings, updateSettings } from './settings';
```

por:

```ts
import { getSettings, updateSettings } from './settings';
import type { ProgressPhoto } from './types';
```

Añadir al final de `src/db/backup.test.ts`:

```ts
test('exportar con fotos e importar conserva los bytes de cada JPEG y los registros corporales', async () => {
  const log = { id: 'b2', date: 2, weightKg: 79.5, bodyFatPct: 18, measurements: { cintura: 82 } };
  await db.bodyLogs.add(log);
  const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  // fake-indexeddb no conserva el contenido de un Blob en jsdom: se finge la lectura y se espía la escritura
  vi.spyOn(db.photos, 'toArray').mockResolvedValue([{ id: 'p1', date: 3, pose: 'lado', blob: new Blob([bytes], { type: 'image/jpeg' }) }]);
  const json = JSON.parse(JSON.stringify(await exportBackup(true)));
  expect(json.includesPhotos).toBe(true);
  expect(json.data.photos).toEqual([{ id: 'p1', date: 3, pose: 'lado', dataUrl: 'data:image/jpeg;base64,/9j/2Q==' }]);
  expect(validateBackup(json).ok).toBe(true);

  await resetDb();
  const put = vi.spyOn(db.photos, 'bulkPut').mockResolvedValue('p1');
  await importBackup(json);
  expect(await db.bodyLogs.toArray()).toEqual([log]);
  const [row] = put.mock.calls[0][0] as ProgressPhoto[];
  expect(row).toMatchObject({ id: 'p1', date: 3, pose: 'lado' });
  expect(row.blob.type).toBe('image/jpeg');
  expect(new Uint8Array(await row.blob.arrayBuffer())).toEqual(bytes);
});
```

Este último test pasa ya con el código de la copia (que exporta `bodyLogs` y `photos` desde la fase 1): documenta la ida y vuelta que el diseño promete y protege contra regresiones.

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/db/body.test.ts src/db/backup.test.ts`
Expected: FAIL (`Failed to resolve import "./body"`); `backup.test.ts` pasa.

- [ ] **Step 3: Implementar**

`src/db/body.ts` (nuevo):

```ts
import { db } from './db';
import { newId } from './id';
import type { BodyLog, ProgressPhoto } from './types';
import { cleanLog, dayBounds, isValidBodyFat, isValidBodyWeight, isValidMeasurement, type DayBounds, type MeasurementValues } from '../domain/body';
import { isoDate } from '../domain/format';
import { POSES, type Pose } from '../domain/photos';

/** Día válido y no futuro (`AAAA-MM-DD`, hora local). */
function requireDay(day: string, now: number): DayBounds {
  const bounds = dayBounds(day);
  if (!bounds) throw new Error('Elige una fecha válida');
  if (day > isoDate(now)) throw new Error('La fecha no puede ser futura');
  return bounds;
}

function logOfDay({ start, end }: DayBounds): Promise<BodyLog | undefined> {
  return db.bodyLogs.where('date').between(start, end, true, false).first();
}

/** Todos los registros corporales, del más antiguo al más reciente. */
export async function getBodyLogs(): Promise<BodyLog[]> {
  return db.bodyLogs.orderBy('date').toArray();
}

/** Guarda el peso del día (un registro por día: si ya existe, se actualiza). */
export async function logWeight(day: string, weightKg: number, now: number = Date.now()): Promise<void> {
  if (!isValidBodyWeight(weightKg)) throw new Error('Peso no válido');
  const bounds = requireDay(day, now);
  await db.transaction('rw', db.bodyLogs, async () => {
    const existing = await logOfDay(bounds);
    if (existing) await db.bodyLogs.update(existing.id, { weightKg });
    else await db.bodyLogs.add({ id: newId(), date: bounds.noon, weightKg });
  });
}

/** Sustituye el % de grasa y las medidas del día; lo que no venga se borra. El peso del día no se toca. */
export async function saveMeasurements(day: string, values: MeasurementValues, now: number = Date.now()): Promise<void> {
  if (values.bodyFatPct !== undefined && !isValidBodyFat(values.bodyFatPct)) throw new Error('% de grasa no válido');
  if (Object.values(values.measurements).some((cm) => cm !== undefined && !isValidMeasurement(cm))) throw new Error('Medida no válida');
  const bounds = requireDay(day, now);
  await db.transaction('rw', db.bodyLogs, async () => {
    const existing = await logOfDay(bounds);
    const next = cleanLog({
      id: existing?.id ?? newId(),
      date: existing?.date ?? bounds.noon,
      weightKg: existing?.weightKg,
      bodyFatPct: values.bodyFatPct,
      measurements: values.measurements,
    });
    if (next) await db.bodyLogs.put(next);
    else if (existing) await db.bodyLogs.delete(existing.id);
  });
}

/** Quita el peso de un registro; si no le queda nada más, borra el registro. */
export async function deleteWeight(id: string): Promise<void> {
  await db.transaction('rw', db.bodyLogs, async () => {
    const log = await db.bodyLogs.get(id);
    if (!log) return;
    const next = cleanLog({ ...log, weightKg: undefined });
    if (next) await db.bodyLogs.put(next);
    else await db.bodyLogs.delete(id);
  });
}

export const QUOTA_MESSAGE =
  'No queda espacio en el móvil para guardar la foto. Borra fotos antiguas o libera espacio en el teléfono y vuelve a intentarlo.';

/** `QuotaExceededError` del navegador, también cuando Dexie lo envuelve (`inner`) al abortar la transacción. */
export function isQuotaError(e: unknown): boolean {
  let current: unknown = e;
  for (let depth = 0; current && depth < 4; depth++) {
    if ((current as { name?: unknown }).name === 'QuotaExceededError') return true;
    current = (current as { inner?: unknown }).inner;
  }
  return false;
}

/** Fotos, de la más reciente a la más antigua. */
export async function getPhotos(): Promise<ProgressPhoto[]> {
  return db.photos.orderBy('date').reverse().toArray();
}

/** Guarda una foto ya comprimida con la fecha del día (mediodía local). Sin espacio, lanza un error con `QUOTA_MESSAGE`. */
export async function addPhoto(photo: { day: string; pose: Pose; blob: Blob }, now: number = Date.now()): Promise<string> {
  if (!POSES.some((p) => p.id === photo.pose)) throw new Error('Postura no válida');
  const { noon } = requireDay(photo.day, now);
  const id = newId();
  try {
    await db.photos.add({ id, date: noon, pose: photo.pose, blob: photo.blob });
  } catch (e) {
    if (isQuotaError(e)) throw new Error(QUOTA_MESSAGE);
    throw e;
  }
  return id;
}

export async function deletePhoto(id: string): Promise<void> {
  await db.photos.delete(id);
}
```

Notas:
- `logOfDay` busca por el índice `date` en `[medianoche, medianoche siguiente)`, así encuentra el registro del día aunque se hubiera guardado con otra hora (por ejemplo, desde una copia).
- `saveMeasurements` usa `put` con el registro limpio (`cleanLog`) en vez de `update`: así una medida que se vacía desaparece del objeto en lugar de quedarse como `undefined`.
- Dexie lanza `QuotaExceededError` directamente o, si la transacción se aborta, un `AbortError` con el original en `inner`: `isQuotaError` mira los dos.

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run src/db && TZ=America/New_York npx vitest run src/db/body.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db/body.ts src/db/body.test.ts src/db/backup.test.ts
git commit -m "feat: repositorio del cuerpo con un registro por día, fotos y aviso de falta de espacio"
```

---

### Task 4: Compresión de fotos (JPEG, lado largo de 1280 px)

**Files:**
- Create: `src/features/body/imageCanvas.ts`, `src/features/body/compressPhoto.ts`
- Test: `src/features/body/compressPhoto.test.ts`

**Interfaces:**
- Consumes: `fitWithin`, `PHOTO_MAX_SIDE`, `PHOTO_QUALITY` (tarea 2).
- Produces:
  - `imageCanvas.ts`: `interface DecodedImage { source: CanvasImageSource; width; height; close(): void }`, `decodeImage(file: Blob): Promise<DecodedImage>`, `encodeJpeg(source, width, height, quality): Promise<Blob>`. Es el único archivo con `createImageBitmap`, `new Image()` y `<canvas>`.
  - `compressPhoto.ts`: `compressPhoto(file: Blob): Promise<Blob>` y los mensajes `NOT_AN_IMAGE`, `UNREADABLE_PHOTO`, `COMPRESS_FAILED`.

- [ ] **Step 1: Escribir el test que falla**

`src/features/body/compressPhoto.test.ts` (nuevo):

```ts
import { COMPRESS_FAILED, compressPhoto, NOT_AN_IMAGE, UNREADABLE_PHOTO } from './compressPhoto';
import { decodeImage, encodeJpeg } from './imageCanvas';

// jsdom no tiene createImageBitmap ni canvas: se sustituye el módulo que usa esas APIs.
vi.mock('./imageCanvas', () => ({ decodeImage: vi.fn(), encodeJpeg: vi.fn() }));
beforeEach(() => vi.resetAllMocks());

const photo = new File(['raw'], 'foto.jpg', { type: 'image/jpeg' });
const jpeg = new Blob(['jpeg'], { type: 'image/jpeg' });

function decoded(width: number, height: number) {
  const close = vi.fn();
  vi.mocked(decodeImage).mockResolvedValue({ source: {} as CanvasImageSource, width, height, close });
  return close;
}

test('reduce una foto vertical de 3024 × 4032 a 960 × 1280 en JPEG y libera la imagen', async () => {
  const close = decoded(3024, 4032);
  vi.mocked(encodeJpeg).mockResolvedValue(jpeg);
  await expect(compressPhoto(photo)).resolves.toBe(jpeg);
  expect(decodeImage).toHaveBeenCalledWith(photo);
  expect(encodeJpeg).toHaveBeenCalledWith(expect.anything(), 960, 1280, 0.82);
  expect(close).toHaveBeenCalledTimes(1);
});

test('una foto pequeña no se agranda', async () => {
  decoded(800, 600);
  vi.mocked(encodeJpeg).mockResolvedValue(jpeg);
  await compressPhoto(photo);
  expect(encodeJpeg).toHaveBeenCalledWith(expect.anything(), 800, 600, 0.82);
});

test('rechaza lo que no es una imagen sin intentar decodificarlo', async () => {
  await expect(compressPhoto(new File(['{}'], 'copia.json', { type: 'application/json' }))).rejects.toThrow(NOT_AN_IMAGE);
  expect(decodeImage).not.toHaveBeenCalled();
});

test('si no se puede decodificar (p. ej. HEIC en Chrome), dice cómo arreglarlo', async () => {
  vi.mocked(decodeImage).mockRejectedValue(new DOMException('bad', 'EncodingError'));
  await expect(compressPhoto(new File(['raw'], 'IMG_0001.HEIC', { type: 'image/heic' }))).rejects.toThrow(UNREADABLE_PHOTO);
  expect(UNREADABLE_PHOTO).toContain('Elige otra foto');
  expect(UNREADABLE_PHOTO).toContain('«Más compatible»');
});

test('si falla la codificación, libera la imagen igualmente', async () => {
  const close = decoded(2000, 1000);
  vi.mocked(encodeJpeg).mockRejectedValue(new Error('toBlob null'));
  await expect(compressPhoto(photo)).rejects.toThrow(COMPRESS_FAILED);
  expect(close).toHaveBeenCalledTimes(1);
});

test('una imagen sin medidas no se guarda', async () => {
  const close = decoded(0, 0);
  await expect(compressPhoto(photo)).rejects.toThrow(UNREADABLE_PHOTO);
  expect(encodeJpeg).not.toHaveBeenCalled();
  expect(close).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/features/body/compressPhoto.test.ts`
Expected: FAIL (`Failed to resolve import "./compressPhoto"`).

- [ ] **Step 3: Implementar**

`src/features/body/imageCanvas.ts` (nuevo):

```ts
// Única pieza que toca APIs de imagen del navegador (createImageBitmap, <img>, <canvas>). jsdom no las tiene:
// los tests sustituyen este módulo con vi.mock y la prueba E2E la ejercita en Chromium.

/** Imagen decodificada lista para dibujar. `close()` libera la memoria y la URL temporal, si la hubo. */
export interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

/** Decodifica la imagen respetando la orientación EXIF (las fotos del móvil vienen giradas en los metadatos). */
export async function decodeImage(file: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Algunos navegadores no decodifican ciertos formatos con createImageBitmap: se prueba con <img>.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

/** Dibuja la imagen a `width × height` sobre fondo blanco (las transparencias no existen en JPEG) y la codifica en JPEG. */
export function encodeJpeg(source: CanvasImageSource, width: number, height: number, quality: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('El navegador no permite procesar imágenes'));
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        // Libera la memoria del lienzo enseguida (iOS limita la memoria total de los canvas).
        canvas.width = 0;
        canvas.height = 0;
        if (blob) resolve(blob);
        else reject(new Error('No se pudo crear el JPEG'));
      },
      'image/jpeg',
      quality,
    );
  });
}
```

`src/features/body/compressPhoto.ts` (nuevo):

```ts
import { decodeImage, encodeJpeg, type DecodedImage } from './imageCanvas';
import { fitWithin, PHOTO_MAX_SIDE, PHOTO_QUALITY } from '../../domain/photos';

export const NOT_AN_IMAGE = 'El archivo elegido no es una imagen.';
/** Suele ser una foto HEIC (iPhone) en un navegador que no la abre: el mensaje dice cómo evitarlo. */
export const UNREADABLE_PHOTO =
  'No se pudo abrir la foto: puede que esté en HEIC, un formato que este navegador no lee. Elige otra foto o pon la cámara en JPEG ' +
  '(en el iPhone: Ajustes › Cámara › Formatos › «Más compatible») y hazla de nuevo.';
export const COMPRESS_FAILED = 'No se pudo preparar la foto para guardarla. Vuelve a intentarlo.';

/**
 * Convierte la foto elegida en un JPEG con el lado largo de 1280 px como máximo. Al volver a codificarla se pierden
 * los metadatos EXIF (también la ubicación GPS).
 */
export async function compressPhoto(file: Blob): Promise<Blob> {
  if (file.type && !file.type.startsWith('image/')) throw new Error(NOT_AN_IMAGE);
  let image: DecodedImage;
  try {
    image = await decodeImage(file);
  } catch {
    throw new Error(UNREADABLE_PHOTO);
  }
  try {
    const size = fitWithin(image.width, image.height, PHOTO_MAX_SIDE);
    if (!size) throw new Error(UNREADABLE_PHOTO);
    return await encodeJpeg(image.source, size.width, size.height, PHOTO_QUALITY).catch(() => {
      throw new Error(COMPRESS_FAILED);
    });
  } finally {
    image.close();
  }
}
```

Notas:
- `imageCanvas.ts` no tiene test unitario: jsdom no tiene `createImageBitmap` ni un canvas que dibuje. Lo cubre la prueba E2E de la tarea 10 en Chromium: una imagen de 2000 × 1500 se guarda como JPEG de 1280 × 960, y un JPEG de 32 × 16 con orientación EXIF 6 se guarda ya girado, en vertical (16 × 32).
- HEIC: al elegir una foto con `accept="image/*"`, Safari en el iPhone la entrega ya convertida a JPEG, pero otros navegadores (Chrome en Android con fotos pasadas desde un iPhone, por ejemplo) no la decodifican. Entonces el usuario ve `UNREADABLE_PHOTO`, que dice cómo arreglarlo: elegir otra foto o poner la cámara en JPEG (en el iPhone, Ajustes › Cámara › Formatos › «Más compatible»).
- `canvas.width = 0` tras `toBlob` libera la memoria del lienzo enseguida; iOS limita la memoria total de los canvas.

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/features/body/compressPhoto.test.ts && npm run typecheck`
Expected: PASS (6 tests) y sin errores de tipos.

- [ ] **Step 5: Commit**

```bash
git add src/features/body/imageCanvas.ts src/features/body/compressPhoto.ts src/features/body/compressPhoto.test.ts
git commit -m "feat: compresión de fotos a JPEG con el lado largo de 1280 px"
```

---

### Task 5: Componentes compartidos — media móvil en la gráfica, carga perezosa, imágenes de Blob, «hoy» que sigue al reloj e iconos

**Files:**
- Modify: `src/components/chartTheme.ts` (color `muted`), `src/components/TrendChart.tsx` (segunda línea opcional), `src/components/Icon.tsx` (iconos `camera` e `image`)
- Create: `src/components/LazyTrendChart.tsx`, `src/components/BlobImage.tsx`, `src/components/useToday.ts`
- Modify: `src/app/styles/tokens.css` (`--chart-muted`), `src/app/styles/components.css` (leyenda y hueco de carga)
- Test: `src/components/chartTheme.test.ts` (reescribir), `src/components/TrendChart.test.tsx` (añadir), `src/components/LazyTrendChart.test.tsx`, `src/components/BlobImage.test.tsx`, `src/components/useToday.test.tsx` (nuevos)

**Interfaces:**
- Consumes: `timeDomain`, `ChartPoint` (fase 2); `formatDate`, `formatShortDate`, `isoDate`, `formatNumber`.
- Produces:
  - `ChartTheme` gana `muted` (variable `--chart-muted`).
  - `interface TrendChartProps { title; summary; points; formatValue; height?; average?: { label: string; points: ChartPoint[] }; valueLabel?: string }` exportada desde `TrendChart.tsx`. Sin `average`, el dibujo es el de la fase 2; con `average`, los pesajes solo como puntos tenues (sin línea que los una), la media como línea, leyenda y una tercera columna en la tabla (cabeceras «Fecha», `valueLabel` y `average.label`). `valueLabel` vale «Valor» por defecto.
  - `LazyTrendChart(props: TrendChartProps)`: la misma gráfica cargada con `React.lazy`. Mientras carga pinta `<div className="chart-placeholder">` del alto de la gráfica.
  - `BlobImage({ id, blob, alt, className?, loading? })`: `<img decoding="async">` con URL de objeto creada en un efecto que depende solo de `id` y revocada en la limpieza. `loading="lazy"` en las cuadrículas.
  - `useToday(): string`: el día de hoy (`AAAA-MM-DD`, hora local), calculado en cada render con `useSyncExternalStore` y repintado al volver a la app (`visibilitychange` o `focus`).
  - `Icon` acepta `camera` e `image`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/components/chartTheme.test.ts` (archivo completo):

```ts
import { readChartTheme } from './chartTheme';

afterEach(() => document.documentElement.removeAttribute('style'));

test('readChartTheme lee las variables CSS del documento', () => {
  const root = document.documentElement;
  root.style.setProperty('--chart-series', ' rgb(1, 2, 3) ');
  root.style.setProperty('--chart-muted', 'rgb(13, 14, 15)');
  root.style.setProperty('--chart-grid', 'rgb(4, 5, 6)');
  root.style.setProperty('--chart-axis', 'rgb(7, 8, 9)');
  root.style.setProperty('--chart-surface', 'rgb(10, 11, 12)');
  expect(readChartTheme()).toEqual({
    series: 'rgb(1, 2, 3)',
    muted: 'rgb(13, 14, 15)',
    grid: 'rgb(4, 5, 6)',
    axis: 'rgb(7, 8, 9)',
    surface: 'rgb(10, 11, 12)',
  });
});

test('sin variables definidas usa currentColor', () => {
  expect(readChartTheme()).toEqual({ series: 'currentColor', muted: 'currentColor', grid: 'currentColor', axis: 'currentColor', surface: 'currentColor' });
});
```

Añadir al final de `src/components/TrendChart.test.tsx`:

```tsx
test('con media móvil dibuja dos líneas, una leyenda y una columna más en la tabla', () => {
  const weights = [
    { t: at(2026, 12, 1), value: 80 },
    { t: at(2026, 12, 2), value: 82 },
    { t: at(2026, 12, 3), value: 78 },
  ];
  const average = { label: 'Media 7 días', points: [{ t: at(2026, 12, 1), value: 80 }, { t: at(2026, 12, 2), value: 81 }, { t: at(2026, 12, 3), value: 80 }] };
  const { container } = render(<TrendChart title="Peso corporal" summary="Último: 78 kg" points={weights} formatValue={kg} valueLabel="Peso" average={average} />);
  const curves = container.querySelectorAll('.recharts-line-curve');
  expect(curves).toHaveLength(2);
  expect(curves[0]).toHaveAttribute('stroke', 'none'); // los pesos: puntos tenues, sin línea que los una
  expect(curves[1]).not.toHaveAttribute('stroke', 'none'); // la media: la línea principal
  expect(container.querySelectorAll('.recharts-line-dots circle')).toHaveLength(3); // solo los pesos llevan puntos
  expect(screen.getByText('Media 7 días', { selector: '.chart-legend span' })).toBeInTheDocument();
  const table = screen.getByRole('table', { name: 'Peso corporal' });
  expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Fecha', 'Peso', 'Media 7 días']);
  expect(within(table).getAllByRole('row')[2]).toHaveTextContent('82 kg81 kg');
});
```

`src/components/LazyTrendChart.test.tsx` (nuevo):

```tsx
import { render, screen } from '@testing-library/react';
import { LazyTrendChart } from './LazyTrendChart';

test('carga la gráfica bajo demanda', async () => {
  const { container } = render(
    <LazyTrendChart title="Cintura" summary="Último: 82 cm" points={[{ t: new Date(2026, 11, 8, 12).getTime(), value: 82 }]} formatValue={(v) => `${v} cm`} />,
  );
  expect(container.querySelector('.chart-placeholder')).not.toBeNull();
  // la primera importación del trozo con Recharts puede tardar más que el tiempo de espera por defecto de 1 s
  expect(await screen.findByRole('figure', { name: 'Cintura' }, { timeout: 5000 })).toBeInTheDocument();
  expect(container.querySelector('.chart-placeholder')).toBeNull();
});
```

`src/components/BlobImage.test.tsx` (nuevo):

```tsx
import { render, screen } from '@testing-library/react';
import { BlobImage } from './BlobImage';

test('crea una URL temporal por foto, no la rehace si llega otro Blob de la misma foto y la revoca al cambiar o desmontarse', async () => {
  let n = 0;
  const create = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:prueba-${++n}`);
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const first = new Blob(['a'], { type: 'image/jpeg' });

  const { rerender, unmount } = render(<BlobImage id="f1" blob={first} alt="Foto de frente" />);
  expect(await screen.findByRole('img', { name: 'Foto de frente' })).toHaveAttribute('src', 'blob:prueba-1');
  expect(create).toHaveBeenCalledWith(first);

  // la consulta en vivo devuelve un Blob nuevo de la misma foto: se reutiliza la URL
  rerender(<BlobImage id="f1" blob={new Blob(['a'], { type: 'image/jpeg' })} alt="Foto de frente" />);
  expect(screen.getByRole('img', { name: 'Foto de frente' })).toHaveAttribute('src', 'blob:prueba-1');
  expect(create).toHaveBeenCalledTimes(1);

  const second = new Blob(['b'], { type: 'image/jpeg' });
  rerender(<BlobImage id="f2" blob={second} alt="Foto de frente" />);
  expect(await screen.findByRole('img', { name: 'Foto de frente' })).toHaveAttribute('src', 'blob:prueba-2');
  expect(create).toHaveBeenLastCalledWith(second);
  expect(revoke).toHaveBeenCalledWith('blob:prueba-1');

  unmount();
  expect(revoke).toHaveBeenCalledWith('blob:prueba-2');
  expect(revoke).toHaveBeenCalledTimes(2);
});

test('en las cuadrículas la imagen se carga y decodifica sin bloquear', async () => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:prueba');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  render(<BlobImage id="f1" blob={new Blob(['a'])} alt="Miniatura" loading="lazy" />);
  const img = await screen.findByRole('img', { name: 'Miniatura' });
  expect(img).toHaveAttribute('loading', 'lazy');
  expect(img).toHaveAttribute('decoding', 'async');
});
```

`src/components/useToday.test.tsx` (nuevo):

```tsx
import { act, renderHook } from '@testing-library/react';
import { useToday } from './useToday';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(2026, 12, 9, 23));
});
afterEach(() => vi.useRealTimers());

test('pasa al día siguiente al volver a la app (visibilitychange o focus)', () => {
  const { result } = renderHook(() => useToday());
  expect(result.current).toBe('2026-12-09');

  vi.setSystemTime(at(2026, 12, 10, 7));
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(result.current).toBe('2026-12-10');

  vi.setSystemTime(at(2026, 12, 11, 7));
  act(() => {
    window.dispatchEvent(new Event('focus'));
  });
  expect(result.current).toBe('2026-12-11');
});

test('deja de escuchar al desmontarse', () => {
  const remove = vi.spyOn(document, 'removeEventListener');
  const { unmount } = renderHook(() => useToday());
  unmount();
  expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/components`
Expected: FAIL (`chartTheme` no devuelve `muted`, `TrendChart` dibuja una sola línea y no resuelve `./LazyTrendChart`, `./BlobImage` ni `./useToday`).

- [ ] **Step 3: Implementar**

`src/components/chartTheme.ts` (archivo completo):

```ts
import { useState } from 'react';

/** Colores de las gráficas, leídos de las variables CSS del sistema de diseño (nunca hex en el código). */
export interface ChartTheme {
  series: string;
  /** Serie secundaria, más tenue (los pesos diarios bajo la media móvil). */
  muted: string;
  grid: string;
  axis: string;
  surface: string;
}

export const CHART_VARS: Record<keyof ChartTheme, string> = {
  series: '--chart-series',
  muted: '--chart-muted',
  grid: '--chart-grid',
  axis: '--chart-axis',
  surface: '--chart-surface',
};

export function readChartTheme(el: Element = document.documentElement): ChartTheme {
  const style = getComputedStyle(el);
  const read = (name: string) => style.getPropertyValue(name).trim() || 'currentColor';
  return {
    series: read(CHART_VARS.series),
    muted: read(CHART_VARS.muted),
    grid: read(CHART_VARS.grid),
    axis: read(CHART_VARS.axis),
    surface: read(CHART_VARS.surface),
  };
}

/** Lee el tema una vez al montar (la app tiene un único tema). */
export function useChartTheme(): ChartTheme {
  const [theme] = useState(() => readChartTheme());
  return theme;
}
```

`src/components/TrendChart.tsx` (archivo completo):

```tsx
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts';
import { useChartTheme } from './chartTheme';
import { timeDomain, type ChartPoint } from '../domain/exerciseProgress';
import { formatDate, formatShortDate } from '../domain/format';
import { formatNumber } from '../domain/units';

export interface TrendChartProps {
  /** Qué se dibuja, p. ej. «1RM estimado por sesión». Da nombre a la tabla alternativa. */
  title: string;
  /** Resumen en texto (último valor y cambio): la alternativa visible a la gráfica. */
  summary: string;
  points: ChartPoint[];
  formatValue: (value: number) => string;
  height?: number;
  /**
   * Segunda línea opcional en las mismas fechas que `points` (p. ej. la media móvil de 7 días). Con ella, `points` se
   * dibujan solo como puntos tenues (sin línea que los una), la media como la línea principal y aparece una leyenda.
   */
  average?: { label: string; points: ChartPoint[] };
  /** Nombre de `points` en la leyenda, el tooltip y la tabla. */
  valueLabel?: string;
}

interface Row extends ChartPoint {
  avg?: number;
}

type TooltipExtra = { formatValue: (v: number) => string; valueLabel: string; averageLabel?: string };

function TrendTooltip({ active, payload, formatValue, valueLabel, averageLabel }: TooltipContentProps & TooltipExtra) {
  const row = payload?.[0]?.payload as Row | undefined;
  if (!active || !row) return null;
  if (!averageLabel) {
    return (
      <div className="chart-tooltip">
        <strong>{formatValue(row.value)}</strong>
        <span>{formatDate(row.t)}</span>
      </div>
    );
  }
  return (
    <div className="chart-tooltip">
      <strong>
        {valueLabel}: {formatValue(row.value)}
      </strong>
      {row.avg !== undefined && (
        <span>
          {averageLabel}: {formatValue(row.avg)}
        </span>
      )}
      <span>{formatDate(row.t)}</span>
    </div>
  );
}

/** Línea a lo largo del tiempo, con resumen en texto y tabla oculta para lectores de pantalla. */
export function TrendChart({ title, summary, points, formatValue, height = 200, average, valueLabel = 'Valor' }: TrendChartProps) {
  const theme = useChartTheme();
  const axisTick = { fill: theme.axis, fontSize: 12 };
  const averages = new Map(average?.points.map((p) => [p.t, p.value]));
  const rows: Row[] = points.map((p) => ({ ...p, avg: averages.get(p.t) }));
  return (
    <figure className="chart" aria-label={title}>
      <figcaption className="chart-summary">{summary}</figcaption>
      <div aria-hidden="true">
        {average && (
          <p className="chart-legend">
            <span>
              <span className="legend-swatch legend-dot" />
              {valueLabel}
            </span>
            <span>
              <span className="legend-swatch legend-line" />
              {average.label}
            </span>
          </p>
        )}
        <LineChart responsive style={{ width: '100%', height }} data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke={theme.grid} strokeWidth={1} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={timeDomain(points)}
            tickFormatter={(t: number) => formatShortDate(t)}
            tick={axisTick}
            stroke={theme.grid}
            tickLine={false}
            minTickGap={24}
          />
          <YAxis width={48} domain={['auto', 'auto']} tickFormatter={(v: number) => formatNumber(v)} tick={axisTick} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ stroke: theme.axis, strokeWidth: 1 }}
            content={(p) => <TrendTooltip {...p} formatValue={formatValue} valueLabel={valueLabel} averageLabel={average?.label} />}
          />
          {average ? (
            <>
              {/* Los pesajes, solo como puntos tenues (sin línea que los una): la línea es la media. */}
              <Line
                type="linear"
                dataKey="value"
                stroke="none"
                dot={{ r: 3, fill: theme.muted, stroke: theme.surface, strokeWidth: 1 }}
                activeDot={{ r: 5, fill: theme.muted, stroke: theme.surface, strokeWidth: 2 }}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="avg"
                stroke={theme.series}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                dot={false}
                activeDot={{ r: 5, fill: theme.series, stroke: theme.surface, strokeWidth: 2 }}
                connectNulls
                isAnimationActive={false}
              />
            </>
          ) : (
            <Line
              type="linear"
              dataKey="value"
              stroke={theme.series}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              dot={{ r: 4, fill: theme.series, stroke: theme.surface, strokeWidth: 2 }}
              activeDot={{ r: 6, fill: theme.series, stroke: theme.surface, strokeWidth: 2 }}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </div>
      <table className="visually-hidden">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">{valueLabel}</th>
            {average && <th scope="col">{average.label}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.t}>
              <td>{formatDate(r.t)}</td>
              <td>{formatValue(r.value)}</td>
              {average && <td>{r.avg === undefined ? '—' : formatValue(r.avg)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
```

`src/components/LazyTrendChart.tsx` (nuevo):

```tsx
import { lazy, Suspense } from 'react';
import type { TrendChartProps } from './TrendChart';

// Recharts pesa ~400 kB: se descarga solo cuando una pantalla pinta una gráfica (trozo aparte, precacheado por el service worker).
const TrendChart = lazy(() => import('./TrendChart').then((m) => ({ default: m.TrendChart })));

/** `TrendChart` cargado bajo demanda. Mientras llega, reserva el alto de la gráfica para que la página no salte. */
export function LazyTrendChart(props: TrendChartProps) {
  return (
    <Suspense fallback={<div className="chart-placeholder" style={{ height: props.height ?? 200 }} aria-hidden="true" />}>
      <TrendChart {...props} />
    </Suspense>
  );
}
```

`src/components/BlobImage.tsx` (nuevo):

```tsx
import { useEffect, useState } from 'react';

interface BlobImageProps {
  /** Id de la foto. La URL temporal va ligada a él: las fotos no se editan, así que el mismo id es la misma imagen. */
  id: string;
  blob: Blob;
  alt: string;
  className?: string;
  /** `lazy` en las cuadrículas: las miniaturas fuera de la pantalla no se decodifican hasta que hacen falta. */
  loading?: 'lazy' | 'eager';
}

/**
 * `<img>` de un Blob guardado (las fotos viven en IndexedDB). Crea la URL temporal al montarse y la revoca al
 * desmontarse o al cambiar de foto, para no dejar la imagen retenida en memoria. Depende solo del `id`: cada cambio
 * en la base de datos devuelve Blobs nuevos con el mismo contenido, y no hace falta rehacer las miniaturas.
 */
export function BlobImage({ id, blob, alt, className, loading }: BlobImageProps) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
    // Solo `id`, a propósito: con el mismo id, un Blob nuevo trae la misma imagen.
  }, [id]);
  if (!url) return <span className={className} aria-hidden="true" />;
  return <img className={className} src={url} alt={alt} loading={loading} decoding="async" />;
}
```

`src/components/useToday.ts` (nuevo):

```ts
import { useSyncExternalStore } from 'react';
import { isoDate } from '../domain/format';

function subscribe(onChange: () => void): () => void {
  document.addEventListener('visibilitychange', onChange);
  window.addEventListener('focus', onChange);
  return () => {
    document.removeEventListener('visibilitychange', onChange);
    window.removeEventListener('focus', onChange);
  };
}

const today = (): string => isoDate(Date.now());

/**
 * Día de hoy (`AAAA-MM-DD`, hora local). Se calcula en cada render y se vuelve a pintar al volver a la app
 * (`visibilitychange` o `focus`): una PWA instalada puede quedarse abierta de un día para otro y no debe seguir en ayer.
 */
export function useToday(): string {
  return useSyncExternalStore(subscribe, today);
}
```

En `src/components/Icon.tsx`, sustituir:

```tsx
  refresh: (
```

por:

```tsx
  camera: (
    <>
      <path d="M3.5 8.5a2 2 0 0 1 2-2h2.2l1.6-2.5h5.4l1.6 2.5h2.2a2 2 0 0 1 2 2v9.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V8.5Z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="m4 18 5-5 3.5 3.5L15 14l5 4.5" />
    </>
  ),
  refresh: (
```

Notas:
- Las dos series comparten las fechas (cada pesaje tiene su media), así que `TrendChart` las une en una sola lista de filas (`{ t, value, avg }`) y el tooltip lee las dos de la misma fila. Con datos separados por línea, el tooltip de Recharts podría mezclar índices.
- La media es `type="monotone"`, de 2,5 px y sin puntos; los pesajes son **solo puntos** de radio 3 en `--chart-muted`, sin línea que los una (`stroke="none"`), tal como dice la decisión 6: así la única línea es la tendencia. Con un solo pesaje Recharts pinta además un punto para la media: es esperado.
- `LazyTrendChart` importa solo el **tipo** `TrendChartProps` (`import type`), que desaparece al compilar: el módulo `TrendChart` (y Recharts) solo se descarga cuando se pinta la gráfica.
- `BlobImage` no usa `useMemo` para la URL: con `StrictMode` el efecto se limpia y se vuelve a montar, y una URL memorizada quedaría revocada. El efecto depende solo de `id`: cada cambio en `photos` hace que `useLiveQuery` devuelva Blobs nuevos con el mismo contenido, y rehacer todas las miniaturas sería trabajo perdido. Es seguro porque las fotos no se editan (decisión 9).
- `useToday` usa `useSyncExternalStore`: el valor (`isoDate(Date.now())`) se calcula en cada render, y suscribirse a `visibilitychange` y `focus` hace que la pantalla se vuelva a pintar al volver a la app. Es un texto, así que entre dos renders del mismo día no cambia y React no repinta de más.

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run src/components src/features/progress && npm run typecheck`
Expected: PASS (también los tests de la fase 2 que usan `TrendChart`) y sin errores de tipos.

- [ ] **Step 5: Estilos y tokens (sistema de diseño)**

En `src/app/styles/tokens.css`, sustituir:

```css
  --chart-surface: var(--surface-1);
```

por:

```css
  --chart-surface: var(--surface-1);
  /* Serie secundaria (fase 3): los pesos diarios bajo la media móvil */
  --chart-muted: var(--text-3);
```

`--text-3` (`#858b98`) tiene un contraste de unos 5:1 sobre `--surface-1`: los puntos se ven, pero por detrás de la media, que usa `--chart-series`.

Añadir al final de `src/app/styles/components.css`:

```css
/* Leyenda de una gráfica con dos series (fase 3) */
.chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-1) var(--sp-4);
  margin: 0 0 var(--sp-2);
  font-size: var(--fs-xs);
  color: var(--text-2);
}
.chart-legend > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.legend-swatch {
  display: inline-block;
  flex: none;
}
.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--chart-muted);
}
.legend-line {
  width: 16px;
  height: 3px;
  border-radius: var(--r-pill);
  background: var(--chart-series);
}
/* Hueco de la gráfica mientras se descarga Recharts */
.chart-placeholder {
  border-radius: var(--r-md);
  background: var(--surface-2);
}
```

- [ ] **Step 6: Commit**

```bash
git add src/components/chartTheme.ts src/components/chartTheme.test.ts src/components/TrendChart.tsx src/components/TrendChart.test.tsx src/components/LazyTrendChart.tsx src/components/LazyTrendChart.test.tsx src/components/BlobImage.tsx src/components/BlobImage.test.tsx src/components/useToday.ts src/components/useToday.test.tsx src/components/Icon.tsx src/app/styles/tokens.css src/app/styles/components.css
git commit -m "feat: gráfica con media móvil y carga perezosa, imágenes de Blob que se liberan, useToday e iconos de cámara"
```

---

### Task 6: Peso — registro rápido, cifras y gráfica con media móvil

**Files:**
- Create: `src/features/body/WeightView.tsx`
- Modify: `src/app/styles/screens.css` (sección «Fase 3: Cuerpo — peso»)
- Test: `src/features/body/WeightView.test.tsx`

**Interfaces:**
- Consumes: `getBodyLogs`, `logWeight`, `deleteWeight` (tarea 3); `weightEntries`, `currentAverage`, `weightChart`, `weightChange`, `weightChangeTitle`, `formatDayLabel`, `formatSignedWeight`, `isValidBodyWeight`, `WeightEntry` (tarea 1); `LazyTrendChart`, `useToday` (tarea 5); `RANGES`, `rangeStart`, `describeTrend`, `RangeId` (fase 2); `Stat`, `SegmentedControl`, `Hint`, `ErrorAlert`, `EmptyState`, `Icon`; `useSettings`.
- Produces: `WeightView()` (sin props), que la tarea 9 pinta en `/body?vista=peso`. Nombres accesibles que usan los tests y el E2E: campo «Peso (kg)» o «Peso (lb)», botones «Restar 0,1 kg», «Sumar 0,1 kg» y «Guardar peso», cifras «Último peso: …», «Media de 7 días: …» y «Cambio en 30 días: …» (o «Cambio desde el 1 oct: …»), confirmación «Peso del mié, 9 dic guardado: 80,5 kg.», figura «Peso corporal», región «Registros del periodo» con botones «Borrar el peso del …» y, si hay más de 10, «Ver los N registros».

- [ ] **Step 1: Escribir el test que falla**

`src/features/body/WeightView.test.tsx` (nuevo):

```tsx
import { act, screen, waitFor, within } from '@testing-library/react';
import { WeightView } from './WeightView';
import { getBodyLogs, logWeight } from '../../db/body';
import { updateSettings } from '../../db/settings';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const NOW = at(2026, 12, 9, 9); // miércoles 9 de diciembre de 2026, 09:00

beforeEach(async () => {
  await resetAndSeed();
  // Solo se finge Date: los temporizadores reales siguen funcionando para Dexie y user-event.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

const renderWeight = () => renderAt('/body', { '/body': <WeightView /> });

test('sin registros explica qué hacer y guarda el primer peso', async () => {
  const { user } = renderWeight();
  expect(await screen.findByRole('heading', { name: 'Aún no has registrado tu peso' })).toBeInTheDocument();
  const input = screen.getByLabelText('Peso (kg)');
  expect(input).toHaveValue('');
  expect(screen.getByLabelText('Fecha')).toHaveValue('2026-12-09');
  await user.type(input, '80,5');
  await user.click(screen.getByRole('button', { name: 'Guardar peso' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Peso del mié, 9 dic guardado: 80,5 kg.');
  expect(await screen.findByLabelText('Último peso: 80,5 kg')).toBeInTheDocument();
  expect(screen.getByLabelText('Cambio en 30 días: aún sin datos')).toHaveTextContent('—');
  expect((await getBodyLogs()).map((l) => [l.date, l.weightKg])).toEqual([[at(2026, 12, 9), 80.5]]);
});

test('viene relleno con el último peso: repetirlo es un toque y ± ajusta de 0,1 en 0,1', async () => {
  await logWeight('2026-12-08', 80.4, NOW);
  const { user } = renderWeight();
  const input = await screen.findByLabelText('Peso (kg)');
  expect(input).toHaveValue('80,4');
  // al tocar el campo se selecciona el valor: escribir lo sustituye
  await user.click(input);
  expect([(input as HTMLInputElement).selectionStart, (input as HTMLInputElement).selectionEnd]).toEqual([0, 4]);
  await user.click(screen.getByRole('button', { name: 'Sumar 0,1 kg' }));
  await user.click(screen.getByRole('button', { name: 'Sumar 0,1 kg' }));
  await user.click(screen.getByRole('button', { name: 'Restar 0,1 kg' }));
  expect(input).toHaveValue('80,5');
  await user.click(screen.getByRole('button', { name: 'Guardar peso' }));
  await waitFor(async () => expect((await getBodyLogs()).map((l) => l.weightKg)).toEqual([80.4, 80.5]));
});

test('sin peso escrito, − y + están desactivados', async () => {
  const { user } = renderWeight();
  const input = await screen.findByLabelText('Peso (kg)');
  expect(screen.getByRole('button', { name: 'Sumar 0,1 kg' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Restar 0,1 kg' })).toBeDisabled();
  await user.type(input, '80');
  expect(screen.getByRole('button', { name: 'Sumar 0,1 kg' })).toBeEnabled();
});

test('si la app se queda abierta de un día para otro, al volver la fecha es la de hoy', async () => {
  const { user } = renderWeight();
  const date = await screen.findByLabelText('Fecha');
  expect(date).toHaveValue('2026-12-09');
  // a la mañana siguiente la PWA vuelve a primer plano
  vi.setSystemTime(at(2026, 12, 10, 8));
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(date).toHaveValue('2026-12-10');
  expect(date).toHaveAttribute('max', '2026-12-10');
  await user.type(screen.getByLabelText('Peso (kg)'), '80');
  await user.click(screen.getByRole('button', { name: 'Guardar peso' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Peso del jue, 10 dic guardado: 80 kg.');
  expect((await getBodyLogs()).map((l) => l.date)).toEqual([at(2026, 12, 10)]);
});

test('muestra último peso, media de 7 días, cambio en 30 días y la gráfica', async () => {
  await logWeight('2026-11-01', 83, NOW);
  await logWeight('2026-11-08', 82.4, NOW);
  await logWeight('2026-12-03', 81, NOW);
  await logWeight('2026-12-08', 80, NOW);
  renderWeight();
  expect(await screen.findByLabelText('Último peso: 80 kg')).toBeInTheDocument();
  expect(screen.getByLabelText('Media de 7 días: 80,5 kg')).toBeInTheDocument(); // 3 y 8 de diciembre
  expect(screen.getByLabelText('Cambio en 30 días: −2,4 kg')).toBeInTheDocument(); // frente al 8 de noviembre
  expect(screen.getByText('Frente a tu peso del dom, 8 nov 2026 (82,4 kg).')).toBeInTheDocument();
  expect(screen.getByText(/La línea es tu media de los últimos 7 días/)).toBeInTheDocument();
  // la gráfica se carga aparte (Recharts no va en el bundle principal)
  const figure = await screen.findByRole('figure', { name: 'Peso corporal' }, { timeout: 5000 });
  expect(within(figure).getByText('Último: 80 kg · −3 kg en el periodo')).toBeInTheDocument();
  const table = within(figure).getByRole('table', { name: 'Peso corporal' });
  expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Fecha', 'Peso', 'Media 7 días']);
  expect(within(table).getAllByRole('row')).toHaveLength(5);
});

test('sin pesajes recientes no enseña la media, y una referencia muy antigua se titula con su fecha', async () => {
  await logWeight('2026-10-01', 85, NOW);
  await logWeight('2026-11-20', 81, NOW);
  renderWeight();
  expect(await screen.findByLabelText('Último peso: 81 kg')).toBeInTheDocument();
  expect(screen.getByLabelText('Media de 7 días: sin pesajes en la última semana')).toHaveTextContent('—');
  expect(screen.getByLabelText('Cambio desde el 1 oct: −4 kg')).toBeInTheDocument();
  expect(screen.getByText('Desde el 1 oct')).toBeInTheDocument(); // el título de la cifra, en vez de «En 30 días»
});

test('el periodo filtra la gráfica y la lista de registros', async () => {
  await logWeight('2026-08-01', 85, NOW);
  await logWeight('2026-12-08', 80, NOW);
  const { user } = renderWeight();
  const list = await screen.findByRole('region', { name: 'Registros del periodo' });
  expect(within(list).getAllByRole('listitem')).toHaveLength(1); // 3M por defecto: agosto queda fuera
  await user.click(screen.getByRole('radio', { name: 'Todo' }));
  expect(within(list).getAllByRole('listitem')).toHaveLength(2);
});

test('la lista enseña los 10 registros más recientes y el resto bajo demanda', async () => {
  for (let d = 1; d <= 12; d++) await logWeight(`2026-11-${String(d).padStart(2, '0')}`, 80 + d / 10, NOW);
  const { user } = renderWeight();
  const list = await screen.findByRole('region', { name: 'Registros del periodo' });
  expect(within(list).getAllByRole('listitem')).toHaveLength(10);
  expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('81,2 kg'); // el más reciente primero
  await user.click(within(list).getByRole('button', { name: 'Ver los 12 registros' }));
  expect(within(list).getAllByRole('listitem')).toHaveLength(12);
  expect(within(list).queryByRole('button', { name: /^Ver los/ })).toBeNull();
});

test('rechaza un peso no válido sin guardar', async () => {
  const { user } = renderWeight();
  const input = await screen.findByLabelText('Peso (kg)');
  await user.type(input, '5');
  await user.click(screen.getByRole('button', { name: 'Guardar peso' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Escribe tu peso en kg, por ejemplo 72,5.');
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(await getBodyLogs()).toEqual([]);
});

test('en libras muestra y lee lb pero guarda kg', async () => {
  await updateSettings({ unit: 'lb' });
  await logWeight('2026-12-08', 80, NOW);
  const { user } = renderWeight();
  const input = await screen.findByLabelText('Peso (lb)');
  await waitFor(() => expect(input).toHaveValue('176,4'));
  await user.clear(input);
  await user.type(input, '175');
  await user.click(screen.getByRole('button', { name: 'Guardar peso' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Peso del mié, 9 dic guardado: 175 lb.');
  const today = (await getBodyLogs()).find((l) => l.date === at(2026, 12, 9));
  expect(today?.weightKg).toBeCloseTo(79.38, 2);
});

test('borra un registro tras confirmar', async () => {
  await logWeight('2026-12-07', 80.2, NOW);
  await logWeight('2026-12-08', 80, NOW);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderWeight();
  await user.click(await screen.findByRole('button', { name: 'Borrar el peso del lun, 7 dic 2026' }));
  expect(window.confirm).toHaveBeenCalledWith('¿Borrar el peso del lun, 7 dic 2026?');
  await waitFor(async () => expect((await getBodyLogs()).map((l) => l.weightKg)).toEqual([80]));
  expect(screen.queryByRole('button', { name: 'Borrar el peso del lun, 7 dic 2026' })).toBeNull();
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/features/body/WeightView.test.tsx`
Expected: FAIL (`Failed to resolve import "./WeightView"`).

- [ ] **Step 3: Implementar**

`src/features/body/WeightView.tsx` (nuevo):

```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState, type FormEvent } from 'react';
import { EmptyState, ErrorAlert, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { LazyTrendChart } from '../../components/LazyTrendChart';
import { SegmentedControl } from '../../components/SegmentedControl';
import { Stat } from '../../components/Stat';
import { useToday } from '../../components/useToday';
import { deleteWeight, getBodyLogs, logWeight } from '../../db/body';
import { useSettings } from '../../db/settings';
import {
  currentAverage, formatDayLabel, formatSignedWeight, isValidBodyWeight, weightChange, weightChangeTitle, weightChart, weightEntries, type WeightEntry,
} from '../../domain/body';
import { describeTrend, rangeStart, RANGES, type RangeId } from '../../domain/exerciseProgress';
import { formatDate } from '../../domain/format';
import { formatNumber, formatWeight, fromDisplay, toDisplay, type Unit } from '../../domain/units';
import { parseDecimal } from '../../domain/validation';

/** Registros que se ven en la lista antes de pulsar «Ver los N registros». */
const RECENT_SHOWN = 10;
const toText = (n: number): string => String(n).replace('.', ',');
const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/**
 * Registro rápido: viene relleno con el último peso, así que repetirlo es un solo toque en «Guardar peso».
 * `day` es `null` mientras la fecha sea «hoy»: así sigue al reloj aunque la app se quede abierta de un día para otro.
 */
function QuickWeightForm({ lastKg, unit, today }: { lastKg?: number; unit: Unit; today: string }) {
  const [text, setText] = useState(() => (lastKg === undefined ? '' : toText(toDisplay(lastKg, unit))));
  const [day, setDay] = useState<string | null>(null);
  const shownDay = day ?? today;
  const empty = text.trim() === '';
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function step(delta: number) {
    const current = parseDecimal(text);
    if (current === null) return;
    setText(toText(Math.max(0, Math.round((current + delta) * 10) / 10)));
    setInvalid(false);
    setSaved(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(null);
    const n = parseDecimal(text);
    const kg = n === null ? Number.NaN : fromDisplay(n, unit);
    if (!isValidBodyWeight(kg)) {
      setInvalid(true);
      setError(`Escribe tu peso en ${unit}, por ejemplo ${unit === 'kg' ? '72,5' : '160'}.`);
      return;
    }
    setInvalid(false);
    setSaving(true);
    try {
      await logWeight(shownDay, kg, Date.now());
      setSaved(`Peso del ${formatDayLabel(shownDay)} guardado: ${formatWeight(kg, unit)}.`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" aria-labelledby="peso-nuevo" noValidate onSubmit={(e) => void submit(e)}>
      <h2 id="peso-nuevo">Registrar peso</h2>
      <div className="weight-stepper">
        <button type="button" className="btn btn-icon" aria-label={`Restar 0,1 ${unit}`} disabled={empty} onClick={() => step(-0.1)}>
          <Icon name="minus" size={20} />
        </button>
        <div className="weight-field">
          <input
            className={`input input-num weight-input ${invalid ? 'invalid' : ''}`}
            aria-label={`Peso (${unit})`}
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={invalid}
            placeholder="0,0"
            value={text}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              setText(e.target.value);
              setSaved(null);
            }}
          />
          <span className="weight-unit" aria-hidden="true">
            {unit}
          </span>
        </div>
        <button type="button" className="btn btn-icon" aria-label={`Sumar 0,1 ${unit}`} disabled={empty} onClick={() => step(0.1)}>
          <Icon name="plus" size={20} />
        </button>
      </div>
      <label className="field">
        Fecha
        <input
          className="input"
          type="date"
          value={shownDay}
          max={today}
          onChange={(e) => {
            setDay(e.target.value === '' || e.target.value === today ? null : e.target.value);
            setSaved(null);
          }}
        />
      </label>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      {saved && (
        <p className="notice" role="status">
          <Icon name="check" size={18} />
          {saved}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={saving}>
        <Icon name="check" size={18} />
        Guardar peso
      </button>
    </form>
  );
}

export function WeightView() {
  const { unit } = useSettings();
  const today = useToday();
  // «Ahora» para el periodo de la gráfica: se captura una vez por día y se renueva cuando cambia el día.
  const now = useMemo(() => Date.now(), [today]);
  const [range, setRange] = useState<RangeId>('3M');
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const logs = useLiveQuery(getBodyLogs, []);
  if (!logs) return null;

  const entries = weightEntries(logs);
  const last = entries[entries.length - 1];
  // Con key={unit}, el campo se vuelve a rellenar en la unidad correcta si los ajustes cargan o cambian después.
  const form = <QuickWeightForm key={unit} lastKg={last?.weightKg} unit={unit} today={today} />;
  if (!last) {
    return (
      <>
        {form}
        <EmptyState icon="weight" title="Aún no has registrado tu peso">
          <p>Escribe tu peso arriba y pulsa «Guardar peso». Pésate a la misma hora, mejor por la mañana y en ayunas, para que los días se puedan comparar.</p>
        </EmptyState>
      </>
    );
  }

  const average = currentAverage(entries, now);
  // La media se enseña con un decimal: los centésimos solo serían ruido.
  const averageText = average === null ? '—' : `${formatNumber(Math.round(toDisplay(average, unit) * 10) / 10)} ${unit}`;
  const change = weightChange(entries);
  const changeTitle = change ? weightChangeTitle(change) : 'En 30 días';
  const chart = weightChart(entries, range, now, unit);
  const formatValue = (v: number) => `${formatNumber(v)} ${unit}`;
  const from = rangeStart(range, now);
  const inRange = entries.filter((e) => e.date >= from).reverse();
  const listed = showAll ? inRange : inRange.slice(0, RECENT_SHOWN);

  function remove(e: WeightEntry) {
    if (!window.confirm(`¿Borrar el peso del ${formatDate(e.date)}?`)) return;
    deleteWeight(e.id).then(
      () => setError(null),
      (err: unknown) => setError(errorText(err)),
    );
  }

  return (
    <>
      {form}
      <div className="stats">
        <Stat icon="weight" tone="accent" value={formatWeight(last.weightKg, unit)} label="Último peso" valueLabel={`Último peso: ${formatWeight(last.weightKg, unit)}`} />
        <Stat
          icon="trendUp"
          value={averageText}
          label="Media 7 días"
          valueLabel={average === null ? 'Media de 7 días: sin pesajes en la última semana' : `Media de 7 días: ${averageText}`}
        />
        <Stat
          icon="calendar"
          value={change ? formatSignedWeight(change.changeKg, unit) : '—'}
          label={changeTitle}
          valueLabel={`Cambio ${changeTitle.toLowerCase()}: ${change ? formatSignedWeight(change.changeKg, unit) : 'aún sin datos'}`}
        />
      </div>
      <p className="muted small body-note">
        {change
          ? `Frente a tu peso del ${formatDate(change.fromDate)} (${formatWeight(change.fromKg, unit)}).`
          : 'Cuando tengas un registro de hace al menos 30 días verás aquí cuánto has cambiado.'}
      </p>
      <section className="card" aria-labelledby="peso-evolucion">
        <h2 id="peso-evolucion">Evolución</h2>
        <SegmentedControl legend="Periodo" options={RANGES} value={range} onChange={setRange} />
        <Hint>
          La línea es tu media de los últimos 7 días: suaviza las subidas y bajadas de cada día (agua, comida, sal) y muestra tu tendencia real.
          Los puntos son cada pesaje.
        </Hint>
        {chart.points.length === 0 ? (
          <p className="muted">Sin registros en este periodo. Prueba con un periodo más largo.</p>
        ) : (
          <LazyTrendChart
            title="Peso corporal"
            summary={describeTrend(chart.points, formatValue)}
            points={chart.points}
            valueLabel="Peso"
            average={{ label: 'Media 7 días', points: chart.average }}
            formatValue={formatValue}
          />
        )}
      </section>
      {inRange.length > 0 && (
        <section className="card" aria-labelledby="peso-registros">
          <h2 id="peso-registros">Registros del periodo</h2>
          <Hint>¿Te equivocaste? Guarda otra vez el peso de ese día (se sustituye) o bórralo aquí.</Hint>
          {error && <ErrorAlert>{error}</ErrorAlert>}
          <ul className="list">
            {listed.map((e) => (
              <li key={e.id} className="list-item">
                <span>
                  <span className="block list-title">{formatWeight(e.weightKg, unit)}</span>
                  <span className="block list-meta">{formatDate(e.date)}</span>
                </span>
                <button type="button" className="btn btn-ghost btn-icon" aria-label={`Borrar el peso del ${formatDate(e.date)}`} onClick={() => remove(e)}>
                  <Icon name="trash" size={20} />
                </button>
              </li>
            ))}
          </ul>
          {listed.length < inRange.length && (
            <button type="button" className="btn btn-ghost btn-block" onClick={() => setShowAll(true)}>
              Ver los {inRange.length} registros
            </button>
          )}
        </section>
      )}
    </>
  );
}
```

Notas:
- El formulario va siempre como primer hijo del fragmento, con y sin registros: al guardar el primer peso, React lo conserva (no pierde lo escrito ni el mensaje).
- **La fecha no se congela.** `day` es `null` mientras sea «hoy» y el campo muestra `day ?? today`, con `today = useToday()`. Si la PWA se queda abierta de un día para otro, al volver el campo y su `max` pasan solos al día nuevo, y «Guardar peso» no sustituye el peso de ayer. Elegir hoy (o vaciar el campo) vuelve a `null`. El repositorio recibe `Date.now()` en el momento de guardar, y la confirmación nombra el día («Peso del mié, 9 dic guardado: 80,5 kg.»), así un día equivocado se ve enseguida.
- `now` (para el periodo de la gráfica y la media actual) se captura con `useMemo(() => Date.now(), [today])`: una vez por día, y otra vez cuando cambia el día.
- Al tocar el campo se selecciona el valor (`onFocus` → `select()`): escribir el peso nuevo lo sustituye sin borrar a mano. **−** y **+** se desactivan con el campo vacío (no hay de qué partir).
- «Media 7 días» enseña «—» si el último pesaje tiene más de 7 días (`currentAverage`), y la cifra del cambio se titula «Desde el 1 oct» si la referencia tiene más de 45 días (`weightChangeTitle`).
- `key={unit}`: `useSettings()` devuelve primero los ajustes por defecto (kg) y luego los guardados. Si el usuario usa lb, el formulario se vuelve a montar y se rellena en lb.
- La media de 7 días se muestra con un decimal; la gráfica y su tabla usan el valor sin redondear de más.
- La lista enseña los registros del periodo elegido (por defecto, 3 meses), los 10 más recientes primero; el resto, con «Ver los N registros».

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/features/body/WeightView.test.tsx && TZ=America/New_York npx vitest run src/features/body/WeightView.test.tsx`
Expected: PASS (11 tests).

- [ ] **Step 5: Estilos (sistema de diseño)**

Añadir al final de `src/app/styles/screens.css`:

```css
/* Fase 3: Cuerpo — peso */
.weight-stepper {
  display: grid;
  grid-template-columns: var(--tap) minmax(0, 1fr) var(--tap);
  gap: var(--sp-2);
  align-items: center;
  margin: var(--sp-3) 0 var(--sp-4);
}
.weight-field {
  position: relative;
  display: block;
}
.weight-input {
  min-height: 56px;
  padding-right: 44px;
  padding-left: 44px;
  font-family: var(--font-display);
  font-size: var(--fs-xl);
  font-weight: 800;
}
.weight-unit {
  position: absolute;
  right: var(--sp-4);
  top: 50%;
  transform: translateY(-50%);
  font-size: var(--fs-sm);
  font-weight: 650;
  color: var(--text-2);
  pointer-events: none;
}
.body-note {
  margin: var(--sp-2) 0 var(--sp-3);
}
```

El número va en `--fs-xl` (26 px, nunca menos de 16 px) y la unidad, dentro del campo a la derecha, con `pointer-events: none` para que tocarla también enfoque el campo.

- [ ] **Step 6: Commit**

```bash
git add src/features/body/WeightView.tsx src/features/body/WeightView.test.tsx src/app/styles/screens.css
git commit -m "feat: registro rápido del peso con media móvil de 7 días y cambio en 30 días"
```

---

### Task 7: Medidas y % de grasa — formulario por fecha y gráfica por medida

**Files:**
- Create: `src/features/body/MeasurementsView.tsx`
- Modify: `src/app/styles/screens.css` (sección «Fase 3: Cuerpo — medidas»)
- Test: `src/features/body/MeasurementsView.test.tsx`

**Interfaces:**
- Consumes: `getBodyLogs`, `saveMeasurements` (tarea 3); `BODY_METRICS`, `bodyMetricValue`, `describeMeasurements`, `describeSince`, `formatMetric`, `hasMeasurements`, `logDay`, `measurementForm`, `measurementSeries`, `parseMeasurementForm`, `formatDayLabel`, `BodyMetric` (tarea 1); `LazyTrendChart`, `useToday` (tarea 5); `Hint`, `ErrorAlert`, `EmptyState`, `Icon` (`chevronRight` en la lista).
- Produces: `MeasurementsView()` (sin props), que la tarea 9 pinta en `/body?vista=medidas`. Nombres accesibles: «Fecha», «Cintura (cm)» … «Cuello (cm)», «% de grasa», «Guardar medidas», confirmación «Medidas del mié, 9 dic guardadas.», select «Medida», figura con el nombre de la medida y botones «Editar las medidas del …».

- [ ] **Step 1: Escribir el test que falla**

`src/features/body/MeasurementsView.test.tsx` (nuevo):

```tsx
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { MeasurementsView } from './MeasurementsView';
import { getBodyLogs, logWeight, saveMeasurements } from '../../db/body';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const NOW = at(2026, 12, 9, 9);

beforeEach(async () => {
  await resetAndSeed();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

const renderMeasurements = () => renderAt('/body', { '/body': <MeasurementsView /> });

test('sin medidas explica por dónde empezar y guarda las del día sin tocar el peso', async () => {
  await logWeight('2026-12-09', 80, NOW);
  const { user } = renderMeasurements();
  expect(await screen.findByRole('heading', { name: 'Aún no hay medidas' })).toBeInTheDocument();
  expect(screen.getByText(/El % de grasa es la parte de tu peso que es grasa/)).toBeInTheDocument();
  await user.type(screen.getByLabelText('Cintura (cm)'), '82,5');
  await user.type(screen.getByLabelText('% de grasa'), '18');
  await user.click(screen.getByRole('button', { name: 'Guardar medidas' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Medidas del mié, 9 dic guardadas.');
  expect(await getBodyLogs()).toEqual([expect.objectContaining({ date: at(2026, 12, 9), weightKg: 80, bodyFatPct: 18, measurements: { cintura: 82.5 } })]);
  // aparecen la gráfica (cargada aparte) y el registro del día
  expect(await screen.findByRole('figure', { name: 'Cintura' }, { timeout: 5000 })).toHaveTextContent('Último: 82,5 cm · primer registro');
  expect(screen.getByRole('button', { name: 'Editar las medidas del mié, 9 dic 2026' })).toHaveTextContent('Cintura 82,5 cm · % de grasa 18 %');
});

test('marca los campos no válidos y no guarda', async () => {
  const { user } = renderMeasurements();
  await user.type(await screen.findByLabelText('Cintura (cm)'), 'mucho');
  await user.type(screen.getByLabelText('% de grasa'), '90');
  await user.click(screen.getByRole('button', { name: 'Guardar medidas' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Revisa: Cintura, % de grasa.');
  expect(screen.getByLabelText('Cintura (cm)')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByLabelText('Brazo (cm)')).toHaveAttribute('aria-invalid', 'false');
  expect(await getBodyLogs()).toEqual([]);
});

test('al cambiar de fecha carga las medidas de ese día y se pueden corregir', async () => {
  await saveMeasurements('2026-11-08', { measurements: { cintura: 84, brazo: 35 } }, NOW);
  const { user } = renderMeasurements();
  expect(await screen.findByLabelText('Cintura (cm)')).toHaveValue('');
  fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2026-11-08' } });
  expect(screen.getByLabelText('Cintura (cm)')).toHaveValue('84');
  expect(screen.getByLabelText('Brazo (cm)')).toHaveValue('35');
  await user.clear(screen.getByLabelText('Brazo (cm)'));
  await user.click(screen.getByRole('button', { name: 'Guardar medidas' }));
  await waitFor(async () => expect((await getBodyLogs())[0].measurements).toEqual({ cintura: 84 }));
});

test('si la app se queda abierta de un día para otro, al volver el formulario es el de hoy', async () => {
  await saveMeasurements('2026-12-09', { measurements: { cintura: 84 } }, NOW);
  renderMeasurements();
  expect(await screen.findByLabelText('Cintura (cm)')).toHaveValue('84');
  vi.setSystemTime(at(2026, 12, 10, 8));
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(screen.getByLabelText('Fecha')).toHaveValue('2026-12-10');
  expect(screen.getByLabelText('Fecha')).toHaveAttribute('max', '2026-12-10');
  expect(screen.getByLabelText('Cintura (cm)')).toHaveValue(''); // el día nuevo aún no tiene medidas
});

test('tocar un registro lo abre en el formulario', async () => {
  await saveMeasurements('2026-11-08', { measurements: { cintura: 84 } }, NOW);
  const { user } = renderMeasurements();
  await user.click(await screen.findByRole('button', { name: 'Editar las medidas del dom, 8 nov 2026' }));
  expect(screen.getByLabelText('Fecha')).toHaveValue('2026-11-08');
  expect(screen.getByLabelText('Cintura (cm)')).toHaveValue('84');
});

test('elige qué medida dibujar entre las que tienen datos', async () => {
  await saveMeasurements('2026-11-08', { measurements: { cintura: 84, brazo: 35 } }, NOW);
  await saveMeasurements('2026-12-08', { measurements: { cintura: 82, brazo: 35.5 } }, NOW);
  const { user } = renderMeasurements();
  const select = await screen.findByLabelText('Medida');
  expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Cintura', 'Brazo']);
  expect(await screen.findByRole('figure', { name: 'Cintura' }, { timeout: 5000 })).toHaveTextContent('Último: 82 cm · −2 cm desde el 8 nov');
  await user.selectOptions(select, 'Brazo');
  expect(await screen.findByRole('figure', { name: 'Brazo' }, { timeout: 5000 })).toHaveTextContent('Último: 35,5 cm · +0,5 cm desde el 8 nov');
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/features/body/MeasurementsView.test.tsx`
Expected: FAIL (`Failed to resolve import "./MeasurementsView"`).

- [ ] **Step 3: Implementar**

`src/features/body/MeasurementsView.tsx` (nuevo):

```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { EmptyState, ErrorAlert, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { LazyTrendChart } from '../../components/LazyTrendChart';
import { useToday } from '../../components/useToday';
import { getBodyLogs, saveMeasurements } from '../../db/body';
import type { BodyLog } from '../../db/types';
import {
  BODY_METRICS, bodyMetricValue, describeMeasurements, describeSince, formatDayLabel, formatMetric, hasMeasurements, logDay, measurementForm,
  measurementSeries, parseMeasurementForm, type BodyMetric,
} from '../../domain/body';
import { formatDate } from '../../domain/format';

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const fieldLabel = (m: (typeof BODY_METRICS)[number]) => (m.unit === 'cm' ? `${m.label} (cm)` : m.label);

/** Campos del día elegido. Se monta de nuevo (key) al cambiar de día, así arranca con los valores guardados de ese día. */
function MeasurementFields({ day, log }: { day: string; log?: BodyLog }) {
  const [form, setForm] = useState(() => measurementForm(log));
  const [invalid, setInvalid] = useState<BodyMetric[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const parsed = parseMeasurementForm(form);
    if (!parsed.ok) {
      setInvalid(parsed.invalid);
      const names = BODY_METRICS.filter((m) => parsed.invalid.includes(m.id)).map((m) => m.label);
      setError(`Revisa: ${names.join(', ')}. Las medidas van en cm (de 5 a 300) y la grasa en % (de 2 a 70).`);
      return;
    }
    setInvalid([]);
    setSaving(true);
    try {
      await saveMeasurements(day, parsed.values, Date.now());
      setSaved(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={(e) => void submit(e)}>
      <Hint>Usa una cinta métrica flexible, sin apretar, siempre en el mismo punto y a la misma hora. Rellena solo lo que midas.</Hint>
      <div className="grid-2 measure-grid">
        {BODY_METRICS.map((m) => (
          <label key={m.id} className="field">
            {fieldLabel(m)}
            <input
              className={`input input-num ${invalid.includes(m.id) ? 'invalid' : ''}`}
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={invalid.includes(m.id)}
              value={form[m.id]}
              onChange={(e) => {
                setForm({ ...form, [m.id]: e.target.value });
                setSaved(false);
              }}
            />
          </label>
        ))}
      </div>
      <Hint>
        El % de grasa es la parte de tu peso que es grasa. Lo dan algunas básculas (bioimpedancia) o un plicómetro y es orientativo: si no lo sabes, déjalo
        vacío.
      </Hint>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      {saved && (
        <p className="notice" role="status">
          <Icon name="check" size={18} />
          Medidas del {formatDayLabel(day)} guardadas.
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={saving}>
        <Icon name="check" size={18} />
        Guardar medidas
      </button>
    </form>
  );
}

export function MeasurementsView() {
  const today = useToday();
  // `null` = hoy: la fecha sigue al reloj aunque la app se quede abierta de un día para otro.
  const [day, setDay] = useState<string | null>(null);
  const shownDay = day ?? today;
  const [metric, setMetric] = useState<BodyMetric | null>(null);
  const logs = useLiveQuery(getBodyLogs, []);
  if (!logs) return null;

  const measured = logs.filter(hasMeasurements);
  const available = BODY_METRICS.filter((m) => measured.some((l) => bodyMetricValue(l, m.id) !== undefined));
  const shown = available.find((m) => m.id === metric) ?? available[0];

  function pickDay(value: string) {
    setDay(value === '' || value === today ? null : value);
  }

  function edit(log: BodyLog) {
    pickDay(logDay(log));
    document.getElementById('medidas-form')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  return (
    <>
      <section className="card" id="medidas-form" aria-labelledby="medidas-dia">
        <h2 id="medidas-dia">Medidas del día</h2>
        <label className="field">
          Fecha
          <input className="input" type="date" value={shownDay} max={today} onChange={(e) => pickDay(e.target.value)} />
        </label>
        <MeasurementFields key={shownDay} day={shownDay} log={logs.find((l) => logDay(l) === shownDay)} />
      </section>
      {!shown ? (
        <EmptyState icon="trendUp" title="Aún no hay medidas">
          <p>Empieza por la cintura, a la altura del ombligo: escríbela arriba y pulsa «Guardar medidas». Repite cada 2–4 semanas para ver cómo cambias.</p>
        </EmptyState>
      ) : (
        <>
          <section className="card" aria-labelledby="medidas-evolucion">
            <h2 id="medidas-evolucion">Evolución</h2>
            <label className="field">
              Medida
              <select className="select" value={shown.id} onChange={(e) => setMetric(e.target.value as BodyMetric)}>
                {available.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <LazyTrendChart
              key={shown.id}
              title={shown.label}
              summary={describeSince(measurementSeries(logs, shown.id), (v) => formatMetric(v, shown.id))}
              points={measurementSeries(logs, shown.id)}
              valueLabel={shown.label}
              formatValue={(v) => formatMetric(v, shown.id)}
            />
          </section>
          <section className="card" aria-labelledby="medidas-registros">
            <h2 id="medidas-registros">Registros</h2>
            <Hint>Toca un día para ver o corregir sus medidas. Para borrar una, vacía el campo y guarda.</Hint>
            <ul className="list">
              {[...measured].reverse().map((l) => (
                <li key={l.id} className="list-item">
                  <button type="button" className="link" aria-label={`Editar las medidas del ${formatDate(l.date)}`} onClick={() => edit(l)}>
                    <span className="list-title">{formatDate(l.date)}</span>
                    <span className="list-meta">{describeMeasurements(l)}</span>
                  </button>
                  <Icon name="chevronRight" size={18} className="chevron" />
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
```

Notas:
- La fecha sigue la misma regla que en Peso: `day` es `null` mientras sea hoy y se muestra `day ?? today` (`useToday`). Si la app se queda abierta de un día para otro, al volver el formulario es el del día nuevo (vacío si aún no tiene medidas).
- El campo de fecha está **fuera** de `MeasurementFields`, que lleva `key={day ?? today}`: al cambiar de día los campos se vuelven a montar con los valores de ese día, sin efectos que copien estado y sin que el campo de fecha pierda el foco.
- Los registros llegan todos con una sola consulta (`getBodyLogs`) y el día se elige en memoria, así que no hay consultas que dependan de la fecha ni resultados de otro día.
- `scrollIntoView?.()`: jsdom no lo implementa; en el móvil lleva al formulario al tocar un registro de la lista.

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/features/body/MeasurementsView.test.tsx`
Expected: PASS (6 tests).

- [ ] **Step 5: Estilos (sistema de diseño)**

Añadir al final de `src/app/styles/screens.css`:

```css
/* Fase 3: Cuerpo — medidas */
.measure-grid {
  row-gap: 0;
}
```

Los campos usan `.grid-2` (dos columnas con hueco `--sp-3`) y `.field` (etiqueta encima); a 375 px caben las 8 en 4 filas.

- [ ] **Step 6: Commit**

```bash
git add src/features/body/MeasurementsView.tsx src/features/body/MeasurementsView.test.tsx src/app/styles/screens.css
git commit -m "feat: medidas y % de grasa por fecha con gráfica por medida"
```

---

### Task 8: Fotos — cámara o galería, cuadrícula por fecha y hoja de la foto

**Files:**
- Create: `src/features/body/PhotosView.tsx`, `src/features/body/PhotoSheet.tsx`
- Modify: `src/app/styles/components.css` (botón de archivo), `src/app/styles/screens.css` (sección «Fase 3: Cuerpo — fotos»)
- Test: `src/features/body/PhotosView.test.tsx`

**Interfaces:**
- Consumes: `compressPhoto`, `UNREADABLE_PHOTO` (tarea 4); `addPhoto`, `getPhotos`, `deletePhoto`, `QUOTA_MESSAGE` (tarea 3); `photosByDay`, `poseLabel`, `POSES`, `Pose` (tarea 2); `formatDayLabel` (tarea 1); `BlobImage`, `useToday`, iconos `camera`/`image` (tarea 5); `SegmentedControl`, `Sheet`, `Hint`, `ErrorAlert`, `EmptyState`, `Icon`.
- Produces: `PhotosView()` (sin props), que la tarea 9 pinta en `/body?vista=fotos`, y `PhotoSheet({ photo, onClose })`. Nombres accesibles: grupo «Postura», «Fecha», campos de archivo «Hacer foto» y «Elegir de la galería», una sola región `role="status"` («Guardando foto…» y luego «Foto de frente del mié, 9 dic guardada.»), botones «Ver foto de frente del mar, 8 dic 2026», enlace «Comparar fotos» (a `/body/compare`), hoja «Frente · mar, 8 dic 2026» con la imagen «Foto de frente del …», el enlace «Comparar» (a `/body/compare?despues=<id>`) y el botón «Borrar».

- [ ] **Step 1: Escribir el test que falla**

`src/features/body/PhotosView.test.tsx` (nuevo):

```tsx
import Dexie from 'dexie';
import { act, screen, waitFor, within } from '@testing-library/react';
import { compressPhoto, UNREADABLE_PHOTO } from './compressPhoto';
import { PhotosView } from './PhotosView';
import { QUOTA_MESSAGE } from '../../db/body';
import { db } from '../../db/db';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

// La compresión usa canvas (no existe en jsdom): se prueba aparte, aquí se finge.
vi.mock('./compressPhoto', async (importOriginal) => ({ ...(await importOriginal<typeof import('./compressPhoto')>()), compressPhoto: vi.fn() }));

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const NOW = at(2026, 12, 9, 9);
const jpeg = new Blob(['jpeg'], { type: 'image/jpeg' });
const camera = new File(['raw'], 'IMG_0001.HEIC', { type: 'image/heic' });

beforeEach(async () => {
  await resetAndSeed();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.mocked(compressPhoto).mockReset();
  let n = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:foto-${++n}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

const renderPhotos = () => renderAt('/body', { '/body': <PhotosView /> });

test('sin fotos explica el siguiente paso; elegir una la comprime y la guarda con la postura y la fecha', async () => {
  vi.mocked(compressPhoto).mockResolvedValue(jpeg);
  const { user } = renderPhotos();
  expect(await screen.findByRole('heading', { name: 'Aún no hay fotos' })).toBeInTheDocument();
  expect(screen.getByLabelText('Hacer foto')).toHaveAttribute('capture', 'environment');
  await user.click(screen.getByText('Lado')); // la etiqueta del segmento
  await user.upload(screen.getByLabelText('Elegir de la galería'), camera);
  expect(await screen.findByRole('status')).toHaveTextContent('Foto de lado del mié, 9 dic guardada.');
  expect(compressPhoto).toHaveBeenCalledWith(camera);
  const [photo] = await db.photos.toArray();
  expect(photo).toMatchObject({ date: at(2026, 12, 9), pose: 'lado' });
  expect(await screen.findByRole('button', { name: 'Ver foto de lado del mié, 9 dic 2026' })).toBeInTheDocument();
  expect(screen.getByText('Con dos fotos podrás compararlas lado a lado (antes y después).')).toBeInTheDocument();
});

test('mientras se guarda hay una sola región de estado y los botones están ocupados', async () => {
  let finish: (blob: Blob) => void = () => {};
  vi.mocked(compressPhoto).mockReturnValue(new Promise<Blob>((resolve) => (finish = resolve)));
  const { user } = renderPhotos();
  await user.upload(await screen.findByLabelText('Elegir de la galería'), camera);
  expect(screen.getByRole('status')).toHaveTextContent('Guardando foto…');
  expect(screen.getByText('Hacer foto').closest('label')).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByLabelText('Hacer foto')).toBeDisabled();
  await act(async () => finish(jpeg));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Foto de frente del mié, 9 dic guardada.'));
  expect(screen.getAllByRole('status')).toHaveLength(1);
  expect(screen.getByText('Hacer foto').closest('label')).toHaveAttribute('aria-busy', 'false');
});

test('si la app se queda abierta de un día para otro, la foto se guarda con la fecha de hoy', async () => {
  vi.mocked(compressPhoto).mockResolvedValue(jpeg);
  const { user } = renderPhotos();
  expect(await screen.findByLabelText('Fecha')).toHaveValue('2026-12-09');
  vi.setSystemTime(at(2026, 12, 10, 8));
  act(() => {
    window.dispatchEvent(new Event('focus'));
  });
  expect(screen.getByLabelText('Fecha')).toHaveValue('2026-12-10');
  await user.upload(screen.getByLabelText('Hacer foto'), camera);
  expect(await screen.findByRole('status')).toHaveTextContent('Foto de frente del jue, 10 dic guardada.');
  expect((await db.photos.toArray())[0].date).toBe(at(2026, 12, 10));
});

test('si la foto no se puede leer lo dice y no guarda nada', async () => {
  vi.mocked(compressPhoto).mockRejectedValue(new Error(UNREADABLE_PHOTO));
  const { user } = renderPhotos();
  await user.upload(await screen.findByLabelText('Hacer foto'), camera);
  expect(await screen.findByRole('alert')).toHaveTextContent(UNREADABLE_PHOTO);
  expect(await db.photos.count()).toBe(0);
});

test('sin espacio en el móvil muestra un mensaje claro', async () => {
  vi.mocked(compressPhoto).mockResolvedValue(jpeg);
  vi.spyOn(db.photos, 'add').mockRejectedValue(new Dexie.QuotaExceededError('lleno'));
  const { user } = renderPhotos();
  await user.upload(await screen.findByLabelText('Elegir de la galería'), camera);
  expect(await screen.findByRole('alert')).toHaveTextContent(QUOTA_MESSAGE);
});

test('cuadrícula por fecha; abrir una foto, ir a comparar y borrarla liberando su URL', async () => {
  await db.photos.bulkAdd([
    { id: 'f1', date: at(2026, 11, 8), pose: 'frente', blob: jpeg },
    { id: 'l2', date: at(2026, 12, 8), pose: 'lado', blob: jpeg },
    { id: 'f2', date: at(2026, 12, 8), pose: 'frente', blob: jpeg },
  ]);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderPhotos();
  const december = await screen.findByRole('region', { name: 'mar, 8 dic 2026' });
  expect(within(december).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
    'Ver foto de frente del mar, 8 dic 2026',
    'Ver foto de lado del mar, 8 dic 2026',
  ]);
  expect(screen.getByRole('region', { name: 'dom, 8 nov 2026' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Comparar fotos' })).toHaveAttribute('href', '/body/compare');
  // con fotos, el comparador y la cuadrícula van antes que el formulario «Nueva foto»
  const form = screen.getByRole('region', { name: 'Nueva foto' });
  expect(december.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  // las miniaturas (alt vacío: el nombre lo da el botón) se cargan sin bloquear
  await waitFor(() => expect(december.querySelector('img')).toHaveAttribute('loading', 'lazy'));

  await user.click(screen.getByRole('button', { name: 'Ver foto de frente del dom, 8 nov 2026' }));
  const sheet = screen.getByRole('dialog', { name: 'Frente · dom, 8 nov 2026' });
  const img = await within(sheet).findByRole('img', { name: 'Foto de frente del dom, 8 nov 2026' });
  expect(within(sheet).getByRole('link', { name: 'Comparar' })).toHaveAttribute('href', '/body/compare?despues=f1');

  await user.click(within(sheet).getByRole('button', { name: 'Borrar' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await db.photos.get('f1')).toBeUndefined();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith(img.getAttribute('src'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'dom, 8 nov 2026' })).toBeNull());
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/features/body/PhotosView.test.tsx`
Expected: FAIL (`Failed to resolve import "./PhotosView"`).

- [ ] **Step 3: Implementar**

`src/features/body/PhotoSheet.tsx` (nuevo):

```tsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BlobImage } from '../../components/BlobImage';
import { ErrorAlert } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { deletePhoto } from '../../db/body';
import type { ProgressPhoto } from '../../db/types';
import { formatDate } from '../../domain/format';
import { poseLabel } from '../../domain/photos';

export function PhotoSheet({ photo, onClose }: { photo: ProgressPhoto; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const date = formatDate(photo.date);

  function remove() {
    if (!window.confirm('¿Borrar esta foto? No se puede deshacer.')) return;
    deletePhoto(photo.id).then(onClose, (e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }

  return (
    <Sheet title={`${poseLabel(photo.pose)} · ${date}`} onClose={onClose}>
      <BlobImage id={photo.id} blob={photo.blob} alt={`Foto de ${poseLabel(photo.pose).toLowerCase()} del ${date}`} className="photo-full" />
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <div className="detail-actions">
        <Link className="btn" to={`/body/compare?despues=${photo.id}`}>
          <Icon name="swap" size={18} />
          Comparar
        </Link>
        <button type="button" className="btn btn-danger" onClick={remove}>
          <Icon name="trash" size={18} />
          Borrar
        </button>
      </div>
    </Sheet>
  );
}
```

`src/features/body/PhotosView.tsx` (nuevo):

```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { compressPhoto } from './compressPhoto';
import { PhotoSheet } from './PhotoSheet';
import { BlobImage } from '../../components/BlobImage';
import { EmptyState, ErrorAlert, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { SegmentedControl } from '../../components/SegmentedControl';
import { useToday } from '../../components/useToday';
import { addPhoto, getPhotos } from '../../db/body';
import type { ProgressPhoto } from '../../db/types';
import { formatDayLabel } from '../../domain/body';
import { formatDate } from '../../domain/format';
import { photosByDay, poseLabel, POSES, type Pose } from '../../domain/photos';

/** Cuadrícula por día (del más reciente al más antiguo), con el acceso al comparador encima. */
function PhotoGrid({ photos, onOpen }: { photos: ProgressPhoto[]; onOpen: (id: string) => void }) {
  return (
    <>
      {photos.length >= 2 ? (
        <Link className="btn btn-block" to="/body/compare">
          <Icon name="swap" size={18} />
          Comparar fotos
        </Link>
      ) : (
        <Hint>Con dos fotos podrás compararlas lado a lado (antes y después).</Hint>
      )}
      {photosByDay(photos).map((g) => (
        <section key={g.day} aria-labelledby={`fotos-${g.day}`}>
          <h2 id={`fotos-${g.day}`} className="section-title">
            {formatDate(g.date)}
          </h2>
          <ul className="photo-grid">
            {g.photos.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="photo-thumb"
                  aria-label={`Ver foto de ${poseLabel(p.pose).toLowerCase()} del ${formatDate(p.date)}`}
                  onClick={() => onOpen(p.id)}
                >
                  <BlobImage id={p.id} blob={p.blob} alt="" className="photo-img" loading="lazy" />
                  <span className="photo-pose">{poseLabel(p.pose)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export function PhotosView() {
  const today = useToday();
  const [pose, setPose] = useState<Pose>('frente');
  // `null` = hoy: la fecha sigue al reloj aunque la app se quede abierta de un día para otro.
  const [day, setDay] = useState<string | null>(null);
  const shownDay = day ?? today;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const photos = useLiveQuery(getPhotos, []);

  async function handleFile(file: File) {
    const photoDay = shownDay;
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const blob = await compressPhoto(file);
      await addPhoto({ day: photoDay, pose, blob }, Date.now());
      setSaved(`Foto de ${poseLabel(pose).toLowerCase()} del ${formatDayLabel(photoDay)} guardada.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // permite elegir la misma foto otra vez
    if (file) void handleFile(file);
  }

  if (!photos) return null;
  const open = photos.find((p) => p.id === openId);

  const form = (
    <section className="card" aria-labelledby="foto-nueva">
      <h2 id="foto-nueva">Nueva foto</h2>
      <SegmentedControl legend="Postura" options={POSES} value={pose} onChange={setPose} />
      <label className="field">
        Fecha
        <input
          className="input"
          type="date"
          value={shownDay}
          max={today}
          onChange={(e) => setDay(e.target.value === '' || e.target.value === today ? null : e.target.value)}
        />
      </label>
      <div className="photo-actions">
        <label className="btn btn-primary file-button" aria-busy={busy}>
          <Icon name="camera" size={18} />
          Hacer foto
          <input className="visually-hidden" type="file" accept="image/*" capture="environment" disabled={busy} onChange={onFile} />
        </label>
        <label className="btn file-button" aria-busy={busy}>
          <Icon name="image" size={18} />
          Elegir de la galería
          <input className="visually-hidden" type="file" accept="image/*" disabled={busy} onChange={onFile} />
        </label>
      </div>
      {/* Una sola región de estado: primero «Guardando foto…» y después la confirmación. */}
      <div role="status">
        {busy && <p className="muted small">Guardando foto…</p>}
        {saved && (
          <p className="notice">
            <Icon name="check" size={18} />
            {saved}
          </p>
        )}
      </div>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <Hint>Para comparar bien: misma luz, misma distancia y misma postura. Las fotos se guardan solo en este móvil y se reducen para que ocupen poco.</Hint>
    </section>
  );

  // Con fotos, la cuadrícula va primero y el formulario debajo. El formulario conserva su sitio en el árbol (índice 1),
  // así no se vuelve a montar cuando se guarda la primera foto y su confirmación se sigue anunciando.
  return (
    <>
      {photos.length > 0 && <PhotoGrid photos={photos} onOpen={setOpenId} />}
      {form}
      {photos.length === 0 && (
        <EmptyState icon="camera" title="Aún no hay fotos">
          <p>Hazte la primera de frente con «Hacer foto». Dentro de unas semanas hazte otra igual y compáralas lado a lado.</p>
        </EmptyState>
      )}
      {open && <PhotoSheet photo={open} onClose={() => setOpenId(null)} />}
    </>
  );
}
```

Notas:
- Los dos botones son `<label className="btn">` con el `<input type="file">` dentro, oculto con `visually-hidden`: el nombre accesible del campo es el texto del botón, el teclado llega a él y la prueba E2E puede usar `setInputFiles`. `capture="environment"` abre la cámara trasera en el móvil; sin él, el sistema ofrece la galería.
- `e.target.value = ''` deja elegir la misma foto dos veces seguidas (si no, el navegador no lanza `change`).
- La fecha sigue la regla de Peso y Medidas: `day` es `null` mientras sea hoy y se muestra `day ?? today` (`useToday`); `handleFile` fija el día al empezar y `addPhoto` recibe `Date.now()`. La confirmación nombra postura y día.
- **Una sola región de estado.** Un `<div role="status">` siempre montado contiene primero «Guardando foto…» y después la confirmación; el estado ocupado va en los botones con `aria-busy` (y sus `input` se desactivan).
- **Orden.** Sin fotos: el formulario «Nueva foto» y debajo el estado vacío con el siguiente paso. Con fotos: arriba «Comparar fotos» (o la pista de que hace falta una segunda) y la cuadrícula, y debajo el formulario. El formulario es siempre el segundo hijo del fragmento (`{fotos && <PhotoGrid />}{form}{!fotos && <EmptyState />}`): al guardar la primera foto React no lo vuelve a montar y la confirmación se sigue anunciando.
- Las miniaturas usan `loading="lazy"` y `decoding="async"`: con muchas fotos solo se decodifican las que se ven.
- Cada miniatura es un `BlobImage` con `alt=""`: el nombre lo da el botón («Ver foto de lado del …»). Al borrar una foto su miniatura se desmonta y su URL se revoca (el test lo comprueba).
- La hoja busca la foto abierta en la lista en vivo: si se borra, desaparece sola.

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/features/body/PhotosView.test.tsx`
Expected: PASS (6 tests).

- [ ] **Step 5: Estilos (sistema de diseño)**

Añadir al final de `src/app/styles/components.css`:

```css
/* ---------- Botón que abre un selector de archivo ---------- */
/* Es un <label> con el input de archivo oculto dentro: el foco del teclado se ve en el botón */
.file-button {
  cursor: pointer;
}
.file-button:has(input:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.file-button:has(input:disabled) {
  opacity: 0.38;
  cursor: default;
}
```

Añadir al final de `src/app/styles/screens.css`:

```css
/* Fase 3: Cuerpo — fotos */
.photo-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--sp-2);
  margin-bottom: var(--sp-3);
}
.photo-actions .btn {
  padding: 0 var(--sp-2);
  white-space: normal;
  text-align: center;
  line-height: 1.2;
}
.photo-grid {
  list-style: none;
  margin: 0 0 var(--sp-4);
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-2);
}
.photo-thumb {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 3 / 4;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--surface-2);
  overflow: hidden;
  cursor: pointer;
}
.photo-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.photo-pose {
  position: absolute;
  left: var(--sp-1);
  bottom: var(--sp-1);
  padding: 2px var(--sp-2);
  border-radius: var(--r-pill);
  background: var(--overlay);
  color: var(--text);
  font-size: var(--fs-2xs);
  font-weight: 700;
}
.photo-full {
  display: block;
  width: 100%;
  max-height: 60dvh;
  object-fit: contain;
  border-radius: var(--r-md);
  background: var(--surface-2);
}
```

La cuadrícula tiene 3 columnas (`minmax(0, 1fr)`, así nunca desborda a 375 px), deja `--sp-4` debajo (antes del formulario) y miniaturas 3:4 con `object-fit: cover`; la etiqueta de la postura va sobre la foto con fondo `--overlay`. En la hoja, la foto entera (`object-fit: contain`) ocupa como mucho el 60 % del alto.

- [ ] **Step 6: Commit**

```bash
git add src/features/body/PhotosView.tsx src/features/body/PhotoSheet.tsx src/features/body/PhotosView.test.tsx src/app/styles/components.css src/app/styles/screens.css
git commit -m "feat: fotos de progreso desde la cámara o la galería, comprimidas y en cuadrícula por fecha"
```

---

### Task 9: Comparador antes/después y pantalla Cuerpo con secciones

**Files:**
- Create: `src/features/body/ComparePhotosPage.tsx`
- Modify: `src/features/body/BodyPage.tsx` (reescribir), `src/app/App.tsx` (ruta `/body/compare`), `src/app/styles/screens.css` (sección «Fase 3: Cuerpo — comparador»)
- Test: `src/features/body/ComparePhotosPage.test.tsx`, `src/features/body/BodyPage.test.tsx` (nuevos), `src/app/App.test.tsx` (añadir)

**Interfaces:**
- Consumes: `WeightView` (tarea 6), `MeasurementsView` (tarea 7), `PhotosView` (tarea 8); `getPhotos` (tarea 3); `defaultComparison`, `describeGap`, `poseLabel` (tarea 2); `daysBetween` (tarea 1); `BlobImage` (tarea 5); `BackButton`, `SegmentedControl`, `EmptyState`, `Hint`, `Icon`.
- Produces:
  - `type BodyView = 'peso' | 'medidas' | 'fotos'`, `BODY_VIEWS` y `BodyPage()` con el grupo «Sección de cuerpo».
  - `ComparePhotosPage()` en `/body/compare`, que lee `?antes=` y `?despues=`. Nombres accesibles: selects «Antes» y «Después», imágenes «Antes: foto de frente del …» y «Después: foto de … del …».

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/body/ComparePhotosPage.test.tsx` (nuevo):

```tsx
import { screen, within } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { ComparePhotosPage } from './ComparePhotosPage';
import { db } from '../../db/db';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
const jpeg = new Blob(['jpeg'], { type: 'image/jpeg' });

beforeEach(async () => {
  await resetAndSeed();
  let n = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:foto-${++n}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});

function CompareWithLocation() {
  const location = useLocation();
  return (
    <>
      <ComparePhotosPage />
      <p data-testid="location">{location.pathname + location.search}</p>
    </>
  );
}

const renderCompare = (path = '/body/compare') => renderAt(path, { '/body/compare': <CompareWithLocation /> });

async function addThree() {
  await db.photos.bulkAdd([
    { id: 'f-oct', date: at(2026, 10, 8), pose: 'frente', blob: jpeg },
    { id: 'l-nov', date: at(2026, 11, 8), pose: 'lado', blob: jpeg },
    { id: 'f-dic', date: at(2026, 12, 8), pose: 'frente', blob: jpeg },
  ]);
}

test('por defecto compara la foto más reciente con la más antigua de la misma postura', async () => {
  await addThree();
  renderCompare();
  expect(await screen.findByRole('heading', { level: 1, name: 'Comparar fotos' })).toBeInTheDocument();
  expect(await screen.findByRole('img', { name: 'Antes: foto de frente del jue, 8 oct 2026' })).toBeInTheDocument();
  expect(await screen.findByRole('img', { name: 'Después: foto de frente del mar, 8 dic 2026' })).toBeInTheDocument();
  expect(screen.getByText('61 días entre las dos fotos')).toBeInTheDocument();
  expect(screen.getByLabelText('Antes')).toHaveValue('f-oct');
  expect(within(screen.getByLabelText('Después')).getAllByRole('option').map((o) => o.textContent)).toEqual([
    'mar, 8 dic 2026 · Frente',
    'dom, 8 nov 2026 · Lado',
    'jue, 8 oct 2026 · Frente',
  ]);
});

test('respeta la foto pedida en la URL y se puede cambiar cada lado', async () => {
  await addThree();
  const { user } = renderCompare('/body/compare?despues=l-nov');
  expect(await screen.findByRole('img', { name: 'Después: foto de lado del dom, 8 nov 2026' })).toBeInTheDocument();
  expect(screen.getByLabelText('Antes')).toHaveValue('f-oct');
  await user.selectOptions(screen.getByLabelText('Antes'), 'f-dic');
  expect(screen.getByTestId('location')).toHaveTextContent('/body/compare?antes=f-dic&despues=l-nov');
  expect(await screen.findByRole('img', { name: 'Antes: foto de frente del mar, 8 dic 2026' })).toBeInTheDocument();
  expect(screen.getByText('30 días entre las dos fotos')).toBeInTheDocument();
});

test('con menos de dos fotos explica qué hacer', async () => {
  await db.photos.add({ id: 'f-oct', date: at(2026, 10, 8), pose: 'frente', blob: jpeg });
  renderCompare();
  expect(await screen.findByRole('heading', { name: 'Necesitas al menos dos fotos' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir a Fotos' })).toHaveAttribute('href', '/body?vista=fotos');
});
```

`src/features/body/BodyPage.test.tsx` (nuevo):

```tsx
import { screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { BodyPage } from './BodyPage';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

function BodyWithLocation() {
  const location = useLocation();
  return (
    <>
      <BodyPage />
      <p data-testid="location">{location.pathname + location.search}</p>
    </>
  );
}

const renderBody = (path: string) => renderAt(path, { '/body': <BodyWithLocation /> });

test('por defecto muestra el peso', async () => {
  renderBody('/body');
  expect(screen.getByRole('heading', { level: 1, name: 'Cuerpo' })).toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Sección de cuerpo' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: 'Peso' })).toBeChecked();
  expect(await screen.findByRole('button', { name: 'Guardar peso' })).toBeInTheDocument();
});

test('abre la sección de la URL y cambia de sección', async () => {
  const { user } = renderBody('/body?vista=fotos');
  expect(screen.getByRole('radio', { name: 'Fotos' })).toBeChecked();
  expect(await screen.findByRole('heading', { name: 'Aún no hay fotos' })).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'Medidas' }));
  expect(screen.getByTestId('location')).toHaveTextContent('/body?vista=medidas');
  expect(await screen.findByRole('button', { name: 'Guardar medidas' })).toBeInTheDocument();
});

test('una sección desconocida cae en el peso', () => {
  renderBody('/body?vista=otra');
  expect(screen.getByRole('radio', { name: 'Peso' })).toBeChecked();
});
```

Añadir al final de `src/app/App.test.tsx`:

```tsx
test('el comparador de fotos tiene ruta', async () => {
  render(
    <MemoryRouter initialEntries={['/body/compare']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { name: 'Necesitas al menos dos fotos' })).toBeInTheDocument();
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/features/body/ComparePhotosPage.test.tsx src/features/body/BodyPage.test.tsx src/app/App.test.tsx`
Expected: FAIL (`Failed to resolve import "./ComparePhotosPage"`, `BodyPage` aún es el aviso «Muy pronto» y `/body/compare` redirige a Entrenar).

- [ ] **Step 3: Implementar**

`src/features/body/ComparePhotosPage.tsx` (nuevo):

```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useSearchParams } from 'react-router-dom';
import { BackButton } from '../../components/BackButton';
import { BlobImage } from '../../components/BlobImage';
import { EmptyState, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { getPhotos } from '../../db/body';
import type { ProgressPhoto } from '../../db/types';
import { daysBetween } from '../../domain/body';
import { formatDate } from '../../domain/format';
import { defaultComparison, describeGap, poseLabel } from '../../domain/photos';

const PHOTOS = '/body?vista=fotos';
const optionLabel = (p: ProgressPhoto) => `${formatDate(p.date)} · ${poseLabel(p.pose)}`;

export function ComparePhotosPage() {
  const photos = useLiveQuery(getPhotos, []);
  const [params, setParams] = useSearchParams();
  if (!photos) return null;

  const header = (
    <header className="page-header detail-header">
      <BackButton fallback={PHOTOS} />
      <h1>Comparar fotos</h1>
    </header>
  );
  const pair = defaultComparison(photos, params.get('despues') ?? undefined);
  if (!pair) {
    return (
      <>
        {header}
        <EmptyState icon="camera" title="Necesitas al menos dos fotos">
          <p>Hazte otra foto con la misma postura y la misma luz dentro de unas semanas y compáralas aquí.</p>
          <Link className="btn btn-primary btn-lg" to={PHOTOS}>
            <Icon name="camera" size={18} />
            Ir a Fotos
          </Link>
        </EmptyState>
      </>
    );
  }

  const byId = new Map(photos.map((p) => [p.id, p]));
  const before = byId.get(params.get('antes') ?? '') ?? byId.get(pair.beforeId)!;
  const after = byId.get(pair.afterId)!;
  const choose = (antes: string, despues: string) => setParams({ antes, despues }, { replace: true });
  const shown: [string, ProgressPhoto][] = [
    ['Antes', before],
    ['Después', after],
  ];

  return (
    <>
      {header}
      <div className="stack compare-pickers">
        <label className="field mb-0">
          Antes
          <select className="select" value={before.id} onChange={(e) => choose(e.target.value, after.id)}>
            {photos.map((p) => (
              <option key={p.id} value={p.id}>
                {optionLabel(p)}
              </option>
            ))}
          </select>
        </label>
        <label className="field mb-0">
          Después
          <select className="select" value={after.id} onChange={(e) => choose(before.id, e.target.value)}>
            {photos.map((p) => (
              <option key={p.id} value={p.id}>
                {optionLabel(p)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="compare">
        {shown.map(([title, p]) => (
          <figure key={title}>
            <BlobImage id={p.id} blob={p.blob} alt={`${title}: foto de ${poseLabel(p.pose).toLowerCase()} del ${formatDate(p.date)}`} className="compare-img" />
            <figcaption>
              <strong>{title}</strong> · {formatDate(p.date)}
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="muted small">{describeGap(daysBetween(before.date, after.date))}</p>
      <Hint>Compara fotos con la misma postura y la misma luz: así los cambios se notan de verdad.</Hint>
    </>
  );
}
```

`src/features/body/BodyPage.tsx` (archivo completo):

```tsx
import { useSearchParams } from 'react-router-dom';
import { MeasurementsView } from './MeasurementsView';
import { PhotosView } from './PhotosView';
import { WeightView } from './WeightView';
import { SegmentedControl } from '../../components/SegmentedControl';

export type BodyView = 'peso' | 'medidas' | 'fotos';
export const BODY_VIEWS: { id: BodyView; label: string }[] = [
  { id: 'peso', label: 'Peso' },
  { id: 'medidas', label: 'Medidas' },
  { id: 'fotos', label: 'Fotos' },
];

export function BodyPage() {
  const [params, setParams] = useSearchParams();
  const view = BODY_VIEWS.find((v) => v.id === params.get('vista'))?.id ?? 'peso';
  return (
    <>
      <header className="page-header">
        <h1>Cuerpo</h1>
      </header>
      <SegmentedControl legend="Sección de cuerpo" options={BODY_VIEWS} value={view} onChange={(v) => setParams({ vista: v }, { replace: true })} />
      {view === 'peso' && <WeightView />}
      {view === 'medidas' && <MeasurementsView />}
      {view === 'fotos' && <PhotosView />}
    </>
  );
}
```

En `src/app/App.tsx`, sustituir:

```tsx
import { BodyPage } from '../features/body/BodyPage';
```

por:

```tsx
import { BodyPage } from '../features/body/BodyPage';
import { ComparePhotosPage } from '../features/body/ComparePhotosPage';
```

En `src/app/App.tsx`, sustituir:

```tsx
              <Route path="/body" element={<BodyPage />} />
```

por:

```tsx
              <Route path="/body" element={<BodyPage />} />
              <Route path="/body/compare" element={<ComparePhotosPage />} />
```

Notas:
- La pestaña «Cuerpo» de la navegación inferior sigue marcada en `/body/compare` porque su `NavLink` tiene `end: false`.
- `ComparePhotosPage` no es perezosa: no usa Recharts.
- Los selects van uno debajo del otro (`stack`): «mar, 8 dic 2026 · Frente» no cabe en media pantalla de 375 px.

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run src/features/body src/app && npm run typecheck`
Expected: PASS y sin errores de tipos.

- [ ] **Step 5: Estilos (sistema de diseño)**

Añadir al final de `src/app/styles/screens.css`:

```css
/* Fase 3: Cuerpo — comparador */
.compare-pickers {
  margin-bottom: var(--sp-4);
}
.compare {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-2);
  margin-bottom: var(--sp-3);
}
.compare figure {
  margin: 0;
  min-width: 0;
}
.compare-img {
  display: block;
  width: 100%;
  aspect-ratio: 3 / 4;
  object-fit: cover;
  border-radius: var(--r-md);
  background: var(--surface-2);
}
.compare figcaption {
  margin-top: var(--sp-1);
  font-size: var(--fs-xs);
  color: var(--text-2);
}
.compare figcaption strong {
  color: var(--text);
}
```

Las dos fotos van en dos columnas iguales (`minmax(0, 1fr)`) con la misma proporción 3:4 y `object-fit: cover`, para que se comparen a la misma escala.

- [ ] **Step 6: Commit**

```bash
git add src/features/body/ComparePhotosPage.tsx src/features/body/ComparePhotosPage.test.tsx src/features/body/BodyPage.tsx src/features/body/BodyPage.test.tsx src/app/App.tsx src/app/App.test.tsx src/app/styles/screens.css
git commit -m "feat: pestaña Cuerpo con peso, medidas y fotos, y comparador antes/después"
```

---

### Task 10: Prueba de humo E2E de Cuerpo y verificación final

**Files:**
- Create: `e2e/body.spec.ts`

**Interfaces:**
- Consumes: todo lo anterior, con la app compilada y servida por `vite preview` (la configuración de `playwright.config.ts` no cambia: viewport de Pixel 7).

- [ ] **Step 1: Escribir la prueba de humo**

`e2e/body.spec.ts` (nuevo):

```ts
import { expect, test } from '@playwright/test';

// JPEG de 32 × 16 px con orientación EXIF 6 (girar 90°): así lo guarda la cámara de un móvil en vertical.
const EXIF_ROTATED_JPEG =
  '/9j/4AAQSkZJRgABAQAAAQABAAD/4QAiRXhpZgAATU0AKgAAAAgAAQESAAMAAAABAAYAAAAAAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGD' +
  'EjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2Nj' +
  'Y2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAQACADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAT/xAAUEAEAAAAAAA' +
  'AAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCMBZSQAH//2Q==';

test('cuerpo: peso en dos toques, medidas y fotos comprimidas que se comparan', async ({ page }) => {
  page.on('dialog', (dialog) => void dialog.accept());
  await page.goto('./');
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  await nav.getByRole('link', { name: /Cuerpo/ }).click();
  await expect(page.getByRole('radio', { name: 'Peso' })).toBeChecked();

  // Peso: escribir y guardar; la gráfica (Recharts, en un trozo aparte) aparece con su leyenda
  await page.getByLabel('Peso (kg)').fill('80,5');
  await page.getByRole('button', { name: 'Guardar peso' }).click();
  await expect(page.getByRole('status')).toHaveText(/^Peso del .+ guardado: 80,5 kg\.$/);
  await expect(page.getByLabel('Último peso: 80,5 kg')).toBeVisible();
  await expect(page.getByRole('figure', { name: 'Peso corporal' })).toBeVisible();
  await expect(page.locator('.recharts-line-dots circle').first()).toBeVisible();
  await expect(page.locator('.chart-legend')).toContainText('Media 7 días');

  // Corregir el peso de hoy: + y Guardar (sustituye el registro del día, no añade otro)
  await page.getByRole('button', { name: 'Sumar 0,1 kg' }).click();
  await page.getByRole('button', { name: 'Guardar peso' }).click();
  await expect(page.getByRole('status')).toHaveText(/^Peso del .+ guardado: 80,6 kg\.$/);
  await expect(page.getByRole('region', { name: 'Registros del periodo' }).getByRole('listitem')).toHaveCount(1);

  // Medidas: formulario del día y gráfica de la cintura
  await page.getByText('Medidas', { exact: true }).click(); // la etiqueta del segmento (el radio está oculto)
  await page.getByLabel('Cintura (cm)').fill('82');
  await page.getByRole('button', { name: 'Guardar medidas' }).click();
  await expect(page.getByRole('status')).toHaveText(/^Medidas del .+ guardadas\.$/);
  await expect(page.getByRole('figure', { name: 'Cintura' })).toContainText('Último: 82 cm · primer registro');

  // Fotos: una imagen de 2000 × 1500 se guarda como JPEG de 1280 × 960
  await page.getByText('Fotos', { exact: true }).click();
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2000;
    canvas.height = 1500;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgb(200, 80, 40)';
    ctx.fillRect(0, 0, 2000, 1500);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const file = { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') };
  await page.getByLabel('Elegir de la galería').setInputFiles(file);
  await expect(page.getByRole('status')).toHaveText(/^Foto de frente del .+ guardada\.$/);
  await page.getByLabel('Elegir de la galería').setInputFiles({ ...file, name: 'foto-2.png' });
  const thumbs = page.getByRole('button', { name: /^Ver foto de frente del / });
  await expect(thumbs).toHaveCount(2);

  await thumbs.first().click();
  const sheet = page.getByRole('dialog');
  const full = sheet.getByRole('img');
  await expect(full).toHaveJSProperty('naturalWidth', 1280);
  await expect(full).toHaveJSProperty('naturalHeight', 960);
  expect(await full.evaluate(async (img: HTMLImageElement) => (await (await fetch(img.src)).blob()).type)).toBe('image/jpeg');

  // Comparar desde la foto y volver a la cuadrícula
  await sheet.getByRole('link', { name: 'Comparar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Comparar fotos' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Antes: foto de frente/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Después: foto de frente/ })).toBeVisible();
  await expect(page.getByText('Las dos fotos son del mismo día')).toBeVisible();
  await page.getByRole('button', { name: 'Volver' }).click();
  await expect(page.getByRole('radio', { name: 'Fotos' })).toBeChecked();
  await expect(thumbs).toHaveCount(2);

  // Una foto con orientación EXIF 6 se guarda ya girada: vertical (16 × 32) y sin EXIF
  await page.getByText('Lado', { exact: true }).click();
  await page.getByLabel('Elegir de la galería').setInputFiles({ name: 'vertical.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(EXIF_ROTATED_JPEG, 'base64') });
  await expect(page.getByRole('status')).toHaveText(/^Foto de lado del .+ guardada\.$/);
  await page.getByRole('button', { name: /^Ver foto de lado del / }).click();
  const rotated = page.getByRole('dialog').getByRole('img');
  await expect(rotated).toHaveJSProperty('naturalWidth', 16);
  await expect(rotated).toHaveJSProperty('naturalHeight', 32);
});
```

Notas:
- La imagen de prueba se dibuja en la propia página con un canvas de 2000 × 1500 y se sube con `setInputFiles`, sin archivos binarios en el repositorio. Así se ejercita la compresión real (`createImageBitmap` + canvas + `toBlob`) que los tests unitarios fingen.
- `EXIF_ROTATED_JPEG` es un JPEG de 32 × 16 px (325 bytes, en base64 dentro de la prueba) con la etiqueta EXIF de orientación 6, como la foto de un móvil en vertical. Se guarda ya girado (16 × 32) y sin EXIF; el resultado no depende del reloj ni de la máquina, y se comprobó tres veces seguidas en Chromium.
- Las confirmaciones nombran el día de hoy («Peso del mié, 9 dic guardado: …»), que en la prueba E2E es el día real: se comprueban con expresiones regulares (`/^Peso del .+ guardado: 80,5 kg\.$/`).
- Como en la fase 2, los segmentos se pulsan por su etiqueta (`getByText('Medidas', { exact: true })`): el radio está oculto visualmente y su `<span>` intercepta el clic.
- Con un solo pesaje Recharts pinta un punto por línea, por eso se comprueba que el primero se ve y no cuántos hay.

- [ ] **Step 2: Ejecutar**

Run: `npm run e2e`
Expected: `2 passed` (la prueba de humo de la fase 2 y la nueva).

- [ ] **Step 3: Verificación final completa**

Run: `npm test && TZ=Europe/Madrid npm test && TZ=America/New_York npm test && npm run typecheck && npm run build && npm run e2e`
Expected: todo en verde en las tres zonas. En la salida de la compilación, Recharts está en `dist/assets/TrendChart-*.js` (~409 kB) y no en `dist/assets/index-*.js` (~493 kB; en `main` son 467,76 kB); `ExerciseProgressPage-*.js` queda en unos 3,6 kB. Comprobarlo:

```bash
grep -l 'recharts-wrapper' dist/assets/*.js
grep -o 'assets/TrendChart-[^"]*\.js' dist/sw.js
```

El primero solo debe listar `dist/assets/TrendChart-*.js`, y el segundo confirma que el trozo entra en el precacheo (funciona sin conexión). `dist/sw.js` solo añade la ruta de navegación a `index.html` y ninguna caché en tiempo de ejecución: las fotos, en IndexedDB, nunca pasan por el service worker.

- [ ] **Step 4: Revisión visual en el móvil (viewport 375 px)**

Con `npm run dev`, en las herramientas de desarrollo a 375 × 812, recorrer Cuerpo → Peso (vacío y con datos), Medidas (vacío y con datos), Fotos (vacío y con fotos) → hoja de una foto → Comparar, y comprobar:
- no hay scroll horizontal (`document.documentElement.scrollWidth` es 375);
- los botones −/+, «Guardar peso», los segmentos, la papelera de cada registro y los dos botones de foto miden al menos 44 px;
- el número del peso se lee grande y la unidad no lo pisa;
- la leyenda (Peso · Media 7 días) explica los puntos y la línea, y el tooltip enseña los dos valores al tocar un punto;
- las 8 casillas de medidas caben en dos columnas;
- con fotos, «Comparar fotos» y la cuadrícula van arriba y el formulario «Nueva foto» debajo, separado de la última fila;
- la cuadrícula de fotos tiene 3 columnas con la postura sobre cada foto, y el comparador enseña las dos fotos a la misma escala;
- la confirmación de cada formulario dice el día guardado;
- cada estado vacío dice qué hacer.

Corregir en `src/app/styles/` lo que haga falta.

- [ ] **Step 5: Commit**

```bash
git add e2e/body.spec.ts
git commit -m "test: prueba de humo de Cuerpo con peso, medidas, fotos comprimidas y comparador"
```

---

## Después de esta fase

1. Fusionar en `main` y publicar (el workflow de la fase 1 compila y despliega en GitHub Pages).
2. Probar en el móvil real: hacer una foto con la cámara (iPhone y Android) y elegir otra de la galería; comprobar que salen derechas (orientación EXIF) y que pesan unos cientos de kB (Ajustes muestra el espacio usado).
3. Exportar una copia **con fotos**, restaurarla en otro navegador y comprobar que vuelven el peso, las medidas y las fotos.
4. Con esto el diseño v1 queda completo: las tres fases cubren las secciones 5.1 a 5.5.

## Cobertura del diseño en esta fase

| Sección del diseño | Tareas |
|---|---|
| 2 Decisiones (IndexedDB con Dexie para datos y fotos; Recharts para las gráficas, cargado aparte) | 3, 5, 6, 7, 10 |
| 3 Arquitectura (`domain` puro, repositorio en `db`, `useLiveQuery`; `features/body`) | 1–4, 6–9 |
| 4 Modelo `BodyLog` (fecha, peso, % de grasa, medidas en cm) y `ProgressPhoto` (fecha, postura, Blob JPEG de lado largo ≤ 1280 px); índices por `date` | 1, 2, 3, 4 |
| 5.4 Peso: registro rápido, gráfica con media móvil de 7 días y diferencia frente a hace 30 días | 1, 3, 5, 6 |
| 5.4 Medidas y % de grasa: formulario por fecha y gráfica por medida | 1, 3, 7 |
| 5.4 Fotos: cámara o galería, cuadrícula por fecha y comparar dos lado a lado | 2, 3, 4, 8, 9 |
| 5 Navegación inferior (pestaña Cuerpo), volver a la pantalla de origen, objetivos táctiles de 44 px | 9, 10 |
| 5 Ayuda para principiantes: estados vacíos con siguiente paso; explicación de la media móvil, el % de grasa, cómo medir y cómo hacer fotos comparables | 6, 7, 8, 9 |
| 5.5 Copia de seguridad: los registros corporales y las fotos (en base64) hacen la ida y vuelta, y se validan al importar | 2, 3 |
| 7 Validación de entradas (peso, % de grasa, medidas, fecha no futura); los valores no válidos no se guardan y se marca el campo | 1, 3, 6, 7 |
| 7 Fotos: se comprimen antes de guardar; mensaje claro con `QuotaExceededError` | 3, 4, 8 |
| 7 Migraciones: el esquema no cambia (las tablas ya existían en la versión 1) | — |
| 8 Pruebas (unitarias del dominio, repositorio con `fake-indexeddb`, componentes y E2E; sin depender del reloj ni de la zona horaria) | todas, 10 |
| 9 Entrega (sigue funcionando sin conexión: el trozo de Recharts entra en el precacheo y las fotos no pasan por el service worker) | 5, 10 |
