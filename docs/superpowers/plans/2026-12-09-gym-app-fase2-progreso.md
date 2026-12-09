# App de gimnasio — Fase 2: progreso y gráficas — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sustituir el aviso "próximamente" de la pestaña Progreso por el historial editable de entrenos, el calendario con rachas, la pantalla de progreso por ejercicio (gráfica con rangos, récords e historial de series) y el volumen semanal por grupo muscular.

**Architecture:** Igual que la fase 1. Todo lo que se calcula (1RM por sesión, rangos, rachas, rejilla del mes, volumen por músculo) son funciones puras nuevas en `src/domain`, probadas sin React. Las lecturas y escrituras nuevas viven en dos repositorios (`src/db/progress.ts` para leer, `src/db/history.ts` para editar entrenos pasados) y las pantallas leen con `useLiveQuery`, así que todo se recalcula solo cuando se edita un entreno antiguo. La única gráfica (Recharts 3) es un envoltorio fino sobre datos ya preparados, con su resumen en texto y su tabla oculta para lectores de pantalla.

**Tech Stack:** lo de la fase 1 (React 19, React Router 7 en modo hash, Dexie 4 + dexie-react-hooks 4, Vite 8, TypeScript 7, Vitest 5 + jsdom 31 + fake-indexeddb 6 + Testing Library, Playwright 1.63) más **Recharts 3** (`recharts@3`, verificado con la 3.11.3) y su dependencia par `react-is@19`.

**Alcance:** este plan es la **fase 2** del diseño `docs/superpowers/specs/2026-12-08-gym-app-design.md` (sección 5.3, con las reglas de las secciones 6, 7 y 8). Parte de `main` con la fase 1 terminada **y el rediseño visual ya fusionado** (hojas de estilo divididas en `src/app/styles/` y componentes compartidos `ErrorAlert`, `Hint`, `EmptyState`, `Stat`, `Icon` y `Sheet`). La **fase 3 (Cuerpo)** tendrá su propio plan; aquí no se toca `src/features/body`.

## Decisiones de esta fase

1. **Organización de Progreso.** `/progress` tiene un control segmentado **Historial · Calendario · Ejercicios · Volumen**. La sección elegida va en la URL (`/progress?vista=calendario`, con `replace`). Sin `vista` (o con un valor desconocido) se muestra el Historial. Dos pantallas de detalle:
   - `/progress/workout/:id` — detalle de un entreno terminado: editar series, cambiar la fecha, borrar.
   - `/progress/exercise/:id` — progreso de un ejercicio: gráfica, récords e historial de series. Se carga con `React.lazy` porque es la única que usa Recharts: así el arranque no carga la librería (medido sobre `main` con el rediseño: ~467 kB el bundle principal y ~411 kB el trozo de la gráfica, frente a ~880 kB en un solo archivo). Workbox precachea todos los `.js`, así que sigue funcionando sin conexión.
   - **Volver** (`BackButton`) regresa a la pantalla de la que se vino con `navigate(-1)`: el historial, el calendario, el resumen del entreno o el detalle de otro entreno, con su `?vista=`. Si la pantalla se abrió directamente (es la primera entrada del historial, `location.key === 'default'`), va a una ruta de respaldo con `replace`: `/progress?vista=historial` desde un entreno y `/progress?vista=ejercicios` desde un ejercicio. Tras borrar un entreno también se vuelve atrás.
2. **El control segmentado son radios nativos** (`<fieldset>` + `<input type="radio">` ocultos visualmente dentro de `<label>`). Así las flechas del teclado y los lectores de pantalla funcionan sin código extra. Se usa para las secciones, la métrica y el periodo.
3. **Regla del volumen semanal.** Cuenta cada serie de trabajo completada (todo menos el calentamiento: `normal`, `dropset` y `failure`) como **1 para el músculo principal y 0,5 para cada secundario**. La semana es la del inicio del entreno (de lunes a domingo, hora local). Se muestran las **8 últimas semanas, incluida la actual**. La regla aparece escrita encima de la tabla.
4. **Forma del volumen semanal: tabla-mapa de calor**, no gráfica de barras. Son 14 músculos × 8 semanas: una tabla con el número en cada celda y el fondo en 4 niveles de un solo tono (secuencial). Es legible en 375 px, es accesible por sí misma (es una tabla de verdad) y no necesita Recharts.
5. **Una gráfica con selector de métrica** (1RM estimado · Peso máximo · Volumen) en vez de tres gráficas apiladas: nunca hay dos ejes, ocupa menos en el móvil y cada gráfica es de una sola serie (sin leyenda). Un punto por sesión: el mejor 1RM estimado de sus series de trabajo, el mayor peso y el volumen (`peso × reps`). Rango **1M · 3M · 1A · Todo**, por defecto **3M**. La fecha del punto es el `startedAt` del entreno. Solo cuentan entrenos terminados.
6. **Cambiar la fecha de un entreno.** Se elige el día (`<input type="date">`) y se conserva la hora. Si el día elegido es hoy y la hora conservada aún no ha llegado, el inicio se ajusta a "ahora" (`startForDay`), así nunca queda en el futuro. "Ahora" se captura al abrir la hoja y se le pasa como prop: la hoja no lee el reloj al pintarse. `changeWorkoutDate` desplaza `startedAt`, `endedAt` y el `completedAt` de cada serie la misma cantidad, en una sola transacción. Solo para entrenos terminados y nunca a una fecha futura. Como `completedAt` también se mueve, el "anterior" del entreno en curso y los récords del resumen siguen ordenados bien. La siguiente rutina sugerida se calcula por `startedAt`, así que puede cambiar al mover un entreno: es lo esperado.
7. **Borrar un entreno.** Se pide confirmación y se reutiliza `discardWorkout` (ya borra el entreno y sus series en una transacción). Después se vuelve atrás (al historial si se entró directamente).
8. **Editar series pasadas.** Tipo, peso, reps y RPE con el `updateSet` existente (ya valida). Se pueden añadir series (copia de la última, ya completada) y borrar series (con confirmación) con funciones nuevas que solo actúan sobre entrenos terminados. No se añaden ni se quitan ejercicios desde el historial (YAGNI).
9. **Calendario.** Tabla del mes de lunes a domingo. Un día con un entreno enlaza a él. Un día con varios es un botón que abre una hoja con un enlace por entreno (nombre y hora), así se llega a todos. La racha actual es la `weekStreak` de la fase 1 (la semana en curso sin entrenar no la rompe) y la racha máxima es `longestWeekStreak`, nueva. No se puede avanzar más allá del mes actual.
10. **Lista de ejercicios.** Sale del índice `[exerciseId+completedAt]`, del usado más recientemente al más antiguo, con buscador. Solo cuentan las **series de trabajo de entrenos terminados**, las mismas que alimentan la gráfica y los récords. Un ejercicio con solo calentamientos o series sin completar, o que solo está en el entreno en curso, no aparece: su pantalla de progreso estaría vacía.
11. **Enlaces baratos al progreso de un ejercicio:** cada récord del resumen del entreno, un enlace "Ver progreso" en la ficha del ejercicio de la Biblioteca, el nombre de cada ejercicio en el detalle de un entreno y, al revés, cada sesión del historial de series enlaza a su entreno.
12. **Nada se guarda en caché.** Los récords, rachas, puntos de la gráfica y el volumen se calculan siempre a partir de `sets` y `workouts`. Editar o mover un entreno antiguo los actualiza solos.
13. **Rangos de fechas sin desbordes.** `rangeStart` resta meses con el día recortado al último del mes de destino (31 de marzo − 1M = 28 de febrero).
14. **Ayuda para principiantes.** Cada estado vacío (`EmptyState`) dice qué hacer después y suele enlazar a la acción («Ir a Entrenar», «Ver el historial»). Los términos técnicos llevan una explicación corta con `Hint`: 1RM estimado (Epley), volumen, series de trabajo, racha, «mejor peso a N reps» y cómo corregir una serie pasada (C/D/F).

## Global Constraints

- Todas las rutas de este plan son relativas a la raíz del repositorio `gym-app`. Rama de trabajo nueva desde `main`.
- Node 22. Versiones mayores fijas de la fase 1 (`react@19`, `react-dom@19`, `react-router-dom@7`, `dexie@4`, `dexie-react-hooks@4`, `vite@8`, `typescript@7`, `vite-plugin-pwa@2`, `vitest@5`, `jsdom@31`, `fake-indexeddb@6`, `@testing-library/react@16`, `@testing-library/user-event@14`, `@testing-library/jest-dom@8`, `@playwright/test@1.63.0`) más `recharts@3` y `react-is@19`. No se añade ninguna otra dependencia.
- Toda la interfaz está en **español**, y también los mensajes de error.
- Los pesos se guardan **siempre en kg**. Se muestran con `toDisplay`/`formatWeight`/`formatNumber` (`src/domain/units.ts`) y la unidad de `useSettings().unit`, y se leen de los campos con `fromDisplay`.
- `src/domain/**` no importa React ni Dexie, y de `src/db/types.ts` solo importa *tipos* (no `MUSCLES`, `SET_TYPES`, etc.).
- Todas las escrituras pasan por funciones de `src/db`; las de varios pasos, dentro de `db.transaction('rw', …)`.
- Récords, rachas, 1RM, volumen y puntos de gráfica **nunca se guardan**: se calculan a partir de los datos en cada lectura.
- `useLiveQuery` devuelve el resultado anterior mientras cambian sus dependencias. Si la consulta depende de un parámetro de ruta, la consulta devuelve ese id junto al resultado y la pantalla no pinta nada hasta que coincide (`if (!data || data.id !== id) return null`).
- Si una pantalla necesita "ahora", lo captura una sola vez: `const [now] = useState(() => Date.now())`. Así las dependencias de `useLiveQuery` no cambian en cada render.
- Para editar números se reutiliza `NumberInput` (`src/components/NumberInput.tsx`), que se resincroniza durante el render, no en un efecto.
- **Componentes compartidos y tokens del sistema de diseño.** La interfaz se construye con lo que ya existe:
  - `ErrorAlert` (errores, `role="alert"`), `Hint` (ayudas), `EmptyState` (estados vacíos con título `h2` y siguiente paso), `Stat` (cifras con `valueLabel` como nombre accesible), `Icon` (iconos SVG), `Sheet` (hojas) y, nuevos en este plan, `SegmentedControl` y `BackButton`. Todos están en `src/components/`.
  - Nada de `<p role="alert" className="btn-danger">`, bloques `.stats` hechos a mano ni glifos como «←», «‹», «›» o «✕»: los iconos son `Icon` (se añade `chevronLeft`).
  - Clases existentes: `btn` (`btn-primary`, `btn-ghost`, `btn-icon`, `btn-sm`, `btn-block`, `btn-lg`, `btn-danger`), `card`, `list`/`list-group`/`list-item`/`list-title`/`list-meta`, `chevron`, `tile-icon`, `section-title`, `lead`, `page-header`, `exercise-card`/`exercise-head`, `set-type`, `add-set`, `input`, `muted`/`small`/`block`/`stack`.
- Campos y selects con letra de al menos 16 px. Objetivos táctiles de al menos 44 px (`--tap`; 36 px, `--tap-sm`, solo en botones `btn-sm` secundarios). Los errores se muestran con `ErrorAlert` y texto en español. Ninguna promesa queda sin manejar: los manejadores usan `.then(ok, error)` o `try/catch` y muestran el error, y `void f()` solo se usa cuando `f` ya captura sus errores.
- Confirmaciones con `window.confirm`, como en la fase 1.
- **Estilos.** `src/app/styles/index.css` importa cuatro hojas, y cada regla nueva va en la que le corresponde, siguiendo sus convenciones (comentarios de sección en español, solo tokens):
  - `tokens.css`: variables de `:root`. Aquí van los alias `--chart-*` y la rampa `--heat-1…4`, apuntando a tokens existentes (`--accent-deep`, `--border`, `--text-2`, `--surface-1`).
  - `base.css`: reset, tipografía y utilidades. Aquí va `.visually-hidden`.
  - `components.css`: piezas reutilizables. Aquí van `.segmented`/`.segment`, `.back-button`, `.list-link` y `.chart*`.
  - `screens.css`: reglas de pantallas concretas, en una sección «Fase 2: Progreso». Aquí van `.detail-header`, `.detail-actions`, `.past-set-head`/`.past-set-row`, `.calendar*`, `.heatmap`/`.heat*` y `.records-table`/`.session`/`.set-history`.
  
  Este plan **no copia CSS literal**: cada tarea describe las reglas con los tokens y medidas concretos (`--sp-*`, `--r-*`, `--fs-*`, `--tap`, colores `--surface-*`/`--text*`/`--accent*`). Nada de hex nuevos ni colores en línea en TSX; las únicas propiedades `style` en línea permitidas son el tamaño de la gráfica (`width`/`height`).
- **Gráficas:** Recharts 3 con la prop `responsive` del gráfico, **no** `ResponsiveContainer` (en jsdom no pinta nada; con `responsive` sí se dibuja el SVG, comprobado con 3.11.3). Los colores se leen de propiedades CSS personalizadas (`--chart-*`, en `tokens.css`) con `src/components/chartTheme.ts`. jsdom 31 no tiene `ResizeObserver`, pero con `responsive` Recharts 3.11.3 dibuja igualmente (sin stub; ver la tarea 8 por si una versión futura lo necesitara). La transformación de datos es pura y está en `src/domain`. Cada gráfica es una `<figure>` con nombre, un resumen visible en texto (último valor y cambio) y una tabla oculta visualmente con todos los puntos. El tooltip ayuda pero nunca es la única vía de ver un valor. Serie única, sin leyenda y sin dos ejes. Línea de 2 px, puntos de radio 4 con un anillo de 2 px del color de la superficie, rejilla horizontal fina y continua, texto de ejes con el token de texto secundario y `isAnimationActive={false}`.
- **Tests:** van junto al archivo (`x.ts` → `x.test.ts`). Se usan Vitest (con `restoreMocks: true`, que restaura los `vi.spyOn` solos), Testing Library y el helper `renderAt` de `src/test/render.tsx` (su ruta comodín pinta `data-testid="location"` con la ruta y la búsqueda). Los datos se crean con `resetAndSeed` y `createFinishedWorkout` (cada serie lleva `completedAt = startedAt + (i + 1) × 60 000` y el entreno dura 1 h). Los tests son deterministas:
  - fechas explícitas con `const at = (y, m, d, h = 10) => new Date(y, m - 1, d, h).getTime()` (hora local, mes de 1 a 12);
  - **ningún test depende del reloj real**. Las funciones que necesitan "ahora" lo reciben como parámetro (`startForDay(…, now)`, `changeWorkoutDate(…, now)`, `rangeStart(range, now)`, `weekStreak(starts, now)`) y los tests pasan una constante o usan fechas claramente pasadas (2025). Si un componente usa "ahora", se finge solo `Date` con `vi.useFakeTimers({ toFake: ['Date'] })` + `vi.setSystemTime(...)` y `afterEach(() => vi.useRealTimers())` (los temporizadores reales siguen funcionando para Dexie y user-event). Los componentes no llaman a `Date.now()` al pintarse, salvo en el inicializador de un `useState`;
  - **zonas horarias**: la suite pasa con `TZ=Europe/Madrid` y `TZ=America/New_York`. Los casos de cambio de hora usan fechas que lo cruzan de verdad (finales de marzo y de octubre en Europa). Los límites de semana se prueban con domingo 23:30 frente a lunes 00:30;
  - nada depende de en qué semana cae el día en que se ejecuta el test;
  - `getWorkoutSets` ordena por `index` y varios ejercicios comparten índices: hay que filtrar por ejercicio antes de comparar el orden;
  - tras una escritura, se espera a la interfaz con `waitFor`/`findBy…` (la consulta en vivo tarda un ciclo).
- Comandos de verificación: `npm test` (también con `TZ=Europe/Madrid` y `TZ=America/New_York`), `npm run typecheck`, `npm run build` y `npm run e2e`.

## Estructura de archivos

```
src/
  domain/format.ts              (modificar) + formatTime, formatShortDate, formatDayMonth, formatMonth, formatLongDay
  domain/schedule.ts            (modificar) + longestWeekStreak
  domain/calendar.ts            Mes de calendario: rejilla lunes-domingo, navegación, entrenos por día
  domain/history.ts             Cambiar de día conservando la hora (y sin quedar en el futuro), desplazar un entreno, agrupar por mes
  domain/exerciseProgress.ts    Puntos por sesión, métricas, rangos, serie de la gráfica, resumen, historial, actividad
  domain/muscleVolume.ts        Series por músculo y semana (regla 1 / 0,5) y niveles del mapa de calor
  db/progress.ts                Lecturas: entrenos terminados, historial de un ejercicio, actividad (solo series de trabajo de entrenos terminados), entrenos desde una fecha
  db/history.ts                 Escrituras sobre entrenos terminados: cambiar fecha, añadir y borrar series
  components/SegmentedControl.tsx   Radios nativos con aspecto de control segmentado
  components/BackButton.tsx     Volver a la pantalla anterior (navigate(-1)) con ruta de respaldo
  components/Icon.tsx           (modificar) + icono chevronLeft
  components/chartTheme.ts      Colores de las gráficas leídos de variables CSS
  components/TrendChart.tsx     Línea de una serie con resumen, tooltip y tabla oculta (Recharts)
  features/progress/ProgressPage.tsx        (reescribir) Control segmentado + sección según ?vista=
  features/progress/HistoryList.tsx         Historial por meses
  features/progress/CalendarView.tsx        Calendario del mes y rachas
  features/progress/ExerciseList.tsx        Ejercicios usados, con buscador
  features/progress/VolumeView.tsx          Tabla-mapa de calor del volumen semanal
  features/progress/WorkoutDetailPage.tsx   Detalle editable de un entreno
  features/progress/PastSetRow.tsx          Fila editable de una serie pasada
  features/progress/ChangeDateSheet.tsx     Hoja para cambiar la fecha (recibe "ahora" como prop)
  features/progress/ExerciseProgressPage.tsx  Gráfica, récords e historial de un ejercicio
  features/progress/RecordsTable.tsx        Tabla de récords
  features/workout/SetRow.tsx               (modificar) exporta RPE_OPTIONS y setTypeCycle (rotación del tipo de serie)
  features/workout/SummaryPage.tsx          (modificar) el texto de cada récord enlaza al ejercicio
  features/more/ExerciseSheet.tsx           (modificar) enlace "Ver progreso"
  app/App.tsx                               (modificar) rutas de detalle; la del ejercicio, perezosa
  app/styles/tokens.css                     (modificar) --chart-*, --heat-1…4
  app/styles/base.css                       (modificar) .visually-hidden
  app/styles/components.css                 (modificar) segmented, back-button, list-link, chart*
  app/styles/screens.css                    (modificar) sección «Fase 2: Progreso»
e2e/smoke.spec.ts                           (modificar) ver el récord en Progreso
package.json / package-lock.json            (modificar) recharts@3, react-is@19
```

Los tests viven junto al archivo que prueban.

---

### Task 1: Dominio — formatos de fecha, racha máxima y calendario del mes

**Files:**
- Modify: `src/domain/format.ts` (añadir al final)
- Modify: `src/domain/schedule.ts` (añadir `longestWeekStreak` antes de `trainedDaysThisWeek`)
- Create: `src/domain/calendar.ts`
- Test: `src/domain/format.test.ts`, `src/domain/schedule.test.ts` (añadir), `src/domain/calendar.test.ts` (nuevo)

**Interfaces:**
- Consumes: `isoDate(ts)` de `src/domain/format.ts`; `startOfWeek(ts)` y la función privada `previousWeek(weekStart)` de `src/domain/schedule.ts`.
- Produces:
  - `format.ts`: `formatTime(ts): string` («18:30»), `formatShortDate(ts): string` («8 dic»), `formatDayMonth(ts): string` («8/12»), `formatMonth(ts): string` («diciembre de 2026»), `formatLongDay(ts): string` («martes, 8 de diciembre»).
  - `schedule.ts`: `longestWeekStreak(workoutStarts: number[]): number`.
  - `calendar.ts`: `interface MonthRef { year: number; month: number }` (mes 0–11), `monthOf(ts): MonthRef`, `addMonths(m, delta): MonthRef`, `sameMonth(a, b): boolean`, `monthStart(m): number`, `monthGrid(m): (number | null)[][]` (semanas de lunes a domingo con la medianoche local de cada día; `null` en los huecos) y `workoutsByDay(workouts: { id; startedAt }[]): Map<string, string[]>` (clave `AAAA-MM-DD`, entrenos en orden de inicio). Es genérica, `workoutsByDay<T extends { startedAt: number }>(workouts: T[]): Map<string, T[]>`, para que el calendario pueda listar los varios entrenos de un mismo día.

- [ ] **Step 1: Escribir los tests que fallan**

En `src/domain/format.test.ts`, cambiar la primera línea por:

```ts
import { formatClock, formatDayMonth, formatDuration, formatLongDay, formatMonth, formatShortDate, formatTime, isoDate, normalizeText } from './format';
```

y añadir al final:

```ts
test('formatos de fecha cortos y largos', () => {
  const ts = new Date(2026, 11, 8, 18, 30).getTime();
  expect(formatTime(ts)).toBe('18:30');
  expect(formatShortDate(ts)).toBe('8 dic');
  expect(formatDayMonth(ts)).toBe('8/12');
  expect(formatMonth(ts)).toBe('diciembre de 2026');
  expect(formatLongDay(ts)).toBe('martes, 8 de diciembre');
});
```

En `src/domain/schedule.test.ts`, cambiar la primera línea por:

```ts
import { longestWeekStreak, needsBackupReminder, nextRoutineId, startOfWeek, trainedDaysThisWeek, weekStreak } from './schedule';
```

y añadir al final (el archivo ya define `at(y, m, d)` con el mes de 1 a 12: `at(2026, 9, 7)` es el lunes 7 de septiembre):

```ts
test('longestWeekStreak encuentra la racha más larga aunque ya esté rota', () => {
  const starts = [
    at(2026, 9, 7), at(2026, 9, 9), // lunes 7 y miércoles 9 de septiembre: una sola semana
    at(2026, 9, 14), at(2026, 9, 21), at(2026, 9, 28), // 3 semanas más → 4 seguidas
    at(2026, 11, 16), at(2026, 11, 23), // hueco y luego 2 seguidas
  ];
  expect(longestWeekStreak(starts)).toBe(4);
  expect(longestWeekStreak([at(2026, 12, 8)])).toBe(1);
  expect(longestWeekStreak([])).toBe(0);
});

test('longestWeekStreak cruza los cambios de hora y el año nuevo', () => {
  // En Europa/Madrid la hora cambia el domingo 29 de marzo y el domingo 25 de octubre de 2026
  expect(longestWeekStreak([at(2026, 3, 26), at(2026, 4, 2)])).toBe(2);
  expect(longestWeekStreak([at(2026, 10, 20), at(2026, 10, 27)])).toBe(2);
  expect(longestWeekStreak([at(2026, 12, 29), at(2027, 1, 5)])).toBe(2);
});

test('domingo 23:30 y lunes 00:30 caen en semanas distintas', () => {
  const sunday = new Date(2026, 11, 6, 23, 30).getTime();
  const monday = new Date(2026, 11, 7, 0, 30).getTime();
  expect(longestWeekStreak([sunday, monday])).toBe(2);
  expect(weekStreak([sunday, monday], at(2026, 12, 9))).toBe(2);
  // lunes 00:30 y domingo 23:30 de la misma semana: una sola
  expect(longestWeekStreak([monday, new Date(2026, 11, 13, 23, 30).getTime()])).toBe(1);
});
```

`src/domain/calendar.test.ts`:

```ts
import { addMonths, monthGrid, monthOf, sameMonth, workoutsByDay } from './calendar';

const day = (ts: number | null) => (ts === null ? null : new Date(ts).getDate());

test('monthGrid de diciembre de 2026 empieza en martes y tiene 5 semanas', () => {
  const grid = monthGrid({ year: 2026, month: 11 });
  expect(grid).toHaveLength(5);
  expect(grid[0].map(day)).toEqual([null, 1, 2, 3, 4, 5, 6]);
  expect(grid[4].map(day)).toEqual([28, 29, 30, 31, null, null, null]);
  expect(grid.every((w) => w.length === 7)).toBe(true);
  expect(grid[0][1]).toBe(new Date(2026, 11, 1).getTime());
});

test('monthGrid de un mes que empieza en lunes no deja hueco delante', () => {
  // febrero de 2027 empieza en lunes y tiene 28 días → 4 semanas exactas
  const grid = monthGrid({ year: 2027, month: 1 });
  expect(grid).toHaveLength(4);
  expect(grid[0].map(day)).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

test('addMonths, monthOf y sameMonth cruzan el año', () => {
  expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
  expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
  expect(monthOf(new Date(2026, 11, 31, 23).getTime())).toEqual({ year: 2026, month: 11 });
  expect(sameMonth({ year: 2026, month: 3 }, { year: 2026, month: 3 })).toBe(true);
  expect(sameMonth({ year: 2026, month: 3 }, { year: 2027, month: 3 })).toBe(false);
});

test('monthGrid en el mes del cambio de hora da la medianoche local de cada día', () => {
  // marzo de 2026: en Europa/Madrid el domingo 29 dura 23 horas
  const days = monthGrid({ year: 2026, month: 2 }).flat().filter((ts): ts is number => ts !== null);
  expect(days.map((ts) => new Date(ts).getDate())).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
  expect(days.every((ts) => new Date(ts).getHours() === 0)).toBe(true);
});

test('workoutsByDay agrupa por día local en orden de inicio', () => {
  const map = workoutsByDay([
    { id: 'tarde', startedAt: new Date(2026, 11, 8, 19).getTime() },
    { id: 'manana', startedAt: new Date(2026, 11, 8, 8).getTime() },
    { id: 'domingo-noche', startedAt: new Date(2026, 11, 6, 23, 30).getTime() },
    { id: 'lunes-madrugada', startedAt: new Date(2026, 11, 7, 0, 30).getTime() },
  ]);
  expect(map.get('2026-12-08')?.map((w) => w.id)).toEqual(['manana', 'tarde']);
  expect(map.get('2026-12-06')?.map((w) => w.id)).toEqual(['domingo-noche']);
  expect(map.get('2026-12-07')?.map((w) => w.id)).toEqual(['lunes-madrugada']);
  expect(map.has('2026-12-09')).toBe(false);
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/domain/format.test.ts src/domain/schedule.test.ts src/domain/calendar.test.ts`
Expected: FAIL (`formatTime is not a function`, `longestWeekStreak is not a function` y `Failed to resolve import "./calendar"`).

- [ ] **Step 3: Implementar**

Añadir al final de `src/domain/format.ts`:

```ts
export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

/** «8 dic» */
export function formatShortDate(ts: number): string {
  return new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

/** «30/11» */
export function formatDayMonth(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/** «diciembre de 2026» */
export function formatMonth(ts: number): string {
  return new Date(ts).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
}

/** «martes, 8 de diciembre» */
export function formatLongDay(ts: number): string {
  return new Date(ts).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
}
```

En `src/domain/schedule.ts`, justo antes de `export function trainedDaysThisWeek`:

```ts
/** La racha más larga de semanas consecutivas (lunes a domingo) con al menos un entreno. */
export function longestWeekStreak(workoutStarts: number[]): number {
  const weeks = [...new Set(workoutStarts.map(startOfWeek))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev: number | undefined;
  for (const week of weeks) {
    run = prev !== undefined && previousWeek(week) === prev ? run + 1 : 1;
    best = Math.max(best, run);
    prev = week;
  }
  return best;
}
```

`src/domain/calendar.ts`:

```ts
import { isoDate } from './format';

/** Mes de calendario; `month` va de 0 (enero) a 11 (diciembre). */
export interface MonthRef {
  year: number;
  month: number;
}

export function monthOf(ts: number): MonthRef {
  const d = new Date(ts);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function addMonths(m: MonthRef, delta: number): MonthRef {
  return monthOf(new Date(m.year, m.month + delta, 1).getTime());
}

export function sameMonth(a: MonthRef, b: MonthRef): boolean {
  return a.year === b.year && a.month === b.month;
}

export function monthStart(m: MonthRef): number {
  return new Date(m.year, m.month, 1).getTime();
}

/** Semanas de lunes a domingo con la medianoche local de cada día del mes; `null` en los huecos. */
export function monthGrid(m: MonthRef): (number | null)[][] {
  const daysInMonth = new Date(m.year, m.month + 1, 0).getDate();
  const lead = (new Date(m.year, m.month, 1).getDay() + 6) % 7;
  const cells: (number | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(new Date(m.year, m.month, day).getTime());
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Entrenos por día (`AAAA-MM-DD`, hora local), cada lista en orden de inicio. */
export function workoutsByDay<T extends { startedAt: number }>(workouts: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const w of [...workouts].sort((a, b) => a.startedAt - b.startedAt)) {
    const key = isoDate(w.startedAt);
    map.set(key, [...(map.get(key) ?? []), w]);
  }
  return map;
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run src/domain && TZ=Europe/Madrid npx vitest run src/domain && TZ=America/New_York npx vitest run src/domain`
Expected: PASS en las tres zonas. Las fechas de los tests son locales. Los casos de cambio de hora (finales de marzo y de octubre) solo cruzan un cambio real con `TZ=Europe/Madrid`, y por eso se ejecutan con esa zona.

- [ ] **Step 5: Commit**

```bash
git add src/domain/format.ts src/domain/format.test.ts src/domain/schedule.ts src/domain/schedule.test.ts src/domain/calendar.ts src/domain/calendar.test.ts
git commit -m "feat: formatos de fecha, racha máxima y rejilla del calendario"
```

---

### Task 2: Dominio — mover un entreno de día, validar el día elegido y agrupar el historial por meses

**Files:**
- Create: `src/domain/history.ts`
- Test: `src/domain/history.test.ts`

**Interfaces:**
- Consumes: `formatMonth(ts)` (tarea 1); tipos `Workout`, `WorkoutSet`.
- Produces:
  - `withDay(ts: number, day: string): number | null` — `ts` llevado al día `AAAA-MM-DD` (hora local) conservando la hora; `null` si el día no es válido.
  - `type DayChoice = { startedAt: number } | { error: string }` y `startForDay(startedAt: number, day: string, now: number): DayChoice`: el nuevo inicio al elegir `day` en la hoja de cambiar fecha.
    - Día vacío o inválido: `{ error: 'Elige una fecha válida' }`.
    - Día posterior a hoy: `{ error: 'La fecha no puede ser futura' }`.
    - Si el día es hoy y la hora conservada aún no ha llegado, se ajusta a `now` (`Math.min(ts, now)`), así el inicio nunca queda en el futuro.
    - `now` se inyecta: ni la función ni sus tests leen el reloj.
  - `interface ShiftedTimes { startedAt: number; endedAt?: number; sets: { id: string; completedAt: number }[] }`
  - `shiftWorkoutTimes(workout: Pick<Workout, 'startedAt' | 'endedAt'>, sets: Pick<WorkoutSet, 'id' | 'completedAt'>[], newStartedAt: number): ShiftedTimes` — las series sin `completedAt` no aparecen.
  - `interface MonthGroup<T> { key: string; title: string; items: T[] }` y `groupByMonth<T extends { startedAt: number }>(items: T[]): MonthGroup<T>[]` — meses del más reciente al más antiguo y, dentro, del más reciente al más antiguo.

- [ ] **Step 1: Escribir el test que falla**

`src/domain/history.test.ts`:

```ts
import { groupByMonth, shiftWorkoutTimes, startForDay, withDay } from './history';

const at = (y: number, m: number, d: number, h = 10, min = 0) => new Date(y, m - 1, d, h, min).getTime();

test('withDay cambia el día y conserva la hora local', () => {
  expect(withDay(at(2026, 12, 8, 18, 30), '2026-11-20')).toBe(at(2026, 11, 20, 18, 30));
  // cruzando los cambios de hora de Europa/Madrid (29 mar y 25 oct de 2026) la hora local se mantiene
  expect(withDay(at(2026, 10, 20, 9), '2026-10-27')).toBe(at(2026, 10, 27, 9));
  expect(withDay(at(2026, 3, 26, 9), '2026-04-02')).toBe(at(2026, 4, 2, 9));
});

test('withDay rechaza días mal formados o inexistentes', () => {
  expect(withDay(at(2026, 12, 8), '')).toBeNull();
  expect(withDay(at(2026, 12, 8), '2026-02-30')).toBeNull();
  expect(withDay(at(2026, 12, 8), '8/12/2026')).toBeNull();
});

test('startForDay conserva la hora en días pasados y nunca deja el inicio en el futuro', () => {
  const startedAt = at(2026, 11, 10, 18, 30);
  const now = at(2026, 11, 12, 9, 15);
  expect(startForDay(startedAt, '2026-11-03', now)).toEqual({ startedAt: at(2026, 11, 3, 18, 30) });
  // hoy, pero las 18:30 aún no han llegado → ahora mismo
  expect(startForDay(startedAt, '2026-11-12', now)).toEqual({ startedAt: now });
  // hoy y la hora ya pasó → se conserva
  expect(startForDay(at(2026, 11, 10, 7), '2026-11-12', now)).toEqual({ startedAt: at(2026, 11, 12, 7) });
  expect(startForDay(startedAt, '2026-11-13', now)).toEqual({ error: 'La fecha no puede ser futura' });
  expect(startForDay(startedAt, '', now)).toEqual({ error: 'Elige una fecha válida' });
});

test('shiftWorkoutTimes mueve inicio, fin y series la misma cantidad', () => {
  const workout = { startedAt: 1_000_000, endedAt: 1_000_000 + 3_600_000 };
  const sets = [
    { id: 'a', completedAt: 1_000_000 + 60_000 },
    { id: 'b', completedAt: undefined },
    { id: 'c', completedAt: 1_000_000 + 120_000 },
  ];
  expect(shiftWorkoutTimes(workout, sets, 5_000_000)).toEqual({
    startedAt: 5_000_000,
    endedAt: 5_000_000 + 3_600_000,
    sets: [
      { id: 'a', completedAt: 5_000_000 + 60_000 },
      { id: 'c', completedAt: 5_000_000 + 120_000 },
    ],
  });
  expect(shiftWorkoutTimes({ startedAt: 10 }, [], 4).endedAt).toBeUndefined();
});

test('groupByMonth agrupa del más reciente al más antiguo', () => {
  const groups = groupByMonth([
    { id: 'nov', startedAt: at(2026, 11, 30) },
    { id: 'dic-1', startedAt: at(2026, 12, 1) },
    { id: 'dic-8', startedAt: at(2026, 12, 8) },
    { id: 'dic-2025', startedAt: at(2025, 12, 15) },
  ]);
  expect(groups.map((g) => g.title)).toEqual(['diciembre de 2026', 'noviembre de 2026', 'diciembre de 2025']);
  expect(groups[0].items.map((w) => w.id)).toEqual(['dic-8', 'dic-1']);
  expect(groupByMonth([])).toEqual([]);
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/domain/history.test.ts`
Expected: FAIL (`Failed to resolve import "./history"`).

- [ ] **Step 3: Implementar**

`src/domain/history.ts`:

```ts
import type { Workout, WorkoutSet } from '../db/types';
import { formatMonth, isoDate } from './format';

/** `ts` llevado al día `day` (`AAAA-MM-DD`, hora local) conservando la hora. `null` si el día no es válido. */
export function withDay(ts: number, day: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  const [year, month, date] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const t = new Date(ts);
  const out = new Date(year, month, date, t.getHours(), t.getMinutes(), t.getSeconds(), t.getMilliseconds());
  if (out.getFullYear() !== year || out.getMonth() !== month || out.getDate() !== date) return null;
  return out.getTime();
}

export type DayChoice = { startedAt: number } | { error: string };

/**
 * Nuevo inicio al mover un entreno al día `day`: conserva la hora, pero si el día es hoy y esa hora aún no ha
 * llegado, usa `now` (un entreno no puede empezar en el futuro). Un día posterior a hoy es un error.
 */
export function startForDay(startedAt: number, day: string, now: number): DayChoice {
  const ts = withDay(startedAt, day);
  if (ts === null) return { error: 'Elige una fecha válida' };
  if (isoDate(ts) > isoDate(now)) return { error: 'La fecha no puede ser futura' };
  return { startedAt: Math.min(ts, now) };
}

export interface ShiftedTimes {
  startedAt: number;
  endedAt?: number;
  sets: { id: string; completedAt: number }[];
}

/** Desplaza inicio, fin y `completedAt` de las series la misma cantidad para que el entreno empiece en `newStartedAt`. */
export function shiftWorkoutTimes(
  workout: Pick<Workout, 'startedAt' | 'endedAt'>,
  sets: Pick<WorkoutSet, 'id' | 'completedAt'>[],
  newStartedAt: number,
): ShiftedTimes {
  const delta = newStartedAt - workout.startedAt;
  return {
    startedAt: newStartedAt,
    endedAt: workout.endedAt === undefined ? undefined : workout.endedAt + delta,
    sets: sets.flatMap((s) => (s.completedAt === undefined ? [] : [{ id: s.id, completedAt: s.completedAt + delta }])),
  };
}

export interface MonthGroup<T> {
  key: string;
  title: string;
  items: T[];
}

/** Agrupa por mes (local), del más reciente al más antiguo; dentro de cada mes, también del más reciente. */
export function groupByMonth<T extends { startedAt: number }>(items: T[]): MonthGroup<T>[] {
  const groups: MonthGroup<T>[] = [];
  for (const item of [...items].sort((a, b) => b.startedAt - a.startedAt)) {
    const d = new Date(item.startedAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push(item);
    else groups.push({ key, title: formatMonth(item.startedAt), items: [item] });
  }
  return groups;
}
```

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/domain/history.test.ts && TZ=Europe/Madrid npx vitest run src/domain/history.test.ts`
Expected: PASS (5 tests). Con `Europe/Madrid`, los casos de `withDay` cruzan de verdad los cambios de hora del 25 de octubre y del 29 de marzo.

- [ ] **Step 5: Commit**

```bash
git add src/domain/history.ts src/domain/history.test.ts
git commit -m "feat: mover un entreno de día y agrupar el historial por meses"
```

---

### Task 3: Dominio — progreso por ejercicio (puntos por sesión, rangos y resumen)

**Files:**
- Create: `src/domain/exerciseProgress.ts`
- Test: `src/domain/exerciseProgress.test.ts`

**Interfaces:**
- Consumes: `estimate1RM`, `isWorkSet` de `src/domain/stats.ts`; `toDisplay`, `Unit` de `src/domain/units.ts`; tipos `Workout`, `WorkoutSet`.
- Produces:
  - `interface SessionPoint { workoutId: string; date: number; e1rmKg: number | null; maxWeightKg: number | null; volumeKg: number }` y `sessionPoints(sets: WorkoutSet[], workouts: Pick<Workout, 'id' | 'startedAt'>[]): SessionPoint[]`. Un punto por entreno de `workouts` con alguna serie de trabajo, en orden de fecha. Las series de entrenos que no están en `workouts` (por ejemplo, el que está en curso) se ignoran.
  - `type Metric = 'e1rm' | 'maxWeight' | 'volume'` y `METRICS: { id: Metric; label: string; hint: string }[]` (`1RM estimado`, `Peso máximo`, `Volumen`). `hint` es la explicación corta para principiantes que la pantalla muestra bajo el selector (qué es el 1RM estimado y la fórmula de Epley; que el volumen es peso × reps y el calentamiento no cuenta).
  - `type RangeId = '1M' | '3M' | '1A' | 'todo'`, `RANGES: { id: RangeId; label: string }[]` (`1M`, `3M`, `1A`, `Todo`) y `rangeStart(range, now): number` (`-Infinity` para `todo`). Al restar meses, el día se recorta al último del mes de destino: 31 de marzo − 1M es el 28 de febrero, no el 3 de marzo.
  - `interface ChartPoint { t: number; value: number }` y `chartSeries(points, metric, range, now, unit): ChartPoint[]` (valores ya en la unidad de visualización; las sesiones sin valor, como el peso corporal en 1RM, no aparecen).
  - `timeDomain(series: ChartPoint[]): [number, number]` (con un punto, ±1 día).
  - `describeTrend(series: ChartPoint[], format: (value: number) => string): string` (alternativa en texto de la gráfica).
  - `interface SessionSets { workoutId: string; date: number; sets: WorkoutSet[] }` y `sessionsNewestFirst(sets, workouts): SessionSets[]` (solo series completadas, ordenadas por `index`).
  - `interface ExerciseActivity { exerciseId: string; lastAt: number; sets: number }` y `exerciseActivity(sets: Pick<WorkoutSet, 'exerciseId' | 'completedAt'>[]): ExerciseActivity[]` (del más reciente al más antiguo; las series sin `completedAt` no cuentan). Quien la llama ya le pasa solo las series de trabajo de entrenos terminados (tarea 5).

- [ ] **Step 1: Escribir el test que falla**

`src/domain/exerciseProgress.test.ts`:

```ts
import type { WorkoutSet } from '../db/types';
import {
  chartSeries, describeTrend, exerciseActivity, rangeStart, sessionPoints, sessionsNewestFirst, timeDomain,
} from './exerciseProgress';
import { formatWeight } from './units';

const DAY = 86_400_000;
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10).getTime();
let n = 0;
const set = (workoutId: string, weightKg: number, reps: number, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id: `s${n++}`, workoutId, exerciseId: 'press-banca', index: n, weightKg, reps, type: 'normal', completed: true, completedAt: n, ...extra,
});

const workouts = [
  { id: 'w1', startedAt: at(2026, 9, 1) },
  { id: 'w2', startedAt: at(2026, 11, 20) },
  { id: 'w3', startedAt: at(2026, 12, 7) },
];
const sets = [
  set('w2', 70, 8),
  set('w2', 75, 5),
  set('w2', 40, 10, { type: 'warmup' }),
  set('w1', 60, 8),
  set('w3', 80, 3),
  set('w3', 90, 1, { completed: false }),
  set('w-en-curso', 100, 5),
];

test('sessionPoints calcula 1RM, peso máximo y volumen por entreno, en orden de fecha', () => {
  expect(sessionPoints(sets, workouts)).toEqual([
    { workoutId: 'w1', date: at(2026, 9, 1), e1rmKg: 76, maxWeightKg: 60, volumeKg: 480 },
    { workoutId: 'w2', date: at(2026, 11, 20), e1rmKg: 70 * (1 + 8 / 30), maxWeightKg: 75, volumeKg: 935 },
    { workoutId: 'w3', date: at(2026, 12, 7), e1rmKg: 88, maxWeightKg: 80, volumeKg: 240 },
  ]);
});

test('sessionPoints con peso corporal no tiene 1RM ni peso máximo', () => {
  expect(sessionPoints([set('w1', 0, 12)], workouts)).toEqual([
    { workoutId: 'w1', date: at(2026, 9, 1), e1rmKg: null, maxWeightKg: null, volumeKg: 0 },
  ]);
});

test('rangeStart resta meses en hora local', () => {
  const now = at(2026, 12, 8);
  expect(rangeStart('1M', now)).toBe(at(2026, 11, 8));
  expect(rangeStart('3M', now)).toBe(at(2026, 9, 8));
  expect(rangeStart('1A', now)).toBe(at(2025, 12, 8));
  expect(rangeStart('todo', now)).toBe(-Infinity);
});

test('rangeStart no desborda cuando el día no existe en el mes de destino', () => {
  expect(rangeStart('1M', at(2026, 3, 31))).toBe(at(2026, 2, 28));
  expect(rangeStart('3M', at(2026, 5, 31))).toBe(at(2026, 2, 28));
  expect(rangeStart('1M', at(2026, 1, 31))).toBe(at(2025, 12, 31));
  expect(rangeStart('1A', at(2028, 2, 29))).toBe(at(2027, 2, 28));
});

test('chartSeries filtra por rango y convierte a la unidad', () => {
  const points = sessionPoints(sets, workouts);
  const now = at(2026, 12, 8);
  expect(chartSeries(points, 'e1rm', '1M', now, 'kg')).toEqual([
    { t: at(2026, 11, 20), value: 88.67 },
    { t: at(2026, 12, 7), value: 88 },
  ]);
  expect(chartSeries(points, 'maxWeight', 'todo', now, 'kg').map((p) => p.value)).toEqual([60, 75, 80]);
  expect(chartSeries(points, 'volume', '3M', now, 'lb').map((p) => p.value)).toEqual([2061.3, 529.1]);
  expect(chartSeries(sessionPoints([set('w1', 0, 12)], workouts), 'volume', 'todo', now, 'kg')).toEqual([]);
});

test('timeDomain abre un día a cada lado si solo hay un punto', () => {
  expect(timeDomain([{ t: 10 * DAY, value: 1 }])).toEqual([9 * DAY, 11 * DAY]);
  expect(timeDomain([{ t: DAY, value: 1 }, { t: 5 * DAY, value: 2 }])).toEqual([DAY, 5 * DAY]);
  expect(timeDomain([])).toEqual([0, 1]);
});

test('describeTrend resume el último valor y el cambio', () => {
  const kg = (v: number) => formatWeight(v, 'kg');
  expect(describeTrend([{ t: 1, value: 76 }, { t: 2, value: 88.67 }], kg)).toBe('Último: 88,67 kg · +12,67 kg en el periodo');
  expect(describeTrend([{ t: 1, value: 80 }, { t: 2, value: 77.5 }], kg)).toBe('Último: 77,5 kg · −2,5 kg en el periodo');
  expect(describeTrend([{ t: 1, value: 80 }, { t: 2, value: 80 }], kg)).toBe('Último: 80 kg · sin cambios en el periodo');
  expect(describeTrend([{ t: 1, value: 80 }], kg)).toBe('Último: 80 kg · una sola sesión en el periodo');
  expect(describeTrend([], kg)).toBe('Sin sesiones en este periodo');
});

test('sessionsNewestFirst agrupa las series completadas por entreno', () => {
  const sessions = sessionsNewestFirst(sets, workouts);
  expect(sessions.map((s) => s.workoutId)).toEqual(['w3', 'w2', 'w1']);
  expect(sessions[0].sets.map((s) => s.weightKg)).toEqual([80]);
  expect(sessions[1].sets.map((s) => s.weightKg)).toEqual([70, 75, 40]);
});

test('exerciseActivity cuenta series y guarda la última fecha', () => {
  expect(
    exerciseActivity([
      { exerciseId: 'press-banca', completedAt: 5 },
      { exerciseId: 'press-banca', completedAt: 9 },
      { exerciseId: 'sentadilla', completedAt: 7 },
    ]),
  ).toEqual([
    { exerciseId: 'press-banca', lastAt: 9, sets: 2 },
    { exerciseId: 'sentadilla', lastAt: 7, sets: 1 },
  ]);
  expect(exerciseActivity([])).toEqual([]);
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/domain/exerciseProgress.test.ts`
Expected: FAIL (`Failed to resolve import "./exerciseProgress"`).

- [ ] **Step 3: Implementar**

`src/domain/exerciseProgress.ts`:

```ts
import type { Workout, WorkoutSet } from '../db/types';
import { estimate1RM, isWorkSet } from './stats';
import { toDisplay, type Unit } from './units';

type SessionRef = Pick<Workout, 'id' | 'startedAt'>;

export interface SessionPoint {
  workoutId: string;
  date: number;
  e1rmKg: number | null;
  maxWeightKg: number | null;
  volumeKg: number;
}

/** Un punto por entreno (de `workouts`) con al menos una serie de trabajo, del más antiguo al más reciente. */
export function sessionPoints(sets: WorkoutSet[], workouts: SessionRef[]): SessionPoint[] {
  const dates = new Map(workouts.map((w) => [w.id, w.startedAt]));
  const byWorkout = new Map<string, WorkoutSet[]>();
  for (const s of sets) {
    if (!isWorkSet(s) || !dates.has(s.workoutId)) continue;
    byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s]);
  }
  const points: SessionPoint[] = [];
  for (const [workoutId, work] of byWorkout) {
    const e1rms = work.map((s) => estimate1RM(s.weightKg, s.reps)).filter((e): e is number => e !== null);
    const maxWeight = Math.max(...work.map((s) => s.weightKg));
    points.push({
      workoutId,
      date: dates.get(workoutId)!,
      e1rmKg: e1rms.length ? Math.max(...e1rms) : null,
      maxWeightKg: maxWeight > 0 ? maxWeight : null,
      volumeKg: work.reduce((sum, s) => sum + s.weightKg * s.reps, 0),
    });
  }
  return points.sort((a, b) => a.date - b.date);
}

export type Metric = 'e1rm' | 'maxWeight' | 'volume';
/** Métricas de la gráfica, con una explicación corta para quien no conoce la jerga. */
export const METRICS: { id: Metric; label: string; hint: string }[] = [
  {
    id: 'e1rm',
    label: '1RM estimado',
    hint: 'El peso que podrías levantar una sola vez, calculado a partir de tus series (fórmula de Epley). Sirve para comparar sesiones con distintas repeticiones.',
  },
  { id: 'maxWeight', label: 'Peso máximo', hint: 'El mayor peso que usaste en una serie de trabajo de cada sesión.' },
  { id: 'volume', label: 'Volumen', hint: 'Peso × repeticiones, sumado en todas las series de trabajo de la sesión (el calentamiento no cuenta).' },
];

function metricKg(p: SessionPoint, metric: Metric): number | null {
  if (metric === 'e1rm') return p.e1rmKg;
  if (metric === 'maxWeight') return p.maxWeightKg;
  return p.volumeKg > 0 ? p.volumeKg : null;
}

export type RangeId = '1M' | '3M' | '1A' | 'todo';
export const RANGES: { id: RangeId; label: string }[] = [
  { id: '1M', label: '1M' },
  { id: '3M', label: '3M' },
  { id: '1A', label: '1A' },
  { id: 'todo', label: 'Todo' },
];
const RANGE_MONTHS: Record<Exclude<RangeId, 'todo'>, number> = { '1M': 1, '3M': 3, '1A': 12 };

/**
 * Primer instante incluido en el rango (hora local); `-Infinity` para «Todo». Si el día no existe en el mes de
 * destino (31 de marzo − 1 mes) se usa el último día de ese mes, en vez de desbordar al mes siguiente.
 */
export function rangeStart(range: RangeId, now: number): number {
  if (range === 'todo') return -Infinity;
  const d = new Date(now);
  const target = new Date(d.getFullYear(), d.getMonth() - RANGE_MONTHS[range], 1, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), lastDay));
  return target.getTime();
}

export interface ChartPoint {
  t: number;
  value: number;
}

/** Serie para la gráfica en la unidad de visualización, sin sesiones fuera del rango ni sin valor. */
export function chartSeries(points: SessionPoint[], metric: Metric, range: RangeId, now: number, unit: Unit): ChartPoint[] {
  const from = rangeStart(range, now);
  return points.flatMap((p) => {
    const kg = metricKg(p, metric);
    return p.date >= from && kg !== null ? [{ t: p.date, value: toDisplay(kg, unit) }] : [];
  });
}

/** Dominio del eje X; con un solo punto se abre un día a cada lado para que no quede degenerado. */
export function timeDomain(series: ChartPoint[]): [number, number] {
  if (series.length === 0) return [0, 1];
  const first = series[0].t;
  const last = series[series.length - 1].t;
  return first === last ? [first - 86_400_000, last + 86_400_000] : [first, last];
}

/** Texto alternativo de la gráfica: último valor y cambio desde el primer punto del rango. */
export function describeTrend(series: ChartPoint[], format: (value: number) => string): string {
  if (series.length === 0) return 'Sin sesiones en este periodo';
  const latest = series[series.length - 1].value;
  if (series.length === 1) return `Último: ${format(latest)} · una sola sesión en el periodo`;
  const change = Math.round((latest - series[0].value) * 100) / 100;
  if (change === 0) return `Último: ${format(latest)} · sin cambios en el periodo`;
  return `Último: ${format(latest)} · ${change > 0 ? '+' : '−'}${format(Math.abs(change))} en el periodo`;
}

export interface SessionSets {
  workoutId: string;
  date: number;
  sets: WorkoutSet[];
}

/** Series completadas agrupadas por entreno, del más reciente al más antiguo y en orden dentro de cada uno. */
export function sessionsNewestFirst(sets: WorkoutSet[], workouts: SessionRef[]): SessionSets[] {
  const dates = new Map(workouts.map((w) => [w.id, w.startedAt]));
  const byWorkout = new Map<string, WorkoutSet[]>();
  for (const s of sets) {
    if (!s.completed || !dates.has(s.workoutId)) continue;
    byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s]);
  }
  return [...byWorkout]
    .map(([workoutId, list]) => ({ workoutId, date: dates.get(workoutId)!, sets: list.sort((a, b) => a.index - b.index) }))
    .sort((a, b) => b.date - a.date);
}

export interface ExerciseActivity {
  exerciseId: string;
  lastAt: number;
  sets: number;
}

/** Ejercicios con series de trabajo, del usado más recientemente al más antiguo; `sets` = series de trabajo ya filtradas. */
export function exerciseActivity(sets: Pick<WorkoutSet, 'exerciseId' | 'completedAt'>[]): ExerciseActivity[] {
  const map = new Map<string, ExerciseActivity>();
  for (const { exerciseId, completedAt = 0 } of sets) {
    const a = map.get(exerciseId);
    if (a) {
      a.sets++;
      a.lastAt = Math.max(a.lastAt, completedAt);
    } else map.set(exerciseId, { exerciseId, lastAt: completedAt, sets: 1 });
  }
  return [...map.values()].sort((a, b) => b.lastAt - a.lastAt);
}
```

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/domain/exerciseProgress.test.ts`
Expected: PASS (9 tests), incluido el recorte de día de `rangeStart` (31 de marzo, 31 de mayo, 31 de enero y 29 de febrero bisiesto).

- [ ] **Step 5: Commit**

```bash
git add src/domain/exerciseProgress.ts src/domain/exerciseProgress.test.ts
git commit -m "feat: puntos por sesión, rangos y resumen del progreso de un ejercicio"
```

---

### Task 4: Dominio — volumen semanal por grupo muscular

**Files:**
- Create: `src/domain/muscleVolume.ts`
- Test: `src/domain/muscleVolume.test.ts`

**Interfaces:**
- Consumes: `startOfWeek` de `src/domain/schedule.ts`; `isWorkSet` de `src/domain/stats.ts`; tipos `Exercise`, `Muscle`, `Workout`, `WorkoutSet`.
- Produces:
  - `VOLUME_WEEKS = 8`, `PRIMARY_SHARE = 1`, `SECONDARY_SHARE = 0.5` y `VOLUME_RULE` (el texto de la regla que se muestra en la interfaz).
  - `lastWeekStarts(now: number, count: number): number[]` (lunes a las 00:00, del más antiguo a la semana actual).
  - `interface MuscleWeeks { muscle: Muscle; perWeek: number[]; total: number }`.
  - `weeklyMuscleSets(input: { now; weeks?; workouts; sets; exercises: Map<string, Pick<Exercise, 'primaryMuscle' | 'secondaryMuscles'>> }): { weekStarts: number[]; rows: MuscleWeeks[] }`. Solo aparecen los músculos con algún valor, de más a menos series (y por id en caso de empate).
  - `heatLevel(value: number, max: number): 0 | 1 | 2 | 3 | 4`.

- [ ] **Step 1: Escribir el test que falla**

`src/domain/muscleVolume.test.ts`:

```ts
import { heatLevel, lastWeekStarts, weeklyMuscleSets } from './muscleVolume';

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();
const now = at(2026, 12, 9); // miércoles

const exercises = new Map([
  ['press-banca', { primaryMuscle: 'pecho' as const, secondaryMuscles: ['triceps' as const, 'hombros' as const] }],
  ['curl', { primaryMuscle: 'biceps' as const, secondaryMuscles: [] }],
]);
const work = (workoutId: string, exerciseId: string, type: 'normal' | 'warmup' = 'normal', completed = true) => ({
  workoutId, exerciseId, type, completed,
});

test('lastWeekStarts devuelve los lunes de las últimas semanas, terminando en la actual', () => {
  expect(lastWeekStarts(now, 3)).toEqual([at(2026, 11, 23, 0), at(2026, 11, 30, 0), at(2026, 12, 7, 0)]);
  // cruza los cambios de hora de Europa/Madrid (29 mar y 25 oct de 2026) sin desfasarse
  expect(lastWeekStarts(at(2026, 10, 28), 2)).toEqual([at(2026, 10, 19, 0), at(2026, 10, 26, 0)]);
  expect(lastWeekStarts(at(2026, 4, 1), 2)).toEqual([at(2026, 3, 23, 0), at(2026, 3, 30, 0)]);
});

test('weeklyMuscleSets: 1 para el principal, 0,5 por secundario, sin calentamiento ni series sin completar', () => {
  const { weekStarts, rows } = weeklyMuscleSets({
    now,
    workouts: [
      { id: 'esta', startedAt: at(2026, 12, 8) },
      { id: 'pasada', startedAt: at(2026, 12, 1) },
      { id: 'antigua', startedAt: at(2026, 10, 1) }, // fuera de las 8 semanas
    ],
    sets: [
      work('esta', 'press-banca'),
      work('esta', 'press-banca'),
      work('esta', 'press-banca', 'warmup'),
      work('esta', 'press-banca', 'normal', false),
      work('pasada', 'curl'),
      work('pasada', 'press-banca'),
      work('antigua', 'curl'),
      work('desconocido', 'curl'),
      work('esta', 'ejercicio-borrado'),
    ],
    exercises,
  });
  expect(weekStarts).toHaveLength(8);
  expect(weekStarts[7]).toBe(at(2026, 12, 7, 0));
  expect(rows.map((r) => [r.muscle, r.total])).toEqual([
    ['pecho', 3],
    ['hombros', 1.5],
    ['triceps', 1.5],
    ['biceps', 1],
  ]);
  expect(rows[0].perWeek).toEqual([0, 0, 0, 0, 0, 0, 1, 2]);
  expect(rows[1].perWeek).toEqual([0, 0, 0, 0, 0, 0, 0.5, 1]);
});

test('weeklyMuscleSets: domingo 23:30 cuenta en la semana anterior y lunes 00:30 en la actual', () => {
  const { rows } = weeklyMuscleSets({
    now,
    workouts: [
      { id: 'domingo', startedAt: new Date(2026, 11, 6, 23, 30).getTime() },
      { id: 'lunes', startedAt: new Date(2026, 11, 7, 0, 30).getTime() },
    ],
    sets: [work('domingo', 'curl'), work('lunes', 'curl'), work('lunes', 'curl')],
    exercises,
  });
  expect(rows).toEqual([{ muscle: 'biceps', perWeek: [0, 0, 0, 0, 0, 0, 1, 2], total: 3 }]);
});

test('weeklyMuscleSets sin datos', () => {
  expect(weeklyMuscleSets({ now, workouts: [], sets: [], exercises }).rows).toEqual([]);
});

test('heatLevel reparte en 4 niveles respecto al máximo', () => {
  expect(heatLevel(0, 10)).toBe(0);
  expect(heatLevel(0.5, 10)).toBe(1);
  expect(heatLevel(5, 10)).toBe(2);
  expect(heatLevel(7.5, 10)).toBe(3);
  expect(heatLevel(10, 10)).toBe(4);
  expect(heatLevel(3, 0)).toBe(0);
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/domain/muscleVolume.test.ts`
Expected: FAIL (`Failed to resolve import "./muscleVolume"`).

- [ ] **Step 3: Implementar**

`src/domain/muscleVolume.ts`:

```ts
import type { Exercise, Muscle, Workout, WorkoutSet } from '../db/types';
import { startOfWeek } from './schedule';
import { isWorkSet } from './stats';

export const VOLUME_WEEKS = 8;
export const PRIMARY_SHARE = 1;
export const SECONDARY_SHARE = 0.5;
export const VOLUME_RULE =
  'Cada serie de trabajo completada cuenta 1 para el músculo principal y 0,5 para cada secundario. El calentamiento no cuenta.';

/** Lunes (00:00 local) de las últimas `count` semanas, de la más antigua a la actual. */
export function lastWeekStarts(now: number, count: number): number[] {
  const current = startOfWeek(now);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(current);
    d.setDate(d.getDate() - 7 * (count - 1 - i));
    return d.getTime();
  });
}

export interface MuscleWeeks {
  muscle: Muscle;
  perWeek: number[];
  total: number;
}

export interface WeeklyVolumeInput {
  now: number;
  weeks?: number;
  workouts: Pick<Workout, 'id' | 'startedAt'>[];
  sets: Pick<WorkoutSet, 'workoutId' | 'exerciseId' | 'type' | 'completed'>[];
  exercises: Map<string, Pick<Exercise, 'primaryMuscle' | 'secondaryMuscles'>>;
}

/** Series de trabajo por músculo y semana. Filas con algún valor, de más a menos series en total. */
export function weeklyMuscleSets(input: WeeklyVolumeInput): { weekStarts: number[]; rows: MuscleWeeks[] } {
  const weekStarts = lastWeekStarts(input.now, input.weeks ?? VOLUME_WEEKS);
  const weekOfWorkout = new Map(input.workouts.map((w) => [w.id, weekStarts.indexOf(startOfWeek(w.startedAt))]));
  const rows = new Map<Muscle, number[]>();
  const add = (muscle: Muscle, week: number, share: number) => {
    const perWeek = rows.get(muscle) ?? weekStarts.map(() => 0);
    perWeek[week] += share;
    rows.set(muscle, perWeek);
  };
  for (const s of input.sets) {
    const week = weekOfWorkout.get(s.workoutId) ?? -1;
    const exercise = input.exercises.get(s.exerciseId);
    if (week === -1 || !exercise || !isWorkSet(s)) continue;
    add(exercise.primaryMuscle, week, PRIMARY_SHARE);
    for (const m of exercise.secondaryMuscles) if (m !== exercise.primaryMuscle) add(m, week, SECONDARY_SHARE);
  }
  return {
    weekStarts,
    rows: [...rows]
      .map(([muscle, perWeek]) => ({ muscle, perWeek, total: perWeek.reduce((a, b) => a + b, 0) }))
      .sort((a, b) => b.total - a.total || a.muscle.localeCompare(b.muscle)),
  };
}

/** Nivel de intensidad de 0 (nada) a 4 (el máximo de la tabla) para colorear cada celda. */
export function heatLevel(value: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((value / max) * 4))) as 1 | 2 | 3 | 4;
}
```

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/domain/muscleVolume.test.ts && TZ=Europe/Madrid npx vitest run src/domain/muscleVolume.test.ts && TZ=America/New_York npx vitest run src/domain/muscleVolume.test.ts`
Expected: PASS (5 tests) en las tres zonas, incluidos el cruce del cambio de hora de marzo y el caso domingo 23:30 / lunes 00:30.

- [ ] **Step 5: Commit**

```bash
git add src/domain/muscleVolume.ts src/domain/muscleVolume.test.ts
git commit -m "feat: series semanales por grupo muscular (principal 1, secundario 0,5)"
```

---

### Task 5: Repositorio — editar entrenos terminados (fecha y series)

**Files:**
- Create: `src/db/history.ts`
- Test: `src/db/history.test.ts`

**Interfaces:**
- Consumes: `db`, `newId`; `shiftWorkoutTimes` (tarea 2). En los tests: `getWorkoutSets`, `startWorkout` de `src/db/workouts.ts`, `createFinishedWorkout`, `resetAndSeed`.
- Produces (todas rechazan con `Error('Entreno no encontrado')` o `Error('Solo se pueden editar entrenos terminados')` cuando toca):
  - `changeWorkoutDate(workoutId: string, newStartedAt: number, now: number = Date.now()): Promise<void>` — rechaza `'Fecha no válida'` y `'La fecha no puede ser futura'` (posterior a `now`); desplaza inicio, fin y series en **una** transacción. `now` es inyectable: los tests pasan siempre una constante (`NOW = at(2025, 6, 15, 12)`) y fechas de 2025, así que no dependen del reloj real.
  - `addCompletedSet(workoutId: string, exerciseId: string): Promise<void>` — copia peso y reps de la última serie del ejercicio (tipo `normal`, completada, `completedAt` un segundo después de la última serie del entreno); rechaza `'Ejercicio no encontrado en el entreno'`.
  - `deleteFinishedSet(id: string): Promise<void>` — no hace nada si la serie no existe.
  - Para editar tipo, peso, reps y RPE se sigue usando `updateSet(id, patch)` de `src/db/workouts.ts`, que ya valida. Para borrar el entreno entero se usa `discardWorkout(id)`.

- [ ] **Step 1: Escribir el test que falla**

`src/db/history.test.ts`:

```ts
import { db } from './db';
import { addCompletedSet, changeWorkoutDate, deleteFinishedSet } from './history';
import { getWorkoutSets, startWorkout } from './workouts';
import { resetAndSeed } from '../test/db';
import { createFinishedWorkout } from '../test/factories';

beforeEach(resetAndSeed);

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();
// «Ahora» fijo para los tests: nunca dependen del reloj real.
const NOW = at(2025, 6, 15, 12);

test('changeWorkoutDate desplaza inicio, fin y series lo mismo', async () => {
  const start = at(2025, 6, 10, 18);
  const id = await createFinishedWorkout({
    startedAt: start,
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
    ],
  });
  const newStart = at(2025, 6, 3, 18);
  await changeWorkoutDate(id, newStart, NOW);
  const w = await db.workouts.get(id);
  expect(w).toMatchObject({ startedAt: newStart, endedAt: newStart + 3_600_000 });
  expect((await getWorkoutSets(id)).map((s) => s.completedAt)).toEqual([newStart + 60_000, newStart + 120_000]);
});

test('changeWorkoutDate rechaza fechas futuras y entrenos en curso, sin tocar nada', async () => {
  const id = await createFinishedWorkout({ startedAt: at(2025, 6, 10), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  await expect(changeWorkoutDate(id, NOW + 60_000, NOW)).rejects.toThrow('La fecha no puede ser futura');
  expect((await db.workouts.get(id))?.startedAt).toBe(at(2025, 6, 10));
  const active = await startWorkout();
  await expect(changeWorkoutDate(active, at(2025, 6, 1), NOW)).rejects.toThrow('Solo se pueden editar entrenos terminados');
  await expect(changeWorkoutDate('no-existe', at(2025, 6, 1), NOW)).rejects.toThrow('Entreno no encontrado');
});

test('changeWorkoutDate es atómico: si falla una serie no cambia el entreno', async () => {
  const id = await createFinishedWorkout({ startedAt: at(2025, 6, 10), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  vi.spyOn(db.sets, 'bulkUpdate').mockRejectedValue(new Error('Disco lleno'));
  await expect(changeWorkoutDate(id, at(2025, 6, 1), NOW)).rejects.toThrow('Disco lleno');
  expect((await db.workouts.get(id))?.startedAt).toBe(at(2025, 6, 10));
});

test('addCompletedSet copia la última serie del ejercicio como completada', async () => {
  const start = at(2025, 6, 10);
  const id = await createFinishedWorkout({
    startedAt: start,
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 62.5, reps: 6, type: 'failure' },
      { exerciseId: 'sentadilla', weightKg: 100, reps: 5 },
    ],
  });
  await addCompletedSet(id, 'press-banca');
  const bench = (await getWorkoutSets(id)).filter((s) => s.exerciseId === 'press-banca');
  expect(bench.map((s) => [s.index, s.weightKg, s.reps, s.type, s.completed])).toEqual([
    [0, 60, 8, 'normal', true],
    [1, 62.5, 6, 'failure', true],
    [2, 62.5, 6, 'normal', true],
  ]);
  expect(bench[2].completedAt).toBe(start + 3 * 60_000 + 1000);
  await expect(addCompletedSet(id, 'curl-barra')).rejects.toThrow('Ejercicio no encontrado en el entreno');
});

test('deleteFinishedSet borra solo esa serie y no toca el entreno en curso', async () => {
  const id = await createFinishedWorkout({
    startedAt: at(2025, 6, 10),
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 65, reps: 8 },
    ],
  });
  const [first] = await getWorkoutSets(id);
  await deleteFinishedSet(first.id);
  expect((await getWorkoutSets(id)).map((s) => s.weightKg)).toEqual([65]);
  await deleteFinishedSet('no-existe');

  const active = await startWorkout();
  await db.sets.add({ id: 'en-curso', workoutId: active, exerciseId: 'press-banca', index: 0, weightKg: 0, reps: 8, type: 'normal', completed: false });
  await expect(deleteFinishedSet('en-curso')).rejects.toThrow('Solo se pueden editar entrenos terminados');
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/db/history.test.ts`
Expected: FAIL (`Failed to resolve import "./history"`).

- [ ] **Step 3: Implementar**

`src/db/history.ts`:

```ts
import { db } from './db';
import { newId } from './id';
import type { Workout } from './types';
import { shiftWorkoutTimes } from '../domain/history';

async function requireFinished(workoutId: string): Promise<Workout> {
  const w = await db.workouts.get(workoutId);
  if (!w) throw new Error('Entreno no encontrado');
  if (w.status !== 'finished') throw new Error('Solo se pueden editar entrenos terminados');
  return w;
}

/** Mueve un entreno terminado para que empiece en `newStartedAt`; fin y series se desplazan lo mismo. */
export async function changeWorkoutDate(workoutId: string, newStartedAt: number, now: number = Date.now()): Promise<void> {
  if (!Number.isFinite(newStartedAt)) throw new Error('Fecha no válida');
  if (newStartedAt > now) throw new Error('La fecha no puede ser futura');
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    const w = await requireFinished(workoutId);
    const sets = await db.sets.where('workoutId').equals(workoutId).toArray();
    const shifted = shiftWorkoutTimes(w, sets, newStartedAt);
    await db.workouts.update(workoutId, { startedAt: shifted.startedAt, endedAt: shifted.endedAt });
    await db.sets.bulkUpdate(shifted.sets.map((s) => ({ key: s.id, changes: { completedAt: s.completedAt } })));
  });
}

/** Añade una serie ya completada a un ejercicio de un entreno terminado, copiando la última. */
export async function addCompletedSet(workoutId: string, exerciseId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    const w = await requireFinished(workoutId);
    if (!w.exercises.some((e) => e.exerciseId === exerciseId)) throw new Error('Ejercicio no encontrado en el entreno');
    const sets = await db.sets.where('workoutId').equals(workoutId).toArray();
    const mine = sets.filter((s) => s.exerciseId === exerciseId).sort((a, b) => a.index - b.index);
    const last = mine[mine.length - 1];
    await db.sets.add({
      id: newId(),
      workoutId,
      exerciseId,
      index: (last?.index ?? -1) + 1,
      weightKg: last?.weightKg ?? 0,
      reps: last?.reps ?? 8,
      type: 'normal',
      completed: true,
      completedAt: Math.max(w.startedAt, ...sets.map((s) => s.completedAt ?? 0)) + 1000,
    });
  });
}

/** Borra una serie de un entreno terminado. */
export async function deleteFinishedSet(id: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    const s = await db.sets.get(id);
    if (!s) return;
    await requireFinished(s.workoutId);
    await db.sets.delete(id);
  });
}
```

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/db/history.test.ts`
Expected: PASS (5 tests). El test de atomicidad comprueba que, si falla la escritura de las series, el `startedAt` del entreno no cambia.

- [ ] **Step 5: Commit**

```bash
git add src/db/history.ts src/db/history.test.ts
git commit -m "feat: cambiar la fecha y añadir o borrar series de entrenos terminados"
```

---

### Task 6: Repositorio — lecturas para Progreso

**Files:**
- Create: `src/db/progress.ts`
- Test: `src/db/progress.test.ts`

**Interfaces:**
- Consumes: `db`; `exerciseActivity`, `ExerciseActivity` (tarea 3). En los tests: `startWorkout`, `addExerciseToWorkout`, `toggleSetComplete`, `createFinishedWorkout`.
- Produces:
  - `getFinishedWorkouts(): Promise<Workout[]>` (del más reciente al más antiguo).
  - `interface ExerciseHistory { exerciseId: string; workouts: Workout[]; sets: WorkoutSet[] }` y `getExerciseHistory(exerciseId): Promise<ExerciseHistory>` — series completadas del ejercicio en entrenos terminados. Devuelve también `exerciseId`, para que la pantalla compruebe que el resultado es del id actual.
  - `getExerciseActivity(): Promise<ExerciseActivity[]>` — recorre el índice `[exerciseId+completedAt]` y se queda solo con **series de trabajo** (`isWorkSet`: completadas y no de calentamiento) de **entrenos terminados**. Un ejercicio que solo tiene calentamientos o series sin completar, o que solo aparece en el entreno en curso, no sale en la lista (no tendría gráfica ni récords). El test lo comprueba con un ejercicio con solo calentamiento y con un entreno en curso.
  - `getWorkoutsSince(fromTs): Promise<{ workouts: Workout[]; sets: WorkoutSet[] }>` — entrenos terminados con `startedAt >= fromTs` y todas sus series.

- [ ] **Step 1: Escribir el test que falla**

`src/db/progress.test.ts`:

```ts
import { db } from './db';
import { getExerciseActivity, getExerciseHistory, getFinishedWorkouts, getWorkoutsSince } from './progress';
import { addExerciseToWorkout, startWorkout, toggleSetComplete } from './workouts';
import { resetAndSeed } from '../test/db';
import { createFinishedWorkout } from '../test/factories';

beforeEach(resetAndSeed);

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();

async function withActiveBenchSet(): Promise<string> {
  const active = await startWorkout();
  await addExerciseToWorkout(active, 'press-banca');
  const [first] = await db.sets.where('workoutId').equals(active).toArray();
  await toggleSetComplete(first.id);
  return active;
}

test('getFinishedWorkouts devuelve solo los terminados, del más reciente al más antiguo', async () => {
  const older = await createFinishedWorkout({ startedAt: at(2026, 11, 1), sets: [] });
  const newer = await createFinishedWorkout({ startedAt: at(2026, 12, 1), sets: [] });
  await startWorkout();
  expect((await getFinishedWorkouts()).map((w) => w.id)).toEqual([newer, older]);
});

test('getExerciseHistory trae las series completadas del ejercicio en entrenos terminados', async () => {
  const w1 = await createFinishedWorkout({
    startedAt: at(2026, 11, 1),
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'sentadilla', weightKg: 100, reps: 5 },
    ],
  });
  const w2 = await createFinishedWorkout({ startedAt: at(2026, 11, 8), sets: [{ exerciseId: 'press-banca', weightKg: 65, reps: 8 }] });
  await withActiveBenchSet();
  const h = await getExerciseHistory('press-banca');
  expect(h.exerciseId).toBe('press-banca');
  expect(h.workouts.map((w) => w.id).sort()).toEqual([w1, w2].sort());
  expect(h.sets.map((s) => s.weightKg).sort()).toEqual([60, 65]);
  expect((await getExerciseHistory('curl-barra')).sets).toEqual([]);
});

test('getExerciseActivity cuenta solo series de trabajo de entrenos terminados', async () => {
  await createFinishedWorkout({
    startedAt: at(2026, 11, 1),
    sets: [
      { exerciseId: 'press-banca', weightKg: 40, reps: 10, type: 'warmup' },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'curl-barra', weightKg: 20, reps: 12, type: 'warmup' }, // solo calentamiento → no aparece
    ],
  });
  await createFinishedWorkout({ startedAt: at(2026, 11, 8), sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  await withActiveBenchSet(); // serie completada en el entreno en curso → no cuenta
  expect(await getExerciseActivity()).toEqual([
    { exerciseId: 'sentadilla', lastAt: at(2026, 11, 8) + 60_000, sets: 1 },
    { exerciseId: 'press-banca', lastAt: at(2026, 11, 1) + 180_000, sets: 2 },
  ]);
});

test('getWorkoutsSince trae los terminados desde una fecha con sus series', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 10, 1), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  const recent = await createFinishedWorkout({ startedAt: at(2026, 12, 1), sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  await withActiveBenchSet();
  const { workouts, sets } = await getWorkoutsSince(at(2026, 11, 1));
  expect(workouts.map((w) => w.id)).toEqual([recent]);
  expect(sets.map((s) => s.exerciseId)).toEqual(['sentadilla']);
  expect(await getWorkoutsSince(at(2027, 1, 1))).toEqual({ workouts: [], sets: [] });
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/db/progress.test.ts`
Expected: FAIL (`Failed to resolve import "./progress"`).

- [ ] **Step 3: Implementar**

`src/db/progress.ts`:

```ts
import Dexie from 'dexie';
import { db } from './db';
import type { Workout, WorkoutSet } from './types';
import { exerciseActivity, type ExerciseActivity } from '../domain/exerciseProgress';
import { isWorkSet } from '../domain/stats';

/** Entrenos terminados, del más reciente al más antiguo. */
export async function getFinishedWorkouts(): Promise<Workout[]> {
  return db.workouts.orderBy('startedAt').reverse().filter((w) => w.status === 'finished').toArray();
}

export interface ExerciseHistory {
  exerciseId: string;
  workouts: Workout[];
  sets: WorkoutSet[];
}

/** Series completadas de un ejercicio en entrenos terminados, junto con esos entrenos. */
export async function getExerciseHistory(exerciseId: string): Promise<ExerciseHistory> {
  const all = await db.sets
    .where('[exerciseId+completedAt]')
    .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
    .filter((s) => s.completed)
    .toArray();
  const ids = [...new Set(all.map((s) => s.workoutId))];
  const workouts = (await db.workouts.bulkGet(ids)).filter((w): w is Workout => w?.status === 'finished');
  const finished = new Set(workouts.map((w) => w.id));
  return { exerciseId, workouts, sets: all.filter((s) => finished.has(s.workoutId)) };
}

/** Ejercicios con series de trabajo en entrenos terminados, del usado más recientemente al más antiguo. */
export async function getExerciseActivity(): Promise<ExerciseActivity[]> {
  const finished = new Set(await db.workouts.where('status').equals('finished').primaryKeys());
  // Solo las series completadas tienen `completedAt` y, por tanto, están en este índice.
  const sets = await db.sets
    .orderBy('[exerciseId+completedAt]')
    .filter((s) => isWorkSet(s) && finished.has(s.workoutId))
    .toArray();
  return exerciseActivity(sets);
}

/** Entrenos terminados desde `fromTs` y sus series. */
export async function getWorkoutsSince(fromTs: number): Promise<{ workouts: Workout[]; sets: WorkoutSet[] }> {
  const workouts = await db.workouts.where('startedAt').aboveOrEqual(fromTs).filter((w) => w.status === 'finished').toArray();
  const sets = workouts.length ? await db.sets.where('workoutId').anyOf(workouts.map((w) => w.id)).toArray() : [];
  return { workouts, sets };
}
```

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/db/progress.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/db/progress.ts src/db/progress.test.ts
git commit -m "feat: lecturas de historial, actividad por ejercicio y entrenos recientes"
```

---

### Task 7: Componentes compartidos — control segmentado y botón Volver

**Files:**
- Create: `src/components/SegmentedControl.tsx`, `src/components/BackButton.tsx`
- Modify: `src/components/Icon.tsx` (icono `chevronLeft`)
- Modify: `src/app/styles/base.css` (utilidad `visually-hidden`), `src/app/styles/components.css` (`segmented`, `segment`, `back-button`)
- Test: `src/components/SegmentedControl.test.tsx`, `src/components/BackButton.test.tsx`

**Interfaces:**
- Consumes: `Icon` (`src/components/Icon.tsx`); `useNavigate`, `useLocation` de React Router; `renderAt` en los tests.
- Produces:
  - `interface SegmentOption<T extends string> { id: T; label: string }` y `SegmentedControl<T extends string>({ legend, options, value, onChange }: { legend: string; options: readonly SegmentOption<T>[]; value: T; onChange: (value: T) => void })`. Pinta un `group` con nombre `legend` y un `radio` por opción con nombre `label`. La utilidad `visually-hidden` también la usan las tareas 8, 10 y 12.
  - `useGoBack(fallback: string): () => void` y `BackButton({ fallback, label = 'Volver' })`: vuelve a la pantalla de la que se vino (`navigate(-1)`), con su `?vista=` incluida. Si la pantalla es la primera entrada del historial de la app (`location.key === 'default'`: se abrió por enlace directo o recargando), va a `fallback` con `replace`. Pinta `btn btn-ghost btn-icon back-button` con el icono `chevronLeft` (nombre accesible «Volver»), nunca un carácter como «‹» o «←».
  - `Icon` admite `name="chevronLeft"`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/components/SegmentedControl.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { SegmentedControl } from './SegmentedControl';

const OPTIONS = [
  { id: 'a', label: 'Uno' },
  { id: 'b', label: 'Dos' },
  { id: 'c', label: 'Tres' },
] as const;

function Harness({ onChange }: { onChange: (v: string) => void }) {
  const [value, setValue] = useState<'a' | 'b' | 'c'>('a');
  return (
    <SegmentedControl
      legend="Periodo"
      options={OPTIONS}
      value={value}
      onChange={(v) => {
        setValue(v);
        onChange(v);
      }}
    />
  );
}

test('es un grupo de radios con nombre que cambia con clic y con flechas', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Harness onChange={onChange} />);
  expect(screen.getByRole('group', { name: 'Periodo' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: 'Uno' })).toBeChecked();
  await user.click(screen.getByRole('radio', { name: 'Tres' }));
  expect(screen.getByRole('radio', { name: 'Tres' })).toBeChecked();
  expect(onChange).toHaveBeenLastCalledWith('c');
  await user.keyboard('{ArrowLeft}');
  expect(screen.getByRole('radio', { name: 'Dos' })).toBeChecked();
  expect(onChange).toHaveBeenLastCalledWith('b');
});
```

`src/components/BackButton.test.tsx`:

```tsx
import { screen } from '@testing-library/react';
import { Link, useLocation } from 'react-router-dom';
import { BackButton } from './BackButton';
import { renderAt } from '../test/render';

function List() {
  const location = useLocation();
  return (
    <>
      <p data-testid="list-location">{location.pathname + location.search}</p>
      <Link to="/detail">Abrir</Link>
    </>
  );
}

const routes = { '/list': <List />, '/detail': <BackButton fallback="/fallback" /> };

test('vuelve a la pantalla anterior, con su búsqueda', async () => {
  const { user } = renderAt('/list?vista=calendario', routes);
  await user.click(screen.getByRole('link', { name: 'Abrir' }));
  await user.click(screen.getByRole('button', { name: 'Volver' }));
  expect(screen.getByTestId('list-location')).toHaveTextContent('/list?vista=calendario');
});

test('si se entró directamente, va a la ruta de respaldo', async () => {
  const { user } = renderAt('/detail', routes);
  await user.click(screen.getByRole('button', { name: 'Volver' }));
  expect(screen.getByTestId('location')).toHaveTextContent('/fallback');
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/components/SegmentedControl.test.tsx src/components/BackButton.test.tsx`
Expected: FAIL (`Failed to resolve import "./SegmentedControl"` y `"./BackButton"`).

- [ ] **Step 3: Implementar**

En `src/components/Icon.tsx`, añadir al mapa de iconos, justo antes de `chevronRight` (mismo trazo, en espejo):

```tsx
  chevronLeft: <path d="m15 5.5-6.5 6.5 6.5 6.5" />,
```

`src/components/SegmentedControl.tsx`:

```tsx
import { useId } from 'react';

export interface SegmentOption<T extends string> {
  id: T;
  label: string;
}

interface Props<T extends string> {
  legend: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Control segmentado accesible: radios nativos (flechas del teclado incluidas) con aspecto de pastillas. */
export function SegmentedControl<T extends string>({ legend, options, value, onChange }: Props<T>) {
  const name = useId();
  return (
    <fieldset className="segmented">
      <legend className="visually-hidden">{legend}</legend>
      {options.map((o) => (
        <label key={o.id} className={o.id === value ? 'segment active' : 'segment'}>
          <input className="visually-hidden" type="radio" name={name} value={o.id} checked={o.id === value} onChange={() => onChange(o.id)} />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
```

`src/components/BackButton.tsx`:

```tsx
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './Icon';

/**
 * Vuelve a la pantalla de la que se vino. Si se entró directamente (primera entrada del historial de la app,
 * `location.key === 'default'`), va a `fallback` sin dejar la pantalla actual en el historial.
 */
export function useGoBack(fallback: string): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (location.key === 'default') navigate(fallback, { replace: true });
    else navigate(-1);
  };
}

export function BackButton({ fallback, label = 'Volver' }: { fallback: string; label?: string }) {
  const goBack = useGoBack(fallback);
  return (
    <button className="btn btn-ghost btn-icon back-button" aria-label={label} onClick={goBack}>
      <Icon name="chevronLeft" size={24} />
    </button>
  );
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run src/components && npm run typecheck`
Expected: PASS (3 tests nuevos) y sin errores de tipos.

- [ ] **Step 5: Estilos (sistema de diseño)**

Leer primero `src/app/styles/tokens.css`, `base.css` y `components.css`, y seguir sus convenciones: solo tokens (`--sp-*`, `--r-*`, `--fs-*`, `--tap`, colores `--surface-*`, `--text*`, `--accent*`), sin hex nuevos, y comentarios en español sobre cada bloque.
- `base.css`, en el bloque «Utilidades»: `.visually-hidden`, oculta a la vista pero en el árbol de accesibilidad y enfocable (1 px, `overflow: hidden`, `clip-path: inset(50%)`, `white-space: nowrap`, sin borde). El sistema aún no tiene una utilidad así.
- `components.css`, sección nueva «Control segmentado»:
  - `.segmented` es el `fieldset`: una pastilla (`--r-pill`) sobre `--surface-1` con borde `--border`, relleno `--sp-1` y segmentos en fila con hueco `--sp-1`. Lleva `overflow-x: auto` como red de seguridad. Margen inferior `--sp-4`; dentro de `.card`, `--sp-3`.
  - `.segment`: `min-height: var(--tap)`, texto centrado `--fs-sm` y peso 650 en `--text-2`. `.segment.active` usa `--accent-soft` de fondo y `--accent-text` de texto, igual que la pestaña activa de la navegación inferior. El foco de teclado se ve con `.segment:has(input:focus-visible)` y el anillo del sistema (`2px solid var(--accent)`).
  - En 375 px caben «Historial · Calendario · Ejercicios · Volumen» sin cortar texto. Si no caben, reducir el relleno horizontal, no la letra.
- `components.css`: `.back-button` solo se pega al borde (margen izquierdo negativo de `--sp-2`) y usa `--text-2`. El tamaño de 44 px ya viene de `.btn-icon`.

- [ ] **Step 6: Commit**

```bash
git add src/components/SegmentedControl.tsx src/components/SegmentedControl.test.tsx src/components/BackButton.tsx src/components/BackButton.test.tsx src/components/Icon.tsx src/app/styles/
git commit -m "feat: control segmentado accesible y botón Volver que regresa a la pantalla anterior"
```

---

### Task 8: Gráficas — Recharts, tema desde CSS y gráfica de tendencia

**Files:**
- Modify: `package.json`, `package-lock.json` (dependencias)
- Create: `src/components/chartTheme.ts`, `src/components/TrendChart.tsx`
- Modify: `src/app/styles/tokens.css` (tokens `--chart-*`), `src/app/styles/components.css` (`chart`, `chart-summary`, `chart-tooltip`)
- Test: `src/components/chartTheme.test.ts`, `src/components/TrendChart.test.tsx`

**Interfaces:**
- Consumes: `timeDomain`, `ChartPoint` (tarea 3); `formatDate`, `formatShortDate` (tarea 1); `formatNumber`.
- Produces:
  - `interface ChartTheme { series; grid; axis; surface }` (cadenas de color), `CHART_VARS` (nombres de las variables `--chart-series`, `--chart-grid`, `--chart-axis` y `--chart-surface`), `readChartTheme(el?: Element): ChartTheme` (si una variable falta, `currentColor`) y `useChartTheme(): ChartTheme`.
  - `TrendChart({ title, summary, points, formatValue, height? })`: una `figure` con nombre `title`, un `figcaption` con `summary`, el SVG de Recharts (`aria-hidden`, porque la tabla es la alternativa) y una `table` oculta visualmente con nombre `title` y una fila por punto (Fecha y Valor).

- [ ] **Step 1: Instalar Recharts**

```bash
npm i recharts@3 react-is@19
```

Expected: `package.json` tiene `"recharts": "^3.…"` y `"react-is": "^19.…"` en `dependencies`. `react-is` es una dependencia par de Recharts: sin ella, npm avisa y la compilación puede fallar.

Comprobar en `node_modules/recharts/types/util/types.d.ts` que existen las props `responsive?: boolean` y `accessibilityLayer?: boolean` (las dos están en Recharts ≥ 3.3, y este plan se verificó con la 3.11.3). Si no existen, la versión instalada no es la correcta.

- [ ] **Step 2: Escribir los tests que fallan**

`src/components/chartTheme.test.ts`:

```ts
import { readChartTheme } from './chartTheme';

afterEach(() => document.documentElement.removeAttribute('style'));

test('readChartTheme lee las variables CSS del documento', () => {
  const root = document.documentElement;
  root.style.setProperty('--chart-series', ' rgb(1, 2, 3) ');
  root.style.setProperty('--chart-grid', 'rgb(4, 5, 6)');
  root.style.setProperty('--chart-axis', 'rgb(7, 8, 9)');
  root.style.setProperty('--chart-surface', 'rgb(10, 11, 12)');
  expect(readChartTheme()).toEqual({ series: 'rgb(1, 2, 3)', grid: 'rgb(4, 5, 6)', axis: 'rgb(7, 8, 9)', surface: 'rgb(10, 11, 12)' });
});

test('sin variables definidas usa currentColor', () => {
  expect(readChartTheme()).toEqual({ series: 'currentColor', grid: 'currentColor', axis: 'currentColor', surface: 'currentColor' });
});
```

`src/components/TrendChart.test.tsx`:

```tsx
import { render, screen, within } from '@testing-library/react';
import { TrendChart } from './TrendChart';

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10).getTime();
const points = [
  { t: at(2026, 11, 1), value: 76 },
  { t: at(2026, 12, 1), value: 88.67 },
];
const kg = (v: number) => `${String(v).replace('.', ',')} kg`;

test('dibuja la línea y ofrece resumen y tabla accesibles', () => {
  const { container } = render(<TrendChart title="1RM estimado por sesión" summary="Último: 88,67 kg" points={points} formatValue={kg} />);
  const figure = screen.getByRole('figure', { name: '1RM estimado por sesión' });
  expect(within(figure).getByText('Último: 88,67 kg')).toBeInTheDocument();
  const table = screen.getByRole('table', { name: '1RM estimado por sesión' });
  const rows = within(table).getAllByRole('row');
  expect(rows).toHaveLength(3);
  expect(rows[2]).toHaveTextContent('88,67 kg');
  // jsdom no mide el contenedor, pero con `responsive` Recharts dibuja igualmente el SVG
  expect(container.querySelector('.recharts-line-curve')).not.toBeNull();
  expect(container.querySelectorAll('.recharts-line-dots circle')).toHaveLength(2);
});

test('un solo punto también se dibuja', () => {
  const { container } = render(<TrendChart title="Peso máximo" summary="Último: 80 kg" points={[{ t: at(2026, 12, 1), value: 80 }]} formatValue={kg} />);
  expect(container.querySelectorAll('.recharts-line-dots circle')).toHaveLength(1);
});
```

- [ ] **Step 3: Ejecutar y ver que fallan**

Run: `npx vitest run src/components/chartTheme.test.ts src/components/TrendChart.test.tsx`
Expected: FAIL (`Failed to resolve import "./chartTheme"` y `"./TrendChart"`).

- [ ] **Step 4: Implementar**

`src/components/chartTheme.ts`:

```ts
import { useState } from 'react';

/** Colores de las gráficas, leídos de las variables CSS del sistema de diseño (nunca hex en el código). */
export interface ChartTheme {
  series: string;
  grid: string;
  axis: string;
  surface: string;
}

export const CHART_VARS: Record<keyof ChartTheme, string> = {
  series: '--chart-series',
  grid: '--chart-grid',
  axis: '--chart-axis',
  surface: '--chart-surface',
};

export function readChartTheme(el: Element = document.documentElement): ChartTheme {
  const style = getComputedStyle(el);
  const read = (name: string) => style.getPropertyValue(name).trim() || 'currentColor';
  return { series: read(CHART_VARS.series), grid: read(CHART_VARS.grid), axis: read(CHART_VARS.axis), surface: read(CHART_VARS.surface) };
}

/** Lee el tema una vez al montar (la app tiene un único tema). */
export function useChartTheme(): ChartTheme {
  const [theme] = useState(() => readChartTheme());
  return theme;
}
```

`src/components/TrendChart.tsx`:

```tsx
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts';
import { useChartTheme } from './chartTheme';
import { timeDomain, type ChartPoint } from '../domain/exerciseProgress';
import { formatDate, formatShortDate } from '../domain/format';
import { formatNumber } from '../domain/units';

interface Props {
  /** Qué se dibuja, p. ej. «1RM estimado por sesión». Da nombre a la tabla alternativa. */
  title: string;
  /** Resumen en texto (último valor y cambio): la alternativa visible a la gráfica. */
  summary: string;
  points: ChartPoint[];
  formatValue: (value: number) => string;
  height?: number;
}

function TrendTooltip({ active, payload, formatValue }: TooltipContentProps & { formatValue: (v: number) => string }) {
  const point = payload?.[0]?.payload as ChartPoint | undefined;
  if (!active || !point) return null;
  return (
    <div className="chart-tooltip">
      <strong>{formatValue(point.value)}</strong>
      <span>{formatDate(point.t)}</span>
    </div>
  );
}

/** Línea de una sola serie a lo largo del tiempo, con resumen en texto y tabla oculta para lectores de pantalla. */
export function TrendChart({ title, summary, points, formatValue, height = 200 }: Props) {
  const theme = useChartTheme();
  const axisTick = { fill: theme.axis, fontSize: 12 };
  return (
    <figure className="chart" aria-label={title}>
      <figcaption className="chart-summary">{summary}</figcaption>
      <div aria-hidden="true">
        <LineChart responsive style={{ width: '100%', height }} data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} accessibilityLayer={false}>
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
          <Tooltip cursor={{ stroke: theme.axis, strokeWidth: 1 }} content={(p) => <TrendTooltip {...p} formatValue={formatValue} />} />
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
        </LineChart>
      </div>
      <table className="visually-hidden">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">Valor</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.t}>
              <td>{formatDate(p.t)}</td>
              <td>{formatValue(p.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
```

Notas:
- `responsive` + `style={{ width: '100%', height }}` hace que la gráfica se adapte al contenedor sin `ResponsiveContainer`, que en jsdom no pinta nada.
- **ResizeObserver en jsdom.** jsdom 31 no trae `ResizeObserver`. Con `responsive`, Recharts 3.11.3 lo comprueba antes de usarlo y dibuja el SVG con el tamaño inicial, así que los tests pasan **sin stub** (comprobado). Si una versión posterior de Recharts fallara en jsdom con `ResizeObserver is not defined`, añadir a `src/test/setup.ts` un stub mínimo (`globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }`). No hay que tocar el componente.
- **`chartTheme` en jsdom 31.** `getComputedStyle(document.documentElement).getPropertyValue('--chart-series')` devuelve las propiedades personalizadas puestas en línea, y cadena vacía si no hay ninguna. jsdom no carga los `.css` de Vite, así que en los tests sale `currentColor` salvo que el test defina las variables (comprobado: los dos tests de `chartTheme.test.ts` pasan con jsdom 31). En el navegador, el valor calculado de `--chart-series: var(--accent-deep)` ya llega resuelto (`#e04e14`, comprobado en el e2e). Recharts lo pone en atributos SVG, donde `var()` no siempre funciona: por eso se lee el color y no se pasa `var(--…)`.
- `accessibilityLayer={false}` y `aria-hidden` en el envoltorio: el SVG no es la vía accesible. Esa vía son el `figcaption` y la tabla oculta, que tienen todos los valores.
- `TooltipContentProps` es el tipo de la función `content` del `Tooltip` en Recharts 3. `payload[0].payload` es el `ChartPoint` original.

- [ ] **Step 5: Ejecutar y ver que pasan**

Run: `npx vitest run src/components && npm run typecheck`
Expected: PASS y sin errores de tipos.

- [ ] **Step 6: Estilos y tokens (sistema de diseño)**

En `src/app/styles/tokens.css`, dentro de `:root` y tras el bloque «Layout», añadir un bloque comentado «Gráficas (fase 2)» con **alias de tokens existentes**, sin colores nuevos sueltos:
- `--chart-series: var(--accent-deep)`. La serie usa el tono de la marca. `--accent` (`#ff6b2c`, OKLCH L 0,704) se sale por poco de la banda de luminosidad del validador de `dataviz` para modo oscuro (0,48–0,70). `--accent-deep` (`#e04e14`) da `ALL CHECKS PASS` sobre `--surface-1` (contraste 4,5:1). Comando: `node <dataviz>/scripts/validate_palette.js "#e04e14" --mode dark --surface "#15171c"`. Sin la skill, comprobar al menos un contraste ≥ 3:1 con la superficie.
- `--chart-grid: var(--border)` (línea fina), `--chart-axis: var(--text-2)` y `--chart-surface: var(--surface-1)`, que es la superficie de `.card` y el anillo de los puntos.

En `components.css`, sección nueva «Gráficas»:
- `.chart`: `figure` sin márgenes, a todo el ancho.
- `.chart-summary`: `--fs-sm` en `--text-2`, con `--sp-2` de separación.
- `.chart-tooltip`: `--glass-raised` con borde `--border-strong`, radio `--r-sm`, relleno `--sp-2 --sp-3` y `--shadow-2`. El valor (`strong`) va en `--text` y la fecha debajo, en `--text-2`. El texto nunca lleva el color de la serie.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json src/components/chartTheme.ts src/components/chartTheme.test.ts src/components/TrendChart.tsx src/components/TrendChart.test.tsx src/app/styles/
git commit -m "feat: gráfica de tendencia con Recharts, colores del sistema de diseño y alternativa accesible"
```

---

### Task 9: Pantalla — detalle editable de un entreno

**Files:**
- Modify: `src/features/workout/SetRow.tsx` (exportar `RPE_OPTIONS` y `setTypeCycle`)
- Create: `src/features/progress/PastSetRow.tsx`, `src/features/progress/ChangeDateSheet.tsx`, `src/features/progress/WorkoutDetailPage.tsx`
- Modify: `src/app/App.tsx` (ruta `/progress/workout/:id`)
- Modify: `src/app/styles/screens.css` (`detail-header`, `detail-actions`, `past-set-head`, `past-set-row`)
- Test: `src/features/progress/WorkoutDetailPage.test.tsx`, `src/app/App.test.tsx` (añadir)

**Interfaces:**
- Consumes:
  - `changeWorkoutDate`, `addCompletedSet`, `deleteFinishedSet` (tarea 5);
  - `updateSet`, `discardWorkout`, `getWorkoutSets`, `SetPatch` de `src/db/workouts.ts`;
  - `startForDay` (tarea 2) y `formatTime` (tarea 1);
  - `BackButton`/`useGoBack` (tarea 7);
  - los componentes compartidos `NumberInput`, `Sheet`, `ErrorAlert`, `Hint`, `EmptyState`, `Stat` e `Icon`;
  - `useExerciseMap` y `useSettings`.
- Produces:
  - `setTypeCycle(type: SetType): { info: (typeof SET_TYPES)[number]; next: SetType }` en `SetRow.tsx`. Es la rotación del botón de tipo (normal → calentamiento → dropset → fallo); un tipo desconocido cuenta como «normal». `SetRow` pasa a usarla y `PastSetRow` la comparte, así los dos botones se comportan igual.
  - `PastSetRow({ set, number, unit, onChange, onDelete })`, con `data-testid="past-set-row"` y clase `past-set-row`, tiene estas columnas:
    1. Tipo: el mismo `button.set-type t-{tipo}` que en el entreno en curso, con nombre «Tipo de la serie N: {etiqueta}». Pinta el número o la letra (C/D/F) y rota al pulsarlo.
    2. `Peso serie N` y 3. `Reps serie N` (`NumberInput`).
    4. `RPE serie N`: `select.set-type`, con `is-empty` si no hay valor.
    5. `Borrar serie N`: `btn btn-ghost btn-icon` con el icono `trash`.
  - `ChangeDateSheet({ startedAt, now, onSave: (ts) => Promise<void>, onClose })`: diálogo «Cambiar fecha» con el campo `Fecha` (`type="date"`, `max` = hoy según `now`), un `Hint` que explica que se conserva la hora (y que si es hoy y esa hora aún no ha llegado, se pone la hora actual), los errores en `ErrorAlert` y el botón `Guardar fecha`. La validación es `startForDay(startedAt, day, now)`. La hoja **no lee el reloj al pintarse**: `now` lo pasa quien la abre, capturado en el manejador del botón.
  - `WorkoutDetailPage` en `/progress/workout/:id`:
    - Cabecera `page-header detail-header` con `BackButton fallback="/progress?vista=historial"` y el `h1` con el nombre del entreno.
    - `p.lead` con «fecha · hora» y tres `Stat`: «Duración del entreno», «Series completadas» y «Volumen total».
    - `div.detail-actions` con `Cambiar fecha` (icono `calendar`) y `Borrar entreno` (icono `trash`, `btn btn-danger`). Borrar pide confirmación, llama a `discardWorkout` y después a `goBack()`.
    - Un `Hint` para principiantes: cómo corregir valores, qué significan C/D/F y que récords y gráficas se recalculan solos.
    - Una `section.card.exercise-card` por ejercicio: el `h2` de `exercise-head` enlaza a `/progress/exercise/:id`, luego van la cabecera de columnas `past-set-head`, las filas y el botón `btn btn-sm btn-block add-set` «Añadir serie» (nombre accesible «Añadir serie a {ejercicio}», con el icono `plus`).
    - Los estados vacíos son `EmptyState` y dicen qué hacer: «Entreno no encontrado» enlaza a «Ver el historial» y «Entreno en curso» enlaza a «Ir al entreno».

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/progress/WorkoutDetailPage.test.tsx` (finge solo `Date`, el jueves 12 de noviembre de 2026 a las 9:00, para los casos de «hoy»):

```tsx
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { WorkoutDetailPage } from './WorkoutDetailPage';
import { db } from '../../db/db';
import { getWorkoutSets, startWorkout } from '../../db/workouts';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout } from '../../test/factories';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();

beforeEach(async () => {
  await resetAndSeed();
  // «Hoy» es el jueves 12 de noviembre de 2026 a las 9:00 (solo se finge Date).
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(2026, 11, 12, 9));
});
afterEach(() => vi.useRealTimers());

const benchSets = async (id: string) => (await getWorkoutSets(id)).filter((s) => s.exerciseId === 'press-banca');
const renderDetail = (id: string) => renderAt(`/progress/workout/${id}`, { '/progress/workout/:id': <WorkoutDetailPage /> });

const seed = () =>
  createFinishedWorkout({
    startedAt: at(2026, 11, 10, 18),
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'sentadilla', weightKg: 100, reps: 5 },
    ],
  });

async function openDateSheet(user: ReturnType<typeof renderDetail>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Cambiar fecha' }));
  return screen.getByRole('dialog', { name: 'Cambiar fecha' });
}

test('muestra el entreno y edita una serie pasada', async () => {
  const id = await seed();
  const { user } = renderDetail(id);
  expect(await screen.findByRole('heading', { level: 1, name: 'Entreno de prueba' })).toBeInTheDocument();
  expect(screen.getByText('mar, 10 nov 2026 · 18:00')).toBeInTheDocument();
  expect(screen.getByLabelText('Volumen total')).toHaveTextContent('1460 kg');
  const bench = screen.getByRole('region', { name: 'Press de banca' });
  expect(within(bench).getAllByTestId('past-set-row')).toHaveLength(2);
  expect(within(bench).getByRole('link', { name: 'Press de banca' })).toHaveAttribute('href', '/progress/exercise/press-banca');

  const reps = within(bench).getByLabelText('Reps serie 2');
  await user.clear(reps);
  await user.type(reps, '10{Enter}');
  await waitFor(async () => expect((await benchSets(id)).map((s) => s.reps)).toEqual([8, 10]));
  await waitFor(() => expect(screen.getByLabelText('Volumen total')).toHaveTextContent('1580 kg'));

  await user.click(within(bench).getByRole('button', { name: 'Tipo de la serie 1: Normal' }));
  await waitFor(async () => expect((await benchSets(id)).map((s) => s.type)).toEqual(['warmup', 'normal']));
  expect(await within(bench).findByRole('button', { name: 'Tipo de la serie 1: Calentamiento' })).toBeInTheDocument();
});

test('un valor no válido no se guarda y queda marcado', async () => {
  const id = await seed();
  const { user } = renderDetail(id);
  const weight = within(await screen.findByRole('region', { name: 'Sentadilla' })).getByLabelText('Peso serie 1');
  await user.clear(weight);
  await user.type(weight, 'abc{Enter}');
  expect(weight).toHaveAttribute('aria-invalid', 'true');
  expect((await getWorkoutSets(id)).find((s) => s.exerciseId === 'sentadilla')?.weightKg).toBe(100);
});

test('añade y borra series', async () => {
  const id = await seed();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderDetail(id);
  const squat = await screen.findByRole('region', { name: 'Sentadilla' });
  await user.click(within(squat).getByRole('button', { name: 'Añadir serie a Sentadilla' }));
  await waitFor(() => expect(within(squat).getAllByTestId('past-set-row')).toHaveLength(2));
  await user.click(within(squat).getByRole('button', { name: 'Borrar serie 1' }));
  await waitFor(() => expect(within(squat).getAllByTestId('past-set-row')).toHaveLength(1));
  expect(window.confirm).toHaveBeenCalledWith('¿Borrar la serie 1 de Sentadilla?');
});

test('cambia la fecha a un día pasado conservando la hora', async () => {
  const id = await seed();
  const { user } = renderDetail(id);
  const dialog = await openDateSheet(user);
  expect(within(dialog).getByLabelText('Fecha')).toHaveAttribute('max', '2026-11-12');
  fireEvent.change(within(dialog).getByLabelText('Fecha'), { target: { value: '2026-11-03' } });
  await user.click(within(dialog).getByRole('button', { name: 'Guardar fecha' }));
  expect(await screen.findByText('mar, 3 nov 2026 · 18:00')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect((await db.workouts.get(id))?.startedAt).toBe(at(2026, 11, 3, 18));
});

test('elegir hoy con una hora que aún no ha llegado deja el inicio en este momento', async () => {
  const id = await seed();
  const { user } = renderDetail(id);
  const dialog = await openDateSheet(user);
  fireEvent.change(within(dialog).getByLabelText('Fecha'), { target: { value: '2026-11-12' } });
  await user.click(within(dialog).getByRole('button', { name: 'Guardar fecha' }));
  expect(await screen.findByText('jue, 12 nov 2026 · 09:00')).toBeInTheDocument();
  expect((await db.workouts.get(id))?.startedAt).toBe(at(2026, 11, 12, 9));
});

test('los errores al cambiar la fecha se muestran en la hoja', async () => {
  const id = await seed();
  const { user } = renderDetail(id);
  const dialog = await openDateSheet(user);
  const date = within(dialog).getByLabelText('Fecha');
  const save = within(dialog).getByRole('button', { name: 'Guardar fecha' });
  fireEvent.change(date, { target: { value: '' } });
  await user.click(save);
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Elige una fecha válida');
  fireEvent.change(date, { target: { value: '2026-11-13' } });
  await user.click(save);
  expect(within(dialog).getByRole('alert')).toHaveTextContent('La fecha no puede ser futura');
  fireEvent.change(date, { target: { value: '2026-11-03' } });
  vi.spyOn(db, 'transaction').mockRejectedValue(new Error('No se pudo guardar'));
  await user.click(save);
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('No se pudo guardar');
  expect(save).toBeEnabled();
  expect((await db.workouts.get(id))?.startedAt).toBe(at(2026, 11, 10, 18));
});

test('borra el entreno tras confirmar y vuelve atrás (al historial si se entró directamente)', async () => {
  const id = await seed();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  const { user } = renderDetail(id);
  await user.click(await screen.findByRole('button', { name: 'Borrar entreno' }));
  expect(await db.workouts.get(id)).toBeDefined();
  await user.click(screen.getByRole('button', { name: 'Borrar entreno' }));
  await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/progress?vista=historial'));
  expect(confirm).toHaveBeenCalledWith('¿Borrar este entreno? Se borrarán todas sus series.');
  expect(await db.workouts.get(id)).toBeUndefined();
  expect(await db.sets.where('workoutId').equals(id).count()).toBe(0);
});

test('entreno inexistente o en curso', async () => {
  const { unmount } = renderDetail('no-existe');
  expect(await screen.findByRole('heading', { name: 'Entreno no encontrado' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ver el historial' })).toHaveAttribute('href', '/progress?vista=historial');
  unmount();
  const active = await startWorkout();
  renderDetail(active);
  expect(await screen.findByRole('heading', { name: 'Entreno en curso' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir al entreno' })).toHaveAttribute('href', '/workout');
});
```

Añadir al final de `src/app/App.test.tsx`:

```tsx
test('el detalle de un entreno tiene ruta', async () => {
  render(
    <MemoryRouter initialEntries={['/progress/workout/no-existe']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('heading', { name: 'Entreno no encontrado' })).toBeInTheDocument();
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/features/progress/WorkoutDetailPage.test.tsx src/app/App.test.tsx`
Expected: FAIL (`Failed to resolve import "./WorkoutDetailPage"`; en `App.test.tsx`, la ruta desconocida redirige al inicio y no aparece «Entreno no encontrado»).

- [ ] **Step 3: Implementar**

En `src/features/workout/SetRow.tsx`:
1. Importar también el tipo `SetType`: `import { SET_TYPES, type SetType, type WorkoutSet } from '../../db/types';`.
2. Exportar la lista de RPE y añadir la rotación del tipo:

```ts
export const RPE_OPTIONS = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

/** Tipo actual (un tipo desconocido cuenta como «normal») y el siguiente al pulsar el botón de tipo. */
export function setTypeCycle(type: SetType): { info: (typeof SET_TYPES)[number]; next: SetType } {
  const found = SET_TYPES.findIndex((t) => t.id === type);
  const index = found === -1 ? 0 : found;
  return { info: SET_TYPES[index], next: SET_TYPES[(index + 1) % SET_TYPES.length].id };
}
```

3. Dentro de `SetRow`, sustituir las cuatro líneas que calculan `found`, `typeIndex`, `typeInfo` y `nextType` por:

```ts
  const { info: typeInfo, next: nextType } = setTypeCycle(set.type);
```

`src/features/progress/PastSetRow.tsx`:

```tsx
import { Icon } from '../../components/Icon';
import { NumberInput } from '../../components/NumberInput';
import type { WorkoutSet } from '../../db/types';
import type { SetPatch } from '../../db/workouts';
import { formatNumber, fromDisplay, toDisplay, type Unit } from '../../domain/units';
import { isValidReps, isValidWeight } from '../../domain/validation';
import { RPE_OPTIONS, setTypeCycle } from '../workout/SetRow';

interface Props {
  set: WorkoutSet;
  number: number;
  unit: Unit;
  onChange: (patch: SetPatch) => void;
  onDelete: () => void;
}

/** Fila editable de una serie ya hecha: tipo (botón que rota, como en el entreno), peso, reps, RPE y borrar. */
export function PastSetRow({ set, number, unit, onChange, onDelete }: Props) {
  const { info, next } = setTypeCycle(set.type);
  return (
    <div className="past-set-row" data-testid="past-set-row">
      <button className={`set-type t-${info.id}`} aria-label={`Tipo de la serie ${number}: ${info.label}`} onClick={() => onChange({ type: next })}>
        {info.id === 'normal' ? number : info.short}
      </button>
      <NumberInput
        label={`Peso serie ${number}`}
        value={toDisplay(set.weightKg, unit)}
        isValid={(n) => isValidWeight(fromDisplay(n, unit))}
        onCommit={(n) => onChange({ weightKg: fromDisplay(n, unit) })}
      />
      <NumberInput integer label={`Reps serie ${number}`} value={set.reps} isValid={isValidReps} onCommit={(reps) => onChange({ reps })} />
      <select
        className={`set-type ${set.rpe === undefined ? 'is-empty' : ''}`}
        aria-label={`RPE serie ${number}`}
        value={set.rpe ?? ''}
        onChange={(e) => onChange({ rpe: e.target.value === '' ? undefined : Number(e.target.value) })}
      >
        <option value="">RPE</option>
        {RPE_OPTIONS.map((r) => (
          <option key={r} value={r}>
            {formatNumber(r)}
          </option>
        ))}
      </select>
      <button className="btn btn-ghost btn-icon" aria-label={`Borrar serie ${number}`} onClick={onDelete}>
        <Icon name="trash" size={18} />
      </button>
    </div>
  );
}
```

`src/features/progress/ChangeDateSheet.tsx`:

```tsx
import { useState } from 'react';
import { ErrorAlert, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { isoDate } from '../../domain/format';
import { startForDay } from '../../domain/history';

interface Props {
  startedAt: number;
  /** Momento en que se abrió la hoja: tope de la fecha (la hoja no lee el reloj al pintarse). */
  now: number;
  onSave: (newStartedAt: number) => Promise<void>;
  onClose: () => void;
}

export function ChangeDateSheet({ startedAt, now, onSave, onClose }: Props) {
  const [day, setDay] = useState(() => isoDate(startedAt));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    const choice = startForDay(startedAt, day, now);
    if ('error' in choice) {
      setError(choice.error);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave(choice.startedAt);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  return (
    <Sheet title="Cambiar fecha" onClose={onClose}>
      <label className="field">
        Fecha
        <input className="input" type="date" value={day} max={isoDate(now)} onChange={(e) => setDay(e.target.value)} />
      </label>
      <Hint>Se conservan la hora de inicio y la duración. Si eliges hoy y esa hora aún no ha llegado, el entreno empezará ahora.</Hint>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <button className="btn btn-primary btn-block btn-lg" disabled={saving} onClick={() => void save()}>
        <Icon name="check" size={18} />
        Guardar fecha
      </button>
    </Sheet>
  );
}
```

`src/features/progress/WorkoutDetailPage.tsx`:

```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChangeDateSheet } from './ChangeDateSheet';
import { PastSetRow } from './PastSetRow';
import { BackButton, useGoBack } from '../../components/BackButton';
import { EmptyState, ErrorAlert, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Stat } from '../../components/Stat';
import { db } from '../../db/db';
import { useExerciseMap } from '../../db/exercises';
import { addCompletedSet, changeWorkoutDate, deleteFinishedSet } from '../../db/history';
import { useSettings } from '../../db/settings';
import { discardWorkout, getWorkoutSets, updateSet } from '../../db/workouts';
import { formatDate, formatDuration, formatTime } from '../../domain/format';
import { totalVolume } from '../../domain/stats';
import { formatWeight } from '../../domain/units';

const HISTORY = '/progress?vista=historial';
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function WorkoutDetailPage() {
  const { id = '' } = useParams();
  const settings = useSettings();
  const exerciseMap = useExerciseMap();
  const goBack = useGoBack(HISTORY);
  const [error, setError] = useState<string | null>(null);
  /** Momento en que se abrió la hoja de fecha (null = cerrada). */
  const [dateSheetAt, setDateSheetAt] = useState<number | null>(null);
  const data = useLiveQuery(async () => ({ id, workout: (await db.workouts.get(id)) ?? null, sets: await getWorkoutSets(id) }), [id]);

  // useLiveQuery devuelve el resultado anterior mientras cambia el id: no pintamos el entreno equivocado.
  if (!data || data.id !== id || !exerciseMap) return null;

  const header = (title: string) => (
    <header className="page-header detail-header">
      <BackButton fallback={HISTORY} />
      <h1>{title}</h1>
    </header>
  );
  const { workout, sets } = data;
  if (!workout) {
    return (
      <>
        {header('Entreno')}
        <EmptyState icon="list" title="Entreno no encontrado">
          <p>Puede que lo hayas borrado. Tus entrenos terminados están en el historial.</p>
          <Link className="btn btn-primary btn-lg" to={HISTORY}>
            Ver el historial
          </Link>
        </EmptyState>
      </>
    );
  }
  if (workout.status !== 'finished') {
    return (
      <>
        {header(workout.name)}
        <EmptyState icon="dumbbell" title="Entreno en curso">
          <p>Este entreno aún no ha terminado. Termínalo para verlo y corregirlo aquí.</p>
          <Link className="btn btn-primary btn-lg" to="/workout">
            Ir al entreno
          </Link>
        </EmptyState>
      </>
    );
  }

  function run(action: () => Promise<unknown>) {
    setError(null);
    action().catch((e: unknown) => setError(message(e)));
  }

  function handleDelete() {
    if (!window.confirm('¿Borrar este entreno? Se borrarán todas sus series.')) return;
    setError(null);
    discardWorkout(id).then(goBack, (e: unknown) => setError(message(e)));
  }

  const exerciseIds = [...new Set([...workout.exercises.map((e) => e.exerciseId), ...sets.map((s) => s.exerciseId)])];
  const unit = settings.unit;
  const completed = sets.filter((s) => s.completed).length;

  return (
    <>
      {header(workout.name)}
      <p className="lead">
        {formatDate(workout.startedAt)} · {formatTime(workout.startedAt)}
      </p>
      <div className="stats">
        <Stat
          icon="clock"
          tone="accent"
          value={workout.endedAt === undefined ? '—' : formatDuration(workout.endedAt - workout.startedAt)}
          valueLabel="Duración del entreno"
          label="duración"
        />
        <Stat icon="check" tone="success" value={completed} valueLabel="Series completadas" label={completed === 1 ? 'serie' : 'series'} />
        <Stat icon="weight" value={formatWeight(totalVolume(sets), unit)} valueLabel="Volumen total" label="volumen" />
      </div>
      <div className="detail-actions">
        <button className="btn" onClick={() => setDateSheetAt(Date.now())}>
          <Icon name="calendar" size={18} />
          Cambiar fecha
        </button>
        <button className="btn btn-danger" onClick={handleDelete}>
          <Icon name="trash" size={18} />
          Borrar entreno
        </button>
      </div>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <Hint>
        Toca un peso o unas repeticiones para corregirlos. El círculo de la izquierda cambia el tipo de serie (C calentamiento, D
        dropset, F al fallo). Los récords y las gráficas se recalculan solos.
      </Hint>
      {exerciseIds.map((exerciseId) => {
        const name = exerciseMap.get(exerciseId)?.name ?? 'Ejercicio';
        const mine = sets.filter((s) => s.exerciseId === exerciseId);
        return (
          <section key={exerciseId} className="card exercise-card" aria-labelledby={`ej-${exerciseId}`}>
            <div className="exercise-head">
              <h2 id={`ej-${exerciseId}`}>
                <Link to={`/progress/exercise/${exerciseId}`}>{name}</Link>
              </h2>
            </div>
            {mine.length > 0 ? (
              <div className="past-set-head" aria-hidden="true">
                <span>Serie</span>
                <span>{unit}</span>
                <span>Reps</span>
                <span>RPE</span>
                <span />
              </div>
            ) : (
              <p className="muted small">Sin series. Añade una si se te olvidó apuntarla.</p>
            )}
            {mine.map((s, i) => (
              <PastSetRow
                key={s.id}
                set={s}
                number={i + 1}
                unit={unit}
                onChange={(patch) => run(() => updateSet(s.id, patch))}
                onDelete={() => {
                  if (window.confirm(`¿Borrar la serie ${i + 1} de ${name}?`)) run(() => deleteFinishedSet(s.id));
                }}
              />
            ))}
            {workout.exercises.some((e) => e.exerciseId === exerciseId) && (
              <button className="btn btn-sm btn-block add-set" aria-label={`Añadir serie a ${name}`} onClick={() => run(() => addCompletedSet(id, exerciseId))}>
                <Icon name="plus" size={16} />
                Añadir serie
              </button>
            )}
          </section>
        );
      })}
      {dateSheetAt !== null && (
        <ChangeDateSheet
          startedAt={workout.startedAt}
          now={dateSheetAt}
          onSave={(ts) => changeWorkoutDate(id, ts)}
          onClose={() => setDateSheetAt(null)}
        />
      )}
    </>
  );
}
```

En `src/app/App.tsx`, añadir el import junto al de `ProgressPage`:

```tsx
import { WorkoutDetailPage } from '../features/progress/WorkoutDetailPage';
```

y la ruta justo después de la de `/progress`:

```tsx
              <Route path="/progress/workout/:id" element={<WorkoutDetailPage />} />
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run src/features/progress/WorkoutDetailPage.test.tsx src/app/App.test.tsx src/features/workout`
Expected: PASS (8 tests del detalle). Los tests de `SetRow` y del entreno en curso no cambian y siguen pasando con `setTypeCycle`. Repetir con `TZ=Europe/Madrid`.

- [ ] **Step 5: Estilos (sistema de diseño)**

Leer `src/app/styles/screens.css`, en especial «Filas de serie» (`.set-head`, `.set-row`, `button.set-type`, `select.set-type`, `.add-set`) y el bloque `@media (max-width: 380px)`. Reutilizar esas reglas y añadir al final una sección «Fase 2: Progreso»:
- `.detail-header`: `justify-content: flex-start; align-items: center` (el botón Volver a la izquierda del `h1`).
- `.detail-actions`: rejilla de dos columnas iguales con hueco `--sp-2` y margen vertical `--sp-4`. Los dos botones son `.btn` de 44 px.
- `.past-set-head` y `.past-set-row`: una rejilla propia de **5 columnas**, no la de 6 de `.set-row`: `44px minmax(0, 1fr) 60px 52px 44px`, con hueco de 4 px y `align-items: center`.
  - Cuentas para 375 px: con `--page-x` de 14 px y el relleno de 10 px de `.exercise-card` en ≤ 380 px quedan ~323 px; las columnas fijas y los huecos suman 216 px, así que el peso tiene ~105 px.
  - La cabecera copia el estilo de `.set-head`: `--fs-2xs`, mayúsculas y `--text-3`.
  - `.past-set-row .input-num` copia el de `.set-row`: 44 px de alto, `--surface-2`, sin borde y 17 px.
  - `.past-set-row select.set-type` lleva `width: 100%`, `min-width: 0` y **`font-size: 16px`**. Con 52 px caben «RPE», «9,5» y «10» sin recortar, y 16 px evita el zoom de iOS.
  - El botón de borrar es `btn-icon` (44 × 44) en `--text-3`.
- «Añadir serie» ya mide 44 px: `.add-set` fija `min-height: var(--tap)` y gana a la altura de `btn-sm`.
- Comprobación (hecha en la verificación de este plan con Playwright a 375 × 812 y RPE 9,5): la fila ocupa de x = 27 a x = 348, ninguna columna desborda (`scrollWidth ≤ clientWidth`), el select calcula 16 px y muestra «9,5», y «Añadir serie» mide 44 px.

- [ ] **Step 6: Commit**

```bash
git add src/features/workout/SetRow.tsx src/features/progress/PastSetRow.tsx src/features/progress/ChangeDateSheet.tsx src/features/progress/WorkoutDetailPage.tsx src/features/progress/WorkoutDetailPage.test.tsx src/app/
git commit -m "feat: detalle de un entreno con series editables, cambio de fecha y borrado"
```

---

### Task 10: Pantalla — progreso de un ejercicio (gráfica, récords e historial)

**Files:**
- Create: `src/features/progress/RecordsTable.tsx`, `src/features/progress/ExerciseProgressPage.tsx`
- Modify: `src/app/App.tsx` (ruta perezosa `/progress/exercise/:id`)
- Modify: `src/app/styles/screens.css` (`records-table`, `session`, `set-history`)
- Test: `src/features/progress/ExerciseProgressPage.test.tsx`, `src/app/App.test.tsx` (añadir)

**Interfaces:**
- Consumes:
  - `getExerciseHistory` (tarea 6);
  - `sessionPoints`, `chartSeries`, `describeTrend`, `sessionsNewestFirst`, `METRICS` (con su `hint`), `RANGES`, `Metric` y `RangeId` (tarea 3);
  - `computeRecords`, `RECORD_REPS` y `ExerciseRecords` de `src/domain/stats.ts`;
  - `SegmentedControl` y `BackButton` (tarea 7), `TrendChart` (tarea 8);
  - `EmptyState`, `Hint` e `Icon`.
- Produces:
  - `RecordsTable({ records, unit })`: tabla «Récords» con las filas `1RM estimado`, `Mejor peso a 1 rep`, `Mejor peso a N reps` (3, 5, 8, 10 y 12) y `Más volumen en una sesión`; un `—` si no hay valor.
  - `ExerciseProgressPage` en `/progress/exercise/:id`:
    - Cabecera `page-header detail-header` con `BackButton fallback="/progress?vista=ejercicios"` y el `h1` con el nombre del ejercicio.
    - Tarjeta «Evolución»: los controles `Métrica` y `Periodo`, un `Hint` con el `hint` de la métrica elegida (la ayuda de «1RM estimado» y «Volumen») y la `TrendChart` titulada «{métrica} por sesión». Si el periodo no tiene sesiones: «Sin sesiones en este periodo. Prueba con un periodo más largo.»
    - Tarjeta «Récords»: un `Hint icon="trophy"` explica qué es «Mejor peso a 8 reps», y debajo va `RecordsTable`.
    - Tarjeta «Historial de series»: un `article` por sesión cuyo encabezado enlaza a `/progress/workout/:id`.
    - Estados vacíos con `EmptyState`: «Ejercicio no encontrado» enlaza a «Ver ejercicios»; «Aún no hay sesiones» explica que hay que completar series de trabajo y enlaza a «Ir a Entrenar».

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/progress/ExerciseProgressPage.test.tsx`:

```tsx
import { screen, within } from '@testing-library/react';
import { ExerciseProgressPage } from './ExerciseProgressPage';
import { updateSettings } from '../../db/settings';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout } from '../../test/factories';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();

beforeEach(async () => {
  await resetAndSeed();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(2026, 12, 9, 12));
});
afterEach(() => vi.useRealTimers());

const renderExercise = (id: string) => renderAt(`/progress/exercise/${id}`, { '/progress/exercise/:id': <ExerciseProgressPage /> });

async function seedBench() {
  await createFinishedWorkout({ startedAt: at(2026, 6, 1), sets: [{ exerciseId: 'press-banca', weightKg: 50, reps: 8 }] });
  await createFinishedWorkout({
    startedAt: at(2026, 11, 20),
    sets: [
      { exerciseId: 'press-banca', weightKg: 40, reps: 10, type: 'warmup' },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
    ],
  });
  return createFinishedWorkout({ startedAt: at(2026, 12, 7), sets: [{ exerciseId: 'press-banca', weightKg: 70, reps: 8 }] });
}

test('muestra la gráfica con resumen, cambia de métrica y de periodo', async () => {
  await seedBench();
  const { user } = renderExercise('press-banca');
  expect(await screen.findByRole('heading', { level: 1, name: 'Press de banca' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: '1RM estimado' })).toBeChecked();
  expect(screen.getByRole('radio', { name: '3M' })).toBeChecked();
  expect(screen.getByText(/fórmula de Epley/)).toBeInTheDocument();
  expect(screen.getByText('Último: 88,67 kg · +12,67 kg en el periodo')).toBeInTheDocument();
  expect(within(screen.getByRole('table', { name: '1RM estimado por sesión' })).getAllByRole('row')).toHaveLength(3);

  await user.click(screen.getByRole('radio', { name: 'Todo' }));
  expect(screen.getByText('Último: 88,67 kg · +25,34 kg en el periodo')).toBeInTheDocument();

  await user.click(screen.getByRole('radio', { name: 'Volumen' }));
  expect(screen.getByRole('table', { name: 'Volumen por sesión' })).toBeInTheDocument();
  expect(screen.getByText(/el calentamiento no cuenta/)).toBeInTheDocument();
  expect(screen.getByText('Último: 560 kg · +160 kg en el periodo')).toBeInTheDocument();

  await user.click(screen.getByRole('radio', { name: '1M' }));
  await user.click(screen.getByRole('radio', { name: 'Peso máximo' }));
  expect(screen.getByText('Último: 70 kg · +10 kg en el periodo')).toBeInTheDocument();
});

test('tabla de récords e historial de series', async () => {
  const last = await seedBench();
  const { user } = renderExercise('press-banca');
  const records = await screen.findByRole('table', { name: 'Récords' });
  expect(within(records).getByRole('row', { name: /1RM estimado/ })).toHaveTextContent('88,67 kg');
  expect(within(records).getByRole('row', { name: 'Mejor peso a 8 reps 70 kg' })).toBeInTheDocument();
  expect(within(records).getByRole('row', { name: 'Mejor peso a 10 reps —' })).toBeInTheDocument();
  expect(within(records).getByRole('row', { name: /Más volumen en una sesión/ })).toHaveTextContent('560 kg');

  const sessions = screen.getAllByRole('article');
  expect(sessions).toHaveLength(3);
  expect(within(sessions[1]).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['40 kg × 10 · Calentamiento', '60 kg × 8']);
  await user.click(within(sessions[0]).getByRole('link'));
  expect(screen.getByTestId('location')).toHaveTextContent(`/progress/workout/${last}`);
});

test('respeta la unidad de los ajustes', async () => {
  await updateSettings({ unit: 'lb' });
  await seedBench();
  renderExercise('press-banca');
  expect(await screen.findByText(/^Último: 195,5 lb/)).toBeInTheDocument();
});

test('ejercicio sin sesiones: explica qué hacer', async () => {
  renderExercise('sentadilla');
  expect(await screen.findByRole('heading', { name: 'Aún no hay sesiones' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir a Entrenar' })).toHaveAttribute('href', '/');
});

test('ejercicio inexistente', async () => {
  renderExercise('no-existe');
  expect(await screen.findByRole('heading', { name: 'Ejercicio no encontrado' })).toBeInTheDocument();
});
```

Añadir al final de `src/app/App.test.tsx`:

```tsx
test('el progreso de un ejercicio tiene ruta (carga perezosa)', async () => {
  render(
    <MemoryRouter initialEntries={['/progress/exercise/no-existe']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  // la primera importación del chunk (con Recharts) puede tardar más que el timeout por defecto de 1 s
  expect(await screen.findByRole('heading', { name: 'Ejercicio no encontrado' }, { timeout: 5000 })).toBeInTheDocument();
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/features/progress/ExerciseProgressPage.test.tsx src/app/App.test.tsx`
Expected: FAIL (`Failed to resolve import "./ExerciseProgressPage"`).

- [ ] **Step 3: Implementar**

`src/features/progress/RecordsTable.tsx`:

```tsx
import { RECORD_REPS, type ExerciseRecords } from '../../domain/stats';
import { formatWeight, type Unit } from '../../domain/units';

export function RecordsTable({ records, unit }: { records: ExerciseRecords; unit: Unit }) {
  const show = (kg: number | null) => (kg === null ? '—' : formatWeight(kg, unit));
  const rows: [string, number | null][] = [
    ['1RM estimado', records.best1RM],
    ...RECORD_REPS.map((r): [string, number | null] => [r === 1 ? 'Mejor peso a 1 rep' : `Mejor peso a ${r} reps`, records.bestWeightForReps[r]]),
    ['Más volumen en una sesión', records.bestSessionVolume],
  ];
  return (
    <table className="records-table">
      <caption className="visually-hidden">Récords</caption>
      <tbody>
        {rows.map(([label, kg]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{show(kg)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

`src/features/progress/ExerciseProgressPage.tsx`:

```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { RecordsTable } from './RecordsTable';
import { BackButton } from '../../components/BackButton';
import { EmptyState, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { SegmentedControl } from '../../components/SegmentedControl';
import { TrendChart } from '../../components/TrendChart';
import { useExerciseMap } from '../../db/exercises';
import { getExerciseHistory } from '../../db/progress';
import { useSettings } from '../../db/settings';
import { SET_TYPES } from '../../db/types';
import {
  chartSeries, describeTrend, METRICS, RANGES, sessionPoints, sessionsNewestFirst, type Metric, type RangeId,
} from '../../domain/exerciseProgress';
import { formatDate } from '../../domain/format';
import { computeRecords } from '../../domain/stats';
import { formatNumber, formatWeight } from '../../domain/units';

const EXERCISES = '/progress?vista=ejercicios';

export function ExerciseProgressPage() {
  const { id = '' } = useParams();
  const settings = useSettings();
  const exerciseMap = useExerciseMap();
  const [metric, setMetric] = useState<Metric>('e1rm');
  const [range, setRange] = useState<RangeId>('3M');
  const [now] = useState(() => Date.now());
  const data = useLiveQuery(() => getExerciseHistory(id), [id]);

  // useLiveQuery devuelve el resultado anterior mientras cambia el id: no pintamos datos de otro ejercicio.
  if (!data || data.exerciseId !== id || !exerciseMap) return null;
  const exercise = exerciseMap.get(id);
  const header = (
    <header className="page-header detail-header">
      <BackButton fallback={EXERCISES} />
      <h1>{exercise?.name ?? 'Ejercicio'}</h1>
    </header>
  );
  if (!exercise) {
    return (
      <>
        {header}
        <EmptyState icon="search" title="Ejercicio no encontrado">
          <p>Elige uno de la lista de ejercicios de Progreso.</p>
          <Link className="btn btn-primary btn-lg" to={EXERCISES}>
            Ver ejercicios
          </Link>
        </EmptyState>
      </>
    );
  }

  const unit = settings.unit;
  const points = sessionPoints(data.sets, data.workouts);
  if (points.length === 0) {
    return (
      <>
        {header}
        <EmptyState icon="trendUp" title="Aún no hay sesiones">
          <p>Cuando termines un entreno con {exercise.name} verás aquí su evolución, tus récords y cada serie.</p>
          <Link className="btn btn-primary btn-lg" to="/">
            <Icon name="play" size={18} />
            Ir a Entrenar
          </Link>
        </EmptyState>
      </>
    );
  }

  const series = chartSeries(points, metric, range, now, unit);
  const formatValue = (v: number) => `${formatNumber(v)} ${unit}`;
  const selected = METRICS.find((m) => m.id === metric)!;

  return (
    <>
      {header}
      <section className="card" aria-labelledby="evolucion">
        <h2 id="evolucion">Evolución</h2>
        <SegmentedControl legend="Métrica" options={METRICS} value={metric} onChange={setMetric} />
        <SegmentedControl legend="Periodo" options={RANGES} value={range} onChange={setRange} />
        <Hint>{selected.hint}</Hint>
        {series.length === 0 ? (
          <p className="muted">Sin sesiones en este periodo. Prueba con un periodo más largo.</p>
        ) : (
          <TrendChart title={`${selected.label} por sesión`} summary={describeTrend(series, formatValue)} points={series} formatValue={formatValue} />
        )}
      </section>
      <section className="card" aria-labelledby="records">
        <h2 id="records">Récords</h2>
        <Hint icon="trophy">Lo mejor que has hecho nunca. «Mejor peso a 8 reps» es el mayor peso con el que hiciste al menos 8 repeticiones.</Hint>
        <RecordsTable records={computeRecords(data.sets)} unit={unit} />
      </section>
      <section className="card" aria-labelledby="historial-series">
        <h2 id="historial-series">Historial de series</h2>
        {sessionsNewestFirst(data.sets, data.workouts).map((s) => (
          <article key={s.workoutId} className="session" aria-labelledby={`sesion-${s.workoutId}`}>
            <h3 id={`sesion-${s.workoutId}`}>
              <Link to={`/progress/workout/${s.workoutId}`}>{formatDate(s.date)}</Link>
            </h3>
            <ol className="set-history">
              {s.sets.map((set) => {
                const type = SET_TYPES.find((t) => t.id === set.type);
                return (
                  <li key={set.id}>
                    {formatWeight(set.weightKg, unit)} × {set.reps}
                    {set.rpe !== undefined && ` @ ${formatNumber(set.rpe)}`}
                    {type && type.id !== 'normal' && <span className="muted"> · {type.label}</span>}
                  </li>
                );
              })}
            </ol>
          </article>
        ))}
      </section>
    </>
  );
}
```

En `src/app/App.tsx`:
1. Primera línea: `import { lazy, Suspense } from 'react';`
2. Debajo de los imports (y **sin** importar `ExerciseProgressPage` de forma estática):

```tsx
// Recharts solo se descarga al abrir el progreso de un ejercicio (chunk aparte, precacheado por el service worker).
const ExerciseProgressPage = lazy(() => import('../features/progress/ExerciseProgressPage').then((m) => ({ default: m.ExerciseProgressPage })));
```

3. La ruta, después de `/progress/workout/:id`:

```tsx
              <Route
                path="/progress/exercise/:id"
                element={
                  <Suspense fallback={null}>
                    <ExerciseProgressPage />
                  </Suspense>
                }
              />
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run src/features/progress src/app && npm run typecheck && npm run build`
Expected: PASS, sin errores de tipos, y en la salida de `vite build` un trozo `ExerciseProgressPage-*.js` (~410 kB) aparte del `index-*.js` (~467 kB). `grep -o 'ExerciseProgressPage[^"]*\.js' dist/sw.js` lo encuentra en el precache.

- [ ] **Step 5: Estilos (sistema de diseño)**

En `src/app/styles/screens.css`, dentro de «Fase 2: Progreso»:
- Los dos `SegmentedControl` van uno debajo del otro dentro de la tarjeta «Evolución» (`.card .segmented` ya reduce el margen a `--sp-3`). Sus segmentos siguen teniendo 44 px de alto.
- `.records-table`: a todo el ancho, `border-collapse: collapse` y `tabular-nums`. La etiqueta va a la izquierda en `--text-2` y el valor a la derecha en `--text` con peso 650. Las filas se separan con `--border`, salvo la última.
- `.session + .session`: separador `--border` con `--sp-3` de aire. `.set-history`: lista compacta con sangría `--sp-5`. Cada serie es una línea «60 kg × 8 @ 8 · Calentamiento» en `--text`, con el tipo en `.muted`.

- [ ] **Step 6: Commit**

```bash
git add src/features/progress/RecordsTable.tsx src/features/progress/ExerciseProgressPage.tsx src/features/progress/ExerciseProgressPage.test.tsx src/app/
git commit -m "feat: progreso de un ejercicio con gráfica por rango, récords e historial de series"
```

---

### Task 11: Sección Historial

**Files:**
- Create: `src/features/progress/HistoryList.tsx`
- Modify: `src/app/styles/components.css` (`list-link`, `list-link-text`)
- Test: `src/features/progress/HistoryList.test.tsx`

**Interfaces:**
- Consumes: `getFinishedWorkouts` (tarea 6); `groupByMonth` (tarea 2); `formatDate`, `formatDuration`; `useExerciseMap`; `EmptyState`, `Icon`.
- Produces: `HistoryList()`. Es una región por mes (nombre «diciembre de 2026», `h2.section-title`) con una `ul.list.list-group`. Cada entreno es un enlace `list-link` a `/progress/workout/:id` con:
  - un `tile-icon is-accent` con el número del día;
  - el nombre (`list-title`);
  - «fecha · duración» y los ejercicios (`list-meta`);
  - el `Icon chevronRight` decorativo (`chevron`).
  
  Si no hay entrenos, un `EmptyState` «Aún no hay entrenos» explica qué aparecerá aquí y enlaza a «Ir a Entrenar» (`/`). La monta `ProgressPage` en la tarea 15.

- [ ] **Step 1: Escribir el test que falla**

`src/features/progress/HistoryList.test.tsx`:

```tsx
import { screen, within } from '@testing-library/react';
import { HistoryList } from './HistoryList';
import { startWorkout } from '../../db/workouts';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();
const renderHistory = () => renderAt('/progress', { '/progress': <HistoryList /> });

test('el historial agrupa los entrenos terminados por mes y enlaza al detalle', async () => {
  const nov = await createFinishedWorkout({ startedAt: at(2026, 11, 20), sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  await createFinishedWorkout({ startedAt: at(2026, 12, 1), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  await startWorkout();
  const { user } = renderHistory();
  const dic = await screen.findByRole('region', { name: 'diciembre de 2026' });
  expect(within(dic).getByRole('link')).toHaveTextContent('Press de banca');
  const novRegion = screen.getByRole('region', { name: 'noviembre de 2026' });
  expect(within(novRegion).getByRole('link')).toHaveTextContent('vie, 20 nov 2026 · 1:00:00');
  expect(screen.getAllByRole('link')).toHaveLength(2); // el entreno en curso no aparece
  await user.click(within(novRegion).getByRole('link'));
  expect(screen.getByTestId('location')).toHaveTextContent(`/progress/workout/${nov}`);
});

test('historial vacío: explica qué hacer', async () => {
  renderHistory();
  expect(await screen.findByRole('heading', { name: 'Aún no hay entrenos' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir a Entrenar' })).toHaveAttribute('href', '/');
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/features/progress/HistoryList.test.tsx`
Expected: FAIL (`Failed to resolve import "./HistoryList"`).

- [ ] **Step 3: Implementar**

`src/features/progress/HistoryList.tsx`:

```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { useExerciseMap } from '../../db/exercises';
import { getFinishedWorkouts } from '../../db/progress';
import { formatDate, formatDuration } from '../../domain/format';
import { groupByMonth } from '../../domain/history';

export function HistoryList() {
  const workouts = useLiveQuery(getFinishedWorkouts, []);
  const exerciseMap = useExerciseMap();
  if (!workouts || !exerciseMap) return null;
  if (workouts.length === 0) {
    return (
      <EmptyState icon="calendar" title="Aún no hay entrenos">
        <p>Cuando termines tu primer entreno aparecerá aquí, con su fecha, su duración y sus ejercicios. Desde aquí podrás corregirlo.</p>
        <Link className="btn btn-primary btn-lg" to="/">
          <Icon name="play" size={18} />
          Ir a Entrenar
        </Link>
      </EmptyState>
    );
  }

  return (
    <>
      {groupByMonth(workouts).map((group) => (
        <section key={group.key} aria-labelledby={`mes-${group.key}`}>
          <h2 id={`mes-${group.key}`} className="section-title">
            {group.title}
          </h2>
          <ul className="list list-group">
            {group.items.map((w) => (
              <li key={w.id} className="list-item">
                <Link className="list-link" to={`/progress/workout/${w.id}`}>
                  <span className="tile-icon is-accent" aria-hidden="true">
                    {new Date(w.startedAt).getDate()}
                  </span>
                  <span className="list-link-text">
                    <span className="block list-title">{w.name}</span>
                    <span className="block list-meta">
                      {formatDate(w.startedAt)}
                      {w.endedAt !== undefined && ` · ${formatDuration(w.endedAt - w.startedAt)}`}
                    </span>
                    <span className="block list-meta">
                      {w.exercises.map((e) => exerciseMap.get(e.exerciseId)?.name ?? 'Ejercicio').join(' · ') || 'Sin ejercicios'}
                    </span>
                  </span>
                  <Icon name="chevronRight" size={20} className="chevron" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
```

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/features/progress/HistoryList.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 5: Estilos (sistema de diseño)**

En `src/app/styles/components.css`, junto a las reglas de `.list-item` («Filas navegables»):
- `.list-link`: toda la fila es el enlace. Es flex con hueco `--sp-3`, `flex: 1`, `min-width: 0`, `min-height: var(--tap)`, color `--text` (no el `--accent-text` de los enlaces) y sin subrayado.
- `.list-link-text`: `flex: 1; min-width: 0`.
- El foco se ve con `outline: 2px solid var(--accent)`, igual que `.list-item button.link:focus-visible`.
- El chevron, la baldosa y los textos reutilizan `.chevron`, `.tile-icon` y `.list-title`/`.list-meta`; los títulos de mes, `.section-title`.

- [ ] **Step 6: Commit**

```bash
git add src/features/progress/HistoryList.tsx src/features/progress/HistoryList.test.tsx src/app/styles/
git commit -m "feat: historial de entrenos agrupado por meses"
```

---

### Task 12: Sección Calendario con racha actual y máxima

**Files:**
- Create: `src/features/progress/CalendarView.tsx`
- Modify: `src/app/styles/screens.css` (`calendar-header`, `calendar`, `calendar-day`, `trained`)
- Test: `src/features/progress/CalendarView.test.tsx`

**Interfaces:**
- Consumes:
  - `getFinishedWorkouts` (tarea 6);
  - `addMonths`, `monthGrid`, `monthOf`, `monthStart`, `sameMonth` y `workoutsByDay` (tarea 1);
  - `weekStreak` y `longestWeekStreak`;
  - `formatLongDay`, `formatMonth`, `formatTime` e `isoDate`;
  - `Stat`, `Hint`, `Sheet` e `Icon`.
- Produces: `CalendarView()`:
  - Tres `Stat`: «Racha actual» (`flame`, `gold`), «Racha máxima» (`trophy`) y «Días entrenados en el mes» (`calendar`).
  - Un `Hint` que explica la racha: semanas seguidas de lunes a domingo con al menos un entreno; la semana en curso no la rompe hasta que termina.
  - Una tarjeta con `calendar-header`:
    - los botones `Mes anterior` y `Mes siguiente` (`btn btn-ghost btn-icon` con `chevronLeft`/`chevronRight`; el siguiente está desactivado en el mes actual);
    - el `h2` del mes;
    - debajo, la tabla de 7 columnas (L–D, con `abbr` del nombre completo).
  - Días entrenados:
    - Con **un** entreno, el día es un enlace «{martes, 1 de diciembre}: entrenado» a ese entreno.
    - Con **varios**, es un botón «{día}: N entrenos» que abre una `Sheet` «Entrenos del {día}». La hoja lista un enlace por entreno con su nombre y su hora, así se llega a todos.
  - Hoy lleva `aria-current="date"`.
  - Si no hay ningún entreno, un `Hint` explica que los días se marcarán al terminar un entreno.
  - "Ahora" se captura una vez (`useState(() => Date.now())`).

- [ ] **Step 1: Escribir el test que falla**

`src/features/progress/CalendarView.test.tsx` (finge solo `Date` para fijar "hoy" en el miércoles 9 de diciembre de 2026; la racha actual sale de un domingo a las 23:30 y un lunes a las 00:30, que son dos semanas distintas):

```tsx
import { screen, within } from '@testing-library/react';
import { CalendarView } from './CalendarView';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout } from '../../test/factories';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 10, min = 0) => new Date(y, m - 1, d, h, min).getTime();

beforeEach(async () => {
  await resetAndSeed();
  // Solo se finge Date: los temporizadores reales siguen funcionando para Dexie y user-event.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(2026, 12, 9, 12)); // miércoles
});
afterEach(() => vi.useRealTimers());

const renderCalendar = () => renderAt('/progress', { '/progress': <CalendarView /> });
const bench = [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }];

test('marca los días entrenados del mes y muestra la racha actual y la máxima', async () => {
  // racha antigua de 3 semanas (septiembre), hueco, y racha actual de 2: domingo 6 dic a las 23:30 y lunes 7 a las 00:30
  for (const d of [7, 14, 21]) await createFinishedWorkout({ startedAt: at(2026, 9, d), sets: bench });
  const sunday = await createFinishedWorkout({ startedAt: at(2026, 12, 6, 23, 30), sets: bench });
  await createFinishedWorkout({ startedAt: at(2026, 12, 7, 0, 30), sets: bench });
  const { user } = renderCalendar();

  expect(await screen.findByLabelText('Racha actual')).toHaveTextContent('2');
  expect(screen.getByLabelText('Racha máxima')).toHaveTextContent('3');
  expect(screen.getByLabelText('Días entrenados en el mes')).toHaveTextContent('2');
  expect(screen.getByText(/semanas seguidas \(de lunes a domingo\)/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'diciembre de 2026' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'domingo, 6 de diciembre: entrenado' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'lunes, 7 de diciembre: entrenado' })).toBeInTheDocument();
  expect(screen.getByText('9')).toHaveAttribute('aria-current', 'date');
  expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled();

  await user.click(screen.getByRole('link', { name: 'domingo, 6 de diciembre: entrenado' }));
  expect(screen.getByTestId('location')).toHaveTextContent(`/progress/workout/${sunday}`);
});

test('un día con varios entrenos abre una lista para elegir', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 12, 1, 8), sets: bench });
  const evening = await createFinishedWorkout({ startedAt: at(2026, 12, 1, 19), sets: bench });
  const { user } = renderCalendar();
  await user.click(await screen.findByRole('button', { name: 'martes, 1 de diciembre: 2 entrenos' }));
  const dialog = screen.getByRole('dialog', { name: 'Entrenos del martes, 1 de diciembre' });
  const links = within(dialog).getAllByRole('link');
  expect(links.map((l) => l.textContent)).toEqual(['Entreno de prueba08:00', 'Entreno de prueba19:00']);
  await user.click(links[1]);
  expect(screen.getByTestId('location')).toHaveTextContent(`/progress/workout/${evening}`);
});

test('navega a meses anteriores', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 11, 20), sets: [] });
  const { user } = renderCalendar();
  await user.click(await screen.findByRole('button', { name: 'Mes anterior' }));
  expect(screen.getByRole('heading', { name: 'noviembre de 2026' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'viernes, 20 de noviembre: entrenado' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeEnabled();
});

test('sin entrenos explica qué se marcará', async () => {
  renderCalendar();
  expect(await screen.findByText('Los días en los que termines un entreno aparecerán marcados en el calendario.')).toBeInTheDocument();
  expect(screen.getByLabelText('Racha actual')).toHaveTextContent('0');
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/features/progress/CalendarView.test.tsx`
Expected: FAIL (`Failed to resolve import "./CalendarView"`).

- [ ] **Step 3: Implementar**

`src/features/progress/CalendarView.tsx`:

```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { Stat } from '../../components/Stat';
import { getFinishedWorkouts } from '../../db/progress';
import type { Workout } from '../../db/types';
import { addMonths, monthGrid, monthOf, monthStart, sameMonth, workoutsByDay } from '../../domain/calendar';
import { formatLongDay, formatMonth, formatTime, isoDate } from '../../domain/format';
import { longestWeekStreak, weekStreak } from '../../domain/schedule';

const WEEKDAYS = [
  { short: 'L', long: 'lunes' },
  { short: 'M', long: 'martes' },
  { short: 'X', long: 'miércoles' },
  { short: 'J', long: 'jueves' },
  { short: 'V', long: 'viernes' },
  { short: 'S', long: 'sábado' },
  { short: 'D', long: 'domingo' },
];

export function CalendarView() {
  const [now] = useState(() => Date.now());
  const [month, setMonth] = useState(() => monthOf(now));
  const [openDay, setOpenDay] = useState<{ ts: number; workouts: Workout[] } | null>(null);
  const workouts = useLiveQuery(getFinishedWorkouts, []);
  if (!workouts) return null;

  const starts = workouts.map((w) => w.startedAt);
  const byDay = workoutsByDay(workouts);
  const grid = monthGrid(month);
  const title = formatMonth(monthStart(month));
  const today = isoDate(now);
  const trainedInMonth = grid.flat().filter((ts) => ts !== null && byDay.has(isoDate(ts))).length;
  const current = weekStreak(starts, now);
  const best = longestWeekStreak(starts);

  return (
    <>
      <div className="stats">
        <Stat icon="flame" tone="gold" value={current} valueLabel="Racha actual" label={current === 1 ? 'semana seguida ahora' : 'semanas seguidas ahora'} />
        <Stat icon="trophy" tone="accent" value={best} valueLabel="Racha máxima" label={best === 1 ? 'semana, tu mejor racha' : 'semanas, tu mejor racha'} />
        <Stat icon="calendar" value={trainedInMonth} valueLabel="Días entrenados en el mes" label={trainedInMonth === 1 ? 'día este mes' : 'días este mes'} />
      </div>
      <Hint>Racha: semanas seguidas (de lunes a domingo) con al menos un entreno. La semana en curso no la rompe hasta que termina.</Hint>
      <div className="card">
        <div className="calendar-header">
          <button className="btn btn-ghost btn-icon" aria-label="Mes anterior" onClick={() => setMonth(addMonths(month, -1))}>
            <Icon name="chevronLeft" size={22} />
          </button>
          <h2 aria-live="polite">{title}</h2>
          <button className="btn btn-ghost btn-icon" aria-label="Mes siguiente" disabled={sameMonth(month, monthOf(now))} onClick={() => setMonth(addMonths(month, 1))}>
            <Icon name="chevronRight" size={22} />
          </button>
        </div>
        <table className="calendar">
          <caption className="visually-hidden">Días entrenados en {title}</caption>
          <thead>
            <tr>
              {WEEKDAYS.map((d) => (
                <th key={d.long} scope="col" abbr={d.long}>
                  {d.short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((week, i) => (
              <tr key={i}>
                {week.map((ts, j) => {
                  if (ts === null) return <td key={j} />;
                  const list = byDay.get(isoDate(ts)) ?? [];
                  const current = isoDate(ts) === today ? 'date' : undefined;
                  const day = new Date(ts).getDate();
                  return (
                    <td key={j}>
                      {list.length === 1 && (
                        <Link className="calendar-day trained" to={`/progress/workout/${list[0].id}`} aria-current={current} aria-label={`${formatLongDay(ts)}: entrenado`}>
                          {day}
                        </Link>
                      )}
                      {list.length > 1 && (
                        <button
                          className="calendar-day trained"
                          aria-current={current}
                          aria-label={`${formatLongDay(ts)}: ${list.length} entrenos`}
                          onClick={() => setOpenDay({ ts, workouts: list })}
                        >
                          {day}
                        </button>
                      )}
                      {list.length === 0 && (
                        <span className="calendar-day" aria-current={current}>
                          {day}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {workouts.length === 0 && <Hint icon="calendar">Los días en los que termines un entreno aparecerán marcados en el calendario.</Hint>}
      {openDay && (
        <Sheet title={`Entrenos del ${formatLongDay(openDay.ts)}`} onClose={() => setOpenDay(null)}>
          <ul className="list">
            {openDay.workouts.map((w) => (
              <li key={w.id} className="list-item">
                <Link className="list-link" to={`/progress/workout/${w.id}`}>
                  <span className="list-link-text">
                    <span className="block list-title">{w.name}</span>
                    <span className="block list-meta">{formatTime(w.startedAt)}</span>
                  </span>
                  <Icon name="chevronRight" size={20} className="chevron" />
                </Link>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </>
  );
}
```

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/features/progress/CalendarView.test.tsx && TZ=Europe/Madrid npx vitest run src/features/progress/CalendarView.test.tsx`
Expected: PASS (4 tests).

- [ ] **Step 5: Estilos (sistema de diseño)**

En `src/app/styles/screens.css`, sección «Fase 2: Progreso»:
- `.calendar-header`: flex con `space-between` y `align-items: center`. El `h2` va en `--fs-md` y sin margen. Los botones ya miden 44 × 44 por `.btn-icon`.
- `.calendar`: a todo el ancho, `table-layout: fixed`, `border-collapse: collapse` y texto centrado. Las cabeceras L–D van en `--fs-2xs`, peso 700 y `--text-3`.
- `.calendar-day`: `inline-grid` centrado de `var(--tap)` × `var(--tap)` con `max-width: 100%` y `border-radius: 50%`, en `--text-2` y `--fs-sm` con `tabular-nums`. En 375 px cada columna mide ~46 px, así que caben los 44 px.
  - Sin borde ni fondo ni subrayado. El `button` hereda la fuente (`font: inherit`) y los días sin entreno no parecen botones.
- `.calendar-day.trained`: círculo relleno `--accent` con texto `--accent-ink` (6,8:1) y peso 750. No usa un color de estado como `--success`. Además del color, se distingue por la forma (círculo relleno frente a nada).
- `.calendar-day[aria-current='date']`: anillo interior `box-shadow: inset 0 0 0 2px var(--text)`, compatible con `.trained`.

- [ ] **Step 6: Commit**

```bash
git add src/features/progress/CalendarView.tsx src/features/progress/CalendarView.test.tsx src/app/styles/
git commit -m "feat: calendario mensual con días entrenados, varios entrenos por día y rachas en semanas"
```

---

### Task 13: Sección Ejercicios y enlaces al progreso desde el resumen y la biblioteca

**Files:**
- Create: `src/features/progress/ExerciseList.tsx`
- Modify: `src/features/workout/SummaryPage.tsx`, `src/features/more/ExerciseSheet.tsx`
- Test: `src/features/progress/ExerciseList.test.tsx`, `src/features/workout/SummaryPage.test.tsx` (añadir), `src/features/more/LibraryPage.test.tsx` (añadir)

**Interfaces:**
- Consumes: `getExerciseActivity` (tarea 6, que solo cuenta series de trabajo de entrenos terminados); `useExerciseMap`; `formatDate`, `normalizeText`; `EmptyState`, `Hint`, `Icon`; la ruta `/progress/exercise/:id` (tarea 10).
- Produces:
  - `ExerciseList()`:
    - El buscador `Buscar ejercicio` (`input` `type="search"`, como en la Biblioteca).
    - Un `Hint` que explica qué es una «serie de trabajo».
    - Una `ul.list.list-group` con un enlace `list-link` por ejercicio a `/progress/exercise/:id`, con el texto «Última vez: {fecha} · N series de trabajo».
    - Sin datos: `EmptyState` «Aún no hay ejercicios con datos», que explica que hay que completar una serie de trabajo y terminar el entreno, y enlaza a «Ir a Entrenar».
    - Sin coincidencias: `EmptyState` «Sin resultados», que sugiere otra palabra.
  - En el resumen, el texto de cada récord pasa a ser un enlace (el icono `record-icon` se queda fuera del enlace).
  - La ficha de la biblioteca tiene un enlace `Ver progreso` (`btn`, icono `chart`).

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/progress/ExerciseList.test.tsx`:

```tsx
import { screen } from '@testing-library/react';
import { ExerciseList } from './ExerciseList';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();
const renderList = () => renderAt('/progress', { '/progress': <ExerciseList /> });

test('lista los ejercicios entrenados, el más reciente primero, busca y enlaza a su progreso', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 11, 1), sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  await createFinishedWorkout({
    startedAt: at(2026, 12, 1),
    sets: [
      { exerciseId: 'press-banca', weightKg: 40, reps: 10, type: 'warmup' },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
    ],
  });
  const { user } = renderList();
  const links = await screen.findAllByRole('link');
  expect(links.map((l) => l.textContent)).toEqual([expect.stringContaining('Press de banca'), expect.stringContaining('Sentadilla')]);
  expect(links[0]).toHaveTextContent('2 series de trabajo'); // el calentamiento no cuenta
  expect(screen.getByText(/las completadas que no son de calentamiento/)).toBeInTheDocument();
  await user.type(screen.getByRole('searchbox', { name: 'Buscar ejercicio' }), 'sentad');
  expect(screen.getAllByRole('link')).toHaveLength(1);
  await user.click(screen.getByRole('link', { name: /Sentadilla/ }));
  expect(screen.getByTestId('location')).toHaveTextContent('/progress/exercise/sentadilla');
});

test('una búsqueda sin coincidencias explica qué probar', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 11, 1), sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  const { user } = renderList();
  await user.type(await screen.findByRole('searchbox', { name: 'Buscar ejercicio' }), 'zzz');
  expect(screen.getByRole('heading', { name: 'Sin resultados' })).toBeInTheDocument();
  expect(screen.getByText(/Prueba con otra palabra/)).toBeInTheDocument();
});

test('sin series de trabajo: explica cómo conseguir datos', async () => {
  await createFinishedWorkout({ startedAt: at(2026, 11, 1), sets: [{ exerciseId: 'sentadilla', weightKg: 40, reps: 10, type: 'warmup' }] });
  renderList();
  expect(await screen.findByRole('heading', { name: 'Aún no hay ejercicios con datos' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir a Entrenar' })).toHaveAttribute('href', '/');
});
```

Añadir al final de `src/features/workout/SummaryPage.test.tsx` (con fechas fijas del pasado; los récords no dependen de "ahora"):

```tsx
test('cada récord enlaza al progreso del ejercicio', async () => {
  const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10).getTime();
  await createFinishedWorkout({ startedAt: at(2025, 6, 1), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  const id = await createFinishedWorkout({ startedAt: at(2025, 6, 4), sets: [{ exerciseId: 'press-banca', weightKg: 70, reps: 8 }] });
  const { user } = renderSummary(id);
  await user.click(await screen.findByRole('link', { name: 'Press de banca: nuevo 1RM estimado: 88,67 kg' }));
  expect(screen.getByTestId('location')).toHaveTextContent('/progress/exercise/press-banca');
});
```

Añadir al final de `src/features/more/LibraryPage.test.tsx`:

```tsx
test('la ficha de un ejercicio enlaza a su progreso', async () => {
  const { user } = renderLibrary();
  await user.type(await screen.findByLabelText('Buscar ejercicio'), 'press de banca');
  await user.click(screen.getByRole('button', { name: 'Press de banca' }));
  await user.click(within(screen.getByRole('dialog', { name: 'Press de banca' })).getByRole('link', { name: 'Ver progreso' }));
  expect(screen.getByTestId('location')).toHaveTextContent('/progress/exercise/press-banca');
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/features/progress/ExerciseList.test.tsx src/features/workout/SummaryPage.test.tsx src/features/more/LibraryPage.test.tsx`
Expected: FAIL (`Failed to resolve import "./ExerciseList"`; no hay enlace del récord ni enlace "Ver progreso").

- [ ] **Step 3: Implementar**

`src/features/progress/ExerciseList.tsx`:

```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { useExerciseMap } from '../../db/exercises';
import { getExerciseActivity } from '../../db/progress';
import { formatDate, normalizeText } from '../../domain/format';

export function ExerciseList() {
  const activity = useLiveQuery(getExerciseActivity, []);
  const exerciseMap = useExerciseMap();
  const [query, setQuery] = useState('');
  if (!activity || !exerciseMap) return null;
  if (activity.length === 0) {
    return (
      <EmptyState icon="chart" title="Aún no hay ejercicios con datos">
        <p>Completa al menos una serie de trabajo (no de calentamiento) en un entreno y termínalo. Después verás aquí su gráfica y sus récords.</p>
        <Link className="btn btn-primary btn-lg" to="/">
          <Icon name="play" size={18} />
          Ir a Entrenar
        </Link>
      </EmptyState>
    );
  }

  const q = normalizeText(query.trim());
  const rows = activity.flatMap((a) => {
    const exercise = exerciseMap.get(a.exerciseId);
    return exercise && (!q || normalizeText(exercise.name).includes(q)) ? [{ ...a, exercise }] : [];
  });

  return (
    <>
      <input className="input" type="search" placeholder="Buscar…" aria-label="Buscar ejercicio" value={query} onChange={(e) => setQuery(e.target.value)} />
      <Hint>Series de trabajo: las completadas que no son de calentamiento. Son las que cuentan para gráficas y récords.</Hint>
      {rows.length === 0 && (
        <EmptyState icon="search" title="Sin resultados">
          <p>Prueba con otra palabra. Aquí solo salen los ejercicios que ya has entrenado.</p>
        </EmptyState>
      )}
      {rows.length > 0 && (
        <ul className="list list-group">
          {rows.map((r) => (
            <li key={r.exerciseId} className="list-item">
              <Link className="list-link" to={`/progress/exercise/${r.exerciseId}`}>
                <span className="list-link-text">
                  <span className="block list-title">{r.exercise.name}</span>
                  <span className="block list-meta">
                    Última vez: {formatDate(r.lastAt)} · {r.sets === 1 ? '1 serie de trabajo' : `${r.sets} series de trabajo`}
                  </span>
                </span>
                <Icon name="chevronRight" size={20} className="chevron" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
```

En `src/features/workout/SummaryPage.tsx`, importar `Link` (`import { Link, useNavigate, useParams } from 'react-router-dom';`). En la lista de la tarjeta «Récords», cada `li` conserva su `span.record-icon` y envuelve **solo el texto** en el enlace:

```tsx
                <li key={`${r.exerciseId}-${hit.kind}`} className="list-item">
                  <span className="record-icon" aria-hidden="true">
                    <Icon name={hit.kind === 'volume' ? 'weight' : hit.kind === '1rm' ? 'trophy' : 'trendUp'} size={16} />
                  </span>
                  <Link to={`/progress/exercise/${r.exerciseId}`}>
                    {`${exerciseMap?.get(r.exerciseId)?.name ?? 'Ejercicio'}: ${describeRecord(hit, settings.unit)}`}
                  </Link>
                </li>
```

En `src/features/more/ExerciseSheet.tsx`, añadir `import { Link } from 'react-router-dom';`. Dentro de `<div className="stack mt-4">`, justo antes del botón Archivar/Desarchivar (`btn`), añadir:

```tsx
        {exercise && (
          <Link className="btn" to={`/progress/exercise/${exercise.id}`}>
            <Icon name="chart" size={18} />
            Ver progreso
          </Link>
        )}
```

El orden queda así: Guardar (`btn-primary btn-lg`), Ver progreso, Archivar y Borrar (`btn-ghost btn-danger`).

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run src/features`
Expected: PASS. El test existente del resumen sigue encontrando los récords con `getByText`, porque el texto sigue entero dentro del enlace.

- [ ] **Step 5: Estilos (sistema de diseño)**

No hacen falta clases nuevas.
- La lista reutiliza `.list`, `.list-group` y `.list-link` (tarea 11), y el buscador, `input[type='search'].input` (16 px, con su lupa).
- «Ver progreso» es un `.btn` de 44 px dentro del `.stack` de la hoja.
- En el resumen, el enlace hereda el color `--accent-text` y el subrayado de `a` en `base.css`, así que se ve como enlace sin perder el aspecto de fila.

- [ ] **Step 6: Commit**

```bash
git add src/features/progress/ExerciseList.tsx src/features/progress/ExerciseList.test.tsx src/features/workout/SummaryPage.tsx src/features/workout/SummaryPage.test.tsx src/features/more/ExerciseSheet.tsx src/features/more/LibraryPage.test.tsx
git commit -m "feat: lista de ejercicios con progreso y enlaces desde el resumen y la biblioteca"
```

---

### Task 14: Sección Volumen semanal (tabla-mapa de calor)

**Files:**
- Create: `src/features/progress/VolumeView.tsx`
- Modify: `src/app/styles/tokens.css` (`--heat-1`…`--heat-4`), `src/app/styles/screens.css` (`table-scroll`, `heatmap`, `heat`, `heat-0`…`heat-4`, `heat-legend`, `heat-swatch`)
- Test: `src/features/progress/VolumeView.test.tsx`

**Interfaces:**
- Consumes: `getWorkoutsSince` (tarea 6); `weeklyMuscleSets`, `lastWeekStarts`, `heatLevel`, `VOLUME_RULE`, `VOLUME_WEEKS` (tarea 4); `muscleLabel`; `formatDayMonth`, `formatShortDate`; `formatNumber`; `EmptyState`, `Hint`, `Icon`.
- Produces: `VolumeView()`:
  - Un `Hint` que define el volumen («cuántas series de trabajo hace cada grupo muscular por semana») seguido de la regla `VOLUME_RULE`.
  - Una tarjeta con la tabla «Series de trabajo por grupo muscular, últimas 8 semanas»: la primera columna es el músculo (`th scope="row"`) y luego van 8 columnas, de la más antigua a «Esta» (con nombres accesibles «Semana del 30 nov» y «Esta semana»).
  - Cada celda tiene su número y la clase `heat-0`…`heat-4`, y debajo va una leyenda «Menos → Más».
  - Si no hay series: `EmptyState` «Sin series en las últimas 8 semanas», que explica qué hacer y enlaza a «Ir a Entrenar».

- [ ] **Step 1: Escribir el test que falla**

`src/features/progress/VolumeView.test.tsx` (finge solo `Date`; incluye un entreno el domingo a las 23:30 y otro el lunes a las 00:30, que van a semanas distintas):

```tsx
import { screen, within } from '@testing-library/react';
import { VolumeView } from './VolumeView';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout } from '../../test/factories';
import { renderAt } from '../../test/render';

const at = (y: number, m: number, d: number, h = 10, min = 0) => new Date(y, m - 1, d, h, min).getTime();

beforeEach(async () => {
  await resetAndSeed();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(2026, 12, 9, 12)); // miércoles
});
afterEach(() => vi.useRealTimers());

const renderVolume = () => renderAt('/progress', { '/progress': <VolumeView /> });

test('tabla de series por músculo y semana con la regla de conteo', async () => {
  // Press de banca: pecho (principal), tríceps y hombros (secundarios)
  await createFinishedWorkout({
    startedAt: at(2026, 12, 8),
    sets: [
      { exerciseId: 'press-banca', weightKg: 40, reps: 10, type: 'warmup' },
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
    ],
  });
  // lunes 7 a las 00:30: misma semana que el martes 8; domingo 6 a las 23:30: semana anterior
  await createFinishedWorkout({ startedAt: at(2026, 12, 7, 0, 30), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  await createFinishedWorkout({ startedAt: at(2026, 12, 6, 23, 30), sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  await createFinishedWorkout({ startedAt: at(2026, 9, 1), sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  renderVolume();

  const table = await screen.findByRole('table', { name: 'Series de trabajo por grupo muscular, últimas 8 semanas' });
  expect(screen.getByText(/0,5 para cada secundario/)).toBeInTheDocument();
  expect(screen.getByText(/cuántas series de trabajo hace cada grupo muscular/)).toBeInTheDocument();
  expect(within(table).getByRole('columnheader', { name: 'Esta semana' })).toBeInTheDocument();
  expect(within(table).getByRole('columnheader', { name: 'Semana del 30 nov' })).toBeInTheDocument();
  const chest = within(table).getByRole('row', { name: /^Pecho/ });
  const cells = within(chest).getAllByRole('cell');
  expect(cells.map((c) => c.textContent)).toEqual(['0', '0', '0', '0', '0', '0', '1', '2']);
  expect(cells[7]).toHaveClass('heat-4');
  const triceps = within(within(table).getByRole('row', { name: /^Tríceps/ })).getAllByRole('cell');
  expect(triceps.slice(6).map((c) => c.textContent)).toEqual(['0,5', '1']);
  expect(within(table).queryByRole('row', { name: /^Cuádriceps/ })).toBeNull(); // fuera de las 8 semanas
});

test('sin series recientes: explica qué hacer', async () => {
  renderVolume();
  expect(await screen.findByRole('heading', { name: 'Sin series en las últimas 8 semanas' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir a Entrenar' })).toHaveAttribute('href', '/');
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/features/progress/VolumeView.test.tsx`
Expected: FAIL (`Failed to resolve import "./VolumeView"`).

- [ ] **Step 3: Implementar**

`src/features/progress/VolumeView.tsx`:

```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, Hint } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { useExerciseMap } from '../../db/exercises';
import { getWorkoutsSince } from '../../db/progress';
import { muscleLabel } from '../../db/types';
import { formatDayMonth, formatShortDate } from '../../domain/format';
import { heatLevel, lastWeekStarts, VOLUME_RULE, VOLUME_WEEKS, weeklyMuscleSets } from '../../domain/muscleVolume';
import { formatNumber } from '../../domain/units';

export function VolumeView() {
  const [now] = useState(() => Date.now());
  const data = useLiveQuery(() => getWorkoutsSince(lastWeekStarts(now, VOLUME_WEEKS)[0]), [now]);
  const exerciseMap = useExerciseMap();
  if (!data || !exerciseMap) return null;

  const { weekStarts, rows } = weeklyMuscleSets({ now, workouts: data.workouts, sets: data.sets, exercises: exerciseMap });
  const max = Math.max(0, ...rows.flatMap((r) => r.perWeek));
  const last = weekStarts.length - 1;

  return (
    <>
      <Hint>Volumen: cuántas series de trabajo hace cada grupo muscular por semana. {VOLUME_RULE}</Hint>
      {rows.length === 0 ? (
        <EmptyState icon="body" title={`Sin series en las últimas ${VOLUME_WEEKS} semanas`}>
          <p>Termina un entreno con series de trabajo y verás aquí qué músculos has trabajado cada semana.</p>
          <Link className="btn btn-primary btn-lg" to="/">
            <Icon name="play" size={18} />
            Ir a Entrenar
          </Link>
        </EmptyState>
      ) : (
        <div className="card">
          <div className="table-scroll">
            <table className="heatmap">
              <caption>Series de trabajo por grupo muscular, últimas {VOLUME_WEEKS} semanas</caption>
              <thead>
                <tr>
                  <th scope="col">Músculo</th>
                  {weekStarts.map((w, i) => (
                    <th key={w} scope="col" aria-label={i === last ? 'Esta semana' : `Semana del ${formatShortDate(w)}`}>
                      {i === last ? 'Esta' : formatDayMonth(w)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.muscle}>
                    <th scope="row">{muscleLabel(r.muscle)}</th>
                    {r.perWeek.map((v, i) => (
                      <td key={weekStarts[i]} className={`heat heat-${heatLevel(v, max)}`}>
                        {formatNumber(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="heat-legend" aria-hidden="true">
            <span>Menos</span>
            {[1, 2, 3, 4].map((l) => (
              <span key={l} className={`heat-swatch heat-${l}`} />
            ))}
            <span>Más</span>
          </div>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/features/progress/VolumeView.test.tsx && TZ=Europe/Madrid npx vitest run src/features/progress/VolumeView.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 5: Estilos (sistema de diseño)**

- **`tokens.css`**, en el bloque «Gráficas (fase 2)» de la tarea 8: una **rampa secuencial de un solo tono**, el de `--chart-series`. Va de cerca de la superficie a intenso, con mezclas sobre `--surface-1`:
  - `--heat-1: color-mix(in srgb, var(--chart-series) 18%, var(--surface-1))`;
  - `--heat-2` igual, al 35 %;
  - `--heat-3` igual, al 60 %;
  - `--heat-4: var(--chart-series)`.
  
  `heat-0` (cero series) es la superficie sin color. Nunca un arcoíris ni colores de estado.
- **Contraste del texto** (calculado con estos tokens):
  - El nivel 0 va en `--text-3` (5,2:1 sobre `--surface-1`).
  - Niveles 1–3 en `--text`: 13,6:1, 10,7:1 y 7,0:1.
  - Nivel 4: con `--text` solo daría 3,7:1, así que usa `--accent-ink` (4,8:1) y peso 750.
- **`screens.css`**, en «Fase 2: Progreso»:
  - `.heatmap`: a todo el ancho, `border-collapse: separate` con `border-spacing: 2px`, `--fs-xs` y `tabular-nums`. El `caption` va a la izquierda en `--text-2`, las cabeceras de semana («30/11», «Esta») en `--text-3`, y la columna del músculo a la izquierda en `--text`.
  - `.heat`: celdas de ~34 × 32 px, centradas y con radio de 6 px. En 375 px caben la columna del músculo y las 8 semanas.
  - `.table-scroll`: `overflow-x: auto`, solo como red de seguridad.
  - `.heat-legend` y `.heat-swatch`: una fila alineada a la derecha «Menos ■■■■ Más», con cuadrados de 16 px de los niveles 1–4 y texto `--fs-xs` en `--text-3`.

- [ ] **Step 6: Commit**

```bash
git add src/features/progress/VolumeView.tsx src/features/progress/VolumeView.test.tsx src/app/styles/
git commit -m "feat: volumen semanal por grupo muscular en las últimas 8 semanas"
```

---

### Task 15: Pantalla Progreso con secciones

**Files:**
- Modify (reescribir): `src/features/progress/ProgressPage.tsx`
- Test: `src/features/progress/ProgressPage.test.tsx`

**Interfaces:**
- Consumes: `SegmentedControl` (tarea 7), `HistoryList` (11), `CalendarView` (12), `ExerciseList` (13) y `VolumeView` (14).
- Produces: `ProgressPage` con el `h1` "Progreso", el grupo `Sección de progreso` (Historial · Calendario · Ejercicios · Volumen) y la sección elegida, leída de `?vista=` y guardada ahí con `replace`. También exporta `type ProgressView` y `PROGRESS_VIEWS`. Sustituye el `EmptyState` «Muy pronto» actual.

- [ ] **Step 1: Escribir el test que falla**

`src/features/progress/ProgressPage.test.tsx`:

```tsx
import { screen } from '@testing-library/react';
import { ProgressPage } from './ProgressPage';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderProgress = (path: string) => renderAt(path, { '/progress': <ProgressPage /> });

test('por defecto muestra el historial', async () => {
  renderProgress('/progress');
  expect(screen.getByRole('heading', { level: 1, name: 'Progreso' })).toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Sección de progreso' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: 'Historial' })).toBeChecked();
  expect(await screen.findByRole('heading', { name: 'Aún no hay entrenos' })).toBeInTheDocument();
});

test('abre la sección indicada en la URL y cambia de sección', async () => {
  const { user } = renderProgress('/progress?vista=calendario');
  expect(screen.getByRole('radio', { name: 'Calendario' })).toBeChecked();
  expect(await screen.findByRole('button', { name: 'Mes anterior' })).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'Ejercicios' }));
  expect(await screen.findByRole('heading', { name: 'Aún no hay ejercicios con datos' })).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'Volumen' }));
  expect(await screen.findByText(/Cada serie de trabajo completada cuenta 1/)).toBeInTheDocument();
});

test('una sección desconocida cae en el historial', () => {
  renderProgress('/progress?vista=otra');
  expect(screen.getByRole('radio', { name: 'Historial' })).toBeChecked();
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/features/progress/ProgressPage.test.tsx`
Expected: FAIL (la página actual solo muestra «Muy pronto» y no hay grupo `Sección de progreso`).

- [ ] **Step 3: Implementar**

Sustituir todo `src/features/progress/ProgressPage.tsx` por:

```tsx
import { useSearchParams } from 'react-router-dom';
import { CalendarView } from './CalendarView';
import { ExerciseList } from './ExerciseList';
import { HistoryList } from './HistoryList';
import { VolumeView } from './VolumeView';
import { SegmentedControl } from '../../components/SegmentedControl';

export type ProgressView = 'historial' | 'calendario' | 'ejercicios' | 'volumen';
export const PROGRESS_VIEWS: { id: ProgressView; label: string }[] = [
  { id: 'historial', label: 'Historial' },
  { id: 'calendario', label: 'Calendario' },
  { id: 'ejercicios', label: 'Ejercicios' },
  { id: 'volumen', label: 'Volumen' },
];

export function ProgressPage() {
  const [params, setParams] = useSearchParams();
  const view = PROGRESS_VIEWS.find((v) => v.id === params.get('vista'))?.id ?? 'historial';
  return (
    <>
      <header className="page-header">
        <h1>Progreso</h1>
      </header>
      <SegmentedControl legend="Sección de progreso" options={PROGRESS_VIEWS} value={view} onChange={(v) => setParams({ vista: v }, { replace: true })} />
      {view === 'historial' && <HistoryList />}
      {view === 'calendario' && <CalendarView />}
      {view === 'ejercicios' && <ExerciseList />}
      {view === 'volumen' && <VolumeView />}
    </>
  );
}
```

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npm test && npm run typecheck`
Expected: PASS en toda la suite (el test de `App.test.tsx` que navega a "Progreso" sigue encontrando el `h1`).

- [ ] **Step 5: Commit**

```bash
git add src/features/progress/ProgressPage.tsx src/features/progress/ProgressPage.test.tsx
git commit -m "feat: pestaña Progreso con historial, calendario, ejercicios y volumen"
```

---

### Task 16: Prueba de humo E2E — ver el récord en Progreso — y verificación final

**Files:**
- Modify: `e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: todo lo anterior, con la app compilada y servida por `vite preview` (la configuración de `playwright.config.ts` no cambia).

- [ ] **Step 1: Ampliar la prueba de humo**

En `e2e/smoke.spec.ts`, sustituir la última línea del test (`await expect(page.getByText('Press de banca: nuevo 1RM estimado: 88,67 kg')).toBeVisible();` seguida de `});`) por:

```ts
  await expect(page.getByText('Press de banca: nuevo 1RM estimado: 88,67 kg')).toBeVisible();

  // Ver el récord en Progreso: desde el resumen…
  await page.getByRole('link', { name: 'Press de banca: nuevo 1RM estimado: 88,67 kg' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Press de banca' })).toBeVisible();
  await expect(page.getByRole('row', { name: /1RM estimado/ })).toContainText('88,67 kg');
  await expect(page.getByText('Último: 88,67 kg · +12,67 kg en el periodo')).toBeVisible();
  await expect(page.locator('.recharts-line-curve')).toBeVisible();

  // …y desde la pestaña Progreso: historial con los dos entrenos y su detalle
  await nav.getByRole('link', { name: /Progreso/ }).click();
  await expect(page.getByRole('radio', { name: 'Historial' })).toBeChecked();
  await expect(page.getByRole('link', { name: /Pecho/ })).toHaveCount(2);
  await page.getByRole('link', { name: /Pecho/ }).first().click();
  await expect(page.getByRole('region', { name: 'Press de banca' }).getByLabel('Peso serie 1')).toHaveValue('70');
  await page.getByRole('button', { name: 'Volver' }).click(); // vuelve a donde estaba: el historial
  await expect(page.getByRole('radio', { name: 'Historial' })).toBeChecked();
  await page.getByText('Ejercicios', { exact: true }).click(); // la etiqueta del segmento (el radio está oculto)
  await expect(page.getByRole('radio', { name: 'Ejercicios' })).toBeChecked();
  await page.getByRole('link', { name: /Press de banca.*Última vez/ }).click();
  await expect(page.getByRole('row', { name: /1RM estimado/ })).toContainText('88,67 kg');
  await page.getByRole('button', { name: 'Volver' }).click();
  await expect(page.getByRole('radio', { name: 'Ejercicios' })).toBeChecked();
});
```

Notas:
- El radio del segmento está oculto visualmente y su `<span>` intercepta el clic. Por eso en Playwright se pulsa la etiqueta (`getByText`) y no `radio.check()`, que se queda esperando.
- «Volver» es el `BackButton`: vuelve a la sección de la que se vino (Historial, luego Ejercicios), no a una ruta fija.
- `.recharts-line-curve` comprueba que en un navegador real la gráfica sí se dibuja.

- [ ] **Step 2: Ejecutar**

Run: `npm run e2e`
Expected: `1 passed`.

- [ ] **Step 3: Verificación final completa**

Run: `npm test && TZ=Europe/Madrid npm test && TZ=America/New_York npm test && npm run typecheck && npm run build && npm run e2e`
Expected: todo en verde. La suite pasa igual en las tres zonas, porque ningún test depende del reloj real ni de la zona. En la salida de la compilación, `dist/assets/ExerciseProgressPage-*.js` es un archivo aparte, y `dist/sw.js` lo incluye en el precacheo (`grep -o 'assets/ExerciseProgressPage[^"]*' dist/sw.js`).

- [ ] **Step 4: Revisión visual en el móvil (viewport 375 px)**

Con `npm run dev`, en las herramientas de desarrollo a 375 × 812, recorrer Progreso → cada sección → detalle de entreno → progreso de ejercicio, y comprobar:
- no hay scroll horizontal;
- segmentos, botones y días del calendario miden 44 px;
- la fila de serie pasada cabe con el RPE a 16 px sin recortar;
- las etiquetas del eje no se pisan;
- los puntos de la gráfica tienen su anillo;
- el tooltip aparece al tocar un punto;
- la tabla de volumen se lee bien;
- cada estado vacío dice qué hacer.

Corregir en `src/app/styles/` lo que haga falta.

- [ ] **Step 5: Commit**

```bash
git add e2e/smoke.spec.ts src/app/styles/
git commit -m "test: la prueba de humo ve el récord en Progreso"
```

---

## Después de esta fase

1. Fusionar en `main` y publicar (el workflow de la fase 1 compila y despliega en GitHub Pages).
2. Probar en el móvil real: editar una serie de un entreno antiguo y ver cómo cambian el récord y la gráfica; mover un entreno de semana y ver cómo cambia la racha.
3. **Fase 3 (Cuerpo)** tendrá su propio plan. Podrá reutilizar `TrendChart`, `chartTheme`, `SegmentedControl` y `BackButton` para la gráfica de peso con media móvil y la de medidas.

## Cobertura del diseño en esta fase

| Sección del diseño | Tareas |
|---|---|
| 2 Decisiones (Recharts para las gráficas) | 8, 10 |
| 3 Arquitectura (`domain` puro, repositorios, `useLiveQuery`) | 1–6 |
| 4 Datos derivados que no se guardan (récords, 1RM, volumen recalculados al editar) | 3, 5, 9, 10 |
| 5.3 Historial: sesiones por fecha; el detalle permite editar series, cambiar fechas y borrar | 2, 5, 9, 11 |
| 5.3 Calendario: vista mensual, días entrenados (también varios el mismo día), racha actual y máxima en semanas | 1, 12 |
| 5.3 Ejercicio: gráficas de 1RM estimado, peso máximo y volumen por sesión (1M, 3M, 1A, Todo), tabla de récords e historial de series | 3, 8, 10, 13 |
| 5.3 Volumen semanal: series de trabajo por grupo muscular en las últimas 8 semanas | 4, 14 |
| 5 Navegación inferior, volver a la pantalla de origen y objetivos táctiles de 44 px | 7, 9–16 |
| 5 Ayuda para principiantes: estados vacíos con el siguiente paso y explicación de 1RM estimado, volumen, series de trabajo y racha | 3, 9–14 |
| 6 Lógica de dominio (1RM de Epley, volumen sin calentamiento, récords, racha de lunes a domingo) | 1, 3, 4, 10 |
| 7 Errores y casos límite (validación de entradas al editar, escrituras atómicas, errores visibles) | 5, 9 |
| 8 Pruebas (unitarias, repositorio, componentes y E2E «ver el récord en Progreso»; sin depender del reloj ni de la zona horaria) | todas, 16 |
| 9 Entrega (sigue funcionando sin conexión: el trozo perezoso entra en el precacheo) | 10, 16 |
