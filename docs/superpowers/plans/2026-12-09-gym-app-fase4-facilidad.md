# App de gimnasio — Fase 4: facilidad de uso — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que cualquiera, aunque nunca haya usado una app de gimnasio, sepa empezar: una bienvenida corta y saltable, rutinas de inicio a partir de plantillas, una pantalla de Ayuda con glosario y guías, y unos pocos consejos de primera vez que se cierran y no vuelven.

**Architecture:** Igual que las fases 1 y 2. Los datos fijos (plantillas y entradas de ayuda) y la búsqueda son funciones y constantes puras en `src/domain` (la búsqueda) y en `src/features/help` (el texto). Las escrituras nuevas viven en dos repositorios pequeños: `src/db/templates.ts` (crear las rutinas de una plantilla en una transacción) y `src/db/onboarding.ts` (bienvenida vista y consejos cerrados, guardados como dos campos opcionales del registro único de ajustes). La interfaz lee con `useLiveQuery`; la bienvenida es una ruta propia (`/welcome`) a la que solo se llega sola desde `/` cuando la app no se ha usado nunca.

**Tech Stack:** lo de las fases 1 y 2 (React 19, React Router 7 en modo hash, Dexie 4 + dexie-react-hooks 4, Vite 8, TypeScript 7, Vitest 5 + jsdom 31 + fake-indexeddb 6 + Testing Library, Playwright 1.63, Recharts 3). **Sin dependencias nuevas.**

**Alcance:** este plan es la **fase 4** («Facilidad de uso»). No cambia el diseño `docs/superpowers/specs/2026-12-08-gym-app-design.md`: lo completa con la ayuda para principiantes que la fase 2 empezó (estados vacíos y `Hint`). Parte de `main` **con la fase 3 (Cuerpo) fusionada**: peso, medidas y fotos (`bodyLogs` y `photos`), `e2e/body.spec.ts` y la ruta `/body/compare`. Este plan **no toca** `src/features/body/*`, `src/domain/body*`, las fotos ni `src/domain/backup.ts`/`src/db/backup.ts`; solo añade a `e2e/body.spec.ts` el toque en «Saltar» (ver «Sobre la fase 3» al final).

## Decisiones de esta fase

1. **Cuándo sale la bienvenida.** Solo si la app **no se ha usado nunca**: ningún entreno en la base de datos (tampoco uno en curso), ninguna rutina, ningún registro corporal (`bodyLogs`), ninguna foto (`photos`), ningún ejercicio propio (`isCustom`) y `settings.onboardingDone` sin poner. Así quien solo usaba Cuerpo o solo había creado ejercicios no la ve al actualizar. Lo decide `shouldShowWelcome()` en una sola consulta que lee los ajustes guardados (no los valores por defecto de `useSettings`, que tardan un ciclo en llegar y harían parpadear la bienvenida a quien ya la cerró).
2. **Nunca interrumpe un entreno.** La comprobación solo envuelve la ruta `/` (`FirstRunGate`). Como un entreno en curso cuenta como uso, nunca se muestra con un entreno a medias ni tapa el aviso «Entreno en curso · Continuar» de Entrenar. Un enlace directo (`/workout`, `/more/help#rpe`…) nunca se desvía.
3. **La bienvenida es una pantalla, no un modal.** Ruta `/welcome`, a pantalla completa y **sin la barra de pestañas** (si se pudiera ir a «Entrenar» desde ella, `/` volvería a mandar a la bienvenida). Tiene como mucho **3 pasos**, con «Paso N de 3», «Atrás»/«Siguiente» y **«Saltar» siempre visible arriba**:
   1. *Te damos la bienvenida*: el ciclo **Rutina → Entrena → Progresa** y la pregunta «¿En qué unidad quieres ver los pesos?» (kg/lb, se guarda al tocarla). Debajo, «¿Vienes de otro móvil? Restaurar una copia» lleva a la copia de seguridad.
   2. *Las 5 pestañas*: una línea por pestaña (los iconos y nombres salen de `TABS`, exportado de `BottomNav`).
   3. *¿Cómo empiezas?*: las tres plantillas o «Entreno libre».
   «Saltar», elegir plantilla, «Entreno libre» o «Restaurar una copia» ponen `onboardingDone: true`. Al cambiar de paso, el foco va al título.
4. **«Ver la bienvenida de nuevo»** (Más → Ajustes → Primeros pasos) solo navega a `/welcome`: no borra la marca, así que no vuelve a salir sola. Si se abre con un entreno en curso, «Entreno libre» lo continúa en vez de fallar con «Ya hay un entreno en curso».
5. **Plantillas.** Tres, con una línea de para quién son y cuántos días:
   - **Full body 3 días** (Full body A y B): para empezar. Es la **recomendada**: lleva la etiqueta «Recomendada si empiezas», borde de acento y el único botón principal.
   - **Torso / Pierna (4 días)** (Torso A, Pierna A, Torso B, Pierna B): para quien ya entrena con constancia.
   - **Push / Pull / Legs** (Empuje, Tirón, Pierna): 3 días, o 6 repitiendo la vuelta.
   Solo usan ejercicios de la biblioteca precargada (ids reales de `src/db/exercises-seed.ts`, comprobado en un test), de 5 a 6 por rutina, 3–4 series, rangos entre 5 y 15 reps y descansos de 60 a 180 s (más en los multiarticulares). **Regla única del incremento:** 5 kg en los ejercicios de pierna con barra (sentadilla, peso muerto, peso muerto rumano, hip thrust) y 2,5 kg en todo lo demás (prensa, gemelos, mancuernas, máquinas, poleas y barra de torso). La aplica `templateIncrementKg`, no se escribe a mano, y un test comprueba contra la biblioteca que los de 5 kg son justo los de barra con músculo principal de pierna. Sin superseries ni peso objetivo: la primera vez el peso sale vacío y la sugerencia aparece desde la segunda sesión.
6. **Añadir una plantilla** (`addTemplate`) crea **rutinas normales** al final de la lista con `order` consecutivo, en una transacción, y comprueba antes que todos los ejercicios existen (una copia restaurada rara podría no tenerlos). Añadirla dos veces crea dos copias: no se deduplica (YAGNI). Se puede añadir desde **Rutinas → «Crear desde plantilla»** (`/routines/templates`, en el estado vacío y al final de la lista), desde el inicio sin rutinas («Elegir una plantilla») y desde el paso 3 de la bienvenida. Cada tarjeta muestra los ejercicios plegados en «Ver ejercicios».
7. **Ayuda** (`/more/help`, enlazada desde Más). Dos bloques, **«Cómo…»** (empezar un entreno, cómo se sugiere el peso, copia de seguridad, instalar en iPhone, instalar en Android) y **«Glosario»** (RPE, 1RM estimado, serie de trabajo y calentamiento, superserie, dropset, al fallo, volumen, rango de repeticiones, descanso, progresión, racha y descarga/deload). Buscador sin tildes ni mayúsculas (`searchHelp`, reutiliza `normalizeText`) que mira título, texto, pasos y sinónimos, con las coincidencias en el título primero. Cada entrada es un `<article>` con `id="help-<id>"`; **los enlaces directos son `/more/help#<id>`** (con `HashRouter` la URL real es `#/more/help#rpe`, y React Router entrega `#rpe` en `location.hash`): la entrada se marca (`is-target`) y se desplaza a la vista. No se usa `:target` de CSS porque con `HashRouter` no funciona.
8. **Enlaces «Más en Ayuda», pocos.** `Hint` acepta `more="<id>"` y añade el enlace. Solo se usa donde ayuda y donde salir no pierde nada: la racha del calendario y el volumen semanal. No en el editor de rutinas (se perderían cambios sin guardar) ni en el entreno en curso.
9. **Consejos de primera vez: dos, y discretos.** Componente `Tip`: una tarjeta dentro de la página (`<aside>`, nunca un modal, nunca bloquea nada) con «Entendido». El cierre se guarda en `settings.tipsDismissed`. Mientras la consulta carga no se pinta nada (así un consejo ya cerrado no parpadea).
   - `workout`: en el entreno en curso, «Un toque por serie»: si hiciste lo que pone la fila basta con tocar la casilla, el descanso arranca solo y cerrar la app no pierde nada. Es corto y añade lo que no dice la sección plegable «¿Cómo se apunta una serie?» (que explica cada columna).
   - `summary`: en el resumen, qué son los récords (y que la primera vez no hay, porque es el punto de partida).
   No hay consejo en Rutinas vacía: su estado vacío ya propone «Crear desde plantilla». Se muestran hasta que se cierran (para quien ya entrenaba salen una vez y se cierran con un toque). **«Volver a mostrar los consejos»** (junto a «Ver la bienvenida de nuevo») vacía la lista.
10. **Datos: sin migración.** Dos campos opcionales nuevos en `Settings` (`onboardingDone?: boolean`, `tipsDismissed?: TipId[]`). No son índices, así que **no hay `version(2)` de Dexie** (`src/db/db.ts` solo indexa `id` en `settings`). `getSettings` ya mezcla los valores por defecto y lo que falte queda `undefined`.
   **Escrituras sin carreras:** `updateSettings` pasa a escribir con `db.settings.update('settings', patch)` dentro de una transacción (y, si aún no hay registro, lo crea con los valores por defecto) en vez de leer-modificar-escribir. Así la unidad elegida en la bienvenida, `completeWelcome`, `resetTips` y `dismissTip` (que lee y escribe la lista en una sola transacción) nunca se pisan entre sí ni con el resto de Ajustes. Un test lanza cuatro a la vez.
11. **Copia de seguridad: sin cambios.** `validateBackup` solo exige que cada fila de `settings` sea un objeto con `id` de texto, y `importBackup` guarda los ajustes tal cual (y después solo ajusta `lastBackupAt` sobre `getSettings()`). Los campos nuevos viajan solos en la copia; las copias antiguas sin ellos se aceptan. Lo prueba `src/db/onboarding.test.ts` sin tocar `backup.ts`.
   **Consecuencia conocida:** restaurar una copia anterior a esta fase reemplaza los ajustes y deja `onboardingDone` y `tipsDismissed` sin poner: los dos consejos vuelven a salir una vez. La bienvenida no, porque una copia con datos (entrenos, rutinas, cuerpo, fotos o ejercicios propios) ya cuenta como uso (decisión 1). Solo una copia vacía la haría salir otra vez, y se salta con un toque.
12. **Las pruebas E2E existentes saltan la bienvenida** pulsando «Saltar» justo después de abrir la app, con un comentario: la de humo (`e2e/smoke.spec.ts`) y la de Cuerpo de la fase 3 (`e2e/body.spec.ts`). Una prueba E2E nueva recorre bienvenida → plantilla → primer entreno → ayuda con enlace directo.

## Global Constraints

- Todas las rutas de este plan son relativas a la raíz del repositorio `gym-app`. Rama de trabajo nueva desde `main`.
- Node 22. Versiones mayores fijas de las fases 1 y 2 (`react@19`, `react-dom@19`, `react-router-dom@7`, `dexie@4`, `dexie-react-hooks@4`, `vite@8`, `typescript@7`, `vite-plugin-pwa@2`, `vitest@5`, `jsdom@31`, `fake-indexeddb@6`, `@testing-library/react@16`, `@testing-library/user-event@14`, `@testing-library/jest-dom@8`, `@playwright/test@1.63.0`, `recharts@3`, `react-is@19`). **No se añade ninguna dependencia.** Nunca `playwright install`: Chromium ya está instalado.
- Toda la interfaz está en **español** llano, también los errores. Frases cortas, sin jerga sin explicar. Nada de cuentas, vídeos ni «entrenador con IA» (YAGNI).
- Los pesos se guardan **siempre en kg**; la unidad solo cambia cómo se muestran.
- `src/domain/**` no importa React ni Dexie, y de `src/db/types.ts` solo importa *tipos*. Los tests de `src/domain` tampoco importan `src/db` (lo que necesita la biblioteca precargada se prueba en `src/db/templates.test.ts`).
- Todas las escrituras pasan por funciones de `src/db`; las de varios pasos, dentro de `db.transaction('rw', …)`.
- **Sin cambio de esquema de Dexie** (no se añaden índices) y **sin tocar** `src/domain/backup.ts` ni `src/db/backup.ts`.
- Los ajustes se escriben con `updateSettings` (que usa `db.settings.update` en una transacción), nunca leyendo el registro y volviéndolo a guardar entero.
- `useLiveQuery` devuelve `undefined` mientras carga: la bienvenida y los consejos **no pintan nada** hasta tener la respuesta (nada de usar los valores por defecto de `useSettings` para decidir si mostrarlos).
- La bienvenida y los consejos **nunca** interrumpen un entreno: la bienvenida solo sale sola desde `/` en una app sin entrenos ni rutinas, y los consejos son tarjetas dentro de la página, nunca modales.
- **Componentes y estilos existentes.** Se reutilizan `ErrorAlert`, `Hint`, `EmptyState` (`src/components/Feedback.tsx`), `Icon`, `SegmentedControl`, `BackButton` y las clases `btn` (`btn-primary`, `btn-ghost`, `btn-sm`, `btn-block`, `btn-lg`), `card`, `list`/`list-group`/`list-item`/`list-title`/`list-meta`, `tile-icon` (`is-accent`, `is-gold`…), `section-title`, `lead`, `eyebrow`, `hint`, `help-chevron`, `page-header`/`detail-header`, `muted`/`small`/`block`, `mt-2`/`mt-4`/`mb-0`/`m-0`. Nada de glifos como «←» o «✕»: los iconos son `Icon`.
- **Estilos:** solo tokens de `src/app/styles/tokens.css` (`--sp-*`, `--r-*`, `--fs-*`, `--tap`, `--surface-*`, `--text*`, `--accent*`, `--border*`), sin hex nuevos ni estilos en línea. Las piezas reutilizables van en `components.css` (sección «Consejos de primera vez (fase 4)») y las de pantalla al final de `screens.css`, en secciones «Fase 4: …». Comentarios en español.
- Campos con letra de al menos 16 px. **Objetivos táctiles de al menos 44 px** (`--tap`), también «Saltar», «Entendido» y «Ver ejercicios». Los enlaces «Más en Ayuda» van dentro de un texto (excepción de WCAG para enlaces en línea).
- Errores con `ErrorAlert` y texto en español. Ninguna promesa sin manejar: `.then(ok, error)`, `.catch(…)` o `try/catch` que muestran el error.
- **Tests:** junto al archivo (`x.ts` → `x.test.ts`). Vitest (`restoreMocks: true`), Testing Library y `renderAt` de `src/test/render.tsx` (su ruta comodín pinta `data-testid="location"` con ruta y búsqueda). Datos con `resetAndSeed`, `createRoutineWith` y `createFinishedWorkout`. Tras una escritura se espera con `waitFor`/`findBy…`. Deterministas: ningún test depende del reloj ni de la zona horaria (`npm test` pasa también con `TZ=Europe/Madrid` y `TZ=America/New_York`). jsdom no implementa `scrollIntoView`: el código lo llama con `?.()` y los tests que lo comprueban lo definen.
- Comandos de verificación: `npm test` (también con `TZ=Europe/Madrid` y `TZ=America/New_York`), `npm run typecheck`, `npm run build` y `npm run e2e -- --trace off`.

## Estructura de archivos

```
src/
  db/types.ts                         (modificar) Settings + onboardingDone?, tipsDismissed?; tipo TipId
  db/settings.ts                      (modificar) updateSettings con update() en una transacción (sin carreras)
  db/onboarding.ts                    ¿Mostrar la bienvenida?, marcarla vista, cerrar y restablecer consejos, hooks
  db/templates.ts                     addTemplate: crea las rutinas de una plantilla al final de la lista
  domain/templates.ts                 Las tres plantillas de inicio (datos puros)
  domain/help.ts                      Tipo HelpEntry y buscador searchHelp
  components/Tip.tsx                  Consejo de primera vez que se cierra con «Entendido»
  components/Feedback.tsx             (modificar) Hint con enlace opcional «Más en Ayuda»
  features/help/helpEntries.ts        Texto del glosario y de las guías
  features/help/HelpPage.tsx          Pantalla Ayuda: buscador, guías, glosario y enlaces directos
  features/routines/TemplateList.tsx  Lista de plantillas con «Usar esta plantilla» (Rutinas y bienvenida)
  features/routines/TemplatesPage.tsx Pantalla «Plantillas» (/routines/templates)
  features/routines/RoutinesPage.tsx  (modificar) estado vacío con «Crear desde plantilla»; botón al final de la lista
  features/onboarding/WelcomePage.tsx Bienvenida de 3 pasos (/welcome)
  features/onboarding/FirstRunGate.tsx Lleva de / a /welcome si la app no se ha usado nunca
  features/workout/StartPage.tsx      (modificar) inicio sin rutinas: «Elegir una plantilla»
  features/workout/ActiveWorkoutPage.tsx (modificar) consejo «Un toque por serie»
  features/workout/SummaryPage.tsx    (modificar) consejo «Qué son los récords»
  features/more/MorePage.tsx          (modificar) enlace a Ayuda
  features/more/SettingsPage.tsx      (modificar) sección «Primeros pasos» (y su test de error, por updateSettings)
  features/progress/CalendarView.tsx  (modificar) «Más en Ayuda» en la racha
  features/progress/VolumeView.tsx    (modificar) «Más en Ayuda» en el volumen
  app/BottomNav.tsx                   (modificar) exporta TABS
  app/App.tsx                         (modificar) rutas /welcome, /routines/templates, /more/help; FirstRunGate; sin pestañas en /welcome
  app/styles/components.css           (modificar) .tip*
  app/styles/screens.css              (modificar) secciones «Fase 4: …» (plantillas, ayuda, bienvenida)
e2e/smoke.spec.ts                     (modificar) pulsa «Saltar» al empezar
e2e/body.spec.ts                      (modificar, de la fase 3) pulsa «Saltar» al empezar
e2e/onboarding.spec.ts                Bienvenida → plantilla → primer entreno → ayuda
```

Los tests viven junto al archivo que prueban.

---

### Task 1: Ajustes — bienvenida vista y consejos cerrados

**Files:**
- Modify: `src/db/types.ts` (interfaz `Settings` y tipo nuevo `TipId`), `src/db/settings.ts` (`updateSettings` sin carreras)
- Create: `src/db/onboarding.ts`
- Test: `src/db/onboarding.test.ts` (nuevo), `src/features/more/SettingsPage.test.tsx` (ajustar el test de error)

**Interfaces:**
- Consumes: `getSettings()`, `updateSettings(patch)` de `src/db/settings.ts`; `db` de `src/db/db.ts`; `exportBackup`, `importBackup` de `src/db/backup.ts` y `validateBackup` de `src/domain/backup.ts` (solo en el test, sin modificarlos).
- Produces:
  - `type TipId = 'workout' | 'summary'` en `src/db/types.ts`; `Settings` gana `onboardingDone?: boolean` y `tipsDismissed?: TipId[]`.
  - `updateSettings(patch)` (misma firma) escribe con `db.settings.update('settings', patch)` en una transacción y crea el registro con los valores por defecto si no existe.
  - `src/db/onboarding.ts`: `shouldShowWelcome(): Promise<boolean>` (falso si hay entrenos, rutinas, registros corporales, fotos o ejercicios propios, o si ya se vio), `completeWelcome(): Promise<void>`, `dismissTip(id: TipId): Promise<void>` (idempotente, en transacción), `resetTips(): Promise<void>` (deja `[]`), `useShouldShowWelcome(): boolean | undefined` (`undefined` mientras carga) y `useTipVisible(id: TipId): boolean` (`false` mientras carga).

Antes de empezar, comprobar que no hace falta migración: en `src/db/db.ts` la tabla `settings` solo indexa `id` (`settings: 'id'`), y los campos nuevos no son índices. No se toca `db.ts`.

- [ ] **Step 1: Escribir el test que falla**

`src/db/onboarding.test.ts`:

```ts
import { exportBackup, importBackup } from './backup';
import { db } from './db';
import { completeWelcome, dismissTip, resetTips, shouldShowWelcome } from './onboarding';
import { getSettings, updateSettings } from './settings';
import { startWorkout } from './workouts';
import { validateBackup } from '../domain/backup';
import { resetAndSeed, resetDb } from '../test/db';
import { createRoutineWith } from '../test/factories';

beforeEach(resetAndSeed);

test('la bienvenida sale solo si la app no se ha usado nunca', async () => {
  expect(await shouldShowWelcome()).toBe(true);
  await completeWelcome();
  expect(await shouldShowWelcome()).toBe(false);
});

test('una rutina o un entreno (aunque esté en curso) cuentan como uso', async () => {
  await createRoutineWith('Pierna', []);
  expect(await shouldShowWelcome()).toBe(false);
  await db.routines.clear();
  await startWorkout();
  expect(await shouldShowWelcome()).toBe(false);
});

test('también cuentan como uso un registro corporal, una foto o un ejercicio propio', async () => {
  await db.bodyLogs.add({ id: 'b1', date: new Date(2026, 11, 1).getTime(), weightKg: 80 });
  expect(await shouldShowWelcome()).toBe(false);
  await db.bodyLogs.clear();
  await db.photos.add({ id: 'f1', date: new Date(2026, 11, 1).getTime(), pose: 'frente', blob: new Blob(['x'], { type: 'image/jpeg' }) });
  expect(await shouldShowWelcome()).toBe(false);
  await db.photos.clear();
  await db.exercises.add({ id: 'mio', name: 'Mi ejercicio', primaryMuscle: 'pecho', secondaryMuscles: [], equipment: 'otro', isCustom: true, archived: false });
  expect(await shouldShowWelcome()).toBe(false);
  await db.exercises.delete('mio');
  expect(await shouldShowWelcome()).toBe(true);
});

test('cerrar un consejo se guarda una sola vez y se puede restablecer', async () => {
  expect((await getSettings()).tipsDismissed).toBeUndefined();
  await dismissTip('workout');
  await dismissTip('workout');
  await dismissTip('summary');
  expect((await getSettings()).tipsDismissed).toEqual(['workout', 'summary']);
  await resetTips();
  expect((await getSettings()).tipsDismissed).toEqual([]);
  expect((await getSettings()).unit).toBe('kg'); // el resto de ajustes no se toca
});

test('los cambios de ajustes a la vez no se pisan', async () => {
  await Promise.all([updateSettings({ unit: 'lb' }), completeWelcome(), dismissTip('workout'), dismissTip('summary')]);
  expect(await getSettings()).toMatchObject({ unit: 'lb', onboardingDone: true });
  expect([...((await getSettings()).tipsDismissed ?? [])].sort()).toEqual(['summary', 'workout']);
});

test('sin registro de ajustes, guardar uno crea el resto con los valores por defecto', async () => {
  await resetDb();
  await completeWelcome();
  expect(await db.settings.get('settings')).toMatchObject({ unit: 'kg', defaultRestSec: 90, barKg: 20, onboardingDone: true });
});

test('la copia de seguridad conserva la bienvenida y los consejos cerrados', async () => {
  await completeWelcome();
  await dismissTip('summary');
  const exported = JSON.parse(JSON.stringify(await exportBackup(false)));
  const result = validateBackup(exported);
  if (!result.ok) throw new Error(result.error);
  await resetAndSeed();
  expect(await shouldShowWelcome()).toBe(true);
  await importBackup(result.backup);
  expect(await getSettings()).toMatchObject({ onboardingDone: true, tipsDismissed: ['summary'] });
});

test('una copia anterior a esta fase (sin estos campos) se acepta; con datos, la bienvenida no vuelve', async () => {
  await createRoutineWith('Pierna', []);
  const exported = JSON.parse(JSON.stringify(await exportBackup(false)));
  delete exported.data.settings[0].onboardingDone;
  delete exported.data.settings[0].tipsDismissed;
  const result = validateBackup(exported);
  if (!result.ok) throw new Error(result.error);
  await completeWelcome();
  await dismissTip('workout');
  await importBackup(result.backup);
  const settings = await getSettings();
  expect(settings.onboardingDone).toBeUndefined(); // la copia reemplaza los ajustes
  expect(settings.tipsDismissed).toBeUndefined(); // así que los consejos vuelven a salir una vez
  expect(await shouldShowWelcome()).toBe(false); // pero la bienvenida no: hay una rutina
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/db/onboarding.test.ts`
Expected: FAIL (`Failed to resolve import "./onboarding"`).

- [ ] **Step 3: Implementar**

En `src/db/types.ts`, al final de la interfaz `Settings`, sustituir:

```ts
  vibration: boolean;
  lastBackupAt?: number;
}
```

por:

```ts
  vibration: boolean;
  lastBackupAt?: number;
  /** Se pone a `true` al saltar o terminar la bienvenida. */
  onboardingDone?: boolean;
  /** Consejos de primera vez que ya se han cerrado. */
  tipsDismissed?: TipId[];
}

/** Consejos de primera vez: entreno en curso y resumen del entreno. */
export type TipId = 'workout' | 'summary';
```

En `src/db/settings.ts`, sustituir `updateSettings` (leía el registro y lo guardaba entero; dos escrituras seguidas podían pisarse):

```ts
export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<void> {
  const current = await getSettings();
  await db.settings.put({ ...current, ...patch, id: 'settings' });
}
```

por:

```ts
/**
 * Cambia solo los campos de `patch`, sin leer-modificar-escribir: dos cambios seguidos (la unidad y la bienvenida vista,
 * por ejemplo) nunca se pisan. Si el registro aún no existe, lo crea con los valores por defecto.
 */
export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    if ((await db.settings.update('settings', patch)) === 0) await db.settings.put({ ...withDefaults(), ...patch, id: 'settings' });
  });
}
```

`src/db/onboarding.ts`:

```ts
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { getSettings, updateSettings } from './settings';
import type { TipId } from './types';

/**
 * La bienvenida sale sola solo si la app no se ha usado nunca: sin entrenos (tampoco uno en curso), sin rutinas,
 * sin registros corporales ni fotos, sin ejercicios propios y sin haberla saltado o terminado antes.
 */
export async function shouldShowWelcome(): Promise<boolean> {
  if ((await getSettings()).onboardingDone) return false;
  const counts = await Promise.all([db.workouts.count(), db.routines.count(), db.bodyLogs.count(), db.photos.count()]);
  if (counts.some((n) => n > 0)) return false;
  return (await db.exercises.filter((e) => e.isCustom).count()) === 0;
}

export async function completeWelcome(): Promise<void> {
  await updateSettings({ onboardingDone: true });
}

export async function dismissTip(id: TipId): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const dismissed = (await getSettings()).tipsDismissed ?? [];
    if (!dismissed.includes(id)) await updateSettings({ tipsDismissed: [...dismissed, id] });
  });
}

export async function resetTips(): Promise<void> {
  await updateSettings({ tipsDismissed: [] });
}

/** `undefined` mientras carga: así nada parpadea antes de saber la respuesta. */
export function useShouldShowWelcome(): boolean | undefined {
  return useLiveQuery(() => shouldShowWelcome(), []);
}

/** `false` mientras carga, para que un consejo ya cerrado no aparezca ni un instante. */
export function useTipVisible(id: TipId): boolean {
  return useLiveQuery(async () => !((await getSettings()).tipsDismissed ?? []).includes(id), [id]) ?? false;
}
```

El test de error de Ajustes fingía un fallo de `db.settings.put`, que `updateSettings` ya no usa cuando el registro existe. Se finge el de la transacción, que cubre los dos caminos:

En `src/features/more/SettingsPage.test.tsx` («muestra un error si no se puede guardar un ajuste»), sustituir:

```tsx
  vi.spyOn(db.settings, 'put').mockRejectedValue(new Error('Sin espacio'));
```

por:

```tsx
  vi.spyOn(db, 'transaction').mockRejectedValue(new Error('Sin espacio')); // updateSettings escribe en una transacción
```

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npm test && npm run typecheck`
Expected: PASS en toda la suite (8 tests nuevos en `src/db/onboarding.test.ts`; `src/db/backup.test.ts` sigue pasando sin cambios) y sin errores de tipos.

- [ ] **Step 5: Commit**

```bash
git add src/db/types.ts src/db/settings.ts src/db/onboarding.ts src/db/onboarding.test.ts src/features/more/SettingsPage.test.tsx
git commit -m "feat: ajustes para la bienvenida vista y los consejos cerrados, sin escrituras que se pisen"
```

---

### Task 2: Plantillas de rutina — datos y `addTemplate`

**Files:**
- Create: `src/domain/templates.ts`, `src/db/templates.ts`
- Test: `src/domain/templates.test.ts`, `src/db/templates.test.ts`

**Interfaces:**
- Consumes: `RoutineExercise`, `Routine` (tipos de `src/db/types.ts`); `newId()` de `src/db/id.ts`; `validateRoutine` de `src/db/routines.ts`; `SEED_EXERCISES` de `src/db/exercises-seed.ts` (en el test).
- Produces:
  - `src/domain/templates.ts`: `type TemplateExercise` (los campos `exerciseId`, `sets`, `repMin`, `repMax`, `restSec`, `incrementKg` de `RoutineExercise`), `interface TemplateRoutine { name; exercises }`, `interface RoutineTemplate { id: 'full-body-3' | 'torso-pierna-4' | 'push-pull-legs'; name; description; recommended?: boolean; routines }`, `LOWER_BODY_BARBELL_IDS`, `templateIncrementKg(exerciseId): number` (5 o 2,5) y `ROUTINE_TEMPLATES: RoutineTemplate[]` (en este orden: Full body 3 días —la única con `recommended: true`—, Torso / Pierna (4 días), Push / Pull / Legs).
  - `src/db/templates.ts`: `addTemplate(templateId: RoutineTemplate['id']): Promise<string[]>` — ids de las rutinas creadas, en orden. Lanza `'Faltan ejercicios de la plantilla en la biblioteca'` sin crear nada si falta alguno.

Los ids de ejercicio salen de `src/db/exercises-seed.ts` (léelo: son los de la columna `id`, por ejemplo `press-banca`, `prensa`, `jalon-pecho`, `peso-muerto-rumano`).

- [ ] **Step 1: Escribir los tests que fallan**

`src/domain/templates.test.ts` (forma de los datos, sin importar nada de `src/db`):

```ts
import { LOWER_BODY_BARBELL_IDS, ROUTINE_TEMPLATES, templateIncrementKg } from './templates';

test('hay tres plantillas con id único, nombre y descripción de una línea', () => {
  expect(ROUTINE_TEMPLATES.map((t) => t.name)).toEqual(['Full body 3 días', 'Torso / Pierna (4 días)', 'Push / Pull / Legs']);
  expect(new Set(ROUTINE_TEMPLATES.map((t) => t.id)).size).toBe(3);
  for (const t of ROUTINE_TEMPLATES) {
    expect(t.description.length).toBeGreaterThan(20);
    expect(t.description.length).toBeLessThanOrEqual(90);
    expect(t.description).not.toContain('\n');
  }
  expect(ROUTINE_TEMPLATES.map((t) => t.routines.length)).toEqual([2, 4, 3]);
});

test('ningún ejercicio se repite dentro de una rutina y cada rutina tiene de 5 a 6', () => {
  for (const r of ROUTINE_TEMPLATES.flatMap((t) => t.routines)) {
    const ids = r.exercises.map((e) => e.exerciseId);
    expect(new Set(ids).size, r.name).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(5);
    expect(ids.length).toBeLessThanOrEqual(6);
  }
});

test('valores sensatos: 3 o 4 series, rangos de 5 a 15 reps, descansos de 1 a 3 min e incremento según la regla', () => {
  for (const e of ROUTINE_TEMPLATES.flatMap((t) => t.routines.flatMap((r) => r.exercises))) {
    expect([3, 4]).toContain(e.sets);
    expect(e.repMin).toBeGreaterThanOrEqual(5);
    expect(e.repMax).toBeLessThanOrEqual(15);
    expect(e.repMax).toBeGreaterThan(e.repMin);
    expect(e.restSec).toBeGreaterThanOrEqual(60);
    expect(e.restSec).toBeLessThanOrEqual(180);
    expect(e.incrementKg).toBe(templateIncrementKg(e.exerciseId));
  }
});

test('una sola regla de incremento: 5 kg en pierna con barra, 2,5 kg en lo demás', () => {
  expect(templateIncrementKg('sentadilla')).toBe(5);
  expect(templateIncrementKg('peso-muerto-rumano')).toBe(5);
  expect(templateIncrementKg('prensa')).toBe(2.5);
  expect(templateIncrementKg('gemelos-pie')).toBe(2.5);
  expect(templateIncrementKg('press-banca')).toBe(2.5);
  expect(LOWER_BODY_BARBELL_IDS).toEqual(['sentadilla', 'peso-muerto', 'peso-muerto-rumano', 'hip-thrust']);
});

test('solo Full body se recomienda a quien empieza', () => {
  expect(ROUTINE_TEMPLATES.filter((t) => t.recommended).map((t) => t.id)).toEqual(['full-body-3']);
});
```

`src/db/templates.test.ts` (ids reales de la biblioteca y escritura):

```ts
import { db } from './db';
import { SEED_EXERCISES } from './exercises-seed';
import { saveRoutine, validateRoutine } from './routines';
import { addTemplate } from './templates';
import { startWorkout } from './workouts';
import { ROUTINE_TEMPLATES } from '../domain/templates';
import { resetAndSeed } from '../test/db';
import { createRoutineWith } from '../test/factories';

beforeEach(resetAndSeed);

test('las plantillas solo usan ejercicios precargados y son rutinas válidas', () => {
  const seedIds = new Set(SEED_EXERCISES.map((e) => e.id));
  for (const t of ROUTINE_TEMPLATES) {
    for (const r of t.routines) {
      for (const e of r.exercises) expect(seedIds, `${t.id} / ${r.name}: ${e.exerciseId}`).toContain(e.exerciseId);
      expect(validateRoutine(r)).toBeNull();
    }
  }
});

test('la regla de 5 kg coincide con la biblioteca: son justo los ejercicios de pierna con barra de las plantillas', () => {
  const seed = new Map(SEED_EXERCISES.map((e) => [e.id, e]));
  const legs = new Set(['cuadriceps', 'isquios', 'gluteos', 'lumbares']);
  for (const e of ROUTINE_TEMPLATES.flatMap((t) => t.routines.flatMap((r) => r.exercises))) {
    const exercise = seed.get(e.exerciseId)!;
    const lowerBodyBarbell = exercise.equipment === 'barra' && legs.has(exercise.primaryMuscle);
    expect(e.incrementKg, e.exerciseId).toBe(lowerBodyBarbell ? 5 : 2.5);
  }
});

test('addTemplate crea las rutinas al final de la lista, en su orden', async () => {
  await createRoutineWith('Mía', []);
  const ids = await addTemplate('push-pull-legs');
  const all = await db.routines.orderBy('order').toArray();
  expect(all.map((r) => r.name)).toEqual(['Mía', 'Empuje', 'Tirón', 'Pierna']);
  expect(all.map((r) => r.order)).toEqual([0, 1, 2, 3]);
  expect(all.slice(1).map((r) => r.id)).toEqual(ids);
  expect(all[1].exercises[0]).toEqual({ exerciseId: 'press-banca', sets: 4, repMin: 6, repMax: 8, restSec: 150, incrementKg: 2.5 });
});

test('las rutinas creadas son normales: se editan y se entrenan', async () => {
  const [first] = await addTemplate('full-body-3');
  const routine = (await db.routines.get(first))!;
  await saveRoutine({ ...routine, name: 'Mi full body', exercises: routine.exercises.slice(0, 2) });
  expect(await db.routines.get(first)).toMatchObject({ name: 'Mi full body', exercises: routine.exercises.slice(0, 2) });
  const workoutId = await startWorkout(first);
  expect((await db.workouts.get(workoutId))?.name).toBe('Mi full body');
  expect(await db.sets.where('workoutId').equals(workoutId).count()).toBe(6); // 3 + 3 series
});

test('añadir la misma plantilla dos veces crea copias independientes', async () => {
  const a = await addTemplate('full-body-3');
  const b = await addTemplate('full-body-3');
  expect(new Set([...a, ...b]).size).toBe(4);
  expect((await db.routines.orderBy('order').toArray()).map((r) => r.name)).toEqual(['Full body A', 'Full body B', 'Full body A', 'Full body B']);
});

test('si falta un ejercicio en la biblioteca no crea nada', async () => {
  await db.exercises.delete('prensa');
  await expect(addTemplate('full-body-3')).rejects.toThrow('Faltan ejercicios de la plantilla en la biblioteca');
  expect(await db.routines.count()).toBe(0);
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/domain/templates.test.ts src/db/templates.test.ts`
Expected: FAIL (`Failed to resolve import "./templates"` y `"../domain/templates"`).

- [ ] **Step 3: Implementar**

`src/domain/templates.ts`:

```ts
import type { RoutineExercise } from '../db/types';

export type TemplateExercise = Pick<RoutineExercise, 'exerciseId' | 'sets' | 'repMin' | 'repMax' | 'restSec' | 'incrementKg'>;

export interface TemplateRoutine {
  name: string;
  exercises: TemplateExercise[];
}

export interface RoutineTemplate {
  id: 'full-body-3' | 'torso-pierna-4' | 'push-pull-legs';
  name: string;
  /** Una línea: para quién es y cuántos días por semana. */
  description: string;
  /** La que se propone a quien empieza: se destaca como primera opción. */
  recommended?: boolean;
  routines: TemplateRoutine[];
}

/** Ejercicios de pierna con barra: los únicos que suben de 5 en 5 kg. */
export const LOWER_BODY_BARBELL_IDS: readonly string[] = ['sentadilla', 'peso-muerto', 'peso-muerto-rumano', 'hip-thrust'];

/** Regla única del incremento: 5 kg en los ejercicios de pierna con barra y 2,5 kg en todos los demás. */
export const templateIncrementKg = (exerciseId: string): number => (LOWER_BODY_BARBELL_IDS.includes(exerciseId) ? 5 : 2.5);

// ex(id, series, repMin, repMax, descanso en s); el incremento sale de la regla
const ex = (exerciseId: string, sets: number, repMin: number, repMax: number, restSec: number): TemplateExercise => ({
  exerciseId,
  sets,
  repMin,
  repMax,
  restSec,
  incrementKg: templateIncrementKg(exerciseId),
});

/** Plantillas de inicio. Solo usan ejercicios de la biblioteca precargada (ids de `src/db/exercises-seed.ts`). */
export const ROUTINE_TEMPLATES: RoutineTemplate[] = [
  {
    id: 'full-body-3',
    name: 'Full body 3 días',
    description: 'Para empezar: 3 días por semana, todo el cuerpo cada día, alternando A y B.',
    recommended: true,
    routines: [
      {
        name: 'Full body A',
        exercises: [
          ex('prensa', 3, 10, 12, 120),
          ex('press-banca', 3, 8, 10, 120),
          ex('remo-polea-baja', 3, 10, 12, 90),
          ex('press-hombro-mancuernas', 3, 10, 12, 90),
          ex('curl-femoral-tumbado', 3, 10, 12, 90),
          ex('crunch-polea', 3, 12, 15, 60),
        ],
      },
      {
        name: 'Full body B',
        exercises: [
          ex('sentadilla-goblet', 3, 10, 12, 90),
          ex('jalon-pecho', 3, 10, 12, 90),
          ex('press-inclinado-mancuernas', 3, 10, 12, 90),
          ex('peso-muerto-rumano', 3, 8, 10, 120),
          ex('elevaciones-laterales', 3, 12, 15, 60),
          ex('extension-cuerda', 3, 12, 15, 60),
        ],
      },
    ],
  },
  {
    id: 'torso-pierna-4',
    name: 'Torso / Pierna (4 días)',
    description: 'Si ya entrenas con constancia: 4 días por semana, torso y pierna por turnos.',
    routines: [
      {
        name: 'Torso A',
        exercises: [
          ex('press-banca', 4, 6, 8, 150),
          ex('remo-barra', 4, 6, 8, 150),
          ex('press-hombro-mancuernas', 3, 8, 10, 90),
          ex('jalon-pecho', 3, 8, 12, 90),
          ex('curl-mancuernas', 3, 10, 12, 60),
          ex('extension-cuerda', 3, 10, 12, 60),
        ],
      },
      {
        name: 'Pierna A',
        exercises: [
          ex('sentadilla', 4, 6, 8, 180),
          ex('peso-muerto-rumano', 3, 8, 10, 120),
          ex('prensa', 3, 10, 12, 120),
          ex('curl-femoral-sentado', 3, 10, 12, 90),
          ex('gemelos-pie', 4, 10, 15, 60),
          ex('crunch-polea', 3, 12, 15, 60),
        ],
      },
      {
        name: 'Torso B',
        exercises: [
          ex('press-inclinado-mancuernas', 4, 8, 10, 120),
          ex('remo-polea-baja', 4, 8, 10, 120),
          ex('press-militar', 3, 6, 8, 150),
          ex('jalon-estrecho', 3, 10, 12, 90),
          ex('elevaciones-laterales', 3, 12, 15, 60),
          ex('curl-martillo', 3, 10, 12, 60),
        ],
      },
      {
        name: 'Pierna B',
        exercises: [
          ex('peso-muerto', 3, 5, 8, 180),
          ex('sentadilla-bulgara', 3, 8, 10, 90),
          ex('hip-thrust', 3, 8, 12, 120),
          ex('extension-cuadriceps', 3, 10, 15, 60),
          ex('gemelos-sentado', 3, 12, 15, 60),
          ex('crunch-maquina', 3, 12, 15, 60),
        ],
      },
    ],
  },
  {
    id: 'push-pull-legs',
    name: 'Push / Pull / Legs',
    description: 'Empuje, tirón y pierna: 3 días por semana, o 6 si repites la vuelta.',
    routines: [
      {
        name: 'Empuje',
        exercises: [
          ex('press-banca', 4, 6, 8, 150),
          ex('press-hombro-mancuernas', 3, 8, 10, 120),
          ex('press-inclinado-mancuernas', 3, 8, 12, 90),
          ex('elevaciones-laterales', 3, 12, 15, 60),
          ex('extension-cuerda', 3, 10, 12, 60),
        ],
      },
      {
        name: 'Tirón',
        exercises: [
          ex('jalon-pecho', 4, 8, 10, 120),
          ex('remo-barra', 3, 6, 8, 150),
          ex('remo-polea-baja', 3, 10, 12, 90),
          ex('face-pull', 3, 12, 15, 60),
          ex('curl-barra-z', 3, 8, 12, 60),
        ],
      },
      {
        name: 'Pierna',
        exercises: [
          ex('sentadilla', 4, 6, 8, 180),
          ex('peso-muerto-rumano', 3, 8, 10, 120),
          ex('prensa', 3, 10, 12, 120),
          ex('curl-femoral-tumbado', 3, 10, 12, 90),
          ex('gemelos-pie', 4, 10, 15, 60),
        ],
      },
    ],
  },
];
```

`src/db/templates.ts`:

```ts
import { db } from './db';
import { newId } from './id';
import { validateRoutine } from './routines';
import type { Routine } from './types';
import { ROUTINE_TEMPLATES, type RoutineTemplate } from '../domain/templates';

/**
 * Crea las rutinas de una plantilla al final de la lista (en su orden) y devuelve sus ids.
 * Son rutinas normales: se editan, se reordenan y se borran como cualquier otra.
 */
export async function addTemplate(templateId: RoutineTemplate['id']): Promise<string[]> {
  const template = ROUTINE_TEMPLATES.find((t) => t.id === templateId);
  if (!template) throw new Error('Plantilla no encontrada');
  return db.transaction('rw', db.routines, db.exercises, async () => {
    const ids = template.routines.flatMap((r) => r.exercises.map((e) => e.exerciseId));
    const found = await db.exercises.bulkGet(ids);
    if (found.some((e) => !e)) throw new Error('Faltan ejercicios de la plantilla en la biblioteca');
    const last = await db.routines.orderBy('order').last();
    const firstOrder = (last?.order ?? -1) + 1;
    const now = Date.now();
    const routines: Routine[] = template.routines.map((r, i) => ({
      id: newId(),
      name: r.name,
      order: firstOrder + i,
      createdAt: now,
      updatedAt: now,
      exercises: r.exercises.map((e) => ({ ...e })),
    }));
    for (const r of routines) {
      const error = validateRoutine(r);
      if (error) throw new Error(error);
    }
    await db.routines.bulkAdd(routines);
    return routines.map((r) => r.id);
  });
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run src/domain/templates.test.ts src/db/templates.test.ts && npm run typecheck`
Expected: PASS (11 tests) y sin errores de tipos.

- [ ] **Step 5: Commit**

```bash
git add src/domain/templates.ts src/domain/templates.test.ts src/db/templates.ts src/db/templates.test.ts
git commit -m "feat: plantillas de rutina de inicio (full body, torso/pierna y push/pull/legs)"
```

---

### Task 3: Ayuda — glosario, guías y buscador

**Files:**
- Create: `src/domain/help.ts`, `src/features/help/helpEntries.ts`
- Test: `src/domain/help.test.ts`, `src/features/help/helpEntries.test.ts`

**Interfaces:**
- Consumes: `normalizeText(s)` de `src/domain/format.ts` (quita tildes y pasa a minúsculas).
- Produces:
  - `src/domain/help.ts`: `interface HelpEntry { id: string; kind: 'term' | 'howto'; title: string; body: string[]; steps?: string[]; keywords?: string }` y `searchHelp(entries: HelpEntry[], query: string): HelpEntry[]`.
  - `src/features/help/helpEntries.ts`: `HELP_ENTRIES: HelpEntry[]` con los ids `empezar-entreno`, `sugerencia-peso`, `copia-seguridad`, `instalar-iphone`, `instalar-android` (`howto`) y `rpe`, `1rm`, `serie-trabajo`, `superserie`, `dropset`, `al-fallo`, `volumen`, `rango-reps`, `descanso`, `progresion`, `racha`, `deload` (`term`). La tarea 6 los pinta en `/more/help` y los `Hint` enlazan a `/more/help#<id>`.

El texto describe **lo que hace esta app**, con sus etiquetas reales: «Completar serie» es la casilla de la derecha, el tipo de serie se cambia tocando su número (C, D, F), la sugerencia se lee «↑ Prueba 62,5 kg × 8» o «= Mantén 60 kg, busca 10 reps» (`src/features/workout/ExerciseCard.tsx`), el menú del ejercicio dice «Superserie con el siguiente», la copia se exporta con «Exportar todo (con fotos)» / «Exportar sin fotos» y se restaura con «Elegir archivo…» (`src/features/more/BackupPage.tsx`).

- [ ] **Step 1: Escribir los tests que fallan**

`src/domain/help.test.ts`:

```ts
import { searchHelp, type HelpEntry } from './help';

const entries: HelpEntry[] = [
  { id: 'volumen', kind: 'term', title: 'Volumen', body: ['Peso por repeticiones de las series de trabajo.'] },
  { id: 'rpe', kind: 'term', title: 'RPE', body: ['Cuánto te ha costado una serie.'], keywords: 'esfuerzo percibido' },
  { id: 'serie-trabajo', kind: 'term', title: 'Serie de trabajo y calentamiento', body: ['Las series ligeras no cuentan.'] },
  { id: 'empezar', kind: 'howto', title: 'Cómo empezar un entreno', body: [], steps: ['Toca «Empezar».'] },
];
const ids = (list: HelpEntry[]) => list.map((e) => e.id);

test('sin búsqueda devuelve todas en su orden', () => {
  expect(ids(searchHelp(entries, ''))).toEqual(['volumen', 'rpe', 'serie-trabajo', 'empezar']);
  expect(ids(searchHelp(entries, '   '))).toEqual(['volumen', 'rpe', 'serie-trabajo', 'empezar']);
});

test('ignora mayúsculas y tildes y busca en texto, pasos y sinónimos', () => {
  expect(ids(searchHelp(entries, 'ESFUERZO'))).toEqual(['rpe']);
  expect(ids(searchHelp(entries, 'como empezar'))).toEqual(['empezar']);
  expect(ids(searchHelp(entries, 'toca'))).toEqual(['empezar']);
  expect(ids(searchHelp(entries, 'calentamiento'))).toEqual(['serie-trabajo']);
  expect(searchHelp(entries, 'zzz')).toEqual([]);
});

test('todas las palabras tienen que aparecer y las coincidencias en el título van primero', () => {
  expect(ids(searchHelp(entries, 'serie trabajo'))).toEqual(['serie-trabajo', 'volumen']);
  expect(ids(searchHelp(entries, 'serie costado'))).toEqual(['rpe']);
});
```

`src/features/help/helpEntries.test.ts`:

```ts
import { HELP_ENTRIES } from './helpEntries';

test('cada entrada tiene un id único que sirve de ancla y texto', () => {
  const ids = HELP_ENTRIES.map((e) => e.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const e of HELP_ENTRIES) {
    expect(e.id).toMatch(/^[a-z0-9-]+$/);
    expect(e.body.length + (e.steps?.length ?? 0)).toBeGreaterThan(0);
  }
});

test('están los términos y las guías que promete la fase', () => {
  const ids = HELP_ENTRIES.map((e) => e.id);
  for (const id of [
    'rpe', '1rm', 'serie-trabajo', 'superserie', 'dropset', 'al-fallo', 'volumen', 'rango-reps', 'descanso', 'progresion', 'racha', 'deload',
    'empezar-entreno', 'sugerencia-peso', 'copia-seguridad', 'instalar-iphone', 'instalar-android',
  ]) {
    expect(ids).toContain(id);
  }
  expect(HELP_ENTRIES.filter((e) => e.kind === 'howto').every((e) => e.steps || e.body.length > 1)).toBe(true);
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/domain/help.test.ts src/features/help`
Expected: FAIL (`Failed to resolve import "./help"` y `"./helpEntries"`).

- [ ] **Step 3: Implementar**

`src/domain/help.ts`:

```ts
import { normalizeText } from './format';

export interface HelpEntry {
  /** Ancla del enlace directo: `/more/help#<id>`. Letras minúsculas, números y guiones. */
  id: string;
  kind: 'term' | 'howto';
  title: string;
  /** Párrafos cortos en español llano. */
  body: string[];
  /** Pasos numerados (solo en las entradas «Cómo…»). */
  steps?: string[];
  /** Sinónimos para el buscador; no se muestran. */
  keywords?: string;
}

/**
 * Busca sin distinguir mayúsculas ni tildes. Cada palabra tiene que aparecer en el título, el texto, los pasos o los sinónimos.
 * Primero van las entradas cuyo título contiene todas las palabras; dentro de cada grupo se conserva el orden original.
 */
export function searchHelp(entries: HelpEntry[], query: string): HelpEntry[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return entries;
  const hits = entries.filter((e) => {
    const text = normalizeText([e.title, e.keywords ?? '', ...e.body, ...(e.steps ?? [])].join(' '));
    return words.every((w) => text.includes(w));
  });
  const inTitle = (e: HelpEntry) => words.every((w) => normalizeText(e.title).includes(w));
  return [...hits.filter(inTitle), ...hits.filter((e) => !inTitle(e))];
}
```

`src/features/help/helpEntries.ts`:

```ts
import type { HelpEntry } from '../../domain/help';

/** Glosario y guías de la pantalla Ayuda. El `id` es el ancla de los enlaces directos (`/more/help#rpe`). */
export const HELP_ENTRIES: HelpEntry[] = [
  // ---------- Cómo… ----------
  {
    id: 'empezar-entreno',
    kind: 'howto',
    title: 'Cómo empezar un entreno',
    body: ['Si cierras la app a mitad, no pierdes nada: al volver a Entrenar, toca «Continuar».'],
    steps: [
      'Ve a la pestaña Entrenar.',
      'Toca «Empezar» en la rutina que te propone. Si aún no tienes rutinas, crea una desde una plantilla en Rutinas, o toca «Entreno libre» y añade los ejercicios sobre la marcha.',
      'Haz la serie, escribe el peso y las repeticiones y toca la casilla de la derecha. El descanso arranca solo.',
      'Al acabar, toca «Terminar»: verás el resumen con la duración, el volumen y tus récords.',
    ],
    keywords: 'iniciar comenzar rutina serie marcar terminar',
  },
  {
    id: 'sugerencia-peso',
    kind: 'howto',
    title: 'Cómo se sugiere el peso',
    body: [
      'La app mira tus series de trabajo de la última vez que hiciste el ejercicio: las normales y las de al fallo. El calentamiento y los dropsets no cuentan.',
      'Si llegaste al máximo del rango de repeticiones en todas las series con tu peso más alto, te propone subir el incremento del ejercicio («↑ Prueba 62,5 kg × 8»). Con barra, lo redondea a un peso que puedas montar con tus discos.',
      'Si no, te propone mantener el peso y sumar alguna repetición («= Mantén 60 kg, busca 10 reps»). Toca la sugerencia para rellenar las series pendientes.',
      'La primera vez no hay sugerencia: elige un peso con el que te cueste llegar al mínimo de repeticiones.',
    ],
    keywords: 'progresion subir peso incremento recomendacion',
  },
  {
    id: 'copia-seguridad',
    kind: 'howto',
    title: 'Cómo hacer una copia de seguridad',
    body: ['Tus datos solo están en este móvil: si borras la app o los datos del navegador, se pierden. Haz una copia cada pocas semanas.'],
    steps: [
      'Ve a Más → Copia de seguridad.',
      'Toca «Exportar todo (con fotos)», o «Exportar sin fotos» si quieres un archivo más pequeño.',
      'Guarda el archivo .json fuera del móvil: en Google Drive, en iCloud o enviándotelo por correo.',
      'Para restaurarla (por ejemplo, en un móvil nuevo), en esa misma pantalla toca «Elegir archivo…» y confirma.',
    ],
    keywords: 'backup exportar importar restaurar movil nuevo',
  },
  {
    id: 'instalar-iphone',
    kind: 'howto',
    title: 'Cómo instalar la app en iPhone',
    body: ['Instalada se abre a pantalla completa, como cualquier app, y funciona sin conexión.'],
    steps: [
      'Abre el enlace de la app en Safari.',
      'Toca el botón Compartir (el cuadrado con una flecha hacia arriba).',
      'Elige «Añadir a pantalla de inicio» y toca «Añadir».',
      'Ábrela siempre desde el icono nuevo.',
    ],
    keywords: 'ios safari pantalla de inicio icono pwa',
  },
  {
    id: 'instalar-android',
    kind: 'howto',
    title: 'Cómo instalar la app en Android',
    body: ['Instalada se abre a pantalla completa, como cualquier app, y funciona sin conexión.'],
    steps: [
      'Abre el enlace de la app en Chrome.',
      'Toca el menú ⋮ (arriba a la derecha).',
      'Elige «Instalar app» o «Añadir a pantalla de inicio».',
      'Ábrela siempre desde el icono nuevo.',
    ],
    keywords: 'chrome pantalla de inicio icono pwa',
  },
  // ---------- Glosario ----------
  {
    id: 'rpe',
    kind: 'term',
    title: 'RPE',
    body: [
      'Del 6 al 10, cuánto te ha costado una serie. 10: no podías hacer ni una repetición más. 9: te quedaba una. 8: te quedaban dos.',
      'Es opcional. Sirve para saber si te queda margen para subir peso.',
    ],
    keywords: 'esfuerzo percibido dificultad intensidad',
  },
  {
    id: '1rm',
    kind: 'term',
    title: '1RM estimado',
    body: [
      'El peso máximo que podrías levantar una sola vez, calculado a partir de una serie con más repeticiones: peso × (1 + reps ÷ 30), la fórmula de Epley.',
      'No hace falta probarlo nunca. Sirve para comparar series con pesos y repeticiones distintos. Solo cuentan las series de trabajo de 1 a 12 repeticiones.',
    ],
    keywords: 'repeticion maxima fuerza epley rm',
  },
  {
    id: 'serie-trabajo',
    kind: 'term',
    title: 'Serie de trabajo y calentamiento',
    body: [
      'El calentamiento son series ligeras para preparar el cuerpo antes del peso de verdad. No cuentan para récords, volumen ni sugerencias.',
      'Las series de trabajo son todas las demás: normales, dropsets y al fallo. Para marcar una serie como calentamiento, toca su número durante el entreno hasta que salga «C».',
    ],
    keywords: 'calentar aproximacion warmup',
  },
  {
    id: 'superserie',
    kind: 'term',
    title: 'Superserie',
    body: [
      'Dos ejercicios seguidos, sin descanso entre ellos; descansas al terminar la ronda. Ahorra tiempo.',
      'Se crea en el editor de la rutina o, durante el entreno, desde el menú del ejercicio: «Superserie con el siguiente».',
    ],
    keywords: 'biserie juntar unir',
  },
  {
    id: 'dropset',
    kind: 'term',
    title: 'Dropset',
    body: ['Al acabar una serie, bajas el peso y sigues sin descansar. Para marcarla, toca el número de la serie hasta que salga «D».'],
    keywords: 'descendente bajar peso',
  },
  {
    id: 'al-fallo',
    kind: 'term',
    title: 'Al fallo',
    body: [
      'Una serie en la que haces repeticiones hasta que no puedes hacer ni una más con buena técnica (RPE 10). Úsalo con moderación, sobre todo al empezar.',
      'Para marcarla, toca el número de la serie hasta que salga «F».',
    ],
    keywords: 'fallo muscular maximo',
  },
  {
    id: 'volumen',
    kind: 'term',
    title: 'Volumen',
    body: [
      'Cuánto trabajo has hecho. En Inicio y en el resumen es la suma de peso × repeticiones de las series de trabajo: 3 series de 10 con 50 kg son 1500 kg.',
      'En Progreso → Volumen se cuentan las series de trabajo de cada grupo muscular por semana.',
    ],
    keywords: 'tonelaje carga total',
  },
  {
    id: 'rango-reps',
    kind: 'term',
    title: 'Rango de repeticiones',
    body: [
      'Las repeticiones que buscas en cada serie, por ejemplo 8–12. Empieza con un peso con el que llegues al mínimo.',
      'Cuando llegues al máximo en todas las series, toca subir el peso y volver al mínimo.',
    ],
    keywords: 'reps repeticiones objetivo',
  },
  {
    id: 'descanso',
    kind: 'term',
    title: 'Descanso',
    body: [
      'El tiempo entre series. Al completar una serie, el temporizador arranca solo con el descanso del ejercicio (o el de Ajustes) y avisa al terminar. Puedes sumar o restar 15 s, o saltarlo.',
      'Como guía: 2–3 minutos en los ejercicios grandes (sentadilla, press, peso muerto) y 60–90 s en los pequeños.',
    ],
    keywords: 'temporizador pausa tiempo',
  },
  {
    id: 'progresion',
    kind: 'term',
    title: 'Progresión',
    body: ['Ir subiendo poco a poco, más peso o más repeticiones, para seguir mejorando. La app te lo sugiere en cada ejercicio (mira «Cómo se sugiere el peso»).'],
    keywords: 'progresar mejorar sobrecarga incremento',
  },
  {
    id: 'racha',
    kind: 'term',
    title: 'Racha',
    body: ['Semanas seguidas, de lunes a domingo, con al menos un entreno terminado. La semana en curso no la rompe hasta que termina.'],
    keywords: 'semanas seguidas constancia',
  },
  {
    id: 'deload',
    kind: 'term',
    title: 'Descarga (deload)',
    body: [
      'Una semana más suave (por ejemplo, la mitad de series o un 10–20 % menos de peso) para recuperarte. Suele hacerse cada 6–8 semanas o cuando notas que estás estancado o muy cansado.',
      'No hace falta al empezar.',
    ],
    keywords: 'descanso semana suave recuperar',
  },
];
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run src/domain/help.test.ts src/features/help && npm run typecheck`
Expected: PASS (5 tests) y sin errores de tipos.

- [ ] **Step 5: Commit**

```bash
git add src/domain/help.ts src/domain/help.test.ts src/features/help/
git commit -m "feat: contenido de la ayuda (glosario y guías) con buscador sin tildes"
```

---

### Task 4: Componente `Tip` — consejo de primera vez

**Files:**
- Create: `src/components/Tip.tsx`
- Modify: `src/app/styles/components.css` (sección «Consejos de primera vez (fase 4)», antes de «Listas»)
- Test: `src/components/Tip.test.tsx`

**Interfaces:**
- Consumes: `dismissTip`, `useTipVisible` (tarea 1); `TipId`; `ErrorAlert`, `Icon`.
- Produces: `Tip({ id, title, children }: { id: TipId; title: string; children: ReactNode })`. Pinta `<aside aria-label="Consejo: <title>">` con el título, el texto y el botón **«Entendido»**; no pinta nada mientras carga ni si ya se cerró. La tarea 9 lo usa en el entreno y en el resumen.

- [ ] **Step 1: Escribir el test que falla**

`src/components/Tip.test.tsx`:

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tip } from './Tip';
import { db } from '../db/db';
import { dismissTip, resetTips } from '../db/onboarding';
import { getSettings } from '../db/settings';
import { resetAndSeed } from '../test/db';

beforeEach(resetAndSeed);

const renderTip = () =>
  render(
    <Tip id="workout" title="Cómo apuntar una serie">
      Toca la casilla al terminar.
    </Tip>,
  );

test('se muestra hasta que se pulsa «Entendido» y el cierre se guarda', async () => {
  const user = userEvent.setup();
  renderTip();
  const tip = await screen.findByRole('complementary', { name: 'Consejo: Cómo apuntar una serie' });
  expect(tip).toHaveTextContent('Toca la casilla al terminar.');
  await user.click(screen.getByRole('button', { name: 'Entendido' }));
  await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
  expect((await getSettings()).tipsDismissed).toEqual(['workout']);
});

test('un consejo ya cerrado no aparece, y vuelve tras restablecer los consejos', async () => {
  await dismissTip('workout');
  render(
    <>
      <Tip id="workout" title="Cómo apuntar una serie">
        Toca la casilla al terminar.
      </Tip>
      <Tip id="summary" title="Récords">
        Tus mejores marcas.
      </Tip>
    </>,
  );
  // Cuando el consejo no cerrado ya se ve, la consulta del otro también ha terminado
  expect(await screen.findByRole('complementary', { name: 'Consejo: Récords' })).toBeInTheDocument();
  expect(screen.queryByRole('complementary', { name: 'Consejo: Cómo apuntar una serie' })).not.toBeInTheDocument();
  await resetTips();
  expect(await screen.findByRole('complementary', { name: 'Consejo: Cómo apuntar una serie' })).toBeInTheDocument();
});

test('si no se puede guardar el cierre, lo dice', async () => {
  const user = userEvent.setup();
  renderTip();
  await screen.findByRole('complementary');
  vi.spyOn(db, 'transaction').mockRejectedValue(new Error('Sin espacio'));
  await user.click(screen.getByRole('button', { name: 'Entendido' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Sin espacio');
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/components/Tip.test.tsx`
Expected: FAIL (`Failed to resolve import "./Tip"`).

- [ ] **Step 3: Implementar**

`src/components/Tip.tsx`:

```tsx
import { useState, type ReactNode } from 'react';
import { ErrorAlert } from './Feedback';
import { Icon } from './Icon';
import { dismissTip, useTipVisible } from '../db/onboarding';
import type { TipId } from '../db/types';

/**
 * Consejo de primera vez: una tarjeta discreta dentro de la página (nunca un modal) que se cierra con «Entendido»
 * y no vuelve a salir. Se pueden volver a mostrar desde Ajustes.
 */
export function Tip({ id, title, children }: { id: TipId; title: string; children: ReactNode }) {
  const visible = useTipVisible(id);
  const [error, setError] = useState<string | null>(null);
  if (!visible) return null;
  return (
    <aside className="tip" aria-label={`Consejo: ${title}`}>
      <span className="tip-icon" aria-hidden="true">
        <Icon name="sparkle" size={18} />
      </span>
      <div className="tip-body">
        <p className="tip-title">{title}</p>
        <p className="tip-text">{children}</p>
        {error && <ErrorAlert>{error}</ErrorAlert>}
      </div>
      <button
        className="btn btn-sm btn-ghost tip-dismiss"
        onClick={() => {
          setError(null);
          dismissTip(id).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
        }}
      >
        Entendido
      </button>
    </aside>
  );
}
```

En `src/app/styles/components.css`, justo antes de la sección de listas, sustituir:

```css
/* ---------- Listas ---------- */
```

por:

```css
/* ---------- Consejos de primera vez (fase 4) ---------- */
/* Tarjeta discreta dentro de la página, nunca un modal: se lee y se cierra con «Entendido» */
.tip {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0 var(--sp-3);
  padding: var(--sp-3) var(--sp-3) var(--sp-1) var(--sp-4);
  margin: 0 0 var(--sp-4);
  border-radius: var(--r-md);
  background: var(--accent-wash);
  border: 1px solid var(--accent-soft);
  font-size: var(--fs-sm);
  line-height: 1.45;
  color: var(--text-2);
}
.tip-icon {
  color: var(--accent);
  margin-top: 1px;
}
.tip-body {
  min-width: 0;
}
.tip-title {
  margin: 0 0 2px;
  font-weight: 700;
  color: var(--text);
}
.tip-text {
  margin: 0;
}
.tip-body .alert {
  margin: var(--sp-2) 0 0;
}
.tip-dismiss {
  grid-column: 2;
  justify-self: end;
  min-height: var(--tap);
  color: var(--accent-text);
}

/* ---------- Listas ---------- */
```

«Entendido» es `btn-sm` por tamaño de letra, pero `.tip-dismiss` le devuelve los 44 px de alto.

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/components && npm run typecheck`
Expected: PASS (3 tests nuevos) y sin errores de tipos.

- [ ] **Step 5: Commit**

```bash
git add src/components/Tip.tsx src/components/Tip.test.tsx src/app/styles/components.css
git commit -m "feat: consejos de primera vez que se cierran y no vuelven"
```

---

### Task 5: Pantalla «Plantillas» y Rutinas que la proponen

**Files:**
- Create: `src/features/routines/TemplateList.tsx`, `src/features/routines/TemplatesPage.tsx`
- Modify: `src/features/routines/RoutinesPage.tsx`, `src/features/workout/StartPage.tsx`, `src/app/App.tsx`, `src/app/styles/screens.css`
- Test: `src/features/routines/TemplatesPage.test.tsx` (nuevo), `src/features/routines/RoutinesPage.test.tsx`, `src/features/workout/StartPage.test.tsx`, `src/app/App.test.tsx` (añadir)

**Interfaces:**
- Consumes: `ROUTINE_TEMPLATES`, `RoutineTemplate` y `addTemplate` (tarea 2); `useExerciseMap()` de `src/db/exercises.ts`; `BackButton`, `EmptyState`, `ErrorAlert`, `Icon`.
- Produces:
  - `TemplateList({ onAdded }: { onAdded: (template: RoutineTemplate, routineIds: string[]) => void })`: una tarjeta por plantilla con `h2` (nombre), la descripción, «N rutinas: A · B», los ejercicios plegados en «Ver ejercicios» («Prensa de piernas 3 × 10–12») y el botón «Usar esta plantilla» con nombre accesible `Usar la plantilla <nombre>`. La recomendada (`recommended`) lleva la etiqueta «Recomendada si empiezas», la clase `is-recommended` y el único botón `btn-primary`; las demás, `btn` normal. Desactiva los botones mientras guarda y muestra el error si falla. La tarea 7 lo reutiliza en la bienvenida.
  - `TemplatesPage` en la ruta `/routines/templates` (`h1` «Plantillas», `BackButton` a `/routines`). Tras añadir, va a `/routines` con `replace`.
  - Rutinas sin rutinas: estado vacío con «Crear desde plantilla» (enlace principal) y «Crear rutina vacía». Sin consejo aparte: el estado vacío ya lo dice. Con rutinas: «Crear desde plantilla» al final de la lista. El inicio sin rutinas enlaza a «Elegir una plantilla».
  - `renderApp(path)` en `src/app/App.test.tsx` (lo usan las tareas 6 y 7).

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/routines/TemplatesPage.test.tsx`:

```tsx
import { screen, waitFor, within } from '@testing-library/react';
import { TemplatesPage } from './TemplatesPage';
import { db } from '../../db/db';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderPage = () => renderAt('/routines/templates', { '/routines/templates': <TemplatesPage /> });

test('muestra las tres plantillas con su descripción y sus ejercicios', async () => {
  renderPage();
  expect(screen.getByRole('heading', { level: 1, name: 'Plantillas' })).toBeInTheDocument();
  for (const name of ['Full body 3 días', 'Torso / Pierna (4 días)', 'Push / Pull / Legs']) {
    expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
  }
  expect(screen.getByText(/3 días por semana, todo el cuerpo/)).toBeInTheDocument();
  expect(screen.getByText('2 rutinas: Full body A · Full body B')).toBeInTheDocument();
  const fullBody = screen.getByRole('heading', { level: 2, name: 'Full body 3 días' }).closest('li')!;
  expect(await within(fullBody).findByText('Prensa de piernas')).toBeInTheDocument();
  expect(within(fullBody).getAllByText('3 × 10–12').length).toBeGreaterThan(0);
});

test('Full body se destaca como la recomendada si empiezas', () => {
  renderPage();
  const cards = screen.getAllByRole('listitem').filter((li) => li.classList.contains('template-card'));
  expect(cards.map((li) => within(li).queryByText('Recomendada si empiezas') !== null)).toEqual([true, false, false]);
  expect(screen.getByRole('button', { name: 'Usar la plantilla Full body 3 días' })).toHaveClass('btn-primary');
  expect(screen.getByRole('button', { name: 'Usar la plantilla Push / Pull / Legs' })).not.toHaveClass('btn-primary');
});

test('usar una plantilla crea sus rutinas y vuelve a Rutinas', async () => {
  const { user } = renderPage();
  await user.click(screen.getByRole('button', { name: 'Usar la plantilla Torso / Pierna (4 días)' }));
  expect(await screen.findByTestId('location')).toHaveTextContent('/routines');
  await waitFor(async () =>
    expect((await db.routines.orderBy('order').toArray()).map((r) => r.name)).toEqual(['Torso A', 'Pierna A', 'Torso B', 'Pierna B']),
  );
});

test('si falla, muestra el error y deja volver a intentarlo', async () => {
  const { user } = renderPage();
  vi.spyOn(db, 'transaction').mockRejectedValueOnce(new Error('Sin espacio'));
  await user.click(screen.getByRole('button', { name: 'Usar la plantilla Push / Pull / Legs' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Sin espacio');
  expect(screen.getByRole('button', { name: 'Usar la plantilla Push / Pull / Legs' })).toBeEnabled();
});
```

Añadir al final de `src/features/routines/RoutinesPage.test.tsx`:

```tsx

test('sin rutinas propone empezar desde una plantilla', async () => {
  const { user } = renderList();
  await user.click(await screen.findByRole('link', { name: 'Crear desde plantilla' }));
  expect(screen.getByTestId('location')).toHaveTextContent('/routines/templates');
});

test('«Crear rutina vacía» abre el editor', async () => {
  const { user } = renderList();
  await user.click(await screen.findByRole('button', { name: 'Crear rutina vacía' }));
  expect((await screen.findByTestId('location')).textContent).toMatch(/^\/routines\/.+/);
});

test('con rutinas, «Crear desde plantilla» sigue a mano al final de la lista', async () => {
  await createRoutineWith('Empuje', []);
  renderList();
  await screen.findByRole('heading', { name: 'Empuje' });
  expect(screen.getByRole('link', { name: 'Crear desde plantilla' })).toHaveAttribute('href', '/routines/templates');
});
```

En `src/features/workout/StartPage.test.tsx`, en el primer test, sustituir:

```tsx
  expect(await screen.findByText(/Crea tu primera rutina/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Entreno libre' }));
```

por:

```tsx
  expect(await screen.findByText(/Crea tu primera rutina/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Elegir una plantilla' })).toHaveAttribute('href', '/routines/templates');
  await user.click(screen.getByRole('button', { name: 'Entreno libre' }));
```

En `src/app/App.test.tsx`, añadir un ayudante tras los imports. Sustituir:

```tsx
import { AppRoutes } from './App';
```

por:

```tsx
import { AppRoutes } from './App';

const renderApp = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
```

Añadir al final de `src/app/App.test.tsx`:

```tsx

test('las plantillas tienen ruta', async () => {
  renderApp('/routines/templates');
  expect(await screen.findByRole('heading', { level: 1, name: 'Plantillas' })).toBeInTheDocument();
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/features/routines src/features/workout/StartPage.test.tsx src/app/App.test.tsx`
Expected: FAIL (`Failed to resolve import "./TemplatesPage"`, y en Rutinas e Inicio no existen los enlaces a plantillas).

- [ ] **Step 3: Implementar**

`src/features/routines/TemplateList.tsx`:

```tsx
import { useState } from 'react';
import { ErrorAlert } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
import { useExerciseMap } from '../../db/exercises';
import { addTemplate } from '../../db/templates';
import { ROUTINE_TEMPLATES, type RoutineTemplate } from '../../domain/templates';

/** Las plantillas de inicio con su descripción, sus ejercicios (plegados) y un botón para añadirlas. */
export function TemplateList({ onAdded }: { onAdded: (template: RoutineTemplate, routineIds: string[]) => void }) {
  const exerciseMap = useExerciseMap();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function add(template: RoutineTemplate) {
    setBusy(true);
    setError(null);
    addTemplate(template.id).then(
      (ids) => onAdded(template, ids),
      (e: unknown) => {
        setError(e instanceof Error ? e.message : String(e));
        setBusy(false);
      },
    );
  }

  return (
    <>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <ul className="list template-list">
        {ROUTINE_TEMPLATES.map((t) => (
          <li key={t.id} className={`card template-card ${t.recommended ? 'is-recommended' : ''}`}>
            {t.recommended && (
              <span className="template-badge">
                <Icon name="sparkle" size={14} />
                Recomendada si empiezas
              </span>
            )}
            <h2>{t.name}</h2>
            <p className="template-desc">{t.description}</p>
            <p className="template-meta">
              {t.routines.length} rutinas: {t.routines.map((r) => r.name).join(' · ')}
            </p>
            <details className="template-details">
              <summary>
                Ver ejercicios
                <Icon name="chevronDown" size={18} className="help-chevron" />
              </summary>
              {t.routines.map((r) => (
                <div key={r.name} className="template-routine">
                  <h3>{r.name}</h3>
                  <ul>
                    {r.exercises.map((e) => (
                      <li key={e.exerciseId}>
                        {exerciseMap?.get(e.exerciseId)?.name ?? e.exerciseId}{' '}
                        <span className="muted">
                          {e.sets} × {e.repMin}–{e.repMax}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </details>
            <button
              className={`btn btn-block ${t.recommended ? 'btn-primary' : ''}`}
              aria-label={`Usar la plantilla ${t.name}`}
              disabled={busy}
              onClick={() => add(t)}
            >
              <Icon name="plus" size={18} />
              Usar esta plantilla
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
```

`src/features/routines/TemplatesPage.tsx`:

```tsx
import { useNavigate } from 'react-router-dom';
import { TemplateList } from './TemplateList';
import { BackButton } from '../../components/BackButton';

export function TemplatesPage() {
  const navigate = useNavigate();
  return (
    <>
      <header className="page-header detail-header">
        <BackButton fallback="/routines" />
        <h1>Plantillas</h1>
      </header>
      <p className="lead">
        Rutinas ya pensadas para empezar. Se añaden a tu lista y después puedes cambiar lo que quieras: ejercicios, series, repeticiones o
        descansos.
      </p>
      <TemplateList onAdded={() => navigate('/routines', { replace: true })} />
    </>
  );
}
```

En `src/features/routines/RoutinesPage.tsx`, el estado vacío: sustituir:

```tsx
      {routines?.length === 0 && (
        <EmptyState icon="list" title="Sin rutinas todavía">
          <p>Aún no tienes rutinas. Crea una, por ejemplo «Empuje», «Tirón» o «Pierna».</p>
          <p className="small">Una rutina es la lista de ejercicios que haces un día, con sus series, repeticiones y descanso.</p>
          <button className="btn btn-primary btn-lg" onClick={() => run(handleNew)}>
            <Icon name="plus" size={18} />
            Crear mi primera rutina
          </button>
        </EmptyState>
      )}
```

por:

```tsx
      {routines?.length === 0 && (
        <EmptyState icon="list" title="Sin rutinas todavía">
          <p>Aún no tienes rutinas. Si no sabes por dónde empezar, una plantilla te crea rutinas completas en un toque.</p>
          <p className="small">Una rutina es la lista de ejercicios que haces un día, con sus series, repeticiones y descanso.</p>
          <Link className="btn btn-primary btn-lg btn-block" to="/routines/templates">
            <Icon name="sparkle" size={18} />
            Crear desde plantilla
          </Link>
          <button className="btn btn-block" onClick={() => run(handleNew)}>
            <Icon name="plus" size={18} />
            Crear rutina vacía
          </button>
        </EmptyState>
      )}
```

Y el final del componente (tras la lista de tarjetas): sustituir:

```tsx
      ))}
    </>
  );
}
```

por:

```tsx
      ))}
      {routines && routines.length > 0 && (
        <Link className="btn btn-block" to="/routines/templates">
          <Icon name="sparkle" size={18} />
          Crear desde plantilla
        </Link>
      )}
    </>
  );
}
```

En `src/features/workout/StartPage.tsx` (tarjeta «Tu primer entreno»), sustituir:

```tsx
          <p>
            Crea tu primera rutina en la pestaña <Link to="/routines">Rutinas</Link>.
          </p>
```

por:

```tsx
          <p>
            Crea tu primera rutina en la pestaña <Link to="/routines">Rutinas</Link> o parte de una plantilla ya hecha.
          </p>
```

y:

```tsx
            <Link className="btn btn-primary btn-lg" to="/routines">
              <Icon name="plus" size={18} />
              Ir a Rutinas
            </Link>
```

por:

```tsx
            <Link className="btn btn-primary btn-lg" to="/routines/templates">
              <Icon name="sparkle" size={18} />
              Elegir una plantilla
            </Link>
```

En `src/app/App.tsx`, sustituir:

```tsx
import { BackupPage } from '../features/more/BackupPage';
```

por:

```tsx
import { BackupPage } from '../features/more/BackupPage';
import { TemplatesPage } from '../features/routines/TemplatesPage';
```

y (React Router da prioridad al segmento fijo sobre `/routines/:id`, el orden no importa):

```tsx
              <Route path="/routines" element={<RoutinesPage />} />
```

por:

```tsx
              <Route path="/routines" element={<RoutinesPage />} />
              <Route path="/routines/templates" element={<TemplatesPage />} />
```

Añadir al final de `src/app/styles/screens.css`:

```css

/* Fase 4: Rutinas — plantillas de inicio */
.template-card {
  padding: var(--sp-4) var(--sp-4) var(--sp-3);
}
/* La recomendada para empezar: borde de acento, etiqueta y el único botón principal */
.template-card.is-recommended {
  border-color: var(--accent-line);
  background: linear-gradient(var(--accent-wash), var(--accent-wash)), var(--surface-1);
}
.template-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-1);
  margin-bottom: var(--sp-2);
  padding: var(--sp-1) 10px;
  border-radius: var(--r-pill);
  background: var(--accent-soft);
  color: var(--accent-text);
  font-size: var(--fs-xs);
  font-weight: 700;
}
.template-card h2 {
  font-size: var(--fs-lg);
  margin: 0 0 var(--sp-1);
}
.template-desc {
  font-size: var(--fs-base);
  color: var(--text-2);
  line-height: 1.45;
  margin: 0 0 var(--sp-1);
}
.template-meta {
  font-size: var(--fs-sm);
  color: var(--text-3);
  margin: 0;
}
.template-details {
  margin: var(--sp-2) 0 var(--sp-1);
  font-size: var(--fs-sm);
  color: var(--text-2);
}
.template-details > summary {
  list-style: none;
  display: inline-flex;
  align-items: center;
  gap: var(--sp-1);
  min-height: var(--tap);
  cursor: pointer;
  font-weight: 600;
  color: var(--accent-text);
}
.template-details > summary::-webkit-details-marker {
  display: none;
}
.template-details > summary .help-chevron {
  transition: transform var(--dur) var(--ease);
}
.template-details[open] > summary .help-chevron {
  transform: rotate(180deg);
}
.template-routine h3 {
  font-size: var(--fs-base);
  margin: var(--sp-2) 0 var(--sp-1);
  color: var(--text);
}
.template-routine ul {
  margin: 0;
  padding: 0 0 0 var(--sp-5);
  line-height: 1.6;
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npm test && npm run typecheck`
Expected: PASS en toda la suite y sin errores de tipos.

- [ ] **Step 5: Commit**

```bash
git add src/features/routines/ src/features/workout/StartPage.tsx src/features/workout/StartPage.test.tsx src/app/App.tsx src/app/App.test.tsx src/app/styles/screens.css
git commit -m "feat: crear rutinas desde una plantilla en Rutinas y en el inicio"
```

---

### Task 6: Pantalla Ayuda, enlace en Más y «Más en Ayuda» en los `Hint`

**Files:**
- Create: `src/features/help/HelpPage.tsx`
- Modify: `src/components/Feedback.tsx` (`Hint` con `more`), `src/features/more/MorePage.tsx`, `src/features/progress/CalendarView.tsx`, `src/features/progress/VolumeView.tsx`, `src/app/App.tsx`, `src/app/styles/screens.css`
- Test: `src/features/help/HelpPage.test.tsx`, `src/components/Feedback.test.tsx` (nuevos); `src/features/more/MorePage.test.tsx`, `src/features/progress/CalendarView.test.tsx`, `src/app/App.test.tsx` (añadir)

**Interfaces:**
- Consumes: `HELP_ENTRIES` y `searchHelp` (tarea 3); `BackButton`, `EmptyState`; `renderApp` en `App.test.tsx` (tarea 5).
- Produces:
  - `HelpPage` en `/more/help`: `h1` «Ayuda», buscador `Buscar en la ayuda` (`type="search"`), regiones «Cómo…» y «Glosario» y un `article` por entrada con nombre = título e `id="help-<id>"` (`helpAnchor(id)`). Con `#<id>` en la URL marca la entrada con `is-target` y la desplaza a la vista. Un ancla mal escrita (un `%` suelto) no rompe la pantalla: `decodeURIComponent` va dentro de un `try/catch`.
  - `Hint({ children, icon?, more? })`: con `more` añade el enlace «Más en Ayuda» a `/more/help#<more>`. Sin `more` no cambia nada (ni necesita router).
  - Más enlaza a «Ayuda».

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/help/HelpPage.test.tsx`:

```tsx
import { screen, within } from '@testing-library/react';
import { HelpPage } from './HelpPage';
import { renderAt } from '../../test/render';

const renderHelp = (path = '/more/help') => renderAt(path, { '/more/help': <HelpPage /> });

test('muestra las guías y el glosario', () => {
  renderHelp();
  expect(screen.getByRole('heading', { level: 1, name: 'Ayuda' })).toBeInTheDocument();
  const howto = screen.getByRole('region', { name: 'Cómo…' });
  expect(within(howto).getByRole('article', { name: 'Cómo instalar la app en iPhone' })).toHaveTextContent('Añadir a pantalla de inicio');
  const glossary = screen.getByRole('region', { name: 'Glosario' });
  expect(within(glossary).getByRole('article', { name: 'RPE' })).toHaveTextContent('te quedaban dos');
});

test('el buscador filtra sin tener en cuenta tildes ni mayúsculas', async () => {
  const { user } = renderHelp();
  await user.type(screen.getByRole('searchbox', { name: 'Buscar en la ayuda' }), 'ESFUERZO');
  expect(screen.getByRole('article', { name: 'RPE' })).toBeInTheDocument();
  expect(screen.queryByRole('article', { name: 'Volumen' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Cómo…' })).not.toBeInTheDocument();
  await user.clear(screen.getByRole('searchbox', { name: 'Buscar en la ayuda' }));
  await user.type(screen.getByRole('searchbox', { name: 'Buscar en la ayuda' }), 'xyzzy');
  expect(screen.getByRole('heading', { name: 'Sin resultados' })).toBeInTheDocument();
});

test('un enlace directo marca la entrada y la lleva a la vista', () => {
  const scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView;
  renderHelp('/more/help#rpe');
  const entry = screen.getByRole('article', { name: 'RPE' });
  expect(entry).toHaveClass('is-target');
  expect(entry).toHaveAttribute('id', 'help-rpe');
  expect(scrollIntoView).toHaveBeenCalledTimes(1);
  expect(scrollIntoView.mock.contexts[0]).toBe(entry);
  expect(screen.getByRole('article', { name: 'Volumen' })).not.toHaveClass('is-target');
});

test('un enlace con un ancla mal escrita no rompe la pantalla', () => {
  renderHelp('/more/help#%E0%A4%A');
  expect(screen.getByRole('heading', { level: 1, name: 'Ayuda' })).toBeInTheDocument();
  expect(document.querySelector('.is-target')).toBeNull();
});
```

`src/components/Feedback.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Hint } from './Feedback';

test('Hint sin «more» no necesita router ni pinta enlaces', () => {
  render(<Hint>Racha: semanas seguidas.</Hint>);
  expect(screen.getByText('Racha: semanas seguidas.')).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

test('Hint con «more» enlaza a la entrada de Ayuda', () => {
  render(
    <MemoryRouter>
      <Hint more="racha">Racha: semanas seguidas.</Hint>
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { name: 'Más en Ayuda' })).toHaveAttribute('href', '/more/help#racha');
});
```

En `src/features/more/MorePage.test.tsx`, sustituir:

```tsx
    ['Copia de seguridad', '#/more/backup'],
```

por:

```tsx
    ['Copia de seguridad', '#/more/backup'],
    ['Ayuda', '#/more/help'],
```

Añadir al final de `src/features/progress/CalendarView.test.tsx`:

```tsx

test('la explicación de la racha enlaza a su entrada de Ayuda', async () => {
  renderCalendar();
  expect(await screen.findByRole('link', { name: 'Más en Ayuda' })).toHaveAttribute('href', '/more/help#racha');
});
```

Añadir al final de `src/app/App.test.tsx`:

```tsx

test('la ayuda tiene ruta y admite enlaces directos', async () => {
  Element.prototype.scrollIntoView = () => {};
  renderApp('/more/help#rpe');
  expect(await screen.findByRole('heading', { level: 1, name: 'Ayuda' })).toBeInTheDocument();
  expect(screen.getByRole('article', { name: 'RPE' })).toHaveClass('is-target');
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/features/help src/components/Feedback.test.tsx src/features/more/MorePage.test.tsx src/features/progress/CalendarView.test.tsx src/app/App.test.tsx`
Expected: FAIL (`Failed to resolve import "./HelpPage"`, no hay enlace «Ayuda» en Más ni «Más en Ayuda» en el calendario).

- [ ] **Step 3: Implementar**

`src/features/help/HelpPage.tsx`:

```tsx
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { HELP_ENTRIES } from './helpEntries';
import { BackButton } from '../../components/BackButton';
import { EmptyState } from '../../components/Feedback';
import { searchHelp, type HelpEntry } from '../../domain/help';

/** Id del elemento de cada entrada: `/more/help#rpe` lleva a `help-rpe`. */
export const helpAnchor = (id: string): string => `help-${id}`;

/** El ancla del enlace directo, sin «#». Un `%` mal escrito no rompe la pantalla: simplemente no marca nada. */
function decodeHash(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return '';
  }
}

const SECTIONS: { kind: HelpEntry['kind']; title: string }[] = [
  { kind: 'howto', title: 'Cómo…' },
  { kind: 'term', title: 'Glosario' },
];

export function HelpPage() {
  const { hash } = useLocation();
  const target = decodeHash(hash);
  const [query, setQuery] = useState('');
  const results = searchHelp(HELP_ENTRIES, query);

  // Enlace directo (p. ej. desde una ayuda de Progreso): lleva la entrada a la vista.
  useEffect(() => {
    if (target) document.getElementById(helpAnchor(target))?.scrollIntoView?.({ block: 'start' });
  }, [target]);

  return (
    <>
      <header className="page-header detail-header">
        <BackButton fallback="/more" />
        <h1>Ayuda</h1>
      </header>
      <input className="input" type="search" placeholder="Buscar…" aria-label="Buscar en la ayuda" value={query} onChange={(e) => setQuery(e.target.value)} />
      {results.length === 0 && (
        <EmptyState icon="search" title="Sin resultados">
          <p>Prueba con otra palabra, por ejemplo «peso», «descanso» o «copia».</p>
        </EmptyState>
      )}
      {SECTIONS.map(({ kind, title }) => {
        const entries = results.filter((e) => e.kind === kind);
        if (entries.length === 0) return null;
        return (
          <section key={kind} aria-label={title}>
            <h2 className="section-title">{title}</h2>
            {entries.map((e) => (
              <article
                key={e.id}
                id={helpAnchor(e.id)}
                className={`card help-entry ${e.id === target ? 'is-target' : ''}`}
                aria-labelledby={`${helpAnchor(e.id)}-title`}
              >
                <h3 id={`${helpAnchor(e.id)}-title`}>{e.title}</h3>
                {e.steps && (
                  <ol>
                    {e.steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                )}
                {e.body.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </article>
            ))}
          </section>
        );
      })}
    </>
  );
}
```

En `src/components/Feedback.tsx`, sustituir:

```tsx
import type { ReactNode } from 'react';
```

por:

```tsx
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
```

y:

```tsx
// Explicación breve y secundaria para quien no conoce la jerga del gimnasio.
export function Hint({ children, icon = 'info' }: { children: ReactNode; icon?: IconName }) {
  return (
    <p className="hint">
      <Icon name={icon} size={16} />
      <span>{children}</span>
    </p>
  );
}
```

por:

```tsx
// Explicación breve y secundaria para quien no conoce la jerga del gimnasio.
// Con `more` (id de una entrada de Ayuda) añade el enlace «Más en Ayuda» a `/more/help#<more>`.
export function Hint({ children, icon = 'info', more }: { children: ReactNode; icon?: IconName; more?: string }) {
  return (
    <p className="hint">
      <Icon name={icon} size={16} />
      <span>
        {children}
        {more && (
          <>
            {' '}
            <Link to={`/more/help#${more}`}>Más en Ayuda</Link>
          </>
        )}
      </span>
    </p>
  );
}
```

En `src/features/progress/CalendarView.tsx`, sustituir:

```tsx
<Hint>Racha: semanas seguidas
```

por:

```tsx
<Hint more="racha">Racha: semanas seguidas
```

En `src/features/progress/VolumeView.tsx`, sustituir:

```tsx
<Hint>Volumen: cuántas series
```

por:

```tsx
<Hint more="volumen">Volumen: cuántas series
```

Solo estos dos: en el editor de rutinas el enlace haría perder los cambios sin guardar, y en el entreno en curso no se saca a nadie de la pantalla.

En `src/features/more/MorePage.tsx`, sustituir:

```tsx
  { to: '/more/backup', label: 'Copia de seguridad', hint: 'Exporta o restaura tus datos', icon: 'save', tone: 'is-success' },
```

por:

```tsx
  { to: '/more/backup', label: 'Copia de seguridad', hint: 'Exporta o restaura tus datos', icon: 'save', tone: 'is-success' },
  { to: '/more/help', label: 'Ayuda', hint: 'Qué es RPE o 1RM, copias, instalar la app', icon: 'info', tone: 'is-gold' },
```

En `src/app/App.tsx`, sustituir:

```tsx
import { BackupPage } from '../features/more/BackupPage';
```

por:

```tsx
import { BackupPage } from '../features/more/BackupPage';
import { HelpPage } from '../features/help/HelpPage';
```

y:

```tsx
              <Route path="/more/backup" element={<BackupPage />} />
```

por:

```tsx
              <Route path="/more/backup" element={<BackupPage />} />
              <Route path="/more/help" element={<HelpPage />} />
```

Añadir al final de `src/app/styles/screens.css`:

```css

/* Fase 4: Ayuda (glosario y guías) */
.help-entry {
  scroll-margin-top: calc(env(safe-area-inset-top) + var(--sp-4));
}
.help-entry h3 {
  font-size: var(--fs-md);
  margin: 0 0 var(--sp-2);
}
.help-entry p,
.help-entry li {
  color: var(--text-2);
  line-height: 1.5;
}
.help-entry p:last-child {
  margin-bottom: 0;
}
.help-entry ol {
  display: grid;
  gap: var(--sp-1);
  margin: 0 0 var(--sp-3);
  padding-left: var(--sp-5);
}
.help-entry ol:last-child {
  margin-bottom: 0;
}
/* La entrada a la que lleva un enlace directo (/more/help#rpe) */
.help-entry.is-target {
  border-color: var(--accent-line);
  background: linear-gradient(var(--accent-wash), var(--accent-wash)), var(--surface-1);
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npm test && npm run typecheck`
Expected: PASS en toda la suite y sin errores de tipos.

- [ ] **Step 5: Commit**

```bash
git add src/features/help/ src/components/Feedback.tsx src/components/Feedback.test.tsx src/features/more/MorePage.tsx src/features/more/MorePage.test.tsx src/features/progress/CalendarView.tsx src/features/progress/CalendarView.test.tsx src/features/progress/VolumeView.tsx src/app/App.tsx src/app/App.test.tsx src/app/styles/screens.css
git commit -m "feat: pantalla de Ayuda con buscador y enlaces directos a cada término"
```

---

### Task 7: Bienvenida de 3 pasos y su aparición solo la primera vez

**Files:**
- Create: `src/features/onboarding/WelcomePage.tsx`, `src/features/onboarding/FirstRunGate.tsx`
- Modify: `src/app/BottomNav.tsx` (exporta `TABS`), `src/app/App.tsx`, `src/app/styles/screens.css`
- Test: `src/features/onboarding/WelcomePage.test.tsx` (nuevo), `src/app/App.test.tsx` (modificar)

**Interfaces:**
- Consumes: `completeWelcome`, `useShouldShowWelcome` (tarea 1); `TemplateList` (tarea 5); `updateSettings`, `useSettings`; `getActiveWorkout`, `startWorkout` de `src/db/workouts.ts`; `SegmentedControl`, `Icon`, `ErrorAlert`; `TABS` de `BottomNav`.
- Produces:
  - `WelcomePage` en `/welcome`: «Paso N de 3», «Saltar» (`/`), «Atrás»/«Siguiente», `h1` por paso («Te damos la bienvenida», «Las 5 pestañas», «¿Cómo empiezas?») que recibe el foco; grupo `Unidad de peso` con «Kilos (kg)»/«Libras (lb)»; «Entreno libre» (`/workout`); «¿Vienes de otro móvil? Restaurar una copia» (`/more/backup`). Todas las salidas ponen `onboardingDone`.
  - `FirstRunGate({ children })`: `null` mientras carga, `<Navigate to="/welcome" replace />` si `shouldShowWelcome()`, si no `children`.
  - En `/welcome` no se pinta `BottomNav`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/onboarding/WelcomePage.test.tsx`:

```tsx
import { screen, waitFor, within } from '@testing-library/react';
import { WelcomePage } from './WelcomePage';
import { db } from '../../db/db';
import { getSettings } from '../../db/settings';
import { getActiveWorkout, startWorkout } from '../../db/workouts';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderWelcome = () => renderAt('/welcome', { '/welcome': <WelcomePage /> });

test('tres pasos: el ciclo y la unidad, las pestañas y cómo empezar', async () => {
  const { user } = renderWelcome();
  expect(screen.getByText('Paso 1 de 3')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Te damos la bienvenida' })).toHaveFocus();
  expect(screen.getByText('Rutina')).toBeInTheDocument();
  expect(screen.getByText('Entrena')).toBeInTheDocument();
  expect(screen.getByText('Progresa')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Atrás/ })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  expect(screen.getByText('Paso 2 de 3')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Las 5 pestañas' })).toHaveFocus();
  const tabs = screen.getAllByRole('listitem');
  expect(tabs.map((li) => within(li).getByText(/^(Entrenar|Rutinas|Progreso|Cuerpo|Más)$/).textContent)).toEqual([
    'Entrenar', 'Rutinas', 'Progreso', 'Cuerpo', 'Más',
  ]);

  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  expect(screen.getByRole('heading', { level: 1, name: '¿Cómo empiezas?' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Usar la plantilla Full body 3 días' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Entreno libre' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Siguiente/ })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /Atrás/ }));
  expect(screen.getByText('Paso 2 de 3')).toBeInTheDocument();
});

test('pregunta la unidad y la guarda al momento', async () => {
  const { user } = renderWelcome();
  expect(screen.getByRole('group', { name: 'Unidad de peso' })).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: 'Libras (lb)' }));
  await waitFor(async () => expect((await getSettings()).unit).toBe('lb'));
  await waitFor(() => expect(screen.getByRole('radio', { name: 'Libras (lb)' })).toBeChecked());
});

test('«Saltar» la cierra para siempre y va a Entrenar', async () => {
  const { user } = renderWelcome();
  await user.click(screen.getByRole('button', { name: 'Saltar' }));
  expect(await screen.findByTestId('location')).toHaveTextContent(/^\/$/);
  expect((await getSettings()).onboardingDone).toBe(true);
});

test('elegir una plantilla crea las rutinas y va a Entrenar', async () => {
  const { user } = renderWelcome();
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: 'Usar la plantilla Full body 3 días' }));
  expect(await screen.findByTestId('location')).toHaveTextContent(/^\/$/);
  expect((await db.routines.orderBy('order').toArray()).map((r) => r.name)).toEqual(['Full body A', 'Full body B']);
  expect((await getSettings()).onboardingDone).toBe(true);
});

test('«Entreno libre» empieza un entreno vacío', async () => {
  const { user } = renderWelcome();
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: 'Entreno libre' }));
  expect(await screen.findByTestId('location')).toHaveTextContent('/workout');
  expect(await getActiveWorkout()).toMatchObject({ name: 'Entreno libre', exercises: [] });
  expect((await getSettings()).onboardingDone).toBe(true);
});

test('si ya hay un entreno en curso, «Entreno libre» lo continúa en vez de fallar', async () => {
  const id = await startWorkout();
  const { user } = renderWelcome();
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: /Siguiente/ }));
  await user.click(screen.getByRole('button', { name: 'Entreno libre' }));
  expect(await screen.findByTestId('location')).toHaveTextContent('/workout');
  expect((await getActiveWorkout())?.id).toBe(id);
  expect(await db.workouts.count()).toBe(1);
});

test('quien viene de otro móvil puede ir directo a restaurar una copia', async () => {
  const { user } = renderWelcome();
  await user.click(screen.getByRole('button', { name: '¿Vienes de otro móvil? Restaurar una copia' }));
  expect(await screen.findByTestId('location')).toHaveTextContent('/more/backup');
  expect((await getSettings()).onboardingDone).toBe(true);
});
```

En `src/app/App.test.tsx`, los tests de siempre empiezan en `/` y esperan Entrenar: a partir de ahora parten de una app que ya vio la bienvenida. Sustituir:

```tsx
import { AppRoutes } from './App';
```

por:

```tsx
import { AppRoutes } from './App';
import { completeWelcome } from '../db/onboarding';
import { resetAndSeed } from '../test/db';
import { createRoutineWith } from '../test/factories';

// La bienvenida solo sale en una app sin usar: estos tests parten de una app que ya la ha visto.
beforeEach(async () => {
  await resetAndSeed();
  await completeWelcome();
});
```

Añadir al final de `src/app/App.test.tsx`:

```tsx

test('la primera vez, el inicio lleva a la bienvenida sin pestañas; «Saltar» vuelve a Entrenar', async () => {
  await resetAndSeed(); // app sin usar y sin haber visto la bienvenida
  const user = userEvent.setup();
  renderApp();
  expect(await screen.findByRole('heading', { level: 1, name: 'Te damos la bienvenida' })).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Saltar' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Entrenar' })).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toBeInTheDocument();
});

test('con una rutina ya creada, el inicio no muestra la bienvenida aunque no se haya visto', async () => {
  await resetAndSeed();
  await createRoutineWith('Pierna', []);
  renderApp();
  expect(await screen.findByRole('heading', { level: 1, name: 'Entrenar' })).toBeInTheDocument();
});

test('la bienvenida se puede abrir a mano aunque ya se haya visto', async () => {
  renderApp('/welcome');
  expect(await screen.findByRole('heading', { level: 1, name: 'Te damos la bienvenida' })).toBeInTheDocument();
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/features/onboarding src/app/App.test.tsx`
Expected: FAIL (`Failed to resolve import "./WelcomePage"`; en `App.test.tsx`, `/` aún no lleva a la bienvenida).

- [ ] **Step 3: Implementar**

En `src/app/BottomNav.tsx`, exportar la lista de pestañas (la bienvenida usa sus iconos y nombres). Sustituir:

```tsx
const TABS: {
```

por:

```tsx
export const TABS: {
```

`src/features/onboarding/WelcomePage.tsx`:

```tsx
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TABS } from '../../app/BottomNav';
import { ErrorAlert } from '../../components/Feedback';
import { Icon, type IconName } from '../../components/Icon';
import { SegmentedControl } from '../../components/SegmentedControl';
import { completeWelcome } from '../../db/onboarding';
import { updateSettings, useSettings } from '../../db/settings';
import type { Settings } from '../../db/types';
import { getActiveWorkout, startWorkout } from '../../db/workouts';
import { TemplateList } from '../routines/TemplateList';

const STEP_COUNT = 3;

const LOOP: { icon: IconName; title: string; text: string }[] = [
  { icon: 'list', title: 'Rutina', text: 'Lo que vas a hacer cada día: ejercicios, series y repeticiones.' },
  { icon: 'dumbbell', title: 'Entrena', text: 'Apunta el peso y las repeticiones de cada serie. El descanso se cuenta solo.' },
  { icon: 'chart', title: 'Progresa', text: 'Récords, gráficas y, la próxima vez, una sugerencia de peso.' },
];

const TAB_TEXT: Record<string, string> = {
  '/': 'Empieza el entreno del día o uno libre, y mira tu semana.',
  '/routines': 'Crea y ordena tus rutinas, o parte de una plantilla.',
  '/progress': 'Historial, calendario, récords y gráficas de cada ejercicio.',
  '/body': 'Tu peso, tus medidas y tus fotos de progreso.',
  '/more': 'Ejercicios, calculadora de discos, ajustes, copia de seguridad y Ayuda.',
};

const UNITS: { id: Settings['unit']; label: string }[] = [
  { id: 'kg', label: 'Kilos (kg)' },
  { id: 'lb', label: 'Libras (lb)' },
];

/** Bienvenida de 3 pasos: el ciclo rutina → entreno → progreso y la unidad, las 5 pestañas y cómo empezar. Siempre se puede saltar. */
export function WelcomePage() {
  const navigate = useNavigate();
  const settings = useSettings();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Al cambiar de paso, el foco va al título (lectores de pantalla y teclado empiezan arriba).
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  function finish(to: string) {
    setError(null);
    completeWelcome().then(() => navigate(to, { replace: true }), fail);
  }

  async function startFreeWorkout() {
    setBusy(true);
    setError(null);
    try {
      await completeWelcome();
      if (!(await getActiveWorkout())) await startWorkout();
      navigate('/workout', { replace: true });
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  }

  const title = ['Te damos la bienvenida', 'Las 5 pestañas', '¿Cómo empiezas?'][step];

  return (
    <div className="welcome">
      <div className="welcome-top">
        <span className="eyebrow">
          Paso {step + 1} de {STEP_COUNT}
        </span>
        <button className="btn btn-ghost" onClick={() => finish('/')}>
          Saltar
        </button>
      </div>
      <h1 ref={headingRef} tabIndex={-1} className="welcome-title">
        {title}
      </h1>
      {error && <ErrorAlert>{error}</ErrorAlert>}

      {step === 0 && (
        <>
          <p className="lead">Tu cuaderno de gimnasio: planifica, apunta cada serie y mira cómo mejoras. Todo se guarda en este móvil, sin cuentas.</p>
          <ol className="welcome-loop">
            {LOOP.map((l) => (
              <li key={l.title}>
                <span className="tile-icon is-accent" aria-hidden="true">
                  <Icon name={l.icon} size={20} />
                </span>
                <span>
                  <strong className="block">{l.title}</strong>
                  <span className="list-meta">{l.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <h2 className="section-title">¿En qué unidad quieres ver los pesos?</h2>
          <SegmentedControl legend="Unidad de peso" options={UNITS} value={settings.unit} onChange={(unit) => void updateSettings({ unit }).catch(fail)} />
          <p className="muted small">Puedes cambiarla cuando quieras en Más → Ajustes.</p>
        </>
      )}

      {step === 1 && (
        <>
          <p className="lead">Están siempre en la barra de abajo de la pantalla.</p>
          <ul className="list list-group">
            {TABS.map((t) => (
              <li key={t.to} className="list-item welcome-tab">
                <span className="tile-icon" aria-hidden="true">
                  <Icon name={t.icon} size={20} />
                </span>
                <span className="more-link-text">
                  <span className="block list-title">{t.label}</span>
                  <span className="block list-meta">{TAB_TEXT[t.to]}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {step === 2 && (
        <>
          <p className="lead">Elige una plantilla y tendrás tus rutinas listas para entrenar. Podrás cambiarlas cuando quieras.</p>
          <TemplateList onAdded={() => finish('/')} />
          <h2 className="section-title">O sin rutina</h2>
          <button className="btn btn-block" disabled={busy} onClick={() => void startFreeWorkout()}>
            <Icon name="dumbbell" size={18} />
            Entreno libre
          </button>
          <p className="hint mt-4">
            <Icon name="info" size={16} />
            <span>Empieza un entreno vacío y añade los ejercicios sobre la marcha.</span>
          </p>
        </>
      )}

      <div className="welcome-actions">
        {step > 0 && (
          <button className="btn" onClick={() => setStep(step - 1)}>
            <Icon name="chevronLeft" size={18} />
            Atrás
          </button>
        )}
        {step < STEP_COUNT - 1 && (
          <button className="btn btn-primary" onClick={() => setStep(step + 1)}>
            Siguiente
            <Icon name="chevronRight" size={18} />
          </button>
        )}
      </div>
      {step === 0 && (
        <button className="btn btn-ghost btn-block" onClick={() => finish('/more/backup')}>
          ¿Vienes de otro móvil? Restaurar una copia
        </button>
      )}
    </div>
  );
}
```

`src/features/onboarding/FirstRunGate.tsx`:

```tsx
import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useShouldShowWelcome } from '../../db/onboarding';

/**
 * Envuelve la pantalla de inicio: si la app no se ha usado nunca, lleva a la bienvenida.
 * Con cualquier entreno (también uno en curso) o rutina, o con la bienvenida ya vista, pinta la pantalla tal cual.
 */
export function FirstRunGate({ children }: { children: ReactNode }) {
  const show = useShouldShowWelcome();
  if (show === undefined) return null;
  return show ? <Navigate to="/welcome" replace /> : <>{children}</>;
}
```

En `src/app/App.tsx`, sustituir:

```tsx
import { HelpPage } from '../features/help/HelpPage';
```

por:

```tsx
import { HelpPage } from '../features/help/HelpPage';
import { FirstRunGate } from '../features/onboarding/FirstRunGate';
import { WelcomePage } from '../features/onboarding/WelcomePage';
```

la ruta de inicio:

```tsx
              <Route path="/" element={<StartPage />} />
```

por:

```tsx
              <Route
                path="/"
                element={
                  <FirstRunGate>
                    <StartPage />
                  </FirstRunGate>
                }
              />
              <Route path="/welcome" element={<WelcomePage />} />
```

y la barra de pestañas (`location` ya existe en `AppRoutes`):

```tsx
      <BottomNav />
    </div>
```

por:

```tsx
      {/* La bienvenida ocupa la pantalla entera: sin pestañas, para que «Saltar» sea la única salida */}
      {location.pathname !== '/welcome' && <BottomNav />}
    </div>
```

Añadir al final de `src/app/styles/screens.css`:

```css

/* Fase 4: Bienvenida (pantalla completa, sin pestañas) */
.welcome-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  margin: 0 calc(-1 * var(--sp-3)) var(--sp-3) 0;
}
.welcome-top .eyebrow {
  margin: 0;
}
.welcome-title {
  margin-bottom: var(--sp-3);
}
/* El título recibe el foco al cambiar de paso (tabindex="-1"): no necesita anillo */
.welcome-title:focus {
  outline: none;
}
.welcome-loop {
  list-style: none;
  display: grid;
  gap: var(--sp-2);
  margin: var(--sp-4) 0 0;
  padding: 0;
}
.welcome-loop li {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-3);
  padding: var(--sp-3) var(--sp-4);
  border-radius: var(--r-md);
  background: var(--surface-1);
  border: 1px solid var(--border);
  line-height: 1.4;
}
.welcome-actions {
  display: flex;
  gap: var(--sp-2);
  margin-top: var(--sp-6);
}
.welcome-actions .btn {
  flex: 1;
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npm test && npm run typecheck`
Expected: PASS en toda la suite (7 tests nuevos de la bienvenida y 3 en `App.test.tsx`) y sin errores de tipos.

- [ ] **Step 5: Commit**

```bash
git add src/features/onboarding/ src/app/BottomNav.tsx src/app/App.tsx src/app/App.test.tsx src/app/styles/screens.css
git commit -m "feat: bienvenida de 3 pasos que solo sale la primera vez"
```

---

### Task 8: Ajustes — «Ver la bienvenida de nuevo» y «Volver a mostrar los consejos»

**Files:**
- Modify: `src/features/more/SettingsPage.tsx`
- Test: `src/features/more/SettingsPage.test.tsx` (añadir)

**Interfaces:**
- Consumes: `resetTips` (tarea 1); ruta `/welcome` (tarea 7); `Icon`.
- Produces: sección «Primeros pasos» en Ajustes con el enlace «Ver la bienvenida de nuevo» (`/welcome`), el botón «Volver a mostrar los consejos» y, tras pulsarlo, un `role="status"` «Listo: los consejos volverán a salir en su momento.». Los errores van al `ErrorAlert` de la pantalla (`saveError`).

- [ ] **Step 1: Escribir el test que falla**

Añadir al final de `src/features/more/SettingsPage.test.tsx`:

```tsx

test('«Primeros pasos»: volver a ver la bienvenida y restablecer los consejos', async () => {
  await db.settings.update('settings', { onboardingDone: true, tipsDismissed: ['workout', 'summary'] });
  const { user } = renderSettings();
  expect(await screen.findByRole('link', { name: 'Ver la bienvenida de nuevo' })).toHaveAttribute('href', '/welcome');
  await user.click(screen.getByRole('button', { name: 'Volver a mostrar los consejos' }));
  expect(await screen.findByRole('status')).toHaveTextContent('los consejos volverán a salir');
  expect((await getSettings()).tipsDismissed).toEqual([]);
  expect((await getSettings()).onboardingDone).toBe(true); // la bienvenida no vuelve a salir sola
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run src/features/more/SettingsPage.test.tsx`
Expected: FAIL (no hay enlace «Ver la bienvenida de nuevo»).

- [ ] **Step 3: Implementar**

En `src/features/more/SettingsPage.tsx`, sustituir:

```tsx
import { useEffect, useState } from 'react';
import { ErrorAlert } from '../../components/Feedback';
```

por:

```tsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorAlert } from '../../components/Feedback';
import { Icon } from '../../components/Icon';
```

y:

```tsx
import { updateSettings, useSettings } from '../../db/settings';
```

por:

```tsx
import { resetTips } from '../../db/onboarding';
import { updateSettings, useSettings } from '../../db/settings';
```

y:

```tsx
  const [storage, setStorage] = useState<{ usedMb: number; persisted: boolean } | null>(null);
```

por:

```tsx
  const [storage, setStorage] = useState<{ usedMb: number; persisted: boolean } | null>(null);
  const [tipsReset, setTipsReset] = useState(false);
```

y, justo antes del texto del espacio usado (al final de la pantalla), sustituir:

```tsx
      {storage && (
```

por:

```tsx
      <h2 className="section-title">Primeros pasos</h2>
      <div className="card">
        <Link className="btn btn-block m-0" to="/welcome">
          <Icon name="sparkle" size={18} />
          Ver la bienvenida de nuevo
        </Link>
        <button
          className="btn btn-block"
          onClick={() => {
            setSaveError(null);
            setTipsReset(false);
            resetTips().then(
              () => setTipsReset(true),
              (e: unknown) => setSaveError(e instanceof Error ? e.message : String(e)),
            );
          }}
        >
          <Icon name="refresh" size={18} />
          Volver a mostrar los consejos
        </button>
        {tipsReset ? (
          <p role="status" className="field-hint mt-2 mb-0">
            Listo: los consejos volverán a salir en su momento.
          </p>
        ) : (
          <p className="field-hint mt-2 mb-0">Los consejos son las notas que salen la primera vez en el entreno y en su resumen.</p>
        )}
      </div>
      {storage && (
```

- [ ] **Step 4: Ejecutar y ver que pasa**

Run: `npx vitest run src/features/more && npm run typecheck`
Expected: PASS y sin errores de tipos.

- [ ] **Step 5: Commit**

```bash
git add src/features/more/SettingsPage.tsx src/features/more/SettingsPage.test.tsx
git commit -m "feat: volver a ver la bienvenida y restablecer los consejos desde Ajustes"
```

---

### Task 9: Consejos en el entreno en curso y en el resumen

**Files:**
- Modify: `src/features/workout/ActiveWorkoutPage.tsx`, `src/features/workout/SummaryPage.tsx`
- Test: `src/features/workout/ActiveWorkoutPage.test.tsx`, `src/features/workout/SummaryPage.test.tsx` (añadir)

**Interfaces:**
- Consumes: `Tip` (tarea 4).
- Produces: consejo `workout` («Un toque por serie», dos frases que añaden lo que no dice la sección plegable: un toque basta si hiciste lo previsto, el descanso arranca solo y cerrar la app no pierde nada) encima de «¿Cómo se apunta una serie?» cuando el entreno tiene ejercicios; consejo `summary` («Qué son los récords») entre las cifras del resumen y los récords. Ninguno es un diálogo ni bloquea la pantalla.

- [ ] **Step 1: Escribir los tests que fallan**

Añadir al final de `src/features/workout/ActiveWorkoutPage.test.tsx`:

```tsx

test('la primera vez da un consejo corto en la página (no un modal) que se cierra', async () => {
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca', sets: 1 }]);
  await startWorkout(routineId);
  const { user } = renderWorkout();
  const tip = await screen.findByRole('complementary', { name: 'Consejo: Un toque por serie' });
  expect(tip).toHaveTextContent('El descanso arranca solo');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await user.click(within(tip).getByRole('button', { name: 'Entendido' }));
  await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
  expect(screen.getByRole('region', { name: 'Press de banca' })).toBeInTheDocument(); // el entreno sigue igual
});
```

En `src/features/workout/SummaryPage.test.tsx`, sustituir la primera línea:

```tsx
import { screen } from '@testing-library/react';
```

por:

```tsx
import { screen, waitFor } from '@testing-library/react';
```

y añadir al final:

```tsx

test('el resumen explica qué son los récords hasta que se cierra el consejo', async () => {
  const id = await createFinishedWorkout({ startedAt: Date.now() - DAY, sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  const { user } = renderSummary(id);
  const tip = await screen.findByRole('complementary', { name: 'Consejo: Qué son los récords' });
  expect(tip).toHaveTextContent('punto de partida');
  await user.click(screen.getByRole('button', { name: 'Entendido' }));
  await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
  expect((await db.settings.get('settings'))?.tipsDismissed).toEqual(['summary']);
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run src/features/workout`
Expected: FAIL (no hay ningún `complementary` con esos nombres).

- [ ] **Step 3: Implementar**

En `src/features/workout/ActiveWorkoutPage.tsx`, sustituir:

```tsx
import { Icon } from '../../components/Icon';
```

por:

```tsx
import { Icon } from '../../components/Icon';
import { Tip } from '../../components/Tip';
```

y:

```tsx
      {w.exercises.length > 0 && (
        <details className="help">
```

por:

```tsx
      {w.exercises.length > 0 && (
        <Tip id="workout" title="Un toque por serie">
          Si hiciste lo que pone la fila, basta con tocar la casilla. El descanso arranca solo y puedes cerrar la app sin perder nada.
        </Tip>
      )}
      {w.exercises.length > 0 && (
        <details className="help">
```

En `src/features/workout/SummaryPage.tsx`, sustituir:

```tsx
import { Stat } from '../../components/Stat';
```

por:

```tsx
import { Stat } from '../../components/Stat';
import { Tip } from '../../components/Tip';
```

y:

```tsx
      {records.length > 0 && (
        <div className="card records mt-4">
```

por:

```tsx
      <div className="mt-4">
        <Tip id="summary" title="Qué son los récords">
          Cuando superas tu mejor marca en un ejercicio (más peso para unas repeticiones, mejor 1RM estimado o más volumen en una sesión),
          sale aquí como récord. La primera vez que haces un ejercicio es tu punto de partida.
        </Tip>
      </div>
      {records.length > 0 && (
        <div className="card records mt-4">
```

Cuando el consejo está cerrado, el `div.mt-4` queda vacío y su margen se funde con el de la tarjeta de récords: el hueco no cambia.

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npm test && npm run typecheck`
Expected: PASS en toda la suite y sin errores de tipos.

- [ ] **Step 5: Commit**

```bash
git add src/features/workout/ActiveWorkoutPage.tsx src/features/workout/ActiveWorkoutPage.test.tsx src/features/workout/SummaryPage.tsx src/features/workout/SummaryPage.test.tsx
git commit -m "feat: consejos de primera vez en el entreno en curso y en el resumen"
```

---

### Task 10: E2E — bienvenida → plantilla → primer entreno — y verificación final

**Files:**
- Modify: `e2e/smoke.spec.ts`, `e2e/body.spec.ts` (de la fase 3)
- Create: `e2e/onboarding.spec.ts`

**Interfaces:**
- Consumes: todo lo anterior, con la app compilada y servida por `vite preview` (`playwright.config.ts` no cambia: Pixel 7, `baseURL` `http://localhost:4173/`).

- [ ] **Step 1: Las pruebas E2E existentes saltan la bienvenida**

Las dos abren la app vacía con `page.goto('./')` y pulsan enseguida la barra de pestañas, que en la bienvenida no está. Las dos pulsan «Saltar» primero.

En `e2e/smoke.spec.ts`, sustituir:

```ts
  await page.goto('./');
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
```

por:

```ts
  await page.goto('./');
  // App sin usar: sale la bienvenida (sin pestañas). Esta prueba no va de eso, así que la salta.
  await page.getByRole('button', { name: 'Saltar' }).click();
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
```

En `e2e/body.spec.ts` (la prueba de Cuerpo de la fase 3, tarea 10 de su plan), sustituir:

```ts
  await page.goto('./');
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  await nav.getByRole('link', { name: /Cuerpo/ }).click();
```

por:

```ts
  await page.goto('./');
  // App sin usar: sale la bienvenida (sin pestañas). Esta prueba no va de eso, así que la salta.
  await page.getByRole('button', { name: 'Saltar' }).click();
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  await nav.getByRole('link', { name: /Cuerpo/ }).click();
```

- [ ] **Step 2: Prueba nueva de la bienvenida**

`e2e/onboarding.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('bienvenida → plantilla → primer entreno, y la ayuda con enlace directo', async ({ page }) => {
  await page.goto('./');
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });

  // Paso 1: el ciclo y la unidad (el radio está oculto: se pulsa su etiqueta)
  await expect(page.getByRole('heading', { level: 1, name: 'Te damos la bienvenida' })).toBeVisible();
  await expect(nav).toHaveCount(0);
  await page.getByText('Libras (lb)', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Libras (lb)' })).toBeChecked();
  await page.getByRole('button', { name: /Siguiente/ }).click();

  // Paso 2: las pestañas. Paso 3: una plantilla
  await expect(page.getByRole('heading', { level: 1, name: 'Las 5 pestañas' })).toBeVisible();
  await page.getByRole('button', { name: /Siguiente/ }).click();
  await page.getByRole('button', { name: 'Usar la plantilla Full body 3 días' }).click();

  // Entrenar propone la primera rutina de la plantilla
  await expect(nav).toBeVisible();
  await page.getByRole('button', { name: 'Empezar siguiente rutina: Full body A' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Full body A' })).toBeVisible();
  const press = page.getByRole('region', { name: 'Prensa de piernas' });
  await expect(press.getByTestId('set-row')).toHaveCount(3);

  // Consejo de primera vez dentro de la página: se puede apuntar la serie sin cerrarlo
  const tip = page.getByRole('complementary', { name: 'Consejo: Un toque por serie' });
  await expect(tip).toBeVisible();
  await press.getByLabel('Peso serie 1').fill('100');
  await press.getByLabel('Peso serie 1').press('Tab');
  await press.getByRole('button', { name: 'Completar serie 1' }).click();
  await expect(page.getByRole('timer', { name: 'Descanso' })).toBeVisible();
  await tip.getByRole('button', { name: 'Entendido' }).click();
  await expect(tip).toHaveCount(0);

  // Al volver al inicio no sale otra vez la bienvenida: sale el entreno en curso
  await page.goto('./');
  await expect(page.getByText('Entreno en curso:')).toBeVisible();
  await nav.getByRole('link', { name: /Rutinas/ }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Full body A' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Full body B' })).toBeVisible();

  // La unidad elegida está en Ajustes
  await nav.getByRole('link', { name: /Más/ }).click();
  await page.getByRole('link', { name: /Ajustes/ }).click();
  await expect(page.getByLabel('Unidad de peso')).toHaveValue('lb');

  // Ayuda: enlace directo a una entrada
  await page.goto('./#/more/help#rpe');
  const rpe = page.getByRole('article', { name: 'RPE' });
  await expect(rpe).toHaveClass(/is-target/);
  await expect(rpe).toBeInViewport();
});
```

Notas:
- El radio de la unidad está oculto visualmente y su `<span>` intercepta el clic: se pulsa la etiqueta (`getByText`), igual que en la prueba de humo con los segmentos de Progreso.
- `page.goto('./#/more/help#rpe')` comprueba el enlace directo en un navegador real (`toBeInViewport`).

- [ ] **Step 3: Ejecutar**

Run: `npm run e2e -- --trace off`
Expected: `3 passed` (humo, Cuerpo y bienvenida).

- [ ] **Step 4: Verificación final completa**

Run: `npm test && TZ=Europe/Madrid npm test && TZ=America/New_York npm test && npm run typecheck && npm run build && npm run e2e -- --trace off`
Expected: todo en verde: la suite completa pasa en las tres zonas horarias, sin errores de tipos, la compilación genera `dist/sw.js` y E2E da `3 passed`.

- [ ] **Step 5: Revisión visual en el móvil (viewport 375 px)**

Con `npm run build && npx vite preview`, en un navegador a 375 × 812 (o con un script de Playwright que haga capturas de página completa), recorrer en una app vacía: bienvenida (los 3 pasos, con «Ver ejercicios» abierto), inicio sin rutinas, Rutinas vacía, Plantillas, Rutinas con una plantilla añadida, Más, Ayuda (con búsqueda sin resultados y con `#/more/help#racha`), Ajustes, entreno en curso y resumen. Comprobar:
- no hay scroll horizontal;
- «Saltar», «Siguiente», «Atrás», «Entendido», «Ver ejercicios», «Usar esta plantilla» y los botones de «Primeros pasos» miden al menos 44 px de alto;
- el buscador de Ayuda tiene letra de 16 px;
- los consejos no tapan nada: en el entreno, la primera tarjeta de ejercicio sigue a la vista bajo el consejo;
- en la bienvenida y en Plantillas, Full body se ve como la opción principal (etiqueta, borde de acento y único botón naranja);
- el enlace directo deja la entrada marcada (borde de acento) arriba de la pantalla;
- en la bienvenida no aparece la barra de pestañas.

Corregir en `src/app/styles/` lo que haga falta.

- [ ] **Step 6: Commit**

```bash
git add e2e/smoke.spec.ts e2e/body.spec.ts e2e/onboarding.spec.ts src/app/styles/
git commit -m "test: E2E de la bienvenida a la primera rutina; las pruebas de humo y de Cuerpo saltan la bienvenida"
```

---

## Después de esta fase

1. Fusionar en `main` y publicar (el workflow de la fase 1 compila y despliega en GitHub Pages).
2. Probar en el móvil real con datos borrados (o en una ventana privada): bienvenida → plantilla → primer entreno; comprobar el enlace directo de la Ayuda y la guía de instalación en iPhone y Android.
3. Comprobar con una copia de seguridad anterior a esta fase que, al restaurarla, la bienvenida no vuelve (los consejos sí, una vez).

## Sobre la fase 3

Este plan se ejecuta **con la fase 3 (Cuerpo) ya fusionada en `main`**. No toca `src/features/body/*`, `src/domain/body*`, `src/domain/photos*`, la compresión de fotos ni `src/domain/backup.ts`/`src/db/backup.ts`. Puntos de contacto:
- `e2e/body.spec.ts` (creado en la tarea 10 de la fase 3): solo se añade el toque en «Saltar» (tarea 10). Sin él fallaría, porque abre la app vacía y pulsa la pestaña Cuerpo.
- `shouldShowWelcome` cuenta `bodyLogs` y `photos` como uso: quien solo usaba Cuerpo no ve la bienvenida al actualizar.
- `src/app/App.tsx`: la fase 3 añade `ComparePhotosPage` y `/body/compare` junto a `BodyPage`; este plan añade sus imports tras `BackupPage`/`HelpPage` y sus rutas junto a `/`, `/routines` y `/more/backup`. Los textos a sustituir no cambian con la fase 3.
- `src/app/App.test.tsx`: el `beforeEach` nuevo (app que ya vio la bienvenida) también cubre el test «el comparador de fotos tiene ruta» de la fase 3, que arranca en `/body/compare` y no pasa por `/`.
- `src/app/styles/components.css` y `screens.css`: la fase 3 añade secciones al final; este plan añade la sección de consejos antes de «Listas» en `components.css` y secciones «Fase 4: …» al final de `screens.css`.
- La pestaña Cuerpo sale en la bienvenida: «Tu peso, tus medidas y tus fotos de progreso».

## Cobertura de la fase

| Requisito | Tareas |
|---|---|
| Bienvenida de como mucho 3 pantallas, saltable, solo si la app no se ha usado (sin entrenos, rutinas, registros corporales, fotos ni ejercicios propios, y sin la marca) | 1, 7 |
| Explica las 5 pestañas y el ciclo rutina → entreno → progreso | 7 |
| Pregunta la unidad (kg/lb) | 7, 10 |
| Ofrece crear rutinas desde plantilla o empezar un entreno libre | 5, 7, 10 |
| Marca guardada en ajustes; «Ver la bienvenida de nuevo» en Ajustes | 1, 8 |
| Nunca interrumpe un entreno en curso ni el aviso «Continuar» | 1, 7 |
| Plantillas Full body 3 días, Torso / Pierna (4 días) y Push / Pull / Legs con ejercicios reales de la biblioteca, series, reps, descanso e incremento sensatos y una línea de para quién son | 2, 5 |
| «Crear desde plantilla» en Rutinas y en la bienvenida; crea rutinas normales y editables en el `order` correcto | 2, 5, 7 |
| Ayuda en Más con glosario (RPE, 1RM estimado, trabajo/calentamiento, superserie, dropset, al fallo, volumen, rango, descanso, progresión, racha, deload), buscador y guías (empezar, sugerencia de peso, copia, instalar en iOS y Android) | 3, 6 |
| Entradas enlazables (`/more/help#rpe`) y `Hint` con «Más en Ayuda», sin abusar | 6, 10 |
| Consejos de primera vez (entreno en curso y primer resumen; Rutinas vacía ya propone las plantillas en su estado vacío), cerrables, guardados y que se restablecen junto a «Ver la bienvenida de nuevo»; nunca un modal en el entreno | 1, 4, 5, 8, 9 |
| Escrituras de ajustes que no se pisan | 1 |
| Copia de seguridad: los campos nuevos se exportan e importan, y las copias antiguas se aceptan (y no devuelven la bienvenida si traen datos) | 1 |
| Tests deterministas y sin depender de la zona horaria; 44 px; campos de 16 px; sin dependencias nuevas | todas, 10 |
