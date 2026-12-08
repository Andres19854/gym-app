# App de gimnasio — Fase 1: base + entrenamiento — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir la PWA instalable con todo lo necesario para entrenar: biblioteca de ejercicios, rutinas, entreno en curso (series, RPE, tipos de serie, superseries, temporizador, sugerencia de progresión), resumen con récords, calculadora de discos, ajustes, copia de seguridad, modo sin conexión y despliegue en GitHub Pages.

**Architecture:** React + TypeScript con Vite. Los datos viven en IndexedDB a través de Dexie. La lógica pura (1RM, récords, progresión, discos, rachas, superseries, validación de copias) está en `src/domain` y se prueba sin React. Las escrituras pasan por funciones de repositorio en `src/db`, y las pantallas leen con `useLiveQuery`, así que se actualizan solas. `vite-plugin-pwa` genera el service worker y el manifest.

**Tech Stack:** React 19, React Router 7 (HashRouter), Dexie 4 + dexie-react-hooks 4, Vite 8, TypeScript 7, vite-plugin-pwa 2, Vitest 5 + jsdom 31 + fake-indexeddb 6 + Testing Library, Playwright 1.63.

**Alcance:** este plan es la **fase 1** del diseño `docs/superpowers/specs/2026-12-08-gym-app-design.md`. Las otras dos fases tendrán su propio plan, escrito cuando esta fase esté terminada:
- **Fase 2 — Progreso:** historial editable, calendario, gráficas por ejercicio con Recharts y volumen semanal (sección 5.3 del diseño).
- **Fase 3 — Cuerpo:** peso, medidas, % de grasa, fotos y comparador (sección 5.4).

El esquema de la base de datos de esta fase ya incluye las tablas `bodyLogs` y `photos`, para que la fase 3 no necesite migración. Las pestañas Progreso y Cuerpo muestran por ahora un texto de "próximamente".

## Global Constraints

- Raíz del proyecto: `/home/user/gym-app`. Todas las rutas de este plan son relativas a ella.
- Node 22. Versiones mayores fijas: `react@19`, `react-dom@19`, `react-router-dom@7`, `dexie@4`, `dexie-react-hooks@4`, `vite@8`, `@vitejs/plugin-react@6`, `typescript@7`, `vite-plugin-pwa@2`, `workbox-window@7`, `vitest@5`, `jsdom@31`, `fake-indexeddb@6`, `@testing-library/react@16`, `@testing-library/user-event@14`, `@testing-library/jest-dom@8`, `@playwright/test@1.63.0` (la versión exacta coincide con el Chromium preinstalado).
- Toda la interfaz está en **español**.
- Los pesos se guardan **siempre en kg**. La conversión a lb solo ocurre al mostrar e introducir datos (`src/domain/units.ts`).
- Enrutado con `HashRouter` y `base: './'` en Vite, para que funcione en GitHub Pages bajo cualquier subruta.
- Tema oscuro. Objetivos táctiles de al menos 44 px (36 px en botones `btn-sm` secundarios).
- `src/domain/**` no importa React ni Dexie. Solo puede importar *tipos* de `src/db/types.ts`.
- Los IDs se generan con `newId()` (`crypto.randomUUID()`).
- No se puede repetir un mismo ejercicio dentro de una rutina ni dentro de un entreno. Las series se identifican por `(workoutId, exerciseId)`.
- Solo puede haber un entreno con `status = 'in_progress'` a la vez.
- Comandos de verificación: `npm test` (Vitest), `npm run typecheck`, `npm run build` y `npm run e2e` (Playwright, desde la tarea 17).

## Estructura de archivos

```
gym-app/
  package.json · tsconfig.json · vite.config.ts · index.html · playwright.config.ts · README.md · .gitignore
  .github/workflows/deploy.yml          Compila, prueba y publica en GitHub Pages
  scripts/make-icons.mjs                Genera los PNG de iconos a partir del SVG
  public/favicon.svg · public/icons/*.png
  e2e/smoke.spec.ts                     Prueba de humo en viewport de móvil
  src/
    main.tsx                            Arranque: semilla de BD, persistencia, render
    vite-env.d.ts
    app/App.tsx                         Rutas (AppRoutes) + HashRouter (App)
    app/BottomNav.tsx                   Navegación inferior de 5 pestañas
    app/UpdatePrompt.tsx                Aviso "Nueva versión disponible"
    app/styles.css                      Todo el CSS (tema oscuro)
    db/types.ts                         Tipos de datos + catálogos (músculos, equipo, tipos de serie)
    db/db.ts                            Esquema Dexie (GymDB) e instancia `db`
    db/id.ts                            newId()
    db/exercises-seed.ts                84 ejercicios precargados
    db/seed.ts                          ensureSeed()
    db/settings.ts                      Ajustes: valores por defecto, lectura, escritura, hook
    db/exercises.ts                     Repositorio de ejercicios + filtro + hooks
    db/routines.ts                      Repositorio de rutinas + validación + hook
    db/workouts.ts                      Repositorio de entrenos y series
    db/backup.ts                        Exportar / importar
    domain/units.ts                     kg↔lb y formato de números
    domain/validation.ts                Lectura y validación de entradas numéricas
    domain/format.ts                    Duraciones, fechas, normalización de texto
    domain/stats.ts                     1RM, volumen, récords
    domain/plates.ts                    Calculadora de discos
    domain/progression.ts               Sugerencia de progresión
    domain/schedule.ts                  Siguiente rutina, semanas, racha, recordatorio de copia
    domain/supersets.ts                 Mover elementos, superseries, descanso tras serie
    domain/backup.ts                    Formato y validación de copias
    components/NumberInput.tsx · Sheet.tsx · ExercisePicker.tsx · useNow.ts
    features/workout/StartPage.tsx · ActiveWorkoutPage.tsx · ExerciseCard.tsx · ExerciseMenu.tsx
    features/workout/SetRow.tsx · RestTimerBar.tsx · useRestTimer.ts · restAlert.ts · SummaryPage.tsx
    features/routines/RoutinesPage.tsx · RoutineEditorPage.tsx
    features/more/MorePage.tsx · LibraryPage.tsx · ExerciseSheet.tsx · PlatesPage.tsx · SettingsPage.tsx · BackupPage.tsx
    features/progress/ProgressPage.tsx  (próximamente, fase 2)
    features/body/BodyPage.tsx          (próximamente, fase 3)
    test/setup.ts · test/db.ts · test/factories.ts · test/render.tsx
```

Los tests viven junto al archivo que prueban (`x.ts` → `x.test.ts`).

---

### Task 1: Proyecto base, estilos y navegación

**Files:**
- Create: `package.json`, `.gitignore`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/vite-env.d.ts`, `src/test/setup.ts`, `src/app/styles.css`, `src/app/App.tsx`, `src/app/BottomNav.tsx`, `src/features/workout/StartPage.tsx`, `src/features/routines/RoutinesPage.tsx`, `src/features/progress/ProgressPage.tsx`, `src/features/body/BodyPage.tsx`, `src/features/more/MorePage.tsx`
- Test: `src/app/App.test.tsx`

**Interfaces:**
- Produces: `AppRoutes()` (rutas sin router, para tests con `MemoryRouter`) y `App()` (con `HashRouter`) en `src/app/App.tsx`. Componentes de página `StartPage`, `RoutinesPage`, `ProgressPage`, `BodyPage`, `MorePage`, cada uno con un `<h1>` de texto `Entrenar`, `Rutinas`, `Progreso`, `Cuerpo` y `Más`. Las clases CSS de `styles.css` las usan todas las tareas siguientes.

- [ ] **Step 1: Crear el proyecto e instalar dependencias**

```bash
cd /home/user/gym-app
npm init -y
npm pkg set name=gym-app version=0.1.0 private=true type=module
npm pkg delete main
npm i react@19 react-dom@19 react-router-dom@7 dexie@4 dexie-react-hooks@4
npm i -D vite@8 @vitejs/plugin-react@6 typescript@7 vitest@5 jsdom@31 fake-indexeddb@6 @testing-library/react@16 @testing-library/user-event@14 @testing-library/jest-dom@8 @types/react@19 @types/react-dom@19
npm pkg set scripts.dev="vite" scripts.build="tsc -p . && vite build" scripts.preview="vite preview" scripts.test="vitest run" scripts.typecheck="tsc -p ."
```

- [ ] **Step 2: Archivos de configuración**

`.gitignore`:
```
node_modules
dist
test-results
playwright-report
```

`tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "types": ["vitest/globals", "@testing-library/jest-dom"]
  },
  "include": ["src"]
}
```

`vite.config.ts`:
```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
```

`index.html`:
```html
<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#0f1115" />
    <title>Gym</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`src/vite-env.d.ts`:
```ts
/// <reference types="vite/client" />
```

`src/test/setup.ts`:
```ts
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
```

- [ ] **Step 3: Escribir el test que falla**

`src/app/App.test.tsx`:
```tsx
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from './App';

test('muestra las 5 pestañas y navega entre ellas', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <AppRoutes />
    </MemoryRouter>,
  );
  const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
  for (const label of ['Entrenar', 'Rutinas', 'Progreso', 'Cuerpo', 'Más']) {
    expect(within(nav).getByRole('link', { name: new RegExp(label) })).toBeInTheDocument();
  }
  await user.click(within(nav).getByRole('link', { name: /Rutinas/ }));
  expect(screen.getByRole('heading', { level: 1, name: 'Rutinas' })).toBeInTheDocument();
  await user.click(within(nav).getByRole('link', { name: /Cuerpo/ }));
  expect(screen.getByRole('heading', { level: 1, name: 'Cuerpo' })).toBeInTheDocument();
});
```

- [ ] **Step 4: Ejecutar el test y comprobar que falla**

Run: `npm test -- src/app/App.test.tsx`
Expected: FAIL con `Failed to resolve import "./App"`.

- [ ] **Step 5: Implementar páginas, navegación y App**

`src/features/workout/StartPage.tsx`:
```tsx
export function StartPage() {
  return (
    <header className="page-header">
      <h1>Entrenar</h1>
    </header>
  );
}
```

`src/features/routines/RoutinesPage.tsx`:
```tsx
export function RoutinesPage() {
  return (
    <header className="page-header">
      <h1>Rutinas</h1>
    </header>
  );
}
```

`src/features/more/MorePage.tsx`:
```tsx
export function MorePage() {
  return (
    <header className="page-header">
      <h1>Más</h1>
    </header>
  );
}
```

`src/features/progress/ProgressPage.tsx`:
```tsx
export function ProgressPage() {
  return (
    <>
      <header className="page-header">
        <h1>Progreso</h1>
      </header>
      <p className="muted">El historial, el calendario, los récords y las gráficas llegan en la fase 2.</p>
    </>
  );
}
```

`src/features/body/BodyPage.tsx`:
```tsx
export function BodyPage() {
  return (
    <>
      <header className="page-header">
        <h1>Cuerpo</h1>
      </header>
      <p className="muted">El peso corporal, las medidas y las fotos de progreso llegan en la fase 3.</p>
    </>
  );
}
```

`src/app/BottomNav.tsx`:
```tsx
import { NavLink } from 'react-router-dom';

const TABS = [
  { to: '/', label: 'Entrenar', icon: '🏋️', end: true },
  { to: '/routines', label: 'Rutinas', icon: '📋', end: false },
  { to: '/progress', label: 'Progreso', icon: '📈', end: false },
  { to: '/body', label: 'Cuerpo', icon: '⚖️', end: false },
  { to: '/more', label: 'Más', icon: '☰', end: false },
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => (isActive ? 'tab active' : 'tab')}>
          <span className="tab-icon" aria-hidden="true">
            {t.icon}
          </span>
          <span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
```

`src/app/App.tsx`:
```tsx
import { HashRouter, Route, Routes } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import { StartPage } from '../features/workout/StartPage';
import { RoutinesPage } from '../features/routines/RoutinesPage';
import { ProgressPage } from '../features/progress/ProgressPage';
import { BodyPage } from '../features/body/BodyPage';
import { MorePage } from '../features/more/MorePage';

export function AppRoutes() {
  return (
    <div className="app">
      <main className="app-main">
        <Routes>
          <Route path="/" element={<StartPage />} />
          <Route path="/routines" element={<RoutinesPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/body" element={<BodyPage />} />
          <Route path="/more" element={<MorePage />} />
        </Routes>
      </main>
      <BottomNav />
    </div>
  );
}

export function App() {
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  );
}
```

`src/main.tsx`:
```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './app/styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

`src/app/styles.css` (hoja completa; la usan todas las tareas):
```css
:root {
  --bg: #0f1115;
  --surface: #181b22;
  --surface-2: #222630;
  --border: #2e3340;
  --text: #e8eaf0;
  --muted: #8b92a5;
  --accent: #4f8cff;
  --accent-text: #fff;
  --success: #2fbf71;
  --danger: #ef5350;
  --warning: #f5a524;
  --radius: 12px;
  --nav-h: 64px;
  color-scheme: dark;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  background: var(--bg);
  color: var(--text);
  -webkit-tap-highlight-color: transparent;
}
* { box-sizing: border-box; }
html, body { margin: 0; min-height: 100%; background: var(--bg); }
body { overscroll-behavior-y: none; }
button, input, select, textarea { font: inherit; color: inherit; }
a { color: var(--accent); }
h1 { font-size: 1.6rem; margin: 0; }
h2 { font-size: 1.15rem; margin: 0 0 8px; }
.app { min-height: 100dvh; }
.app-main {
  padding: calc(env(safe-area-inset-top) + 16px) 16px calc(var(--nav-h) + env(safe-area-inset-bottom) + 96px);
  max-width: 640px;
  margin: 0 auto;
}
.page-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 16px; }
.bottom-nav {
  position: fixed; left: 0; right: 0; bottom: 0;
  height: calc(var(--nav-h) + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);
  display: grid; grid-template-columns: repeat(5, 1fr);
  background: var(--surface); border-top: 1px solid var(--border); z-index: 10;
}
.tab { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: .72rem; color: var(--muted); text-decoration: none; min-height: 44px; }
.tab.active { color: var(--accent); }
.tab-icon { font-size: 1.3rem; }
.card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 14px; margin-bottom: 12px; }
.muted { color: var(--muted); }
.small { font-size: .85rem; }
.block { display: block; }
.row { display: flex; align-items: center; gap: 8px; }
.row.between { justify-content: space-between; }
.stack { display: flex; flex-direction: column; gap: 8px; }
.btn {
  min-height: 44px; padding: 0 16px; border-radius: 10px; border: 1px solid var(--border);
  background: var(--surface-2); cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
  gap: 6px; text-decoration: none; color: var(--text);
}
.btn-primary { background: var(--accent); border-color: var(--accent); color: var(--accent-text); font-weight: 600; }
.btn-danger { color: var(--danger); }
.btn-ghost { background: transparent; border-color: transparent; }
.btn-block { width: 100%; margin-top: 8px; }
.btn-sm { min-height: 36px; padding: 0 10px; font-size: .9rem; }
.btn:disabled { opacity: .5; }
.banner { border-radius: var(--radius); padding: 12px 14px; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.banner-info { background: #1d2b48; }
.banner-warning { background: #3d2f12; }
.list { list-style: none; margin: 0; padding: 0; }
.list-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 4px; border-bottom: 1px solid var(--border); min-height: 52px; }
.list-item button.link { all: unset; cursor: pointer; flex: 1; }
.field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 12px; font-size: .9rem; color: var(--muted); border: 0; padding: 0; }
.input, .select { min-height: 44px; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface-2); color: var(--text); width: 100%; }
.input.invalid { border-color: var(--danger); }
.input-num { text-align: center; padding: 6px 4px; }
.stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; text-align: center; }
.stat-value { font-size: 1.3rem; font-weight: 700; }
.stat-label { font-size: .75rem; color: var(--muted); }
.chip { display: inline-flex; align-items: center; gap: 4px; padding: 6px 10px; border-radius: 999px; background: var(--surface-2); border: 1px solid var(--border); font-size: .85rem; }
.chip-accent { background: #1d2b48; border-color: var(--accent); color: #cfe0ff; cursor: pointer; min-height: 36px; margin: 8px 0; }
.superset-bar { border-left: 3px solid var(--warning); }
.set-head, .set-row { display: grid; grid-template-columns: 34px 1fr 64px 52px 52px 44px; gap: 6px; align-items: center; }
.set-head { font-size: .72rem; color: var(--muted); padding: 8px 0 4px; text-align: center; }
.set-row { padding: 4px 0; border-radius: 8px; }
.set-row.done { background: rgba(47, 191, 113, .12); }
.set-type { min-height: 40px; padding: 0; text-align: center; border-radius: 8px; border: 1px solid var(--border); background: var(--surface-2); font-size: .8rem; }
.set-prev { font-size: .8rem; color: var(--muted); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.check { min-height: 40px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface-2); font-size: 1.1rem; cursor: pointer; }
.check.on { background: var(--success); border-color: var(--success); color: #fff; }
.rest-timer {
  position: fixed; left: 12px; right: 12px; bottom: calc(var(--nav-h) + env(safe-area-inset-bottom) + 8px);
  max-width: 616px; margin: 0 auto; background: var(--surface-2); border: 1px solid var(--accent);
  border-radius: var(--radius); padding: 10px 12px; display: flex; align-items: center; gap: 8px; z-index: 20; overflow: hidden;
}
.rest-timer .clock { font-size: 1.5rem; font-weight: 700; font-variant-numeric: tabular-nums; flex: 1; }
.rest-progress { position: absolute; left: 0; bottom: 0; height: 3px; background: var(--accent); }
.sheet-backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, .6); z-index: 30; display: flex; align-items: flex-end; justify-content: center; }
.sheet { background: var(--surface); width: 100%; max-width: 640px; max-height: 85dvh; overflow-y: auto; border-radius: 16px 16px 0 0; padding: 16px 16px calc(16px + env(safe-area-inset-bottom)); }
.sheet-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.plates { display: flex; flex-wrap: wrap; gap: 6px; }
.plate { padding: 8px 12px; border-radius: 8px; background: var(--surface-2); border: 1px solid var(--border); font-weight: 600; }
.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.grid-5 { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.grid-5 .field { font-size: .7rem; margin-bottom: 0; }
```

- [ ] **Step 6: Ejecutar test, typecheck y build**

Run: `npm test -- src/app/App.test.tsx && npm run typecheck && npm run build`
Expected: test PASS (1 passed), `tsc` sin errores y `dist/index.html` generado.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: proyecto base con navegación inferior y tema oscuro"
```

---

### Task 2: Tipos, base de datos, semilla y ajustes

**Files:**
- Create: `src/db/types.ts`, `src/db/db.ts`, `src/db/id.ts`, `src/db/exercises-seed.ts`, `src/db/settings.ts`, `src/db/seed.ts`, `src/test/db.ts`
- Modify: `src/main.tsx`
- Test: `src/db/seed.test.ts`

**Interfaces:**
- Produces (types.ts): `Muscle`, `MUSCLES`, `muscleLabel(m)`, `Equipment`, `EQUIPMENT`, `equipmentLabel(e)`, `SetType`, `SET_TYPES`, `Exercise`, `RoutineExercise`, `Routine`, `WorkoutExercise`, `Workout`, `WorkoutSet`, `MeasurementKey`, `BodyLog`, `ProgressPhoto`, `Settings`.
- Produces: `db: GymDB` con las tablas `exercises`, `routines`, `workouts`, `sets`, `bodyLogs`, `photos` y `settings`; `newId(): string`; `SEED_EXERCISES: Exercise[]`; `ensureSeed(): Promise<void>`; `DEFAULT_SETTINGS: Settings`; `getSettings(): Promise<Settings>`; `updateSettings(patch: Partial<Omit<Settings,'id'>>): Promise<void>`; `useSettings(): Settings`; `resetDb()` y `resetAndSeed()` para los tests.

- [ ] **Step 1: Tipos**

`src/db/types.ts`:
```ts
export type Muscle =
  | 'pecho' | 'espalda' | 'hombros' | 'trapecio' | 'biceps' | 'triceps' | 'antebrazos'
  | 'cuadriceps' | 'isquios' | 'gluteos' | 'aductores' | 'gemelos' | 'abdominales' | 'lumbares';

export const MUSCLES: { id: Muscle; label: string }[] = [
  { id: 'pecho', label: 'Pecho' },
  { id: 'espalda', label: 'Espalda' },
  { id: 'hombros', label: 'Hombros' },
  { id: 'trapecio', label: 'Trapecio' },
  { id: 'biceps', label: 'Bíceps' },
  { id: 'triceps', label: 'Tríceps' },
  { id: 'antebrazos', label: 'Antebrazos' },
  { id: 'cuadriceps', label: 'Cuádriceps' },
  { id: 'isquios', label: 'Isquiotibiales' },
  { id: 'gluteos', label: 'Glúteos' },
  { id: 'aductores', label: 'Aductores' },
  { id: 'gemelos', label: 'Gemelos' },
  { id: 'abdominales', label: 'Abdominales' },
  { id: 'lumbares', label: 'Lumbares' },
];
export const muscleLabel = (m: Muscle): string => MUSCLES.find((x) => x.id === m)?.label ?? m;

export type Equipment = 'barra' | 'mancuerna' | 'maquina' | 'polea' | 'peso_corporal' | 'kettlebell' | 'otro';
export const EQUIPMENT: { id: Equipment; label: string }[] = [
  { id: 'barra', label: 'Barra' },
  { id: 'mancuerna', label: 'Mancuernas' },
  { id: 'maquina', label: 'Máquina' },
  { id: 'polea', label: 'Polea' },
  { id: 'peso_corporal', label: 'Peso corporal' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'otro', label: 'Otro' },
];
export const equipmentLabel = (e: Equipment): string => EQUIPMENT.find((x) => x.id === e)?.label ?? e;

export type SetType = 'normal' | 'warmup' | 'dropset' | 'failure';
export const SET_TYPES: { id: SetType; short: string; label: string }[] = [
  { id: 'normal', short: '', label: 'Normal' },
  { id: 'warmup', short: 'C', label: 'Calentamiento' },
  { id: 'dropset', short: 'D', label: 'Dropset' },
  { id: 'failure', short: 'F', label: 'Al fallo' },
];

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  equipment: Equipment;
  isCustom: boolean;
  archived: boolean;
  notes?: string;
}

export interface RoutineExercise {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  incrementKg: number;
  supersetGroup?: string;
  targetWeightKg?: number;
}

export interface Routine {
  id: string;
  name: string;
  order: number;
  createdAt: number;
  updatedAt: number;
  exercises: RoutineExercise[];
}

/** Copia de la configuración del ejercicio en la rutina, congelada al empezar el entreno. */
export interface WorkoutExercise {
  exerciseId: string;
  repMin: number;
  repMax: number;
  restSec: number;
  incrementKg: number;
  supersetGroup?: string;
  note?: string;
}

export interface Workout {
  id: string;
  routineId?: string;
  name: string;
  startedAt: number;
  endedAt?: number;
  status: 'in_progress' | 'finished';
  notes?: string;
  exercises: WorkoutExercise[];
}

export interface WorkoutSet {
  id: string;
  workoutId: string;
  exerciseId: string;
  index: number;
  weightKg: number;
  reps: number;
  type: SetType;
  rpe?: number;
  completed: boolean;
  completedAt?: number;
}

export type MeasurementKey = 'cintura' | 'pecho' | 'brazo' | 'muslo' | 'cadera' | 'cuello' | 'gemelo';

export interface BodyLog {
  id: string;
  date: number;
  weightKg?: number;
  bodyFatPct?: number;
  measurements?: Partial<Record<MeasurementKey, number>>;
}

export interface ProgressPhoto {
  id: string;
  date: number;
  pose: 'frente' | 'lado' | 'espalda';
  blob: Blob;
}

export interface Settings {
  id: 'settings';
  unit: 'kg' | 'lb';
  defaultRestSec: number;
  defaultIncrementKg: number;
  barKg: number;
  availablePlatesKg: number[];
  vibration: boolean;
  lastBackupAt?: number;
}
```

- [ ] **Step 2: Escribir el test que falla**

`src/db/seed.test.ts`:
```ts
import { db } from './db';
import { ensureSeed } from './seed';
import { DEFAULT_SETTINGS, getSettings, updateSettings } from './settings';
import { SEED_EXERCISES } from './exercises-seed';
import { resetDb } from '../test/db';

beforeEach(resetDb);

test('la biblioteca precargada tiene al menos 80 ejercicios con ids y nombres únicos', () => {
  expect(SEED_EXERCISES.length).toBeGreaterThanOrEqual(80);
  expect(new Set(SEED_EXERCISES.map((e) => e.id)).size).toBe(SEED_EXERCISES.length);
  expect(new Set(SEED_EXERCISES.map((e) => e.name)).size).toBe(SEED_EXERCISES.length);
  expect(SEED_EXERCISES.every((e) => !e.isCustom && !e.archived)).toBe(true);
});

test('ensureSeed carga ejercicios y ajustes una sola vez', async () => {
  await ensureSeed();
  await ensureSeed();
  expect(await db.exercises.count()).toBe(SEED_EXERCISES.length);
  expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
});

test('getSettings devuelve los valores por defecto si no hay nada guardado', async () => {
  expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
});

test('updateSettings guarda cambios parciales', async () => {
  await ensureSeed();
  await updateSettings({ unit: 'lb', barKg: 15 });
  const s = await getSettings();
  expect(s.unit).toBe('lb');
  expect(s.barKg).toBe(15);
  expect(s.defaultRestSec).toBe(90);
});
```

- [ ] **Step 3: Ejecutar el test y comprobar que falla**

Run: `npm test -- src/db/seed.test.ts`
Expected: FAIL con `Failed to resolve import "./db"`.

- [ ] **Step 4: Implementar BD, id, semilla y ajustes**

`src/db/db.ts`:
```ts
import Dexie, { type EntityTable } from 'dexie';
import type { BodyLog, Exercise, ProgressPhoto, Routine, Settings, Workout, WorkoutSet } from './types';

export class GymDB extends Dexie {
  declare exercises: EntityTable<Exercise, 'id'>;
  declare routines: EntityTable<Routine, 'id'>;
  declare workouts: EntityTable<Workout, 'id'>;
  declare sets: EntityTable<WorkoutSet, 'id'>;
  declare bodyLogs: EntityTable<BodyLog, 'id'>;
  declare photos: EntityTable<ProgressPhoto, 'id'>;
  declare settings: EntityTable<Settings, 'id'>;

  constructor(name = 'gym-app') {
    super(name);
    this.version(1).stores({
      exercises: 'id, name, primaryMuscle',
      routines: 'id, order',
      workouts: 'id, startedAt, status, routineId',
      sets: 'id, workoutId, [exerciseId+completedAt]',
      bodyLogs: 'id, date',
      photos: 'id, date',
      settings: 'id',
    });
  }
}

export const db = new GymDB();
```

`src/db/id.ts`:
```ts
export const newId = (): string => crypto.randomUUID();
```

`src/db/exercises-seed.ts`:
```ts
import type { Equipment, Exercise, Muscle } from './types';

type Row = [id: string, name: string, primary: Muscle, equipment: Equipment, secondary?: Muscle[]];

const ROWS: Row[] = [
  // Pecho
  ['press-banca', 'Press de banca', 'pecho', 'barra', ['triceps', 'hombros']],
  ['press-inclinado-barra', 'Press inclinado con barra', 'pecho', 'barra', ['hombros', 'triceps']],
  ['press-declinado', 'Press declinado', 'pecho', 'barra', ['triceps']],
  ['press-banca-mancuernas', 'Press de banca con mancuernas', 'pecho', 'mancuerna', ['triceps', 'hombros']],
  ['press-inclinado-mancuernas', 'Press inclinado con mancuernas', 'pecho', 'mancuerna', ['hombros', 'triceps']],
  ['aperturas-mancuernas', 'Aperturas con mancuernas', 'pecho', 'mancuerna'],
  ['cruce-poleas', 'Cruce de poleas', 'pecho', 'polea'],
  ['contractor-pecho', 'Contractor de pecho', 'pecho', 'maquina'],
  ['press-pecho-maquina', 'Press de pecho en máquina', 'pecho', 'maquina', ['triceps']],
  ['fondos-pecho', 'Fondos para pecho', 'pecho', 'peso_corporal', ['triceps', 'hombros']],
  ['flexiones', 'Flexiones', 'pecho', 'peso_corporal', ['triceps', 'hombros']],
  // Espalda y cadena posterior
  ['dominadas', 'Dominadas', 'espalda', 'peso_corporal', ['biceps']],
  ['dominadas-supinas', 'Dominadas supinas', 'espalda', 'peso_corporal', ['biceps']],
  ['jalon-pecho', 'Jalón al pecho', 'espalda', 'polea', ['biceps']],
  ['jalon-estrecho', 'Jalón con agarre estrecho', 'espalda', 'polea', ['biceps']],
  ['remo-barra', 'Remo con barra', 'espalda', 'barra', ['biceps', 'lumbares']],
  ['remo-mancuerna', 'Remo con mancuerna', 'espalda', 'mancuerna', ['biceps']],
  ['remo-polea-baja', 'Remo en polea baja', 'espalda', 'polea', ['biceps']],
  ['remo-maquina', 'Remo en máquina', 'espalda', 'maquina', ['biceps']],
  ['remo-t', 'Remo en T', 'espalda', 'barra', ['biceps']],
  ['remo-invertido', 'Remo invertido', 'espalda', 'peso_corporal', ['biceps']],
  ['pullover-polea', 'Pullover en polea', 'espalda', 'polea'],
  ['peso-muerto', 'Peso muerto', 'lumbares', 'barra', ['gluteos', 'isquios', 'espalda', 'trapecio']],
  ['peso-muerto-sumo', 'Peso muerto sumo', 'gluteos', 'barra', ['cuadriceps', 'isquios', 'lumbares', 'aductores']],
  ['hiperextensiones', 'Hiperextensiones', 'lumbares', 'peso_corporal', ['gluteos', 'isquios']],
  // Hombros y trapecio
  ['press-militar', 'Press militar', 'hombros', 'barra', ['triceps']],
  ['press-hombro-mancuernas', 'Press de hombro con mancuernas', 'hombros', 'mancuerna', ['triceps']],
  ['press-arnold', 'Press Arnold', 'hombros', 'mancuerna', ['triceps']],
  ['press-hombro-maquina', 'Press de hombro en máquina', 'hombros', 'maquina', ['triceps']],
  ['elevaciones-laterales', 'Elevaciones laterales', 'hombros', 'mancuerna'],
  ['elevaciones-laterales-polea', 'Elevaciones laterales en polea', 'hombros', 'polea'],
  ['elevaciones-frontales', 'Elevaciones frontales', 'hombros', 'mancuerna'],
  ['pajaros', 'Pájaros', 'hombros', 'mancuerna', ['trapecio']],
  ['contractor-inverso', 'Contractor inverso', 'hombros', 'maquina', ['trapecio']],
  ['face-pull', 'Face pull', 'hombros', 'polea', ['trapecio']],
  ['remo-al-menton', 'Remo al mentón', 'hombros', 'barra', ['trapecio']],
  ['encogimientos-barra', 'Encogimientos con barra', 'trapecio', 'barra'],
  ['encogimientos-mancuernas', 'Encogimientos con mancuernas', 'trapecio', 'mancuerna'],
  // Bíceps
  ['curl-barra', 'Curl con barra', 'biceps', 'barra', ['antebrazos']],
  ['curl-barra-z', 'Curl con barra Z', 'biceps', 'barra', ['antebrazos']],
  ['curl-mancuernas', 'Curl con mancuernas', 'biceps', 'mancuerna', ['antebrazos']],
  ['curl-martillo', 'Curl martillo', 'biceps', 'mancuerna', ['antebrazos']],
  ['curl-predicador', 'Curl predicador', 'biceps', 'maquina'],
  ['curl-polea', 'Curl en polea', 'biceps', 'polea'],
  ['curl-inclinado', 'Curl inclinado con mancuernas', 'biceps', 'mancuerna'],
  ['curl-concentrado', 'Curl concentrado', 'biceps', 'mancuerna'],
  // Tríceps
  ['press-frances', 'Press francés', 'triceps', 'barra'],
  ['extension-polea', 'Extensión de tríceps en polea', 'triceps', 'polea'],
  ['extension-cuerda', 'Extensión de tríceps con cuerda', 'triceps', 'polea'],
  ['extension-sobre-cabeza', 'Extensión de tríceps sobre la cabeza', 'triceps', 'mancuerna'],
  ['fondos-triceps', 'Fondos para tríceps', 'triceps', 'peso_corporal', ['pecho', 'hombros']],
  ['press-cerrado', 'Press de banca agarre cerrado', 'triceps', 'barra', ['pecho']],
  ['patada-triceps', 'Patada de tríceps', 'triceps', 'mancuerna'],
  // Antebrazos
  ['curl-muneca', 'Curl de muñeca', 'antebrazos', 'barra'],
  ['curl-inverso', 'Curl inverso', 'antebrazos', 'barra', ['biceps']],
  // Pierna
  ['sentadilla', 'Sentadilla', 'cuadriceps', 'barra', ['gluteos', 'aductores', 'lumbares']],
  ['sentadilla-frontal', 'Sentadilla frontal', 'cuadriceps', 'barra', ['gluteos']],
  ['sentadilla-smith', 'Sentadilla en Smith', 'cuadriceps', 'maquina', ['gluteos']],
  ['sentadilla-goblet', 'Sentadilla goblet', 'cuadriceps', 'kettlebell', ['gluteos']],
  ['sentadilla-bulgara', 'Sentadilla búlgara', 'cuadriceps', 'mancuerna', ['gluteos']],
  ['prensa', 'Prensa de piernas', 'cuadriceps', 'maquina', ['gluteos']],
  ['hack-squat', 'Sentadilla hack', 'cuadriceps', 'maquina', ['gluteos']],
  ['extension-cuadriceps', 'Extensión de cuádriceps', 'cuadriceps', 'maquina'],
  ['zancadas', 'Zancadas', 'cuadriceps', 'mancuerna', ['gluteos']],
  ['peso-muerto-rumano', 'Peso muerto rumano', 'isquios', 'barra', ['gluteos', 'lumbares']],
  ['curl-femoral-tumbado', 'Curl femoral tumbado', 'isquios', 'maquina'],
  ['curl-femoral-sentado', 'Curl femoral sentado', 'isquios', 'maquina'],
  ['buenos-dias', 'Buenos días', 'isquios', 'barra', ['lumbares', 'gluteos']],
  ['hip-thrust', 'Hip thrust', 'gluteos', 'barra', ['isquios']],
  ['puente-gluteo', 'Puente de glúteo', 'gluteos', 'peso_corporal', ['isquios']],
  ['patada-gluteo-polea', 'Patada de glúteo en polea', 'gluteos', 'polea'],
  ['abductores-maquina', 'Abductores en máquina', 'gluteos', 'maquina'],
  ['aductores-maquina', 'Aductores en máquina', 'aductores', 'maquina'],
  ['kettlebell-swing', 'Swing con kettlebell', 'gluteos', 'kettlebell', ['isquios', 'lumbares']],
  ['gemelos-pie', 'Elevación de gemelos de pie', 'gemelos', 'maquina'],
  ['gemelos-sentado', 'Elevación de gemelos sentado', 'gemelos', 'maquina'],
  ['gemelos-prensa', 'Gemelos en prensa', 'gemelos', 'maquina'],
  // Core
  ['crunch', 'Crunch abdominal', 'abdominales', 'peso_corporal'],
  ['crunch-polea', 'Crunch en polea', 'abdominales', 'polea'],
  ['crunch-maquina', 'Crunch en máquina', 'abdominales', 'maquina'],
  ['elevacion-piernas', 'Elevación de piernas colgado', 'abdominales', 'peso_corporal'],
  ['plancha', 'Plancha', 'abdominales', 'peso_corporal'],
  ['rueda-abdominal', 'Rueda abdominal', 'abdominales', 'otro'],
  ['russian-twist', 'Giros rusos', 'abdominales', 'peso_corporal'],
];

export const SEED_EXERCISES: Exercise[] = ROWS.map(([id, name, primaryMuscle, equipment, secondaryMuscles = []]) => ({
  id,
  name,
  primaryMuscle,
  equipment,
  secondaryMuscles,
  isCustom: false,
  archived: false,
}));
```

`src/db/settings.ts`:
```ts
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import type { Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  unit: 'kg',
  defaultRestSec: 90,
  defaultIncrementKg: 2.5,
  barKg: 20,
  availablePlatesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
  vibration: true,
};

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get('settings')) ?? DEFAULT_SETTINGS;
}

export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<void> {
  const current = await getSettings();
  await db.settings.put({ ...current, ...patch, id: 'settings' });
}

export function useSettings(): Settings {
  return useLiveQuery(() => getSettings(), [], DEFAULT_SETTINGS);
}
```

`src/db/seed.ts`:
```ts
import { db } from './db';
import { SEED_EXERCISES } from './exercises-seed';
import { DEFAULT_SETTINGS } from './settings';

export async function ensureSeed(): Promise<void> {
  await db.transaction('rw', db.exercises, db.settings, async () => {
    if ((await db.exercises.count()) === 0) await db.exercises.bulkAdd(SEED_EXERCISES);
    if (!(await db.settings.get('settings'))) await db.settings.put(DEFAULT_SETTINGS);
  });
}
```

`src/test/db.ts`:
```ts
import { db } from '../db/db';
import { ensureSeed } from '../db/seed';

export async function resetDb(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
  });
  localStorage.clear();
}

export async function resetAndSeed(): Promise<void> {
  await resetDb();
  await ensureSeed();
}
```

Sustituir `src/main.tsx` por:
```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { ensureSeed } from './db/seed';
import './app/styles.css';

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

ensureSeed()
  .catch((err) => console.error('No se pudo preparar la base de datos', err))
  .finally(render);
```

- [ ] **Step 5: Ejecutar tests y typecheck**

Run: `npm test && npm run typecheck`
Expected: todos los tests PASS (5 passed) y `tsc` sin errores.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: esquema IndexedDB, biblioteca precargada y ajustes"
```

---

### Task 3: Dominio — unidades, validación y formato

**Files:**
- Create: `src/domain/units.ts`, `src/domain/validation.ts`, `src/domain/format.ts`
- Test: `src/domain/units.test.ts`, `src/domain/validation.test.ts`, `src/domain/format.test.ts`

**Interfaces:**
- Produces: `Unit = 'kg'|'lb'`, `LB_PER_KG`, `toDisplay(kg, unit): number`, `fromDisplay(value, unit): number`, `formatNumber(n): string`, `formatWeight(kg, unit): string`; `parseDecimal(text): number|null`, `isValidWeight(kg)`, `isValidReps(r)`, `isValidRpe(r)`; `formatClock(sec)`, `formatDuration(ms)`, `formatDate(ts)`, `isoDate(ts)`, `normalizeText(s)`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/domain/units.test.ts`:
```ts
import { formatWeight, fromDisplay, toDisplay } from './units';

test('kg se muestra tal cual (2 decimales)', () => {
  expect(toDisplay(100, 'kg')).toBe(100);
  expect(toDisplay(61.234, 'kg')).toBe(61.23);
});

test('lb convierte y redondea a 1 decimal', () => {
  expect(toDisplay(100, 'lb')).toBe(220.5);
  expect(fromDisplay(220.5, 'lb')).toBeCloseTo(100, 1);
  expect(fromDisplay(60, 'kg')).toBe(60);
});

test('formatWeight usa coma decimal y la unidad', () => {
  expect(formatWeight(62.5, 'kg')).toBe('62,5 kg');
  expect(formatWeight(100, 'lb')).toBe('220,5 lb');
});
```

`src/domain/validation.test.ts`:
```ts
import { isValidReps, isValidRpe, isValidWeight, parseDecimal } from './validation';

test('parseDecimal acepta coma o punto y hasta 2 decimales', () => {
  expect(parseDecimal('62,5')).toBe(62.5);
  expect(parseDecimal(' 62.5 ')).toBe(62.5);
  expect(parseDecimal('10')).toBe(10);
  expect(parseDecimal('1,25')).toBe(1.25);
});

test('parseDecimal rechaza entradas no válidas', () => {
  for (const bad of ['', 'abc', '-5', '1.234', '1,2,3', '5kg']) expect(parseDecimal(bad)).toBeNull();
});

test('validaciones de peso, reps y RPE', () => {
  expect(isValidWeight(0)).toBe(true);
  expect(isValidWeight(-1)).toBe(false);
  expect(isValidWeight(1001)).toBe(false);
  expect(isValidReps(8)).toBe(true);
  expect(isValidReps(0)).toBe(true);
  expect(isValidReps(8.5)).toBe(false);
  expect(isValidReps(101)).toBe(false);
  expect(isValidRpe(8.5)).toBe(true);
  expect(isValidRpe(10)).toBe(true);
  expect(isValidRpe(8.3)).toBe(false);
  expect(isValidRpe(5)).toBe(false);
});
```

`src/domain/format.test.ts`:
```ts
import { formatClock, formatDuration, isoDate, normalizeText } from './format';

test('formatClock', () => {
  expect(formatClock(90)).toBe('1:30');
  expect(formatClock(5)).toBe('0:05');
  expect(formatClock(-3)).toBe('0:00');
});

test('formatDuration', () => {
  expect(formatDuration(3_723_000)).toBe('1:02:03');
  expect(formatDuration(45_000)).toBe('0:45');
});

test('isoDate usa la fecha local', () => {
  expect(isoDate(new Date(2026, 0, 5, 23, 30).getTime())).toBe('2026-01-05');
});

test('normalizeText quita tildes y pasa a minúsculas', () => {
  expect(normalizeText('Extensión de TRÍCEPS')).toBe('extension de triceps');
});
```

- [ ] **Step 2: Ejecutar y comprobar que fallan**

Run: `npm test -- src/domain`
Expected: FAIL, no se resuelven `./units`, `./validation` ni `./format`.

- [ ] **Step 3: Implementar**

`src/domain/units.ts`:
```ts
export type Unit = 'kg' | 'lb';
export const LB_PER_KG = 2.20462;

function round(n: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

export function toDisplay(kg: number, unit: Unit): number {
  return unit === 'kg' ? round(kg, 2) : round(kg * LB_PER_KG, 1);
}

export function fromDisplay(value: number, unit: Unit): number {
  return unit === 'kg' ? value : value / LB_PER_KG;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('es-ES', { maximumFractionDigits: 2 });
}

export function formatWeight(kg: number, unit: Unit): string {
  return `${formatNumber(toDisplay(kg, unit))} ${unit}`;
}
```

`src/domain/validation.ts`:
```ts
export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Number(s);
}

export function isValidWeight(kg: number): boolean {
  return Number.isFinite(kg) && kg >= 0 && kg <= 1000;
}

export function isValidReps(reps: number): boolean {
  return Number.isInteger(reps) && reps >= 0 && reps <= 100;
}

export function isValidRpe(rpe: number): boolean {
  return rpe >= 6 && rpe <= 10 && Math.round(rpe * 2) === rpe * 2;
}
```

`src/domain/format.ts`:
```ts
const pad = (n: number): string => String(n).padStart(2, '0');

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function isoDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function normalizeText(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}
```

- [ ] **Step 4: Ejecutar y comprobar que pasan**

Run: `npm test -- src/domain && npm run typecheck`
Expected: PASS (10 tests) y `tsc` sin errores.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: unidades, validación de entradas y formato"
```

---

### Task 4: Dominio — 1RM, volumen, récords, discos y progresión

**Files:**
- Create: `src/domain/stats.ts`, `src/domain/plates.ts`, `src/domain/progression.ts`
- Test: `src/domain/stats.test.ts`, `src/domain/plates.test.ts`, `src/domain/progression.test.ts`

**Interfaces:**
- Consumes: tipos `WorkoutSet`, `SetType`, `Equipment` de `src/db/types.ts`.
- Produces:
  - `isWorkSet(s)`, `estimate1RM(weightKg, reps): number|null`, `totalVolume(sets): number`, `RECORD_REPS`, `ExerciseRecords`, `computeRecords(sets): ExerciseRecords`, `RecordHit`, `findNewRecords(previous, current): RecordHit[]`. `previous` y `current` son series con `workoutId`, `weightKg`, `reps`, `type` y `completed`.
  - `PlateResult { perSide: number[]; achievedKg: number; remainderKg: number }` y `calculatePlates(totalKg, barKg, platesKg): PlateResult`.
  - `Suggestion { kind: 'increase'|'keep'; weightKg: number; reps: number }`, `ProgressionInput`, `suggestProgression(input): Suggestion|null` y `applySuggestion(sets, suggestion): { id; weightKg; reps }[]`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/domain/stats.test.ts`:
```ts
import type { SetType } from '../db/types';
import { computeRecords, estimate1RM, findNewRecords, totalVolume } from './stats';

const s = (workoutId: string, weightKg: number, reps: number, type: SetType = 'normal', completed = true) => ({
  workoutId, weightKg, reps, type, completed,
});

test('estimate1RM con la fórmula de Epley', () => {
  expect(estimate1RM(100, 1)).toBe(100);
  expect(estimate1RM(100, 10)).toBeCloseTo(133.33, 2);
  expect(estimate1RM(100, 0)).toBeNull();
  expect(estimate1RM(100, 13)).toBeNull();
  expect(estimate1RM(0, 5)).toBeNull();
});

test('totalVolume ignora calentamientos y series sin completar', () => {
  expect(totalVolume([s('a', 100, 5), s('a', 40, 10, 'warmup'), s('a', 100, 5, 'normal', false)])).toBe(500);
});

test('computeRecords', () => {
  const r = computeRecords([s('a', 100, 5), s('a', 80, 10), s('b', 105, 3)]);
  expect(r.best1RM).toBeCloseTo(116.67, 2);
  expect(r.bestWeightForReps).toEqual({ 1: 105, 3: 105, 5: 100, 8: 80, 10: 80, 12: null });
  expect(r.bestSessionVolume).toBe(1300);
});

test('computeRecords sin series devuelve nulos', () => {
  const r = computeRecords([]);
  expect(r.best1RM).toBeNull();
  expect(r.bestSessionVolume).toBeNull();
});

test('findNewRecords detecta 1RM, el récord de reps más alto y volumen', () => {
  const hits = findNewRecords([s('a', 60, 8)], [s('b', 70, 8)]);
  expect(hits).toEqual([
    { kind: '1rm', valueKg: expect.closeTo(88.67, 2) },
    { kind: 'reps', reps: 8, valueKg: 70 },
    { kind: 'volume', valueKg: 560 },
  ]);
});

test('findNewRecords sin historial previo o sin mejora no devuelve nada', () => {
  expect(findNewRecords([], [s('b', 70, 8)])).toEqual([]);
  expect(findNewRecords([s('a', 80, 8)], [s('b', 70, 8)])).toEqual([]);
});
```

`src/domain/plates.test.ts`:
```ts
import { calculatePlates } from './plates';

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

test('peso exacto', () => {
  expect(calculatePlates(100, 20, PLATES)).toEqual({ perSide: [25, 15], achievedKg: 100, remainderKg: 0 });
  expect(calculatePlates(62.5, 20, PLATES)).toEqual({ perSide: [20, 1.25], achievedKg: 62.5, remainderKg: 0 });
  expect(calculatePlates(140, 20, PLATES)).toEqual({ perSide: [25, 25, 10], achievedKg: 140, remainderKg: 0 });
});

test('peso no montable devuelve el más cercano por debajo', () => {
  expect(calculatePlates(61, 20, PLATES)).toEqual({ perSide: [20], achievedKg: 60, remainderKg: 1 });
});

test('peso menor que la barra', () => {
  expect(calculatePlates(15, 20, PLATES)).toEqual({ perSide: [], achievedKg: 20, remainderKg: -5 });
});

test('discos desordenados', () => {
  expect(calculatePlates(60, 20, [5, 20, 10]).perSide).toEqual([20]);
});
```

`src/domain/progression.test.ts`:
```ts
import type { Equipment, SetType } from '../db/types';
import { applySuggestion, suggestProgression } from './progression';

const base = {
  repMin: 8, repMax: 12, incrementKg: 2.5, equipment: 'barra' as Equipment, barKg: 20,
  platesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
};
const set = (weightKg: number, reps: number, type: SetType = 'normal', completed = true) => ({ weightKg, reps, type, completed });

test('sube el peso si todas las series de trabajo llegaron al máximo del rango', () => {
  expect(suggestProgression({ ...base, lastSets: [set(40, 12, 'warmup'), set(60, 12), set(60, 12)] }))
    .toEqual({ kind: 'increase', weightKg: 62.5, reps: 8 });
});

test('mantiene el peso y pide una rep más si alguna serie se quedó corta', () => {
  expect(suggestProgression({ ...base, lastSets: [set(60, 12), set(60, 12), set(60, 10)] }))
    .toEqual({ kind: 'keep', weightKg: 60, reps: 11 });
});

test('usa solo las series con el peso más alto', () => {
  expect(suggestProgression({ ...base, lastSets: [set(60, 12), set(65, 9)] }))
    .toEqual({ kind: 'keep', weightKg: 65, reps: 10 });
});

test('con barra redondea al siguiente peso montable', () => {
  expect(suggestProgression({ ...base, incrementKg: 1, lastSets: [set(60, 12)] }))
    .toEqual({ kind: 'increase', weightKg: 62.5, reps: 8 });
});

test('sin barra no redondea', () => {
  expect(suggestProgression({ ...base, equipment: 'mancuerna', incrementKg: 2, lastSets: [set(20, 12), set(20, 12)] }))
    .toEqual({ kind: 'increase', weightKg: 22, reps: 8 });
});

test('sin historial o sin series completadas no sugiere nada', () => {
  expect(suggestProgression({ ...base, lastSets: [] })).toBeNull();
  expect(suggestProgression({ ...base, lastSets: [set(60, 12, 'normal', false)] })).toBeNull();
});

test('applySuggestion solo cambia series pendientes que no son de calentamiento', () => {
  const sets = [
    { id: 'w', type: 'warmup' as SetType, completed: false },
    { id: 'a', type: 'normal' as SetType, completed: true },
    { id: 'b', type: 'normal' as SetType, completed: false },
    { id: 'c', type: 'failure' as SetType, completed: false },
  ];
  expect(applySuggestion(sets, { kind: 'increase', weightKg: 62.5, reps: 8 })).toEqual([
    { id: 'b', weightKg: 62.5, reps: 8 },
    { id: 'c', weightKg: 62.5, reps: 8 },
  ]);
});
```

- [ ] **Step 2: Ejecutar y comprobar que fallan**

Run: `npm test -- src/domain`
Expected: FAIL, no se resuelven `./stats`, `./plates` ni `./progression`.

- [ ] **Step 3: Implementar**

`src/domain/stats.ts`:
```ts
import type { WorkoutSet } from '../db/types';

type SetLike = Pick<WorkoutSet, 'weightKg' | 'reps' | 'type' | 'completed'>;
export type RecordSet = SetLike & Pick<WorkoutSet, 'workoutId'>;

export function isWorkSet(s: Pick<WorkoutSet, 'type' | 'completed'>): boolean {
  return s.completed && s.type !== 'warmup';
}

export function estimate1RM(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps < 1 || reps > 12) return null;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

export function totalVolume(sets: SetLike[]): number {
  return sets.filter(isWorkSet).reduce((sum, s) => sum + s.weightKg * s.reps, 0);
}

export const RECORD_REPS = [1, 3, 5, 8, 10, 12] as const;

export interface ExerciseRecords {
  best1RM: number | null;
  /** Mejor peso levantado en una serie de al menos N repeticiones. */
  bestWeightForReps: Record<number, number | null>;
  bestSessionVolume: number | null;
}

export function computeRecords(sets: RecordSet[]): ExerciseRecords {
  let best1RM: number | null = null;
  const bestWeightForReps: Record<number, number | null> = {};
  for (const r of RECORD_REPS) bestWeightForReps[r] = null;
  const volumeBySession = new Map<string, number>();

  for (const s of sets.filter(isWorkSet)) {
    const e = estimate1RM(s.weightKg, s.reps);
    if (e !== null && (best1RM === null || e > best1RM)) best1RM = e;
    for (const r of RECORD_REPS) {
      const current = bestWeightForReps[r];
      if (s.reps >= r && s.weightKg > 0 && (current === null || s.weightKg > current)) bestWeightForReps[r] = s.weightKg;
    }
    volumeBySession.set(s.workoutId, (volumeBySession.get(s.workoutId) ?? 0) + s.weightKg * s.reps);
  }

  const volumes = [...volumeBySession.values()].filter((v) => v > 0);
  return { best1RM, bestWeightForReps, bestSessionVolume: volumes.length ? Math.max(...volumes) : null };
}

export type RecordHit =
  | { kind: '1rm'; valueKg: number }
  | { kind: 'reps'; reps: number; valueKg: number }
  | { kind: 'volume'; valueKg: number };

/** Récords de `current` que superan a todo `previous`. Sin historial previo no hay récords. */
export function findNewRecords(previous: RecordSet[], current: RecordSet[]): RecordHit[] {
  const before = computeRecords(previous);
  const now = computeRecords(current);
  const hits: RecordHit[] = [];

  if (before.best1RM !== null && now.best1RM !== null && now.best1RM > before.best1RM) {
    hits.push({ kind: '1rm', valueKg: now.best1RM });
  }
  let repsHit: RecordHit | null = null;
  for (const r of RECORD_REPS) {
    const b = before.bestWeightForReps[r];
    const n = now.bestWeightForReps[r];
    if (b !== null && n !== null && n > b) repsHit = { kind: 'reps', reps: r, valueKg: n };
  }
  if (repsHit) hits.push(repsHit);
  if (before.bestSessionVolume !== null && now.bestSessionVolume !== null && now.bestSessionVolume > before.bestSessionVolume) {
    hits.push({ kind: 'volume', valueKg: now.bestSessionVolume });
  }
  return hits;
}
```

`src/domain/plates.ts`:
```ts
export interface PlateResult {
  perSide: number[];
  achievedKg: number;
  /** totalKg − achievedKg (negativo si el objetivo es menor que la barra). */
  remainderKg: number;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

export function calculatePlates(totalKg: number, barKg: number, platesKg: number[]): PlateResult {
  const sorted = [...platesKg].sort((a, b) => b - a);
  let remainingG = Math.round(Math.max(0, (totalKg - barKg) / 2) * 1000);
  const perSide: number[] = [];
  for (const plate of sorted) {
    const g = Math.round(plate * 1000);
    if (g <= 0) continue;
    while (remainingG >= g) {
      perSide.push(plate);
      remainingG -= g;
    }
  }
  const achievedKg = round2(barKg + 2 * perSide.reduce((a, b) => a + b, 0));
  return { perSide, achievedKg, remainderKg: round2(totalKg - achievedKg) };
}
```

`src/domain/progression.ts`:
```ts
import type { Equipment, WorkoutSet } from '../db/types';

export interface Suggestion {
  kind: 'increase' | 'keep';
  weightKg: number;
  reps: number;
}

export interface ProgressionInput {
  lastSets: Pick<WorkoutSet, 'weightKg' | 'reps' | 'type' | 'completed'>[];
  repMin: number;
  repMax: number;
  incrementKg: number;
  equipment: Equipment;
  barKg: number;
  platesKg: number[];
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

export function suggestProgression(input: ProgressionInput): Suggestion | null {
  const work = input.lastSets.filter((s) => s.completed && (s.type === 'normal' || s.type === 'failure'));
  if (work.length === 0) return null;

  const top = Math.max(...work.map((s) => s.weightKg));
  const topSets = work.filter((s) => s.weightKg === top);

  if (topSets.every((s) => s.reps >= input.repMax)) {
    let next = top + input.incrementKg;
    if (input.equipment === 'barra' && input.platesKg.length > 0) {
      const step = 2 * Math.min(...input.platesKg);
      next = input.barKg + Math.ceil((next - input.barKg) / step - 1e-9) * step;
    }
    return { kind: 'increase', weightKg: round2(next), reps: input.repMin };
  }

  const minReps = Math.min(...topSets.map((s) => s.reps));
  return { kind: 'keep', weightKg: top, reps: Math.min(input.repMax, Math.max(input.repMin, minReps + 1)) };
}

export function applySuggestion(
  sets: Pick<WorkoutSet, 'id' | 'type' | 'completed'>[],
  suggestion: Suggestion,
): { id: string; weightKg: number; reps: number }[] {
  return sets
    .filter((s) => !s.completed && s.type !== 'warmup')
    .map((s) => ({ id: s.id, weightKg: suggestion.weightKg, reps: suggestion.reps }));
}
```

- [ ] **Step 4: Ejecutar y comprobar que pasan**

Run: `npm test -- src/domain && npm run typecheck`
Expected: PASS (todos los tests de `src/domain`) y `tsc` sin errores.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: 1RM, récords, calculadora de discos y sugerencia de progresión"
```

---

### Task 5: Dominio — rutinas en ciclo, semanas, racha, superseries y recordatorio de copia

**Files:**
- Create: `src/domain/schedule.ts`, `src/domain/supersets.ts`
- Test: `src/domain/schedule.test.ts`, `src/domain/supersets.test.ts`

**Interfaces:**
- Produces (schedule): `nextRoutineId(routines: {id; order}[], lastRoutineId?): string|undefined`, `startOfWeek(ts): number` (lunes 00:00 hora local), `weekStreak(starts: number[], now): number`, `trainedDaysThisWeek(starts, now): number`, `BACKUP_REMINDER_DAYS = 30`, `needsBackupReminder(lastBackupAt|undefined, now, finishedWorkouts): boolean`.
- Produces (supersets): `moveItem<T>(items, index, dir: -1|1): T[]`, `normalizeSupersets<T>(items): T[]`, `toggleSupersetWithNext<T>(items, index, makeId): T[]`, `isLinkedWithNext(items, index): boolean`, `restAfterCompleting(items, exerciseId): number|null`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/domain/schedule.test.ts`:
```ts
import { needsBackupReminder, nextRoutineId, startOfWeek, trainedDaysThisWeek, weekStreak } from './schedule';

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();
const DAY = 86_400_000;

test('nextRoutineId recorre las rutinas en orden y vuelve al principio', () => {
  const routines = [{ id: 'b', order: 1 }, { id: 'a', order: 0 }, { id: 'c', order: 2 }];
  expect(nextRoutineId(routines, 'b')).toBe('c');
  expect(nextRoutineId(routines, 'c')).toBe('a');
  expect(nextRoutineId(routines, undefined)).toBe('a');
  expect(nextRoutineId(routines, 'borrada')).toBe('a');
  expect(nextRoutineId([], 'a')).toBeUndefined();
});

test('startOfWeek devuelve el lunes a las 00:00', () => {
  const monday = new Date(2026, 11, 7).getTime();
  expect(startOfWeek(at(2026, 12, 10, 15))).toBe(monday);
  expect(startOfWeek(at(2026, 12, 13, 23))).toBe(monday);
  expect(startOfWeek(at(2026, 12, 7, 0))).toBe(monday);
});

test('weekStreak cuenta semanas seguidas con algún entreno', () => {
  const now = at(2026, 12, 8);
  expect(weekStreak([at(2026, 12, 7), at(2026, 12, 1), at(2026, 11, 24), at(2026, 11, 10)], now)).toBe(3);
  // la semana actual aún sin entrenar no rompe la racha
  expect(weekStreak([at(2026, 12, 1), at(2026, 11, 24)], now)).toBe(2);
  expect(weekStreak([at(2026, 11, 17)], now)).toBe(0);
  expect(weekStreak([], now)).toBe(0);
});

test('trainedDaysThisWeek cuenta días distintos de esta semana', () => {
  const now = at(2026, 12, 8, 20);
  expect(trainedDaysThisWeek([at(2026, 12, 7, 9), at(2026, 12, 7, 19), at(2026, 12, 8), at(2026, 11, 30)], now)).toBe(2);
});

test('needsBackupReminder', () => {
  const now = at(2026, 12, 8);
  expect(needsBackupReminder(undefined, now, 0)).toBe(false);
  expect(needsBackupReminder(undefined, now, 2)).toBe(false);
  expect(needsBackupReminder(undefined, now, 3)).toBe(true);
  expect(needsBackupReminder(now - 10 * DAY, now, 20)).toBe(false);
  expect(needsBackupReminder(now - 31 * DAY, now, 20)).toBe(true);
});
```

`src/domain/supersets.test.ts`:
```ts
import { isLinkedWithNext, moveItem, normalizeSupersets, restAfterCompleting, toggleSupersetWithNext } from './supersets';

type Item = { exerciseId: string; restSec: number; supersetGroup?: string };
const item = (exerciseId: string, supersetGroup?: string, restSec = 90): Item => ({ exerciseId, restSec, supersetGroup });
const groups = (items: Item[]) => items.map((i) => i.supersetGroup ?? '-');
const ids = () => {
  let n = 0;
  return () => `g${++n}`;
};

test('moveItem intercambia con el vecino y respeta los extremos', () => {
  expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
  expect(moveItem(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
  expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
});

test('enlazar el primero con el segundo', () => {
  expect(groups(toggleSupersetWithNext([item('a'), item('b'), item('c')], 0, ids()))).toEqual(['g1', 'g1', '-']);
});

test('enlazar el segundo con el tercero amplía la superserie', () => {
  const linked = [item('a', 'x'), item('b', 'x'), item('c')];
  expect(groups(toggleSupersetWithNext(linked, 1, ids()))).toEqual(['x', 'x', 'x']);
});

test('separar el primero de una superserie de tres', () => {
  const linked = [item('a', 'x'), item('b', 'x'), item('c', 'x')];
  expect(groups(toggleSupersetWithNext(linked, 0, ids()))).toEqual(['-', 'g1', 'g1']);
});

test('separar el último de una superserie de tres', () => {
  const linked = [item('a', 'x'), item('b', 'x'), item('c', 'x')];
  expect(groups(toggleSupersetWithNext(linked, 1, ids()))).toEqual(['x', 'x', '-']);
});

test('el último elemento no se puede enlazar con nada', () => {
  const list = [item('a'), item('b')];
  expect(toggleSupersetWithNext(list, 1, ids())).toBe(list);
});

test('normalizeSupersets limpia grupos de un solo elemento', () => {
  expect(groups(normalizeSupersets([item('a', 'x'), item('b'), item('c', 'x')]))).toEqual(['-', '-', '-']);
});

test('isLinkedWithNext', () => {
  const list = [item('a', 'x'), item('b', 'x'), item('c')];
  expect(isLinkedWithNext(list, 0)).toBe(true);
  expect(isLinkedWithNext(list, 1)).toBe(false);
});

test('restAfterCompleting: en superserie solo descansa tras el último ejercicio', () => {
  const list = [item('a', 'x', 90), item('b', 'x', 60), item('c', undefined, 120)];
  expect(restAfterCompleting(list, 'a')).toBeNull();
  expect(restAfterCompleting(list, 'b')).toBe(60);
  expect(restAfterCompleting(list, 'c')).toBe(120);
  expect(restAfterCompleting(list, 'zzz')).toBeNull();
});
```

- [ ] **Step 2: Ejecutar y comprobar que fallan**

Run: `npm test -- src/domain/schedule src/domain/supersets`
Expected: FAIL, no se resuelven `./schedule` ni `./supersets`.

- [ ] **Step 3: Implementar**

`src/domain/schedule.ts`:
```ts
export function nextRoutineId(routines: { id: string; order: number }[], lastRoutineId?: string): string | undefined {
  const sorted = [...routines].sort((a, b) => a.order - b.order);
  if (sorted.length === 0) return undefined;
  const i = sorted.findIndex((r) => r.id === lastRoutineId);
  return i === -1 ? sorted[0].id : sorted[(i + 1) % sorted.length].id;
}

export function startOfWeek(ts: number): number {
  const d = new Date(ts);
  const daysSinceMonday = (d.getDay() + 6) % 7;
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysSinceMonday);
  return d.getTime();
}

function previousWeek(weekStart: number): number {
  const d = new Date(weekStart);
  d.setDate(d.getDate() - 7);
  return d.getTime();
}

/** Semanas consecutivas (lunes a domingo) con al menos un entreno. La semana en curso sin entrenos no rompe la racha. */
export function weekStreak(workoutStarts: number[], now: number): number {
  const weeks = new Set(workoutStarts.map(startOfWeek));
  let week = startOfWeek(now);
  if (!weeks.has(week)) week = previousWeek(week);
  let count = 0;
  while (weeks.has(week)) {
    count++;
    week = previousWeek(week);
  }
  return count;
}

export function trainedDaysThisWeek(workoutStarts: number[], now: number): number {
  const week = startOfWeek(now);
  return new Set(workoutStarts.filter((t) => startOfWeek(t) === week).map((t) => new Date(t).toDateString())).size;
}

export const BACKUP_REMINDER_DAYS = 30;

export function needsBackupReminder(lastBackupAt: number | undefined, now: number, finishedWorkouts: number): boolean {
  if (finishedWorkouts === 0) return false;
  if (lastBackupAt === undefined) return finishedWorkouts >= 3;
  return now - lastBackupAt > BACKUP_REMINDER_DAYS * 86_400_000;
}
```

`src/domain/supersets.ts`:
```ts
type Groupable = { supersetGroup?: string };

export function moveItem<T>(items: T[], index: number, dir: -1 | 1): T[] {
  const j = index + dir;
  if (index < 0 || index >= items.length || j < 0 || j >= items.length) return items;
  const copy = [...items];
  [copy[index], copy[j]] = [copy[j], copy[index]];
  return copy;
}

/** Quita el grupo a los elementos que no están junto a otro del mismo grupo. */
export function normalizeSupersets<T extends Groupable>(items: T[]): T[] {
  return items.map((item, i) => {
    if (!item.supersetGroup) return item;
    const linked =
      items[i - 1]?.supersetGroup === item.supersetGroup || items[i + 1]?.supersetGroup === item.supersetGroup;
    return linked ? item : { ...item, supersetGroup: undefined };
  });
}

export function isLinkedWithNext(items: Groupable[], index: number): boolean {
  const group = items[index]?.supersetGroup;
  return !!group && items[index + 1]?.supersetGroup === group;
}

/** Enlaza el elemento `index` con el siguiente en una superserie, o los separa si ya estaban enlazados. */
export function toggleSupersetWithNext<T extends Groupable>(items: T[], index: number, makeId: () => string): T[] {
  if (index < 0 || index >= items.length - 1) return items;
  const copy = items.map((i) => ({ ...i }));
  const current = copy[index];
  const next = copy[index + 1];

  if (isLinkedWithNext(copy, index)) {
    const oldGroup = current.supersetGroup;
    const newGroup = makeId();
    for (let i = index + 1; i < copy.length && copy[i].supersetGroup === oldGroup; i++) copy[i].supersetGroup = newGroup;
  } else {
    const group = current.supersetGroup ?? makeId();
    const nextOldGroup = next.supersetGroup;
    current.supersetGroup = group;
    next.supersetGroup = group;
    if (nextOldGroup) {
      for (let i = index + 2; i < copy.length && copy[i].supersetGroup === nextOldGroup; i++) copy[i].supersetGroup = group;
    }
  }
  return normalizeSupersets(copy);
}

/** Segundos de descanso tras completar una serie de `exerciseId`; null si toca encadenar con el siguiente de la superserie. */
export function restAfterCompleting(
  items: (Groupable & { exerciseId: string; restSec: number })[],
  exerciseId: string,
): number | null {
  const i = items.findIndex((x) => x.exerciseId === exerciseId);
  if (i === -1 || isLinkedWithNext(items, i)) return null;
  return items[i].restSec;
}
```

- [ ] **Step 4: Ejecutar y comprobar que pasan**

Run: `npm test -- src/domain && npm run typecheck`
Expected: PASS y `tsc` sin errores.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: ciclo de rutinas, racha semanal, superseries y recordatorio de copia"
```

---

### Task 6: Repositorios de ejercicios y rutinas

**Files:**
- Create: `src/db/exercises.ts`, `src/db/routines.ts`
- Test: `src/db/exercises.test.ts`, `src/db/routines.test.ts`

**Interfaces:**
- Consumes: `db`, `newId`, tipos de `src/db/types.ts`, `normalizeText` (format.ts).
- Produces (exercises.ts): `ExerciseInput { name; primaryMuscle; secondaryMuscles; equipment; notes? }`, `createExercise(input): Promise<string>`, `updateExercise(id, input): Promise<void>`, `setExerciseArchived(id, archived): Promise<void>`, `exerciseHasHistory(id): Promise<boolean>`, `deleteExercise(id): Promise<void>`, `sortByName(list)`, `filterExercises(list, query, muscle: Muscle|''): Exercise[]`, `useExercises(includeArchived?): Exercise[]|undefined`, `useExerciseMap(): Map<string, Exercise>|undefined`.
- Produces (routines.ts): `makeRoutineExercise(exerciseId, settings: {defaultRestSec; defaultIncrementKg}): RoutineExercise`, `createRoutine(name?): Promise<string>`, `validateRoutine({name, exercises}): string|null`, `saveRoutine(routine): Promise<void>`, `deleteRoutine(id)`, `duplicateRoutine(id): Promise<string>`, `moveRoutine(id, dir: -1|1)`, `useRoutines(): Routine[]|undefined`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/db/exercises.test.ts`:
```ts
import { db } from './db';
import { createExercise, deleteExercise, filterExercises, setExerciseArchived, updateExercise } from './exercises';
import { SEED_EXERCISES } from './exercises-seed';
import { createRoutine, saveRoutine } from './routines';
import { resetAndSeed } from '../test/db';

beforeEach(resetAndSeed);

const input = { name: '  Press landmine ', primaryMuscle: 'hombros' as const, secondaryMuscles: [], equipment: 'barra' as const };

test('createExercise crea un ejercicio propio con el nombre limpio', async () => {
  const id = await createExercise(input);
  expect(await db.exercises.get(id)).toMatchObject({ name: 'Press landmine', isCustom: true, archived: false });
});

test('createExercise rechaza nombres vacíos', async () => {
  await expect(createExercise({ ...input, name: '   ' })).rejects.toThrow('El nombre no puede estar vacío');
});

test('los precargados no se pueden editar ni borrar, pero sí archivar', async () => {
  await expect(updateExercise('press-banca', input)).rejects.toThrow('no se pueden editar');
  await expect(deleteExercise('press-banca')).rejects.toThrow('solo archivar');
  await setExerciseArchived('press-banca', true);
  expect((await db.exercises.get('press-banca'))?.archived).toBe(true);
});

test('un ejercicio propio con historial no se puede borrar', async () => {
  const id = await createExercise(input);
  await db.sets.add({ id: 's1', workoutId: 'w1', exerciseId: id, index: 0, weightKg: 20, reps: 10, type: 'normal', completed: true, completedAt: 1 });
  await expect(deleteExercise(id)).rejects.toThrow('archívalo');
  expect(await db.exercises.get(id)).toBeDefined();
});

test('borrar un ejercicio propio sin historial lo quita también de las rutinas', async () => {
  const id = await createExercise(input);
  const routineId = await createRoutine('Hombro');
  const routine = (await db.routines.get(routineId))!;
  await saveRoutine({ ...routine, exercises: [{ exerciseId: id, sets: 3, repMin: 8, repMax: 12, restSec: 90, incrementKg: 2.5 }] });
  await deleteExercise(id);
  expect(await db.exercises.get(id)).toBeUndefined();
  expect((await db.routines.get(routineId))?.exercises).toEqual([]);
});

test('updateExercise edita un ejercicio propio', async () => {
  const id = await createExercise(input);
  await updateExercise(id, { ...input, name: 'Landmine press', equipment: 'otro' });
  expect(await db.exercises.get(id)).toMatchObject({ name: 'Landmine press', equipment: 'otro', isCustom: true });
});

test('filterExercises busca sin tildes y por músculo principal o secundario', () => {
  expect(filterExercises(SEED_EXERCISES, 'triceps', '').map((e) => e.id)).toContain('extension-polea');
  const biceps = filterExercises(SEED_EXERCISES, '', 'biceps').map((e) => e.id);
  expect(biceps).toContain('curl-barra');
  expect(biceps).toContain('dominadas-supinas');
  expect(biceps).not.toContain('sentadilla');
  expect(filterExercises(SEED_EXERCISES, 'banca', '').map((e) => e.name)).toEqual([
    'Press de banca',
    'Press de banca con mancuernas',
    'Press de banca agarre cerrado',
  ]);
});
```

`src/db/routines.test.ts`:
```ts
import { db } from './db';
import {
  createRoutine, deleteRoutine, duplicateRoutine, makeRoutineExercise, moveRoutine, saveRoutine, validateRoutine,
} from './routines';
import type { RoutineExercise } from './types';
import { resetAndSeed } from '../test/db';

beforeEach(resetAndSeed);

const ex = (exerciseId: string, extra: Partial<RoutineExercise> = {}): RoutineExercise => ({
  exerciseId, sets: 3, repMin: 8, repMax: 12, restSec: 90, incrementKg: 2.5, ...extra,
});
const names = async () => (await db.routines.orderBy('order').toArray()).map((r) => r.name);

test('createRoutine asigna un orden creciente', async () => {
  const a = await createRoutine('A');
  const b = await createRoutine('B');
  expect((await db.routines.get(a))?.order).toBe(0);
  expect((await db.routines.get(b))?.order).toBe(1);
  expect((await db.routines.get(a))?.exercises).toEqual([]);
});

test('validateRoutine', () => {
  expect(validateRoutine({ name: ' ', exercises: [] })).toBe('Ponle un nombre a la rutina');
  expect(validateRoutine({ name: 'A', exercises: [ex('a', { sets: 0 })] })).toBe('Cada ejercicio necesita entre 1 y 20 series');
  expect(validateRoutine({ name: 'A', exercises: [ex('a', { repMin: 12, repMax: 8 })] })).toBe('El rango de repeticiones no es válido');
  expect(validateRoutine({ name: 'A', exercises: [ex('a', { restSec: 1000 })] })).toBe('El descanso debe estar entre 0 y 900 segundos');
  expect(validateRoutine({ name: 'A', exercises: [ex('a', { incrementKg: -1 })] })).toBe('El incremento no puede ser negativo');
  expect(validateRoutine({ name: 'A', exercises: [ex('a'), ex('a')] })).toBe('Un ejercicio no puede repetirse en la misma rutina');
  expect(validateRoutine({ name: 'A', exercises: [ex('a'), ex('b')] })).toBeNull();
});

test('saveRoutine limpia el nombre y rechaza rutinas no válidas', async () => {
  const id = await createRoutine();
  const r = (await db.routines.get(id))!;
  await saveRoutine({ ...r, name: '  Pierna  ', exercises: [ex('sentadilla')] });
  expect(await db.routines.get(id)).toMatchObject({ name: 'Pierna', exercises: [ex('sentadilla')] });
  await expect(saveRoutine({ ...r, name: '' })).rejects.toThrow('Ponle un nombre');
});

test('duplicateRoutine copia los ejercicios al final de la lista', async () => {
  const id = await createRoutine('Empuje');
  await db.routines.update(id, { exercises: [ex('press-banca')] });
  const copyId = await duplicateRoutine(id);
  expect(await db.routines.get(copyId)).toMatchObject({ name: 'Empuje (copia)', order: 1, exercises: [ex('press-banca')] });
});

test('moveRoutine intercambia el orden y respeta los extremos', async () => {
  const a = await createRoutine('A');
  await createRoutine('B');
  const c = await createRoutine('C');
  await moveRoutine(c, -1);
  expect(await names()).toEqual(['A', 'C', 'B']);
  await moveRoutine(a, -1);
  expect(await names()).toEqual(['A', 'C', 'B']);
});

test('deleteRoutine', async () => {
  const id = await createRoutine('A');
  await deleteRoutine(id);
  expect(await db.routines.count()).toBe(0);
});

test('makeRoutineExercise usa los valores por defecto de los ajustes', () => {
  expect(makeRoutineExercise('x', { defaultRestSec: 120, defaultIncrementKg: 5 })).toEqual({
    exerciseId: 'x', sets: 3, repMin: 8, repMax: 12, restSec: 120, incrementKg: 5,
  });
});
```

- [ ] **Step 2: Ejecutar y comprobar que fallan**

Run: `npm test -- src/db`
Expected: FAIL, no se resuelven `./exercises` ni `./routines`.

- [ ] **Step 3: Implementar**

`src/db/exercises.ts`:
```ts
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { newId } from './id';
import type { Equipment, Exercise, Muscle } from './types';
import { normalizeText } from '../domain/format';

export interface ExerciseInput {
  name: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  equipment: Equipment;
  notes?: string;
}

function cleanName(name: string): string {
  const n = name.trim();
  if (!n) throw new Error('El nombre no puede estar vacío');
  return n;
}

export async function createExercise(input: ExerciseInput): Promise<string> {
  const id = newId();
  await db.exercises.add({ ...input, name: cleanName(input.name), id, isCustom: true, archived: false });
  return id;
}

export async function updateExercise(id: string, input: ExerciseInput): Promise<void> {
  const ex = await db.exercises.get(id);
  if (!ex) throw new Error('Ejercicio no encontrado');
  if (!ex.isCustom) throw new Error('Los ejercicios precargados no se pueden editar');
  await db.exercises.put({ ...ex, ...input, name: cleanName(input.name) });
}

export async function setExerciseArchived(id: string, archived: boolean): Promise<void> {
  await db.exercises.update(id, { archived });
}

export async function exerciseHasHistory(id: string): Promise<boolean> {
  return (await db.sets.filter((s) => s.exerciseId === id).count()) > 0;
}

export async function deleteExercise(id: string): Promise<void> {
  await db.transaction('rw', db.exercises, db.sets, db.routines, async () => {
    const ex = await db.exercises.get(id);
    if (!ex) return;
    if (!ex.isCustom) throw new Error('Los ejercicios precargados no se pueden borrar, solo archivar');
    if (await exerciseHasHistory(id)) throw new Error('Este ejercicio tiene historial: archívalo en lugar de borrarlo');
    for (const r of await db.routines.toArray()) {
      if (r.exercises.some((e) => e.exerciseId === id)) {
        await db.routines.put({ ...r, exercises: r.exercises.filter((e) => e.exerciseId !== id) });
      }
    }
    await db.exercises.delete(id);
  });
}

export function sortByName(list: Exercise[]): Exercise[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export function filterExercises(list: Exercise[], query: string, muscle: Muscle | ''): Exercise[] {
  const q = normalizeText(query.trim());
  return list.filter(
    (e) =>
      (!muscle || e.primaryMuscle === muscle || e.secondaryMuscles.includes(muscle)) &&
      (!q || normalizeText(e.name).includes(q)),
  );
}

export function useExercises(includeArchived = false): Exercise[] | undefined {
  return useLiveQuery(
    async () => sortByName((await db.exercises.toArray()).filter((e) => includeArchived || !e.archived)),
    [includeArchived],
  );
}

export function useExerciseMap(): Map<string, Exercise> | undefined {
  return useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])), []);
}
```

`src/db/routines.ts`:
```ts
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { newId } from './id';
import type { Routine, RoutineExercise, Settings } from './types';

export function makeRoutineExercise(
  exerciseId: string,
  settings: Pick<Settings, 'defaultRestSec' | 'defaultIncrementKg'>,
): RoutineExercise {
  return { exerciseId, sets: 3, repMin: 8, repMax: 12, restSec: settings.defaultRestSec, incrementKg: settings.defaultIncrementKg };
}

export async function createRoutine(name = 'Nueva rutina'): Promise<string> {
  const id = newId();
  const now = Date.now();
  const last = await db.routines.orderBy('order').last();
  await db.routines.add({ id, name, order: (last?.order ?? -1) + 1, createdAt: now, updatedAt: now, exercises: [] });
  return id;
}

export function validateRoutine(r: Pick<Routine, 'name' | 'exercises'>): string | null {
  if (!r.name.trim()) return 'Ponle un nombre a la rutina';
  const seen = new Set<string>();
  for (const e of r.exercises) {
    if (seen.has(e.exerciseId)) return 'Un ejercicio no puede repetirse en la misma rutina';
    seen.add(e.exerciseId);
    if (!Number.isInteger(e.sets) || e.sets < 1 || e.sets > 20) return 'Cada ejercicio necesita entre 1 y 20 series';
    if (e.repMin < 1 || e.repMax < e.repMin) return 'El rango de repeticiones no es válido';
    if (e.restSec < 0 || e.restSec > 900) return 'El descanso debe estar entre 0 y 900 segundos';
    if (e.incrementKg < 0) return 'El incremento no puede ser negativo';
  }
  return null;
}

export async function saveRoutine(routine: Routine): Promise<void> {
  const error = validateRoutine(routine);
  if (error) throw new Error(error);
  await db.routines.put({ ...routine, name: routine.name.trim(), updatedAt: Date.now() });
}

export async function deleteRoutine(id: string): Promise<void> {
  await db.routines.delete(id);
}

export async function duplicateRoutine(id: string): Promise<string> {
  const original = await db.routines.get(id);
  if (!original) throw new Error('Rutina no encontrada');
  const copyId = await createRoutine(`${original.name} (copia)`);
  await db.routines.update(copyId, { exercises: original.exercises.map((e) => ({ ...e })) });
  return copyId;
}

export async function moveRoutine(id: string, dir: -1 | 1): Promise<void> {
  await db.transaction('rw', db.routines, async () => {
    const list = await db.routines.orderBy('order').toArray();
    const i = list.findIndex((r) => r.id === id);
    const j = i + dir;
    if (i === -1 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    await Promise.all(list.map((r, order) => db.routines.update(r.id, { order })));
  });
}

export function useRoutines(): Routine[] | undefined {
  return useLiveQuery(() => db.routines.orderBy('order').toArray(), []);
}
```

- [ ] **Step 4: Ejecutar y comprobar que pasan**

Run: `npm test -- src/db && npm run typecheck`
Expected: PASS y `tsc` sin errores.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: repositorios de ejercicios y rutinas"
```

---

### Task 7: Repositorio de entrenos y series

**Files:**
- Create: `src/db/workouts.ts`, `src/test/factories.ts`
- Test: `src/db/workouts.test.ts`

**Interfaces:**
- Consumes: `db`, `newId`, `getSettings`, `createRoutine`, `isWorkSet` (stats.ts), `isValidWeight`/`isValidReps`/`isValidRpe` (validation.ts), `moveItem`/`normalizeSupersets`/`toggleSupersetWithNext` (supersets.ts).
- Produces (workouts.ts):
  - `getActiveWorkout(): Promise<Workout|undefined>`
  - `getLastSessionSets(exerciseId, excludeWorkoutId?): Promise<WorkoutSet[]>`: series completadas de la última sesión de ese ejercicio, ordenadas por `index`.
  - `startWorkout(routineId?): Promise<string>`: lanza `'Ya hay un entreno en curso'` si ya existe uno.
  - `addExerciseToWorkout(workoutId, exerciseId)`, `removeExerciseFromWorkout(workoutId, exerciseId)`, `moveExerciseInWorkout(workoutId, exerciseId, dir)`, `replaceExerciseInWorkout(workoutId, oldExerciseId, newExerciseId)`, `setExerciseNote(workoutId, exerciseId, note)`, `toggleWorkoutSuperset(workoutId, index)`
  - `addSet(workoutId, exerciseId)`, `removeLastSet(workoutId, exerciseId)`, `SetPatch = Partial<Pick<WorkoutSet,'weightKg'|'reps'|'type'|'rpe'>>`, `updateSet(id, patch)`, `toggleSetComplete(id): Promise<boolean>`
  - `finishWorkout(workoutId)`, `discardWorkout(workoutId)`, `updateRoutineFromWorkout(workoutId)`
  - `getWorkoutSets(workoutId): Promise<WorkoutSet[]>` (ordenadas por `index`), `getLastFinishedRoutineId(): Promise<string|undefined>`, `getSetsBefore(exerciseId, beforeTs): Promise<WorkoutSet[]>`
- Produces (factories.ts, solo tests): `createRoutineWith(name, exercises)`, `FactorySet`, `createFinishedWorkout({ startedAt, routineId?, sets })`.

- [ ] **Step 1: Factorías de test**

`src/test/factories.ts`:
```ts
import { db } from '../db/db';
import { newId } from '../db/id';
import { createRoutine } from '../db/routines';
import type { RoutineExercise, SetType } from '../db/types';

export async function createRoutineWith(
  name: string,
  exercises: (Partial<RoutineExercise> & { exerciseId: string })[],
): Promise<string> {
  const id = await createRoutine(name);
  await db.routines.update(id, {
    exercises: exercises.map((e) => ({ sets: 3, repMin: 8, repMax: 12, restSec: 90, incrementKg: 2.5, ...e })),
  });
  return id;
}

export interface FactorySet {
  exerciseId: string;
  weightKg: number;
  reps: number;
  type?: SetType;
}

export async function createFinishedWorkout(opts: { startedAt: number; routineId?: string; sets: FactorySet[] }): Promise<string> {
  const id = newId();
  const exerciseIds = [...new Set(opts.sets.map((s) => s.exerciseId))];
  await db.workouts.add({
    id,
    routineId: opts.routineId,
    name: 'Entreno de prueba',
    startedAt: opts.startedAt,
    endedAt: opts.startedAt + 3_600_000,
    status: 'finished',
    exercises: exerciseIds.map((exerciseId) => ({ exerciseId, repMin: 8, repMax: 12, restSec: 90, incrementKg: 2.5 })),
  });
  const counters = new Map<string, number>();
  await db.sets.bulkAdd(
    opts.sets.map((s, i) => {
      const index = counters.get(s.exerciseId) ?? 0;
      counters.set(s.exerciseId, index + 1);
      return {
        id: newId(), workoutId: id, exerciseId: s.exerciseId, index, weightKg: s.weightKg, reps: s.reps,
        type: s.type ?? 'normal', completed: true, completedAt: opts.startedAt + (i + 1) * 60_000,
      };
    }),
  );
  return id;
}
```

- [ ] **Step 2: Escribir los tests que fallan**

`src/db/workouts.test.ts`:
```ts
import { db } from './db';
import {
  addExerciseToWorkout, addSet, discardWorkout, finishWorkout, getActiveWorkout, getLastFinishedRoutineId,
  getLastSessionSets, getSetsBefore, getWorkoutSets, moveExerciseInWorkout, removeExerciseFromWorkout, removeLastSet,
  replaceExerciseInWorkout, setExerciseNote, startWorkout, toggleSetComplete, toggleWorkoutSuperset,
  updateRoutineFromWorkout, updateSet,
} from './workouts';
import { resetAndSeed } from '../test/db';
import { createFinishedWorkout, createRoutineWith } from '../test/factories';

beforeEach(resetAndSeed);

async function freeWorkoutWith(...exerciseIds: string[]): Promise<string> {
  const id = await startWorkout();
  for (const exerciseId of exerciseIds) await addExerciseToWorkout(id, exerciseId);
  return id;
}
const order = async (id: string) => (await db.workouts.get(id))!.exercises.map((e) => e.exerciseId);

test('startWorkout copia la rutina y crea las series con el peso objetivo', async () => {
  const routineId = await createRoutineWith('Pecho', [
    { exerciseId: 'press-banca', sets: 2, repMin: 6, restSec: 120, targetWeightKg: 50 },
    { exerciseId: 'aperturas-mancuernas' },
  ]);
  const id = await startWorkout(routineId);
  const w = await db.workouts.get(id);
  expect(w).toMatchObject({ name: 'Pecho', routineId, status: 'in_progress' });
  expect(w?.exercises.map((e) => e.exerciseId)).toEqual(['press-banca', 'aperturas-mancuernas']);
  expect(w?.exercises[0]).toMatchObject({ repMin: 6, repMax: 12, restSec: 120, incrementKg: 2.5 });
  const sets = await getWorkoutSets(id);
  const bench = sets.filter((s) => s.exerciseId === 'press-banca');
  expect(bench.map((s) => [s.index, s.weightKg, s.reps, s.completed])).toEqual([[0, 50, 6, false], [1, 50, 6, false]]);
  expect(sets.filter((s) => s.exerciseId === 'aperturas-mancuernas')).toHaveLength(3);
});

test('entreno libre sin ejercicios', async () => {
  const id = await startWorkout();
  expect(await db.workouts.get(id)).toMatchObject({ name: 'Entreno libre', exercises: [] });
  expect(await getActiveWorkout()).toMatchObject({ id });
});

test('solo puede haber un entreno en curso', async () => {
  await startWorkout();
  await expect(startWorkout()).rejects.toThrow('Ya hay un entreno en curso');
});

test('las series nuevas se rellenan con la última sesión', async () => {
  await createFinishedWorkout({
    startedAt: Date.now() - 86_400_000,
    sets: [
      { exerciseId: 'press-banca', weightKg: 60, reps: 8 },
      { exerciseId: 'press-banca', weightKg: 62.5, reps: 6, type: 'failure' },
    ],
  });
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca', sets: 3 }]);
  const id = await startWorkout(routineId);
  const sets = await getWorkoutSets(id);
  expect(sets.map((s) => [s.weightKg, s.reps, s.type])).toEqual([[60, 8, 'normal'], [62.5, 6, 'failure'], [62.5, 6, 'normal']]);
});

test('getLastSessionSets ignora el entreno indicado', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const [first] = await getWorkoutSets(id);
  await toggleSetComplete(first.id);
  expect(await getLastSessionSets('sentadilla', id)).toEqual([]);
  expect(await getLastSessionSets('sentadilla')).toHaveLength(1);
});

test('toggleSetComplete marca y desmarca la serie', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const [set] = await getWorkoutSets(id);
  expect(await toggleSetComplete(set.id)).toBe(true);
  expect((await db.sets.get(set.id))?.completedAt).toEqual(expect.any(Number));
  expect(await toggleSetComplete(set.id)).toBe(false);
  expect((await db.sets.get(set.id))?.completedAt).toBeUndefined();
});

test('addExerciseToWorkout usa los ajustes y no permite repetir', async () => {
  const id = await freeWorkoutWith('sentadilla');
  expect((await db.workouts.get(id))?.exercises).toEqual([
    { exerciseId: 'sentadilla', repMin: 8, repMax: 12, restSec: 90, incrementKg: 2.5 },
  ]);
  expect(await getWorkoutSets(id)).toHaveLength(3);
  await expect(addExerciseToWorkout(id, 'sentadilla')).rejects.toThrow('ya está en el entreno');
});

test('addSet copia la última serie y removeLastSet la quita', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const sets = await getWorkoutSets(id);
  await updateSet(sets[2].id, { weightKg: 100, reps: 5 });
  await addSet(id, 'sentadilla');
  const after = await getWorkoutSets(id);
  expect(after).toHaveLength(4);
  expect(after[3]).toMatchObject({ index: 3, weightKg: 100, reps: 5, completed: false, type: 'normal' });
  await removeLastSet(id, 'sentadilla');
  expect(await getWorkoutSets(id)).toHaveLength(3);
});

test('updateSet valida los valores y permite borrar el RPE', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const [set] = await getWorkoutSets(id);
  await expect(updateSet(set.id, { weightKg: -5 })).rejects.toThrow('Peso no válido');
  await expect(updateSet(set.id, { reps: 2.5 })).rejects.toThrow('Repeticiones no válidas');
  await expect(updateSet(set.id, { rpe: 11 })).rejects.toThrow('RPE no válido');
  await updateSet(set.id, { rpe: 8.5, type: 'warmup' });
  expect(await db.sets.get(set.id)).toMatchObject({ rpe: 8.5, type: 'warmup' });
  await updateSet(set.id, { rpe: undefined });
  expect((await db.sets.get(set.id))?.rpe).toBeUndefined();
});

test('mover, superserie, nota, sustituir y quitar ejercicios', async () => {
  const id = await freeWorkoutWith('sentadilla', 'prensa', 'zancadas');
  await moveExerciseInWorkout(id, 'zancadas', -1);
  expect(await order(id)).toEqual(['sentadilla', 'zancadas', 'prensa']);

  await toggleWorkoutSuperset(id, 0);
  const groups = (await db.workouts.get(id))!.exercises.map((e) => e.supersetGroup);
  expect(groups[0]).toEqual(expect.any(String));
  expect(groups[1]).toBe(groups[0]);
  expect(groups[2]).toBeUndefined();

  await setExerciseNote(id, 'sentadilla', '  Pies más abiertos ');
  expect((await db.workouts.get(id))!.exercises[0].note).toBe('Pies más abiertos');

  await replaceExerciseInWorkout(id, 'prensa', 'hack-squat');
  expect(await order(id)).toEqual(['sentadilla', 'zancadas', 'hack-squat']);
  const sets = await getWorkoutSets(id);
  expect(sets.filter((s) => s.exerciseId === 'hack-squat')).toHaveLength(3);
  expect(sets.some((s) => s.exerciseId === 'prensa')).toBe(false);

  await removeExerciseFromWorkout(id, 'zancadas');
  expect(await order(id)).toEqual(['sentadilla', 'hack-squat']);
  expect((await db.workouts.get(id))!.exercises[0].supersetGroup).toBeUndefined();
  expect((await getWorkoutSets(id)).some((s) => s.exerciseId === 'zancadas')).toBe(false);
});

test('finishWorkout descarta las series sin completar', async () => {
  const id = await freeWorkoutWith('sentadilla');
  const [first] = await getWorkoutSets(id);
  await toggleSetComplete(first.id);
  await finishWorkout(id);
  expect(await getActiveWorkout()).toBeUndefined();
  expect(await db.workouts.get(id)).toMatchObject({ status: 'finished', endedAt: expect.any(Number) });
  expect(await getWorkoutSets(id)).toHaveLength(1);
});

test('discardWorkout borra el entreno y sus series', async () => {
  const id = await freeWorkoutWith('sentadilla');
  await discardWorkout(id);
  expect(await db.workouts.get(id)).toBeUndefined();
  expect(await db.sets.count()).toBe(0);
});

test('updateRoutineFromWorkout guarda el peso de trabajo más alto', async () => {
  const routineId = await createRoutineWith('Pierna', [
    { exerciseId: 'sentadilla', sets: 2 },
    { exerciseId: 'prensa', sets: 1, targetWeightKg: 100 },
  ]);
  const id = await startWorkout(routineId);
  const squat = (await getWorkoutSets(id)).filter((s) => s.exerciseId === 'sentadilla');
  await updateSet(squat[0].id, { weightKg: 80 });
  await updateSet(squat[1].id, { weightKg: 85 });
  await toggleSetComplete(squat[0].id);
  await toggleSetComplete(squat[1].id);
  await finishWorkout(id);
  await updateRoutineFromWorkout(id);
  const r = await db.routines.get(routineId);
  expect(r?.exercises[0].targetWeightKg).toBe(85);
  expect(r?.exercises[1].targetWeightKg).toBe(100);
});

test('getLastFinishedRoutineId y getSetsBefore', async () => {
  const routineId = await createRoutineWith('A', []);
  await createFinishedWorkout({ startedAt: 1_000_000, routineId, sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  await createFinishedWorkout({ startedAt: 9_000_000, sets: [{ exerciseId: 'sentadilla', weightKg: 110, reps: 5 }] });
  expect(await getLastFinishedRoutineId()).toBe(routineId);
  expect((await getSetsBefore('sentadilla', 5_000_000)).map((s) => s.weightKg)).toEqual([100]);
});
```

- [ ] **Step 3: Ejecutar y comprobar que fallan**

Run: `npm test -- src/db/workouts.test.ts`
Expected: FAIL con `Failed to resolve import "./workouts"`.

- [ ] **Step 4: Implementar**

`src/db/workouts.ts`:
```ts
import Dexie from 'dexie';
import { db } from './db';
import { newId } from './id';
import { getSettings } from './settings';
import type { Workout, WorkoutExercise, WorkoutSet } from './types';
import { isWorkSet } from '../domain/stats';
import { isValidReps, isValidRpe, isValidWeight } from '../domain/validation';
import { moveItem, normalizeSupersets, toggleSupersetWithNext } from '../domain/supersets';

export type SetPatch = Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'type' | 'rpe'>>;

const byIndex = (a: WorkoutSet, b: WorkoutSet) => a.index - b.index;

async function requireWorkout(id: string): Promise<Workout> {
  const w = await db.workouts.get(id);
  if (!w) throw new Error('Entreno no encontrado');
  return w;
}

async function exerciseSets(workoutId: string, exerciseId: string): Promise<WorkoutSet[]> {
  const sets = await db.sets.where('workoutId').equals(workoutId).filter((s) => s.exerciseId === exerciseId).toArray();
  return sets.sort(byIndex);
}

export async function getActiveWorkout(): Promise<Workout | undefined> {
  return db.workouts.where('status').equals('in_progress').first();
}

export async function getWorkoutSets(workoutId: string): Promise<WorkoutSet[]> {
  return (await db.sets.where('workoutId').equals(workoutId).toArray()).sort(byIndex);
}

export async function getLastSessionSets(exerciseId: string, excludeWorkoutId?: string): Promise<WorkoutSet[]> {
  const latest = await db.sets
    .where('[exerciseId+completedAt]')
    .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
    .reverse()
    .filter((s) => s.workoutId !== excludeWorkoutId)
    .first();
  if (!latest) return [];
  return (await exerciseSets(latest.workoutId, exerciseId)).filter((s) => s.completed);
}

export async function getSetsBefore(exerciseId: string, beforeTs: number): Promise<WorkoutSet[]> {
  return db.sets.where('[exerciseId+completedAt]').between([exerciseId, 0], [exerciseId, beforeTs], true, false).toArray();
}

export async function getLastFinishedRoutineId(): Promise<string | undefined> {
  const w = await db.workouts
    .orderBy('startedAt')
    .reverse()
    .filter((x) => x.status === 'finished' && !!x.routineId)
    .first();
  return w?.routineId;
}

/** Crea `count` series (o tantas como la última sesión, mínimo 3, si count = 0) rellenas con la última sesión. */
async function buildSets(
  workoutId: string,
  exerciseId: string,
  count: number,
  fallback: { weightKg: number; reps: number },
): Promise<WorkoutSet[]> {
  const previous = await getLastSessionSets(exerciseId, workoutId);
  const n = count > 0 ? count : Math.max(previous.length, 3);
  return Array.from({ length: n }, (_, index) => {
    const p = previous[index] ?? previous[previous.length - 1];
    return {
      id: newId(),
      workoutId,
      exerciseId,
      index,
      weightKg: p?.weightKg ?? fallback.weightKg,
      reps: p?.reps ?? fallback.reps,
      type: previous[index]?.type ?? 'normal',
      completed: false,
    };
  });
}

export async function startWorkout(routineId?: string): Promise<string> {
  return db.transaction('rw', [db.workouts, db.sets, db.routines], async () => {
    if (await getActiveWorkout()) throw new Error('Ya hay un entreno en curso');
    const routine = routineId ? await db.routines.get(routineId) : undefined;
    if (routineId && !routine) throw new Error('Rutina no encontrada');
    const id = newId();
    const exercises: WorkoutExercise[] = (routine?.exercises ?? []).map((e) => ({
      exerciseId: e.exerciseId,
      repMin: e.repMin,
      repMax: e.repMax,
      restSec: e.restSec,
      incrementKg: e.incrementKg,
      supersetGroup: e.supersetGroup,
    }));
    await db.workouts.add({ id, routineId: routine?.id, name: routine?.name ?? 'Entreno libre', startedAt: Date.now(), status: 'in_progress', exercises });
    for (const e of routine?.exercises ?? []) {
      await db.sets.bulkAdd(await buildSets(id, e.exerciseId, e.sets, { weightKg: e.targetWeightKg ?? 0, reps: e.repMin }));
    }
    return id;
  });
}

export async function addExerciseToWorkout(workoutId: string, exerciseId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets, db.settings], async () => {
    const w = await requireWorkout(workoutId);
    if (w.exercises.some((e) => e.exerciseId === exerciseId)) throw new Error('Ese ejercicio ya está en el entreno');
    const s = await getSettings();
    const entry: WorkoutExercise = { exerciseId, repMin: 8, repMax: 12, restSec: s.defaultRestSec, incrementKg: s.defaultIncrementKg };
    await db.workouts.update(workoutId, { exercises: [...w.exercises, entry] });
    await db.sets.bulkAdd(await buildSets(workoutId, exerciseId, 0, { weightKg: 0, reps: entry.repMin }));
  });
}

export async function removeExerciseFromWorkout(workoutId: string, exerciseId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    const w = await requireWorkout(workoutId);
    await db.sets.bulkDelete((await exerciseSets(workoutId, exerciseId)).map((s) => s.id));
    await db.workouts.update(workoutId, { exercises: normalizeSupersets(w.exercises.filter((e) => e.exerciseId !== exerciseId)) });
  });
}

export async function moveExerciseInWorkout(workoutId: string, exerciseId: string, dir: -1 | 1): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await requireWorkout(workoutId);
    const index = w.exercises.findIndex((e) => e.exerciseId === exerciseId);
    await db.workouts.update(workoutId, { exercises: normalizeSupersets(moveItem(w.exercises, index, dir)) });
  });
}

export async function replaceExerciseInWorkout(workoutId: string, oldExerciseId: string, newExerciseId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    const w = await requireWorkout(workoutId);
    if (w.exercises.some((e) => e.exerciseId === newExerciseId)) throw new Error('Ese ejercicio ya está en el entreno');
    const entry = w.exercises.find((e) => e.exerciseId === oldExerciseId);
    if (!entry) throw new Error('Ejercicio no encontrado en el entreno');
    const old = await exerciseSets(workoutId, oldExerciseId);
    await db.sets.bulkDelete(old.map((s) => s.id));
    await db.workouts.update(workoutId, {
      exercises: w.exercises.map((e) => (e.exerciseId === oldExerciseId ? { ...e, exerciseId: newExerciseId, note: undefined } : e)),
    });
    await db.sets.bulkAdd(await buildSets(workoutId, newExerciseId, old.length || 3, { weightKg: 0, reps: entry.repMin }));
  });
}

export async function setExerciseNote(workoutId: string, exerciseId: string, note: string): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await requireWorkout(workoutId);
    const clean = note.trim() || undefined;
    await db.workouts.update(workoutId, {
      exercises: w.exercises.map((e) => (e.exerciseId === exerciseId ? { ...e, note: clean } : e)),
    });
  });
}

export async function toggleWorkoutSuperset(workoutId: string, index: number): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await requireWorkout(workoutId);
    await db.workouts.update(workoutId, { exercises: toggleSupersetWithNext(w.exercises, index, newId) });
  });
}

export async function addSet(workoutId: string, exerciseId: string): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const sets = await exerciseSets(workoutId, exerciseId);
    const last = sets[sets.length - 1];
    await db.sets.add({
      id: newId(), workoutId, exerciseId, index: (last?.index ?? -1) + 1,
      weightKg: last?.weightKg ?? 0, reps: last?.reps ?? 8, type: 'normal', completed: false,
    });
  });
}

export async function removeLastSet(workoutId: string, exerciseId: string): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const sets = await exerciseSets(workoutId, exerciseId);
    const last = sets[sets.length - 1];
    if (last) await db.sets.delete(last.id);
  });
}

export async function updateSet(id: string, patch: SetPatch): Promise<void> {
  if (patch.weightKg !== undefined && !isValidWeight(patch.weightKg)) throw new Error('Peso no válido');
  if (patch.reps !== undefined && !isValidReps(patch.reps)) throw new Error('Repeticiones no válidas');
  if (patch.rpe !== undefined && !isValidRpe(patch.rpe)) throw new Error('RPE no válido');
  await db.sets.update(id, patch);
}

export async function toggleSetComplete(id: string): Promise<boolean> {
  return db.transaction('rw', db.sets, async () => {
    const s = await db.sets.get(id);
    if (!s) throw new Error('Serie no encontrada');
    const completed = !s.completed;
    await db.sets.update(id, { completed, completedAt: completed ? Date.now() : undefined });
    return completed;
  });
}

export async function finishWorkout(workoutId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    await requireWorkout(workoutId);
    await db.sets.where('workoutId').equals(workoutId).filter((s) => !s.completed).delete();
    await db.workouts.update(workoutId, { status: 'finished', endedAt: Date.now() });
  });
}

export async function discardWorkout(workoutId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets], async () => {
    await db.sets.where('workoutId').equals(workoutId).delete();
    await db.workouts.delete(workoutId);
  });
}

export async function updateRoutineFromWorkout(workoutId: string): Promise<void> {
  await db.transaction('rw', [db.workouts, db.sets, db.routines], async () => {
    const w = await requireWorkout(workoutId);
    if (!w.routineId) return;
    const routine = await db.routines.get(w.routineId);
    if (!routine) return;
    const sets = await db.sets.where('workoutId').equals(workoutId).toArray();
    const exercises = routine.exercises.map((re) => {
      const work = sets.filter((s) => s.exerciseId === re.exerciseId && isWorkSet(s));
      return work.length === 0 ? re : { ...re, targetWeightKg: Math.max(...work.map((s) => s.weightKg)) };
    });
    await db.routines.update(routine.id, { exercises, updatedAt: Date.now() });
  });
}
```

- [ ] **Step 5: Ejecutar y comprobar que pasan**

Run: `npm test -- src/db && npm run typecheck`
Expected: PASS y `tsc` sin errores.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: repositorio de entrenos y series"
```

---

### Task 8: Componentes compartidos — campo numérico, hoja modal y selector de ejercicios

**Files:**
- Create: `src/components/NumberInput.tsx`, `src/components/Sheet.tsx`, `src/components/ExercisePicker.tsx`, `src/components/useNow.ts`, `src/test/render.tsx`
- Test: `src/components/NumberInput.test.tsx`, `src/components/ExercisePicker.test.tsx`

**Interfaces:**
- Produces:
  - `NumberInput({ value: number|undefined; onCommit(n): void; label: string; isValid?(n): boolean; integer?: boolean; className?; placeholder? })`. Confirma al perder el foco o con Enter, solo si el valor es válido y ha cambiado. Si no es válido, marca `aria-invalid`.
  - `Sheet({ title; onClose; children })`: `role="dialog"` con `aria-label={title}` y un botón "Cerrar".
  - `ExercisePicker({ onPick(exerciseId); onClose; excludeIds? })`: buscador (`aria-label="Buscar ejercicio"`), filtro de músculo (`aria-label="Músculo"`) y un botón por ejercicio con `aria-label={nombre}`.
  - `useNow(intervalMs): number`.
  - `renderAt(path, routes: Record<string, ReactElement>)` para tests. Devuelve `{ user, ...render }` y añade una ruta comodín que pinta `data-testid="location"` con la ruta actual.

- [ ] **Step 1: Helper de test con router**

`src/test/render.tsx`:
```tsx
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname + location.search}</p>;
}

export function renderAt(path: string, routes: Record<string, ReactElement>) {
  const user = userEvent.setup();
  const utils = render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        {Object.entries(routes).map(([p, element]) => (
          <Route key={p} path={p} element={element} />
        ))}
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
  return { user, ...utils };
}
```

- [ ] **Step 2: Escribir los tests que fallan**

`src/components/NumberInput.test.tsx`:
```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NumberInput } from './NumberInput';

test('confirma valores válidos con Enter', async () => {
  const user = userEvent.setup();
  const onCommit = vi.fn();
  render(<NumberInput label="Peso" value={60} onCommit={onCommit} />);
  const input = screen.getByLabelText('Peso');
  expect(input).toHaveValue('60');
  await user.clear(input);
  await user.type(input, '62,5{Enter}');
  expect(onCommit).toHaveBeenCalledWith(62.5);
});

test('marca los valores no válidos y no los confirma', async () => {
  const user = userEvent.setup();
  const onCommit = vi.fn();
  render(<NumberInput integer label="Reps" value={8} onCommit={onCommit} />);
  const input = screen.getByLabelText('Reps');
  await user.clear(input);
  await user.type(input, '8,5');
  await user.tab();
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(onCommit).not.toHaveBeenCalled();
});

test('respeta isValid y no confirma si el valor no cambia', async () => {
  const user = userEvent.setup();
  const onCommit = vi.fn();
  render(<NumberInput label="Descanso" value={90} isValid={(n) => n <= 900} onCommit={onCommit} />);
  const input = screen.getByLabelText('Descanso');
  await user.clear(input);
  await user.type(input, '90');
  await user.tab();
  expect(onCommit).not.toHaveBeenCalled();
  await user.clear(input);
  await user.type(input, '1000');
  await user.tab();
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(onCommit).not.toHaveBeenCalled();
});

test('se actualiza cuando cambia el valor externo', () => {
  const { rerender } = render(<NumberInput label="Peso" value={60} onCommit={() => {}} />);
  rerender(<NumberInput label="Peso" value={72.5} onCommit={() => {}} />);
  expect(screen.getByLabelText('Peso')).toHaveValue('72,5');
});
```

`src/components/ExercisePicker.test.tsx`:
```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ExercisePicker } from './ExercisePicker';
import { resetAndSeed } from '../test/db';

beforeEach(resetAndSeed);

test('busca, excluye y elige un ejercicio', async () => {
  const user = userEvent.setup();
  const onPick = vi.fn();
  render(<ExercisePicker onPick={onPick} onClose={() => {}} excludeIds={['press-banca-mancuernas']} />);
  await screen.findByRole('button', { name: 'Sentadilla' });
  await user.type(screen.getByLabelText('Buscar ejercicio'), 'banca');
  expect(screen.queryByRole('button', { name: 'Sentadilla' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Press de banca con mancuernas' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Press de banca' }));
  expect(onPick).toHaveBeenCalledWith('press-banca');
});

test('filtra por músculo', async () => {
  const user = userEvent.setup();
  render(<ExercisePicker onPick={() => {}} onClose={() => {}} />);
  await screen.findByRole('button', { name: 'Sentadilla' });
  await user.selectOptions(screen.getByLabelText('Músculo'), 'biceps');
  expect(screen.getByRole('button', { name: 'Curl con barra' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sentadilla' })).not.toBeInTheDocument();
});

test('Cerrar llama a onClose', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  render(<ExercisePicker onPick={() => {}} onClose={onClose} />);
  await user.click(screen.getByRole('button', { name: 'Cerrar' }));
  expect(onClose).toHaveBeenCalled();
});
```

- [ ] **Step 3: Ejecutar y comprobar que fallan**

Run: `npm test -- src/components`
Expected: FAIL, no se resuelven `./NumberInput` ni `./ExercisePicker`.

- [ ] **Step 4: Implementar**

`src/components/NumberInput.tsx`:
```tsx
import { useEffect, useState } from 'react';
import { parseDecimal } from '../domain/validation';

interface Props {
  value: number | undefined;
  onCommit: (value: number) => void;
  label: string;
  isValid?: (n: number) => boolean;
  integer?: boolean;
  className?: string;
  placeholder?: string;
}

const toText = (v: number | undefined): string => (v === undefined ? '' : String(v).replace('.', ','));

export function NumberInput({ value, onCommit, label, isValid = () => true, integer = false, className = '', placeholder }: Props) {
  const shown = toText(value);
  const [text, setText] = useState(shown);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setText(shown);
    setInvalid(false);
  }, [shown]);

  function commit() {
    const n = parseDecimal(text);
    if (n === null || (integer && !Number.isInteger(n)) || !isValid(n)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (n !== value) onCommit(n);
  }

  return (
    <input
      className={`input input-num ${invalid ? 'invalid' : ''} ${className}`}
      aria-label={label}
      aria-invalid={invalid}
      inputMode={integer ? 'numeric' : 'decimal'}
      value={text}
      placeholder={placeholder}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}
```

`src/components/Sheet.tsx`:
```tsx
import type { ReactNode } from 'react';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <h2>{title}</h2>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
```

`src/components/ExercisePicker.tsx`:
```tsx
import { useState } from 'react';
import { Sheet } from './Sheet';
import { filterExercises, useExercises } from '../db/exercises';
import { equipmentLabel, MUSCLES, muscleLabel, type Muscle } from '../db/types';

interface Props {
  onPick: (exerciseId: string) => void;
  onClose: () => void;
  excludeIds?: string[];
}

export function ExercisePicker({ onPick, onClose, excludeIds = [] }: Props) {
  const all = useExercises();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | ''>('');
  const list = filterExercises(all ?? [], query, muscle).filter((e) => !excludeIds.includes(e.id));

  return (
    <Sheet title="Elegir ejercicio" onClose={onClose}>
      <input
        className="input"
        type="search"
        placeholder="Buscar…"
        aria-label="Buscar ejercicio"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <select
        className="select"
        aria-label="Músculo"
        style={{ marginTop: 8 }}
        value={muscle}
        onChange={(e) => setMuscle(e.target.value as Muscle | '')}
      >
        <option value="">Todos los músculos</option>
        {MUSCLES.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>
      <ul className="list">
        {list.map((e) => (
          <li key={e.id} className="list-item">
            <button className="link" aria-label={e.name} onClick={() => onPick(e.id)}>
              <span className="block">{e.name}</span>
              <span className="block muted small">
                {muscleLabel(e.primaryMuscle)} · {equipmentLabel(e.equipment)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {all && list.length === 0 && <p className="muted">No hay resultados.</p>}
    </Sheet>
  );
}
```

`src/components/useNow.ts`:
```ts
import { useEffect, useState } from 'react';

export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const handle = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(handle);
  }, [intervalMs]);
  return now;
}
```

- [ ] **Step 5: Ejecutar y comprobar que pasan**

Run: `npm test -- src/components && npm run typecheck`
Expected: PASS (7 tests) y `tsc` sin errores.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: campo numérico, hoja modal y selector de ejercicios"
```

---

### Task 9: Pantalla Más y biblioteca de ejercicios

**Files:**
- Create: `src/features/more/LibraryPage.tsx`, `src/features/more/ExerciseSheet.tsx`
- Modify: `src/features/more/MorePage.tsx` (sustituir entero), `src/app/App.tsx` (añadir ruta)
- Test: `src/features/more/MorePage.test.tsx`, `src/features/more/LibraryPage.test.tsx`

**Interfaces:**
- Consumes: `useExercises`, `filterExercises`, `createExercise`, `updateExercise`, `setExerciseArchived`, `deleteExercise` (db/exercises.ts), `Sheet`, catálogos de types.ts, `renderAt`.
- Produces: la ruta `/more/library`. `MorePage` enlaza a `/more/library`, `/more/plates`, `/more/settings` y `/more/backup` (las tres últimas rutas llegan en las tareas 14 y 15). En la biblioteca, cada ejercicio es un botón con `aria-label` igual al nombre, o a `"<nombre> (archivado)"` si está archivado.

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/more/MorePage.test.tsx`:
```tsx
import { screen } from '@testing-library/react';
import { MorePage } from './MorePage';
import { renderAt } from '../../test/render';

test('enlaza a las herramientas', () => {
  renderAt('/more', { '/more': <MorePage /> });
  const links: [string, string][] = [
    ['Biblioteca de ejercicios', '#/more/library'],
    ['Calculadora de discos', '#/more/plates'],
    ['Ajustes', '#/more/settings'],
    ['Copia de seguridad', '#/more/backup'],
  ];
  for (const [name] of links) {
    expect(screen.getByRole('link', { name: new RegExp(name) })).toBeInTheDocument();
  }
});
```

`src/features/more/LibraryPage.test.tsx`:
```tsx
import { screen, waitFor, within } from '@testing-library/react';
import { LibraryPage } from './LibraryPage';
import { db } from '../../db/db';
import { SEED_EXERCISES } from '../../db/exercises-seed';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderLibrary = () => renderAt('/more/library', { '/more/library': <LibraryPage /> });

test('lista los ejercicios y busca', async () => {
  const { user } = renderLibrary();
  expect(await screen.findByText(`${SEED_EXERCISES.length} ejercicios`)).toBeInTheDocument();
  await user.type(screen.getByLabelText('Buscar ejercicio'), 'curl');
  expect(screen.getByRole('button', { name: 'Curl con barra' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sentadilla' })).not.toBeInTheDocument();
});

test('crea un ejercicio propio', async () => {
  const { user } = renderLibrary();
  await user.click(await screen.findByRole('button', { name: '+ Nuevo' }));
  const dialog = screen.getByRole('dialog', { name: 'Nuevo ejercicio' });
  await user.type(within(dialog).getByLabelText('Nombre'), 'Press landmine');
  await user.selectOptions(within(dialog).getByLabelText('Músculo principal'), 'hombros');
  await user.selectOptions(within(dialog).getByLabelText('Equipo'), 'barra');
  await user.click(within(dialog).getByRole('checkbox', { name: 'Tríceps' }));
  await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByRole('button', { name: 'Press landmine' })).toBeInTheDocument();
  const saved = (await db.exercises.toArray()).find((e) => e.name === 'Press landmine');
  expect(saved).toMatchObject({ primaryMuscle: 'hombros', secondaryMuscles: ['triceps'], isCustom: true });
});

test('un nombre vacío muestra el error', async () => {
  const { user } = renderLibrary();
  await user.click(await screen.findByRole('button', { name: '+ Nuevo' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('El nombre no puede estar vacío');
});

test('archivar oculta el ejercicio y "Mostrar archivados" lo enseña', async () => {
  const { user } = renderLibrary();
  await user.click(await screen.findByRole('button', { name: 'Sentadilla' }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Archivar' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Sentadilla' })).not.toBeInTheDocument());
  await user.click(screen.getByLabelText('Mostrar archivados'));
  expect(await screen.findByRole('button', { name: 'Sentadilla (archivado)' })).toBeInTheDocument();
});
```

- [ ] **Step 2: Ejecutar y comprobar que fallan**

Run: `npm test -- src/features/more`
Expected: FAIL. `LibraryPage` no existe y `MorePage` no tiene enlaces.

- [ ] **Step 3: Implementar**

`src/features/more/MorePage.tsx`:
```tsx
import { Link } from 'react-router-dom';

const LINKS = [
  { to: '/more/library', label: 'Biblioteca de ejercicios', icon: '📚' },
  { to: '/more/plates', label: 'Calculadora de discos', icon: '🏋️' },
  { to: '/more/settings', label: 'Ajustes', icon: '⚙️' },
  { to: '/more/backup', label: 'Copia de seguridad', icon: '💾' },
];

export function MorePage() {
  return (
    <>
      <header className="page-header">
        <h1>Más</h1>
      </header>
      <ul className="list">
        {LINKS.map((l) => (
          <li key={l.to} className="list-item">
            <Link to={l.to} className="row" style={{ flex: 1, color: 'inherit', textDecoration: 'none' }}>
              <span aria-hidden="true">{l.icon}</span>
              <span>{l.label}</span>
            </Link>
            <span className="muted" aria-hidden="true">›</span>
          </li>
        ))}
      </ul>
    </>
  );
}
```

`src/features/more/ExerciseSheet.tsx`:
```tsx
import { useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { createExercise, deleteExercise, setExerciseArchived, updateExercise } from '../../db/exercises';
import { EQUIPMENT, equipmentLabel, MUSCLES, muscleLabel, type Equipment, type Exercise, type Muscle } from '../../db/types';

export function ExerciseSheet({ exercise, onClose }: { exercise?: Exercise; onClose: () => void }) {
  const editable = !exercise || exercise.isCustom;
  const [name, setName] = useState(exercise?.name ?? '');
  const [primaryMuscle, setPrimaryMuscle] = useState<Muscle>(exercise?.primaryMuscle ?? 'pecho');
  const [equipment, setEquipment] = useState<Equipment>(exercise?.equipment ?? 'barra');
  const [secondary, setSecondary] = useState<Muscle[]>(exercise?.secondaryMuscles ?? []);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const input = { name, primaryMuscle, equipment, secondaryMuscles: secondary.filter((m) => m !== primaryMuscle) };
  const toggleSecondary = (m: Muscle) => setSecondary((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]));

  return (
    <Sheet title={exercise ? exercise.name : 'Nuevo ejercicio'} onClose={onClose}>
      {editable ? (
        <>
          <label className="field">
            Nombre
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            Músculo principal
            <select className="select" value={primaryMuscle} onChange={(e) => setPrimaryMuscle(e.target.value as Muscle)}>
              {MUSCLES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Equipo
            <select className="select" value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)}>
              {EQUIPMENT.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="field">
            <legend>Músculos secundarios</legend>
            <div className="grid-2">
              {MUSCLES.filter((m) => m.id !== primaryMuscle).map((m) => (
                <label key={m.id} className="row small">
                  <input type="checkbox" checked={secondary.includes(m.id)} onChange={() => toggleSecondary(m.id)} />
                  {m.label}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      ) : (
        exercise && (
          <p className="muted">
            {muscleLabel(exercise.primaryMuscle)} · {equipmentLabel(exercise.equipment)}. Los ejercicios precargados no
            se pueden editar, pero puedes archivarlos para ocultarlos.
          </p>
        )
      )}
      {error && (
        <p role="alert" className="btn-danger">
          {error}
        </p>
      )}
      <div className="stack">
        {editable && (
          <button
            className="btn btn-primary"
            onClick={() => void run(() => (exercise ? updateExercise(exercise.id, input) : createExercise(input)))}
          >
            Guardar
          </button>
        )}
        {exercise && (
          <button className="btn" onClick={() => void run(() => setExerciseArchived(exercise.id, !exercise.archived))}>
            {exercise.archived ? 'Desarchivar' : 'Archivar'}
          </button>
        )}
        {exercise?.isCustom && (
          <button
            className="btn btn-danger"
            onClick={() => {
              if (window.confirm(`¿Borrar «${exercise.name}»?`)) void run(() => deleteExercise(exercise.id));
            }}
          >
            Borrar
          </button>
        )}
      </div>
    </Sheet>
  );
}
```

`src/features/more/LibraryPage.tsx`:
```tsx
import { useState } from 'react';
import { ExerciseSheet } from './ExerciseSheet';
import { filterExercises, useExercises } from '../../db/exercises';
import { equipmentLabel, MUSCLES, muscleLabel, type Exercise, type Muscle } from '../../db/types';

export function LibraryPage() {
  const [showArchived, setShowArchived] = useState(false);
  const all = useExercises(showArchived);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | ''>('');
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null);
  const list = filterExercises(all ?? [], query, muscle);

  return (
    <>
      <header className="page-header">
        <h1>Biblioteca</h1>
        <button className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>
          + Nuevo
        </button>
      </header>
      <input
        className="input"
        type="search"
        placeholder="Buscar…"
        aria-label="Buscar ejercicio"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="row" style={{ marginTop: 8 }}>
        <select className="select" aria-label="Músculo" value={muscle} onChange={(e) => setMuscle(e.target.value as Muscle | '')}>
          <option value="">Todos los músculos</option>
          {MUSCLES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <label className="row small" style={{ whiteSpace: 'nowrap' }}>
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Mostrar archivados
        </label>
      </div>
      {all && <p className="muted small">{list.length} ejercicios</p>}
      <ul className="list">
        {list.map((e) => (
          <li key={e.id} className="list-item">
            <button className="link" aria-label={e.archived ? `${e.name} (archivado)` : e.name} onClick={() => setEditing(e)}>
              <span className="block">
                {e.name}
                {e.archived ? ' (archivado)' : ''}
              </span>
              <span className="block muted small">
                {muscleLabel(e.primaryMuscle)} · {equipmentLabel(e.equipment)}
                {e.isCustom ? ' · Propio' : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {editing && <ExerciseSheet exercise={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
```

En `src/app/App.tsx` añadir el import y la ruta (justo antes de `</Routes>`):
```tsx
import { LibraryPage } from '../features/more/LibraryPage';
```
```tsx
          <Route path="/more/library" element={<LibraryPage />} />
```

- [ ] **Step 4: Ejecutar y comprobar que pasan**

Run: `npm test && npm run typecheck`
Expected: todos PASS y `tsc` sin errores.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: pantalla Más y biblioteca de ejercicios"
```

---

### Task 10: Pantallas de rutinas (lista y editor)

**Files:**
- Create: `src/features/routines/RoutineEditorPage.tsx`
- Modify: `src/features/routines/RoutinesPage.tsx` (sustituir entero), `src/app/App.tsx` (añadir ruta)
- Test: `src/features/routines/RoutinesPage.test.tsx`, `src/features/routines/RoutineEditorPage.test.tsx`

**Interfaces:**
- Consumes: `useRoutines`, `createRoutine`, `moveRoutine`, `duplicateRoutine`, `deleteRoutine`, `saveRoutine`, `makeRoutineExercise` (db/routines.ts), `useExerciseMap`, `useSettings`, `db`, `newId`, `NumberInput`, `ExercisePicker`, `moveItem`, `normalizeSupersets`, `toggleSupersetWithNext`, `isLinkedWithNext`.
- Produces: la ruta `/routines/:id`. En el editor, cada ejercicio es un `<section aria-label={nombre}>` (rol `region`) con los campos `Series`, `Reps mín`, `Reps máx`, `Descanso (s)` e `Incremento (kg)`, los botones `Subir <nombre>`, `Bajar <nombre>` y `Quitar <nombre>`, y el botón `Superserie con el siguiente` / `Separar del siguiente`. En la lista, los botones son `Subir <rutina>`, `Bajar <rutina>`, `Duplicar <rutina>` y `Borrar <rutina>`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/routines/RoutinesPage.test.tsx`:
```tsx
import { screen, waitFor } from '@testing-library/react';
import { RoutinesPage } from './RoutinesPage';
import { db } from '../../db/db';
import { resetAndSeed } from '../../test/db';
import { createRoutineWith } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderList = () => renderAt('/routines', { '/routines': <RoutinesPage /> });
const names = async () => (await db.routines.orderBy('order').toArray()).map((r) => r.name);

test('sin rutinas muestra la ayuda y "+ Nueva" abre el editor', async () => {
  const { user } = renderList();
  expect(await screen.findByText(/Aún no tienes rutinas/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '+ Nueva' }));
  expect((await screen.findByTestId('location')).textContent).toMatch(/^\/routines\/.+/);
  expect(await db.routines.count()).toBe(1);
});

test('lista, reordena, duplica y borra', async () => {
  await createRoutineWith('Empuje', [{ exerciseId: 'press-banca' }]);
  await createRoutineWith('Tirón', []);
  const { user } = renderList();
  expect(await screen.findByRole('heading', { name: 'Empuje' })).toBeInTheDocument();
  expect(screen.getByText('1 ejercicio')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Bajar Empuje' }));
  await waitFor(async () => expect(await names()).toEqual(['Tirón', 'Empuje']));

  await user.click(screen.getByRole('button', { name: 'Duplicar Tirón' }));
  expect(await screen.findByRole('heading', { name: 'Tirón (copia)' })).toBeInTheDocument();

  vi.spyOn(window, 'confirm').mockReturnValue(true);
  await user.click(screen.getByRole('button', { name: 'Borrar Empuje' }));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Empuje' })).not.toBeInTheDocument());
  expect(await names()).toEqual(['Tirón', 'Tirón (copia)']);
});
```

`src/features/routines/RoutineEditorPage.test.tsx`:
```tsx
import { screen, within } from '@testing-library/react';
import { RoutineEditorPage } from './RoutineEditorPage';
import { db } from '../../db/db';
import { createRoutine } from '../../db/routines';
import { resetAndSeed } from '../../test/db';
import { createRoutineWith } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderEditor = (id: string) => renderAt(`/routines/${id}`, { '/routines/:id': <RoutineEditorPage /> });

async function pick(user: ReturnType<typeof renderEditor>['user'], query: string, name: string) {
  await user.click(screen.getByRole('button', { name: '+ Añadir ejercicio' }));
  await user.type(screen.getByLabelText('Buscar ejercicio'), query);
  await user.click(await screen.findByRole('button', { name }));
}

test('edita el nombre, añade ejercicios, los configura y guarda', async () => {
  const id = await createRoutine();
  const { user } = renderEditor(id);
  const name = await screen.findByLabelText('Nombre');
  await user.clear(name);
  await user.type(name, 'Pierna');

  await pick(user, 'sentadilla', 'Sentadilla');
  const squat = screen.getByRole('region', { name: 'Sentadilla' });
  const series = within(squat).getByLabelText('Series');
  await user.clear(series);
  await user.type(series, '4');
  await user.tab();

  await pick(user, 'prensa', 'Prensa de piernas');
  await user.click(within(squat).getByRole('button', { name: 'Superserie con el siguiente' }));
  expect(within(squat).getByRole('button', { name: 'Separar del siguiente' })).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Guardar' }));
  expect((await screen.findByTestId('location')).textContent).toBe('/routines');
  const saved = await db.routines.get(id);
  expect(saved?.name).toBe('Pierna');
  expect(saved?.exercises.map((e) => [e.exerciseId, e.sets])).toEqual([['sentadilla', 4], ['prensa', 3]]);
  expect(saved?.exercises[0].supersetGroup).toEqual(expect.any(String));
  expect(saved?.exercises[1].supersetGroup).toBe(saved?.exercises[0].supersetGroup);
});

test('mueve y quita ejercicios', async () => {
  const id = await createRoutineWith('Pierna', [{ exerciseId: 'sentadilla' }, { exerciseId: 'prensa' }]);
  const { user } = renderEditor(id);
  await user.click(await screen.findByRole('button', { name: 'Bajar Sentadilla' }));
  expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Prensa de piernas', 'Sentadilla']);
  await user.click(screen.getByRole('button', { name: 'Quitar Prensa de piernas' }));
  await user.click(screen.getByRole('button', { name: 'Guardar' }));
  await screen.findByTestId('location');
  expect((await db.routines.get(id))?.exercises.map((e) => e.exerciseId)).toEqual(['sentadilla']);
});

test('muestra los errores de validación', async () => {
  const id = await createRoutine();
  const { user } = renderEditor(id);
  await user.clear(await screen.findByLabelText('Nombre'));
  await user.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Ponle un nombre a la rutina');
});

test('rutina inexistente', async () => {
  renderEditor('no-existe');
  expect(await screen.findByText(/Rutina no encontrada/)).toBeInTheDocument();
});
```

- [ ] **Step 2: Ejecutar y comprobar que fallan**

Run: `npm test -- src/features/routines`
Expected: FAIL. `RoutineEditorPage` no existe y la lista no muestra rutinas.

- [ ] **Step 3: Implementar**

`src/features/routines/RoutinesPage.tsx`:
```tsx
import { Link, useNavigate } from 'react-router-dom';
import { createRoutine, deleteRoutine, duplicateRoutine, moveRoutine, useRoutines } from '../../db/routines';

export function RoutinesPage() {
  const routines = useRoutines();
  const navigate = useNavigate();

  async function handleNew() {
    const id = await createRoutine();
    navigate(`/routines/${id}`);
  }

  return (
    <>
      <header className="page-header">
        <h1>Rutinas</h1>
        <button className="btn btn-primary btn-sm" onClick={() => void handleNew()}>
          + Nueva
        </button>
      </header>
      {routines?.length === 0 && (
        <p className="muted">Aún no tienes rutinas. Crea una, por ejemplo «Empuje», «Tirón» o «Pierna».</p>
      )}
      {routines?.map((r, i) => (
        <div key={r.id} className="card">
          <div className="row between">
            <Link to={`/routines/${r.id}`} style={{ color: 'inherit' }}>
              <h2>{r.name}</h2>
            </Link>
            <span className="muted small">
              {r.exercises.length} {r.exercises.length === 1 ? 'ejercicio' : 'ejercicios'}
            </span>
          </div>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button className="btn btn-sm" aria-label={`Subir ${r.name}`} disabled={i === 0} onClick={() => void moveRoutine(r.id, -1)}>
              ↑
            </button>
            <button
              className="btn btn-sm"
              aria-label={`Bajar ${r.name}`}
              disabled={i === routines.length - 1}
              onClick={() => void moveRoutine(r.id, 1)}
            >
              ↓
            </button>
            <button className="btn btn-sm" aria-label={`Duplicar ${r.name}`} onClick={() => void duplicateRoutine(r.id)}>
              Duplicar
            </button>
            <button
              className="btn btn-sm btn-danger"
              aria-label={`Borrar ${r.name}`}
              onClick={() => {
                if (window.confirm(`¿Borrar la rutina «${r.name}»?`)) void deleteRoutine(r.id);
              }}
            >
              Borrar
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
```

`src/features/routines/RoutineEditorPage.tsx`:
```tsx
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ExercisePicker } from '../../components/ExercisePicker';
import { NumberInput } from '../../components/NumberInput';
import { db } from '../../db/db';
import { useExerciseMap } from '../../db/exercises';
import { newId } from '../../db/id';
import { makeRoutineExercise, saveRoutine } from '../../db/routines';
import { useSettings } from '../../db/settings';
import type { Routine, RoutineExercise } from '../../db/types';
import { isLinkedWithNext, moveItem, normalizeSupersets, toggleSupersetWithNext } from '../../domain/supersets';

type NumericField = 'sets' | 'repMin' | 'repMax' | 'restSec' | 'incrementKg';
const FIELDS: { key: NumericField; label: string; integer: boolean }[] = [
  { key: 'sets', label: 'Series', integer: true },
  { key: 'repMin', label: 'Reps mín', integer: true },
  { key: 'repMax', label: 'Reps máx', integer: true },
  { key: 'restSec', label: 'Descanso (s)', integer: true },
  { key: 'incrementKg', label: 'Incremento (kg)', integer: false },
];

export function RoutineEditorPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const settings = useSettings();
  const exerciseMap = useExerciseMap();
  const [draft, setDraft] = useState<Routine | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void db.routines.get(id).then((r) => {
      setDraft(r ?? null);
      setLoaded(true);
    });
  }, [id]);

  if (!loaded) return null;
  if (!draft) {
    return (
      <p>
        Rutina no encontrada. <Link to="/routines">Volver</Link>
      </p>
    );
  }

  const routine = draft;
  const setExercises = (exercises: RoutineExercise[]) => setDraft({ ...routine, exercises });
  const updateAt = (index: number, patch: Partial<RoutineExercise>) =>
    setExercises(routine.exercises.map((e, i) => (i === index ? { ...e, ...patch } : e)));
  const nameOf = (exerciseId: string) => exerciseMap?.get(exerciseId)?.name ?? 'Ejercicio';

  async function save() {
    try {
      await saveRoutine(routine);
      navigate('/routines');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Editar rutina</h1>
        <button className="btn btn-primary btn-sm" onClick={() => void save()}>
          Guardar
        </button>
      </header>
      <label className="field">
        Nombre
        <input className="input" value={routine.name} onChange={(e) => setDraft({ ...routine, name: e.target.value })} />
      </label>
      {error && (
        <p role="alert" className="btn-danger">
          {error}
        </p>
      )}
      {routine.exercises.map((e, i) => {
        const name = nameOf(e.exerciseId);
        return (
          <section key={e.exerciseId} aria-label={name} className={`card ${e.supersetGroup ? 'superset-bar' : ''}`}>
            <div className="row between">
              <strong>{name}</strong>
              <div className="row">
                <button className="btn btn-sm" aria-label={`Subir ${name}`} disabled={i === 0} onClick={() => setExercises(normalizeSupersets(moveItem(routine.exercises, i, -1)))}>
                  ↑
                </button>
                <button
                  className="btn btn-sm"
                  aria-label={`Bajar ${name}`}
                  disabled={i === routine.exercises.length - 1}
                  onClick={() => setExercises(normalizeSupersets(moveItem(routine.exercises, i, 1)))}
                >
                  ↓
                </button>
                <button
                  className="btn btn-sm btn-danger"
                  aria-label={`Quitar ${name}`}
                  onClick={() => setExercises(normalizeSupersets(routine.exercises.filter((_, j) => j !== i)))}
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="grid-5" style={{ marginTop: 8 }}>
              {FIELDS.map((f) => (
                <div key={f.key} className="field">
                  <span>{f.label}</span>
                  <NumberInput label={f.label} integer={f.integer} value={e[f.key]} onCommit={(v) => updateAt(i, { [f.key]: v } as Partial<RoutineExercise>)} />
                </div>
              ))}
            </div>
            {i < routine.exercises.length - 1 && (
              <button className="btn btn-sm btn-block" onClick={() => setExercises(toggleSupersetWithNext(routine.exercises, i, newId))}>
                {isLinkedWithNext(routine.exercises, i) ? 'Separar del siguiente' : 'Superserie con el siguiente'}
              </button>
            )}
          </section>
        );
      })}
      <button className="btn btn-block" onClick={() => setPicking(true)}>
        + Añadir ejercicio
      </button>
      {picking && (
        <ExercisePicker
          excludeIds={routine.exercises.map((e) => e.exerciseId)}
          onClose={() => setPicking(false)}
          onPick={(exerciseId) => {
            setExercises([...routine.exercises, makeRoutineExercise(exerciseId, settings)]);
            setPicking(false);
          }}
        />
      )}
    </>
  );
}
```

En `src/app/App.tsx` añadir el import y la ruta (antes de `</Routes>`):
```tsx
import { RoutineEditorPage } from '../features/routines/RoutineEditorPage';
```
```tsx
          <Route path="/routines/:id" element={<RoutineEditorPage />} />
```

- [ ] **Step 4: Ejecutar y comprobar que pasan**

Run: `npm test && npm run typecheck`
Expected: todos PASS y `tsc` sin errores.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: lista y editor de rutinas con superseries"
```

---

### Task 11: Temporizador de descanso

**Files:**
- Create: `src/features/workout/useRestTimer.ts`, `src/features/workout/RestTimerBar.tsx`, `src/features/workout/restAlert.ts`
- Test: `src/features/workout/useRestTimer.test.ts`, `src/features/workout/RestTimerBar.test.tsx`

**Interfaces:**
- Consumes: `formatClock` (format.ts).
- Produces:
  - `RestTimerState { running; remainingSec; totalSec; start(sec); add(sec); skip() }` y `useRestTimer(onFinish?): RestTimerState`. Guarda el fin en `localStorage['gym-rest-timer']`, así que sobrevive a recargas.
  - `RestTimerBar({ timer })`: `role="timer"` con `aria-label="Descanso"` y los botones `−15`, `+15` y `Saltar`.
  - `restFinishedAlert(vibration: boolean)`: vibra y emite un pitido.

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/workout/useRestTimer.test.ts`:
```ts
import { act, renderHook } from '@testing-library/react';
import { useRestTimer } from './useRestTimer';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

test('cuenta atrás, suma tiempo y avisa una vez al terminar', () => {
  const onFinish = vi.fn();
  const { result } = renderHook(() => useRestTimer(onFinish));
  expect(result.current.running).toBe(false);
  act(() => result.current.start(90));
  expect(result.current).toMatchObject({ running: true, remainingSec: 90, totalSec: 90 });
  act(() => vi.advanceTimersByTime(30_000));
  expect(result.current.remainingSec).toBe(60);
  act(() => result.current.add(15));
  expect(result.current.remainingSec).toBe(75);
  act(() => vi.advanceTimersByTime(75_000));
  expect(result.current.running).toBe(false);
  expect(onFinish).toHaveBeenCalledTimes(1);
});

test('sobrevive a un remontaje (recarga) gracias a localStorage', () => {
  const first = renderHook(() => useRestTimer());
  act(() => first.result.current.start(60));
  act(() => vi.advanceTimersByTime(10_000));
  first.unmount();
  const second = renderHook(() => useRestTimer());
  expect(second.result.current).toMatchObject({ running: true, remainingSec: 50 });
});

test('Saltar lo detiene y limpia el almacenamiento', () => {
  const { result } = renderHook(() => useRestTimer());
  act(() => result.current.start(60));
  act(() => result.current.skip());
  expect(result.current.running).toBe(false);
  expect(localStorage.getItem('gym-rest-timer')).toBeNull();
});
```

`src/features/workout/RestTimerBar.test.tsx`:
```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RestTimerBar } from './RestTimerBar';

const makeTimer = (running: boolean) => ({
  running, remainingSec: 75, totalSec: 90, start: vi.fn(), add: vi.fn(), skip: vi.fn(),
});

test('muestra el reloj y los controles', async () => {
  const user = userEvent.setup();
  const timer = makeTimer(true);
  render(<RestTimerBar timer={timer} />);
  expect(screen.getByRole('timer', { name: 'Descanso' })).toHaveTextContent('1:15');
  await user.click(screen.getByRole('button', { name: '+15' }));
  expect(timer.add).toHaveBeenCalledWith(15);
  await user.click(screen.getByRole('button', { name: '−15' }));
  expect(timer.add).toHaveBeenCalledWith(-15);
  await user.click(screen.getByRole('button', { name: 'Saltar' }));
  expect(timer.skip).toHaveBeenCalled();
});

test('no pinta nada si no está en marcha', () => {
  const { container } = render(<RestTimerBar timer={makeTimer(false)} />);
  expect(container).toBeEmptyDOMElement();
});
```

- [ ] **Step 2: Ejecutar y comprobar que fallan**

Run: `npm test -- src/features/workout`
Expected: FAIL, no se resuelven `./useRestTimer` ni `./RestTimerBar`.

- [ ] **Step 3: Implementar**

`src/features/workout/useRestTimer.ts`:
```ts
import { useCallback, useEffect, useRef, useState } from 'react';

const KEY = 'gym-rest-timer';

interface Stored {
  endAt: number;
  totalSec: number;
}

export interface RestTimerState {
  running: boolean;
  remainingSec: number;
  totalSec: number;
  start: (sec: number) => void;
  add: (sec: number) => void;
  skip: () => void;
}

function read(): Stored | null {
  try {
    const raw = localStorage.getItem(KEY);
    const value = raw ? (JSON.parse(raw) as Stored) : null;
    return value && value.endAt > Date.now() ? value : null;
  } catch {
    return null;
  }
}

function write(value: Stored | null): void {
  if (value) localStorage.setItem(KEY, JSON.stringify(value));
  else localStorage.removeItem(KEY);
}

export function useRestTimer(onFinish?: () => void): RestTimerState {
  const [state, setState] = useState<Stored | null>(read);
  const [now, setNow] = useState(() => Date.now());
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  useEffect(() => {
    if (!state) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= state.endAt) {
        write(null);
        setState(null);
        finishRef.current?.();
      }
    };
    tick();
    const handle = setInterval(tick, 250);
    return () => clearInterval(handle);
  }, [state]);

  const start = useCallback((sec: number) => {
    const value = { endAt: Date.now() + sec * 1000, totalSec: sec };
    write(value);
    setNow(Date.now());
    setState(value);
  }, []);

  const add = useCallback((sec: number) => {
    setState((current) => {
      if (!current) return current;
      const value = { endAt: Math.max(Date.now(), current.endAt + sec * 1000), totalSec: Math.max(1, current.totalSec + sec) };
      write(value);
      return value;
    });
  }, []);

  const skip = useCallback(() => {
    write(null);
    setState(null);
  }, []);

  const remainingSec = state ? Math.max(0, Math.ceil((state.endAt - now) / 1000)) : 0;
  return { running: state !== null, remainingSec, totalSec: state?.totalSec ?? 0, start, add, skip };
}
```

`src/features/workout/RestTimerBar.tsx`:
```tsx
import type { RestTimerState } from './useRestTimer';
import { formatClock } from '../../domain/format';

export function RestTimerBar({ timer }: { timer: RestTimerState }) {
  if (!timer.running) return null;
  const pct = timer.totalSec ? Math.min(100, (timer.remainingSec / timer.totalSec) * 100) : 0;
  return (
    <div className="rest-timer" role="timer" aria-label="Descanso">
      <span className="clock">{formatClock(timer.remainingSec)}</span>
      <button className="btn btn-sm" onClick={() => timer.add(-15)}>
        −15
      </button>
      <button className="btn btn-sm" onClick={() => timer.add(15)}>
        +15
      </button>
      <button className="btn btn-sm btn-primary" onClick={timer.skip}>
        Saltar
      </button>
      <div className="rest-progress" style={{ width: `${pct}%` }} />
    </div>
  );
}
```

`src/features/workout/restAlert.ts`:
```ts
export function restFinishedAlert(vibration: boolean): void {
  if (vibration && typeof navigator.vibrate === 'function') navigator.vibrate([200, 100, 200]);
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.15;
    osc.connect(gain).connect(ctx.destination);
    osc.onended = () => void ctx.close();
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Sin audio disponible: basta con la vibración.
  }
}
```

- [ ] **Step 4: Ejecutar y comprobar que pasan**

Run: `npm test -- src/features/workout && npm run typecheck`
Expected: PASS (5 tests) y `tsc` sin errores.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: temporizador de descanso persistente con aviso"
```

---

### Task 12: Entreno en curso

**Files:**
- Create: `src/features/workout/SetRow.tsx`, `src/features/workout/ExerciseCard.tsx`, `src/features/workout/ExerciseMenu.tsx`, `src/features/workout/ActiveWorkoutPage.tsx`
- Modify: `src/app/App.tsx` (añadir ruta)
- Test: `src/features/workout/SetRow.test.tsx`, `src/features/workout/ActiveWorkoutPage.test.tsx`

**Interfaces:**
- Consumes: todo `src/db/workouts.ts`, `useSettings`, `useExerciseMap`, `suggestProgression`/`applySuggestion`/`Suggestion`, `restAfterCompleting`/`isLinkedWithNext`, `useRestTimer`, `RestTimerBar`, `restFinishedAlert`, `ExercisePicker`, `Sheet`, `NumberInput`, `useNow`, `toDisplay`/`fromDisplay`/`formatNumber`/`formatWeight`, `formatClock`/`formatDuration`, `isValidWeight`/`isValidReps`.
- Produces:
  - `SetRow({ set; number; previous?; unit; onChange(patch: SetPatch); onToggle() })` con `data-testid="set-row"`. Controles: `Tipo de la serie N: <tipo>` (al pulsarlo pasa al siguiente tipo), `Peso serie N`, `Reps serie N`, `RPE serie N` y `Completar serie N` (con `aria-pressed`).
  - `ExerciseCard`: `<section aria-label={nombre}>`, botón `Opciones de <nombre>` y, si hay sugerencia, un chip con el texto `↑ Prueba <peso> × <reps>` o `= Mantén <peso>, busca <reps> reps`.
  - `ExerciseMenu`: `MenuAction = 'note'|'superset'|'up'|'down'|'replace'|'removeSet'|'plates'|'remove'`.
  - La ruta `/workout`. Al terminar navega a `/workout/summary/:id`; al descartar, a `/`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/workout/SetRow.test.tsx`:
```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SetRow } from './SetRow';
import type { WorkoutSet } from '../../db/types';

const set: WorkoutSet = {
  id: 's1', workoutId: 'w', exerciseId: 'e', index: 0, weightKg: 60, reps: 8, type: 'normal', completed: false,
};

test('muestra la serie anterior y edita peso, tipo, RPE y completado', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onToggle = vi.fn();
  render(<SetRow set={set} number={1} previous={{ ...set, weightKg: 57.5, reps: 10 }} unit="kg" onChange={onChange} onToggle={onToggle} />);
  expect(screen.getByText('57,5 × 10')).toBeInTheDocument();

  const weight = screen.getByLabelText('Peso serie 1');
  await user.clear(weight);
  await user.type(weight, '62,5');
  await user.tab();
  expect(onChange).toHaveBeenCalledWith({ weightKg: 62.5 });

  await user.click(screen.getByRole('button', { name: 'Tipo de la serie 1: Normal' }));
  expect(onChange).toHaveBeenCalledWith({ type: 'warmup' });

  await user.selectOptions(screen.getByLabelText('RPE serie 1'), '8.5');
  expect(onChange).toHaveBeenCalledWith({ rpe: 8.5 });

  await user.click(screen.getByRole('button', { name: 'Completar serie 1' }));
  expect(onToggle).toHaveBeenCalled();
});

test('sin serie anterior muestra un guion', () => {
  render(<SetRow set={set} number={1} unit="kg" onChange={() => {}} onToggle={() => {}} />);
  expect(screen.getByText('—')).toBeInTheDocument();
});

test('en lb convierte al mostrar y al guardar', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<SetRow set={{ ...set, weightKg: 100 }} number={2} unit="lb" onChange={onChange} onToggle={() => {}} />);
  const weight = screen.getByLabelText('Peso serie 2');
  expect(weight).toHaveValue('220,5');
  await user.clear(weight);
  await user.type(weight, '225');
  await user.tab();
  expect(onChange.mock.calls[0][0].weightKg).toBeCloseTo(102.06, 2);
});
```

`src/features/workout/ActiveWorkoutPage.test.tsx`:
```tsx
import { screen, waitFor, within } from '@testing-library/react';
import { ActiveWorkoutPage } from './ActiveWorkoutPage';
import { db } from '../../db/db';
import { addExerciseToWorkout, getWorkoutSets, startWorkout } from '../../db/workouts';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout, createRoutineWith } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderWorkout = () => renderAt('/workout', { '/workout': <ActiveWorkoutPage /> });

test('sin entreno en curso', async () => {
  renderWorkout();
  expect(await screen.findByText('No hay ningún entreno en curso.')).toBeInTheDocument();
});

test('registra una serie y arranca el descanso', async () => {
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca', sets: 2, restSec: 60, targetWeightKg: 50 }]);
  const workoutId = await startWorkout(routineId);
  const { user } = renderWorkout();
  const card = await screen.findByRole('region', { name: 'Press de banca' });
  expect(within(card).getAllByTestId('set-row')).toHaveLength(2);

  const weight = within(card).getByLabelText('Peso serie 1');
  await user.clear(weight);
  await user.type(weight, '52,5');
  await user.tab();
  await waitFor(async () => expect((await getWorkoutSets(workoutId))[0].weightKg).toBe(52.5));

  await user.click(within(card).getByRole('button', { name: 'Completar serie 1' }));
  expect(await screen.findByRole('timer', { name: 'Descanso' })).toHaveTextContent('1:00');
  expect((await getWorkoutSets(workoutId))[0].completed).toBe(true);
});

test('en una superserie el descanso solo arranca tras el último ejercicio', async () => {
  const routineId = await createRoutineWith('Pierna', [
    { exerciseId: 'sentadilla', sets: 1, supersetGroup: 'g' },
    { exerciseId: 'prensa', sets: 1, supersetGroup: 'g', restSec: 120 },
  ]);
  const workoutId = await startWorkout(routineId);
  const { user } = renderWorkout();
  const squat = await screen.findByRole('region', { name: 'Sentadilla' });
  await user.click(within(squat).getByRole('button', { name: 'Completar serie 1' }));
  await waitFor(async () => expect((await getWorkoutSets(workoutId)).filter((s) => s.completed)).toHaveLength(1));
  expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  const press = screen.getByRole('region', { name: 'Prensa de piernas' });
  await user.click(within(press).getByRole('button', { name: 'Completar serie 1' }));
  expect(await screen.findByRole('timer', { name: 'Descanso' })).toHaveTextContent('2:00');
});

test('aplica la sugerencia de progresión', async () => {
  await createFinishedWorkout({
    startedAt: Date.now() - 86_400_000,
    sets: [
      { exerciseId: 'press-banca', weightKg: 50, reps: 12 },
      { exerciseId: 'press-banca', weightKg: 50, reps: 12 },
    ],
  });
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca', sets: 2 }]);
  const workoutId = await startWorkout(routineId);
  const { user } = renderWorkout();
  await user.click(await screen.findByRole('button', { name: '↑ Prueba 52,5 kg × 8' }));
  await waitFor(async () =>
    expect((await getWorkoutSets(workoutId)).map((s) => [s.weightKg, s.reps])).toEqual([[52.5, 8], [52.5, 8]]),
  );
});

test('añade un ejercicio y termina el entreno', async () => {
  const workoutId = await startWorkout();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderWorkout();
  await user.click(await screen.findByRole('button', { name: '+ Añadir ejercicio' }));
  await user.type(screen.getByLabelText('Buscar ejercicio'), 'sentadilla');
  await user.click(await screen.findByRole('button', { name: 'Sentadilla' }));
  const card = await screen.findByRole('region', { name: 'Sentadilla' });
  await user.click(within(card).getByRole('button', { name: 'Completar serie 1' }));
  await waitFor(() =>
    expect(within(card).getByRole('button', { name: 'Completar serie 1' })).toHaveAttribute('aria-pressed', 'true'),
  );
  await user.click(screen.getByRole('button', { name: 'Terminar' }));
  expect((await screen.findByTestId('location')).textContent).toBe(`/workout/summary/${workoutId}`);
  expect(confirm).toHaveBeenCalledWith('Hay 2 series sin completar que se descartarán. ¿Terminar el entreno?');
  expect(await db.workouts.get(workoutId)).toMatchObject({ status: 'finished' });
  expect(await getWorkoutSets(workoutId)).toHaveLength(1);
});

test('terminar sin series completadas ofrece descartar', async () => {
  const workoutId = await startWorkout();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderWorkout();
  await user.click(await screen.findByRole('button', { name: 'Terminar' }));
  expect((await screen.findByTestId('location')).textContent).toBe('/');
  expect(await db.workouts.get(workoutId)).toBeUndefined();
});

test('menú del ejercicio: superserie y quitar', async () => {
  const workoutId = await startWorkout();
  await addExerciseToWorkout(workoutId, 'sentadilla');
  await addExerciseToWorkout(workoutId, 'prensa');
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { user } = renderWorkout();

  await user.click(await screen.findByRole('button', { name: 'Opciones de Sentadilla' }));
  await user.click(screen.getByRole('button', { name: '🔗 Superserie con el siguiente' }));
  await waitFor(async () => {
    const w = await db.workouts.get(workoutId);
    expect(w!.exercises[0].supersetGroup).toEqual(expect.any(String));
    expect(w!.exercises[1].supersetGroup).toBe(w!.exercises[0].supersetGroup);
  });

  await user.click(screen.getByRole('button', { name: 'Opciones de Prensa de piernas' }));
  await user.click(screen.getByRole('button', { name: '🗑️ Quitar ejercicio' }));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Prensa de piernas' })).not.toBeInTheDocument());
});
```

- [ ] **Step 2: Ejecutar y comprobar que fallan**

Run: `npm test -- src/features/workout`
Expected: FAIL, no se resuelven `./SetRow` ni `./ActiveWorkoutPage`.

- [ ] **Step 3: Implementar**

`src/features/workout/SetRow.tsx`:
```tsx
import { NumberInput } from '../../components/NumberInput';
import { SET_TYPES, type WorkoutSet } from '../../db/types';
import type { SetPatch } from '../../db/workouts';
import { formatNumber, fromDisplay, toDisplay, type Unit } from '../../domain/units';
import { isValidReps, isValidWeight } from '../../domain/validation';

const RPE_OPTIONS = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

interface Props {
  set: WorkoutSet;
  number: number;
  previous?: WorkoutSet;
  unit: Unit;
  onChange: (patch: SetPatch) => void;
  onToggle: () => void;
}

export function SetRow({ set, number, previous, unit, onChange, onToggle }: Props) {
  const typeIndex = SET_TYPES.findIndex((t) => t.id === set.type);
  const typeInfo = SET_TYPES[typeIndex];
  const nextType = SET_TYPES[(typeIndex + 1) % SET_TYPES.length].id;

  return (
    <div className={`set-row ${set.completed ? 'done' : ''}`} data-testid="set-row">
      <button className="set-type" aria-label={`Tipo de la serie ${number}: ${typeInfo.label}`} onClick={() => onChange({ type: nextType })}>
        {set.type === 'normal' ? number : typeInfo.short}
      </button>
      <span className="set-prev">{previous ? `${formatNumber(toDisplay(previous.weightKg, unit))} × ${previous.reps}` : '—'}</span>
      <NumberInput
        label={`Peso serie ${number}`}
        value={toDisplay(set.weightKg, unit)}
        isValid={(n) => isValidWeight(fromDisplay(n, unit))}
        onCommit={(n) => onChange({ weightKg: fromDisplay(n, unit) })}
      />
      <NumberInput integer label={`Reps serie ${number}`} value={set.reps} isValid={isValidReps} onCommit={(reps) => onChange({ reps })} />
      <select
        className="set-type"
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
      <button className={`check ${set.completed ? 'on' : ''}`} aria-label={`Completar serie ${number}`} aria-pressed={set.completed} onClick={onToggle}>
        ✓
      </button>
    </div>
  );
}
```

`src/features/workout/ExerciseCard.tsx`:
```tsx
import { SetRow } from './SetRow';
import type { WorkoutExercise, WorkoutSet } from '../../db/types';
import type { SetPatch } from '../../db/workouts';
import { formatClock } from '../../domain/format';
import type { Suggestion } from '../../domain/progression';
import { formatWeight, type Unit } from '../../domain/units';

interface Props {
  entry: WorkoutExercise;
  name: string;
  sets: WorkoutSet[];
  previous: WorkoutSet[];
  suggestion: Suggestion | null;
  unit: Unit;
  onSetChange: (setId: string, patch: SetPatch) => void;
  onToggleSet: (set: WorkoutSet) => void;
  onAddSet: () => void;
  onApplySuggestion: () => void;
  onOpenMenu: () => void;
}

function suggestionText(s: Suggestion, unit: Unit): string {
  return s.kind === 'increase'
    ? `↑ Prueba ${formatWeight(s.weightKg, unit)} × ${s.reps}`
    : `= Mantén ${formatWeight(s.weightKg, unit)}, busca ${s.reps} reps`;
}

export function ExerciseCard(p: Props) {
  return (
    <section aria-label={p.name} className={`card ${p.entry.supersetGroup ? 'superset-bar' : ''}`}>
      <div className="row between">
        <div>
          <h2>{p.name}</h2>
          <div className="muted small">
            {p.entry.repMin}–{p.entry.repMax} reps · descanso {formatClock(p.entry.restSec)}
            {p.entry.supersetGroup ? ' · 🔗 Superserie' : ''}
          </div>
        </div>
        <button className="btn btn-ghost" aria-label={`Opciones de ${p.name}`} onClick={p.onOpenMenu}>
          ⋯
        </button>
      </div>
      {p.entry.note && <p className="muted small">📝 {p.entry.note}</p>}
      {p.suggestion && (
        <button className="chip chip-accent" onClick={p.onApplySuggestion}>
          {suggestionText(p.suggestion, p.unit)}
        </button>
      )}
      <div className="set-head" aria-hidden="true">
        <span>Serie</span>
        <span>Anterior</span>
        <span>{p.unit}</span>
        <span>Reps</span>
        <span>RPE</span>
        <span>✓</span>
      </div>
      {p.sets.map((s, i) => (
        <SetRow
          key={s.id}
          set={s}
          number={i + 1}
          previous={p.previous[i]}
          unit={p.unit}
          onChange={(patch) => p.onSetChange(s.id, patch)}
          onToggle={() => p.onToggleSet(s)}
        />
      ))}
      <button className="btn btn-sm btn-block" onClick={p.onAddSet}>
        + Serie
      </button>
    </section>
  );
}
```

`src/features/workout/ExerciseMenu.tsx`:
```tsx
import { Sheet } from '../../components/Sheet';

export type MenuAction = 'note' | 'superset' | 'up' | 'down' | 'replace' | 'removeSet' | 'plates' | 'remove';

interface Props {
  title: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  linkedWithNext: boolean;
  onAction: (action: MenuAction) => void;
  onClose: () => void;
}

export function ExerciseMenu({ title, canMoveUp, canMoveDown, linkedWithNext, onAction, onClose }: Props) {
  const items: { action: MenuAction; label: string; show: boolean; danger?: boolean }[] = [
    { action: 'note', label: '📝 Nota', show: true },
    { action: 'superset', label: linkedWithNext ? '🔗 Separar del siguiente' : '🔗 Superserie con el siguiente', show: canMoveDown },
    { action: 'up', label: '↑ Mover arriba', show: canMoveUp },
    { action: 'down', label: '↓ Mover abajo', show: canMoveDown },
    { action: 'replace', label: '🔁 Sustituir ejercicio', show: true },
    { action: 'removeSet', label: '➖ Quitar última serie', show: true },
    { action: 'plates', label: '🏋️ Calculadora de discos', show: true },
    { action: 'remove', label: '🗑️ Quitar ejercicio', show: true, danger: true },
  ];
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack">
        {items
          .filter((i) => i.show)
          .map((i) => (
            <button key={i.action} className={`btn ${i.danger ? 'btn-danger' : ''}`} onClick={() => onAction(i.action)}>
              {i.label}
            </button>
          ))}
      </div>
    </Sheet>
  );
}
```

`src/features/workout/ActiveWorkoutPage.tsx`:
```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExerciseCard } from './ExerciseCard';
import { ExerciseMenu, type MenuAction } from './ExerciseMenu';
import { RestTimerBar } from './RestTimerBar';
import { restFinishedAlert } from './restAlert';
import { useRestTimer } from './useRestTimer';
import { ExercisePicker } from '../../components/ExercisePicker';
import { useNow } from '../../components/useNow';
import { useExerciseMap } from '../../db/exercises';
import { useSettings } from '../../db/settings';
import type { WorkoutSet } from '../../db/types';
import {
  addExerciseToWorkout, addSet, discardWorkout, finishWorkout, getActiveWorkout, getLastSessionSets, getWorkoutSets,
  moveExerciseInWorkout, removeExerciseFromWorkout, removeLastSet, replaceExerciseInWorkout, setExerciseNote,
  toggleSetComplete, toggleWorkoutSuperset, updateSet,
} from '../../db/workouts';
import { formatDuration } from '../../domain/format';
import { applySuggestion, suggestProgression, type Suggestion } from '../../domain/progression';
import { isLinkedWithNext, restAfterCompleting } from '../../domain/supersets';

type PickerState = { mode: 'add' } | { mode: 'replace'; exerciseId: string } | null;

export function ActiveWorkoutPage() {
  const navigate = useNavigate();
  const settings = useSettings();
  const exerciseMap = useExerciseMap();
  const workout = useLiveQuery(async () => (await getActiveWorkout()) ?? null, []);
  const workoutId = workout?.id;
  const sets = useLiveQuery(async () => (workoutId ? getWorkoutSets(workoutId) : []), [workoutId]);
  const exerciseKey = workout?.exercises.map((e) => e.exerciseId).join(',') ?? '';
  const previous = useLiveQuery(async () => {
    const result: Record<string, WorkoutSet[]> = {};
    if (!workoutId) return result;
    for (const exerciseId of exerciseKey.split(',').filter(Boolean)) {
      result[exerciseId] = await getLastSessionSets(exerciseId, workoutId);
    }
    return result;
  }, [workoutId, exerciseKey]);
  const timer = useRestTimer(() => restFinishedAlert(settings.vibration));
  const now = useNow(1000);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [picker, setPicker] = useState<PickerState>(null);
  const [error, setError] = useState<string | null>(null);

  if (workout === undefined) return null;
  if (workout === null) {
    return (
      <>
        <header className="page-header">
          <h1>Entreno</h1>
        </header>
        <p className="muted">No hay ningún entreno en curso.</p>
        <Link className="btn btn-primary" to="/">
          Ir a Entrenar
        </Link>
      </>
    );
  }

  const w = workout;
  const setsOf = (exerciseId: string) => (sets ?? []).filter((s) => s.exerciseId === exerciseId);
  const nameOf = (exerciseId: string) => exerciseMap?.get(exerciseId)?.name ?? 'Ejercicio';

  function run(action: () => Promise<unknown>) {
    setError(null);
    action().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }

  function handleToggle(set: WorkoutSet) {
    run(async () => {
      const completed = await toggleSetComplete(set.id);
      if (!completed) return;
      const rest = restAfterCompleting(w.exercises, set.exerciseId);
      if (rest) timer.start(rest);
    });
  }

  function handleApplySuggestion(exerciseId: string, suggestion: Suggestion) {
    run(async () => {
      for (const p of applySuggestion(setsOf(exerciseId), suggestion)) await updateSet(p.id, { weightKg: p.weightKg, reps: p.reps });
    });
  }

  function handleMenu(action: MenuAction, exerciseId: string) {
    setMenuFor(null);
    const index = w.exercises.findIndex((e) => e.exerciseId === exerciseId);
    switch (action) {
      case 'note': {
        const note = window.prompt('Nota para este ejercicio', w.exercises[index]?.note ?? '');
        if (note !== null) run(() => setExerciseNote(w.id, exerciseId, note));
        break;
      }
      case 'superset':
        run(() => toggleWorkoutSuperset(w.id, index));
        break;
      case 'up':
        run(() => moveExerciseInWorkout(w.id, exerciseId, -1));
        break;
      case 'down':
        run(() => moveExerciseInWorkout(w.id, exerciseId, 1));
        break;
      case 'replace':
        setPicker({ mode: 'replace', exerciseId });
        break;
      case 'removeSet':
        run(() => removeLastSet(w.id, exerciseId));
        break;
      case 'plates':
        navigate(`/more/plates?kg=${Math.max(0, ...setsOf(exerciseId).map((s) => s.weightKg))}`);
        break;
      case 'remove':
        if (window.confirm(`¿Quitar ${nameOf(exerciseId)} del entreno?`)) run(() => removeExerciseFromWorkout(w.id, exerciseId));
        break;
    }
  }

  async function handleFinish() {
    const all = await getWorkoutSets(w.id);
    const done = all.filter((s) => s.completed).length;
    if (done === 0) {
      if (window.confirm('No has completado ninguna serie. ¿Descartar el entreno?')) {
        await discardWorkout(w.id);
        timer.skip();
        navigate('/');
      }
      return;
    }
    const pending = all.length - done;
    if (pending > 0 && !window.confirm(`Hay ${pending} series sin completar que se descartarán. ¿Terminar el entreno?`)) return;
    await finishWorkout(w.id);
    timer.skip();
    navigate(`/workout/summary/${w.id}`);
  }

  function handleDiscard() {
    if (!window.confirm('¿Descartar este entreno? Se perderán todas sus series.')) return;
    run(async () => {
      await discardWorkout(w.id);
      timer.skip();
      navigate('/');
    });
  }

  function handlePick(exerciseId: string) {
    const p = picker;
    setPicker(null);
    if (!p) return;
    run(() => (p.mode === 'add' ? addExerciseToWorkout(w.id, exerciseId) : replaceExerciseInWorkout(w.id, p.exerciseId, exerciseId)));
  }

  const menuIndex = menuFor ? w.exercises.findIndex((e) => e.exerciseId === menuFor) : -1;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>{w.name}</h1>
          <span className="muted" aria-label="Duración">
            ⏱ {formatDuration(now - w.startedAt)}
          </span>
        </div>
        <button className="btn btn-primary" onClick={() => run(handleFinish)}>
          Terminar
        </button>
      </header>
      {error && (
        <p role="alert" className="btn-danger">
          {error}
        </p>
      )}
      {w.exercises.length === 0 && <p className="muted">Añade tu primer ejercicio para empezar.</p>}
      {w.exercises.map((entry) => {
        const exercise = exerciseMap?.get(entry.exerciseId);
        const exerciseSets = setsOf(entry.exerciseId);
        const prev = previous?.[entry.exerciseId] ?? [];
        const suggestion =
          exercise && exerciseSets.some((s) => !s.completed)
            ? suggestProgression({
                lastSets: prev,
                repMin: entry.repMin,
                repMax: entry.repMax,
                incrementKg: entry.incrementKg,
                equipment: exercise.equipment,
                barKg: settings.barKg,
                platesKg: settings.availablePlatesKg,
              })
            : null;
        return (
          <ExerciseCard
            key={entry.exerciseId}
            entry={entry}
            name={nameOf(entry.exerciseId)}
            sets={exerciseSets}
            previous={prev}
            suggestion={suggestion}
            unit={settings.unit}
            onSetChange={(setId, patch) => run(() => updateSet(setId, patch))}
            onToggleSet={handleToggle}
            onAddSet={() => run(() => addSet(w.id, entry.exerciseId))}
            onApplySuggestion={() => {
              if (suggestion) handleApplySuggestion(entry.exerciseId, suggestion);
            }}
            onOpenMenu={() => setMenuFor(entry.exerciseId)}
          />
        );
      })}
      <button className="btn btn-block" onClick={() => setPicker({ mode: 'add' })}>
        + Añadir ejercicio
      </button>
      <button className="btn btn-block btn-ghost btn-danger" onClick={handleDiscard}>
        Descartar entreno
      </button>
      {menuFor && menuIndex !== -1 && (
        <ExerciseMenu
          title={nameOf(menuFor)}
          canMoveUp={menuIndex > 0}
          canMoveDown={menuIndex < w.exercises.length - 1}
          linkedWithNext={isLinkedWithNext(w.exercises, menuIndex)}
          onAction={(action) => handleMenu(action, menuFor)}
          onClose={() => setMenuFor(null)}
        />
      )}
      {picker && <ExercisePicker excludeIds={w.exercises.map((e) => e.exerciseId)} onPick={handlePick} onClose={() => setPicker(null)} />}
      <RestTimerBar timer={timer} />
    </>
  );
}
```

En `src/app/App.tsx` añadir el import y la ruta (antes de `</Routes>`):
```tsx
import { ActiveWorkoutPage } from '../features/workout/ActiveWorkoutPage';
```
```tsx
          <Route path="/workout" element={<ActiveWorkoutPage />} />
```

- [ ] **Step 4: Ejecutar y comprobar que pasan**

Run: `npm test && npm run typecheck`
Expected: todos PASS y `tsc` sin errores.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: pantalla de entreno en curso con series, RPE, superseries y sugerencias"
```

---

### Task 13: Inicio de entreno y resumen final

**Files:**
- Create: `src/features/workout/SummaryPage.tsx`
- Modify: `src/features/workout/StartPage.tsx` (sustituir entero), `src/app/App.tsx` (añadir ruta)
- Test: `src/features/workout/StartPage.test.tsx`, `src/features/workout/SummaryPage.test.tsx`

**Interfaces:**
- Consumes: `useRoutines`, `useSettings`, `db`, `getActiveWorkout`, `getLastFinishedRoutineId`, `startWorkout`, `getWorkoutSets`, `getSetsBefore`, `updateRoutineFromWorkout`, `useExerciseMap`, `nextRoutineId`, `startOfWeek`, `trainedDaysThisWeek`, `weekStreak`, `needsBackupReminder`, `totalVolume`, `findNewRecords`, `RecordHit`, `formatWeight`, `formatDuration`.
- Produces: la ruta `/workout/summary/:id`.
  - `StartPage`: botón principal `aria-label="Empezar siguiente rutina: <nombre>"`, botones `Empezar <rutina>` y `Entreno libre`, un enlace `Continuar` si hay entreno en curso, y estadísticas con `aria-label` `Días entrenados esta semana`, `Volumen esta semana` y `Racha en semanas`.
  - `SummaryPage`: estadísticas con `aria-label` `Duración del entreno`, `Series completadas` y `Volumen total`; lista de récords con el formato `<ejercicio>: <descripción>`; y los botones `Actualizar rutina con los pesos de hoy` (que pasa a `Rutina actualizada ✓`) y `Listo`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/workout/StartPage.test.tsx`:
```tsx
import { screen } from '@testing-library/react';
import { StartPage } from './StartPage';
import { getActiveWorkout, startWorkout } from '../../db/workouts';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout, createRoutineWith } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderStart = () => renderAt('/', { '/': <StartPage /> });

test('sin rutinas invita a crear una y permite el entreno libre', async () => {
  const { user } = renderStart();
  expect(await screen.findByText(/Crea tu primera rutina/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Entreno libre' }));
  expect((await screen.findByTestId('location')).textContent).toBe('/workout');
  expect(await getActiveWorkout()).toMatchObject({ name: 'Entreno libre' });
});

test('propone la siguiente rutina del ciclo', async () => {
  const pushId = await createRoutineWith('Empuje', []);
  await createRoutineWith('Tirón', []);
  await createFinishedWorkout({
    startedAt: Date.now() - 86_400_000,
    routineId: pushId,
    sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }],
  });
  const { user } = renderStart();
  await user.click(await screen.findByRole('button', { name: 'Empezar siguiente rutina: Tirón' }));
  expect((await screen.findByTestId('location')).textContent).toBe('/workout');
  expect(await getActiveWorkout()).toMatchObject({ name: 'Tirón' });
});

test('con un entreno en curso muestra Continuar en lugar de los botones de empezar', async () => {
  await startWorkout();
  renderStart();
  expect(await screen.findByRole('link', { name: 'Continuar' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Entreno libre' })).not.toBeInTheDocument();
});

test('resumen semanal y recordatorio de copia de seguridad', async () => {
  for (let i = 0; i < 3; i++) {
    await createFinishedWorkout({ startedAt: Date.now() - (i + 1) * 1000, sets: [{ exerciseId: 'sentadilla', weightKg: 100, reps: 5 }] });
  }
  renderStart();
  expect(await screen.findByLabelText('Días entrenados esta semana')).toHaveTextContent('1');
  expect(screen.getByLabelText('Volumen esta semana')).toHaveTextContent('1500 kg');
  expect(screen.getByLabelText('Racha en semanas')).toHaveTextContent('1');
  expect(screen.getByText('Haz una copia de seguridad de tus datos.')).toBeInTheDocument();
});
```

`src/features/workout/SummaryPage.test.tsx`:
```tsx
import { screen } from '@testing-library/react';
import { SummaryPage } from './SummaryPage';
import { db } from '../../db/db';
import { resetAndSeed } from '../../test/db';
import { createFinishedWorkout, createRoutineWith } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const DAY = 86_400_000;
const renderSummary = (id: string) => renderAt(`/workout/summary/${id}`, { '/workout/summary/:id': <SummaryPage /> });

test('muestra estadísticas y récords, y actualiza la rutina', async () => {
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca', sets: 1 }]);
  const start = Date.now() - 7 * DAY;
  await createFinishedWorkout({ startedAt: start, routineId, sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  const id = await createFinishedWorkout({
    startedAt: start + 3 * DAY,
    routineId,
    sets: [
      { exerciseId: 'press-banca', weightKg: 40, reps: 10, type: 'warmup' },
      { exerciseId: 'press-banca', weightKg: 70, reps: 8 },
    ],
  });
  const { user } = renderSummary(id);
  expect(await screen.findByRole('heading', { name: '¡Entreno terminado!' })).toBeInTheDocument();
  expect(screen.getByLabelText('Duración del entreno')).toHaveTextContent('1:00:00');
  expect(screen.getByLabelText('Series completadas')).toHaveTextContent('2');
  expect(screen.getByLabelText('Volumen total')).toHaveTextContent('560 kg');
  expect(await screen.findByText('Press de banca: nuevo 1RM estimado: 88,67 kg')).toBeInTheDocument();
  expect(screen.getByText('Press de banca: más peso para 8 reps: 70 kg')).toBeInTheDocument();
  expect(screen.getByText('Press de banca: más volumen en una sesión: 560 kg')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Actualizar rutina con los pesos de hoy' }));
  expect(await screen.findByRole('button', { name: 'Rutina actualizada ✓' })).toBeDisabled();
  expect((await db.routines.get(routineId))?.exercises[0].targetWeightKg).toBe(70);

  await user.click(screen.getByRole('button', { name: 'Listo' }));
  expect((await screen.findByTestId('location')).textContent).toBe('/');
});

test('entreno inexistente', async () => {
  renderSummary('no-existe');
  expect(await screen.findByText('Entreno no encontrado.')).toBeInTheDocument();
});
```

- [ ] **Step 2: Ejecutar y comprobar que fallan**

Run: `npm test -- src/features/workout/StartPage src/features/workout/SummaryPage`
Expected: FAIL. `SummaryPage` no existe y `StartPage` es todavía el esqueleto.

- [ ] **Step 3: Implementar**

`src/features/workout/StartPage.tsx`:
```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { db } from '../../db/db';
import { useRoutines } from '../../db/routines';
import { useSettings } from '../../db/settings';
import { getActiveWorkout, getLastFinishedRoutineId, startWorkout } from '../../db/workouts';
import { needsBackupReminder, nextRoutineId, startOfWeek, trainedDaysThisWeek, weekStreak } from '../../domain/schedule';
import { totalVolume } from '../../domain/stats';
import { formatWeight } from '../../domain/units';

export function StartPage() {
  const navigate = useNavigate();
  const settings = useSettings();
  const routines = useRoutines();
  const [error, setError] = useState<string | null>(null);
  const data = useLiveQuery(async () => {
    const active = (await getActiveWorkout()) ?? null;
    const finished = await db.workouts.where('status').equals('finished').toArray();
    const weekStart = startOfWeek(Date.now());
    const thisWeekIds = finished.filter((w) => w.startedAt >= weekStart).map((w) => w.id);
    const weekSets = thisWeekIds.length ? await db.sets.where('workoutId').anyOf(thisWeekIds).toArray() : [];
    return {
      active,
      lastRoutineId: await getLastFinishedRoutineId(),
      finishedCount: finished.length,
      starts: finished.map((w) => w.startedAt),
      weekVolume: totalVolume(weekSets),
    };
  }, []);

  if (!data || !routines) return null;
  const now = Date.now();
  const next = routines.find((r) => r.id === nextRoutineId(routines, data.lastRoutineId));
  const active = data.active;

  async function begin(routineId?: string) {
    try {
      if (!active) await startWorkout(routineId);
      navigate('/workout');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Entrenar</h1>
      </header>
      {active && (
        <div className="banner banner-info">
          <span>
            Entreno en curso: <strong>{active.name}</strong>
          </span>
          <Link className="btn btn-primary btn-sm" to="/workout">
            Continuar
          </Link>
        </div>
      )}
      {needsBackupReminder(settings.lastBackupAt, now, data.finishedCount) && (
        <div className="banner banner-warning">
          <span>Haz una copia de seguridad de tus datos.</span>
          <Link className="btn btn-sm" to="/more/backup">
            Copia
          </Link>
        </div>
      )}
      {error && (
        <p role="alert" className="btn-danger">
          {error}
        </p>
      )}
      <div className="card stats">
        <div>
          <div className="stat-value" aria-label="Días entrenados esta semana">
            {trainedDaysThisWeek(data.starts, now)}
          </div>
          <div className="stat-label">días esta semana</div>
        </div>
        <div>
          <div className="stat-value" aria-label="Volumen esta semana">
            {formatWeight(Math.round(data.weekVolume), settings.unit)}
          </div>
          <div className="stat-label">volumen semanal</div>
        </div>
        <div>
          <div className="stat-value" aria-label="Racha en semanas">
            {weekStreak(data.starts, now)}
          </div>
          <div className="stat-label">semanas seguidas</div>
        </div>
      </div>
      {!active && (
        <>
          {next && (
            <button className="btn btn-primary btn-block" aria-label={`Empezar siguiente rutina: ${next.name}`} onClick={() => void begin(next.id)}>
              ▶ Empezar {next.name}
            </button>
          )}
          <h2 style={{ marginTop: 20 }}>Rutinas</h2>
          {routines.length === 0 && (
            <p className="muted">
              Crea tu primera rutina en la pestaña <Link to="/routines">Rutinas</Link>.
            </p>
          )}
          <ul className="list">
            {routines.map((r) => (
              <li key={r.id} className="list-item">
                <span>
                  {r.name}
                  <span className="block muted small">
                    {r.exercises.length} {r.exercises.length === 1 ? 'ejercicio' : 'ejercicios'}
                  </span>
                </span>
                <button className="btn btn-sm" aria-label={`Empezar ${r.name}`} onClick={() => void begin(r.id)}>
                  Empezar
                </button>
              </li>
            ))}
          </ul>
          <button className="btn btn-block" onClick={() => void begin()}>
            Entreno libre
          </button>
        </>
      )}
    </>
  );
}
```

`src/features/workout/SummaryPage.tsx`:
```tsx
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../../db/db';
import { useExerciseMap } from '../../db/exercises';
import { useSettings } from '../../db/settings';
import { getSetsBefore, getWorkoutSets, updateRoutineFromWorkout } from '../../db/workouts';
import { formatDuration } from '../../domain/format';
import { findNewRecords, totalVolume, type RecordHit } from '../../domain/stats';
import { formatWeight, type Unit } from '../../domain/units';

function describeRecord(hit: RecordHit, unit: Unit): string {
  switch (hit.kind) {
    case '1rm':
      return `nuevo 1RM estimado: ${formatWeight(hit.valueKg, unit)}`;
    case 'reps':
      return `más peso para ${hit.reps} reps: ${formatWeight(hit.valueKg, unit)}`;
    case 'volume':
      return `más volumen en una sesión: ${formatWeight(hit.valueKg, unit)}`;
  }
}

export function SummaryPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const settings = useSettings();
  const exerciseMap = useExerciseMap();
  const [updated, setUpdated] = useState(false);
  const data = useLiveQuery(async () => {
    const workout = await db.workouts.get(id);
    if (!workout) return null;
    const sets = await getWorkoutSets(id);
    const exerciseIds = [...new Set(sets.map((s) => s.exerciseId))];
    const records = await Promise.all(
      exerciseIds.map(async (exerciseId) => ({
        exerciseId,
        hits: findNewRecords(await getSetsBefore(exerciseId, workout.startedAt), sets.filter((s) => s.exerciseId === exerciseId)),
      })),
    );
    return { workout, sets, records: records.filter((r) => r.hits.length > 0) };
  }, [id]);

  if (data === undefined) return null;
  if (data === null) return <p>Entreno no encontrado.</p>;
  const { workout, sets, records } = data;
  const duration = (workout.endedAt ?? Date.now()) - workout.startedAt;

  return (
    <>
      <header className="page-header">
        <h1>¡Entreno terminado!</h1>
      </header>
      <div className="card">
        <h2>{workout.name}</h2>
        <div className="stats">
          <div>
            <div className="stat-value" aria-label="Duración del entreno">
              {formatDuration(duration)}
            </div>
            <div className="stat-label">duración</div>
          </div>
          <div>
            <div className="stat-value" aria-label="Series completadas">
              {sets.filter((s) => s.completed).length}
            </div>
            <div className="stat-label">series</div>
          </div>
          <div>
            <div className="stat-value" aria-label="Volumen total">
              {formatWeight(totalVolume(sets), settings.unit)}
            </div>
            <div className="stat-label">volumen</div>
          </div>
        </div>
      </div>
      {records.length > 0 && (
        <div className="card">
          <h2>🏆 Récords</h2>
          <ul className="list">
            {records.flatMap((r) =>
              r.hits.map((hit) => (
                <li key={`${r.exerciseId}-${hit.kind}`} className="list-item">
                  {`${exerciseMap?.get(r.exerciseId)?.name ?? 'Ejercicio'}: ${describeRecord(hit, settings.unit)}`}
                </li>
              )),
            )}
          </ul>
        </div>
      )}
      {workout.routineId && (
        <button className="btn btn-block" disabled={updated} onClick={() => void updateRoutineFromWorkout(workout.id).then(() => setUpdated(true))}>
          {updated ? 'Rutina actualizada ✓' : 'Actualizar rutina con los pesos de hoy'}
        </button>
      )}
      <button className="btn btn-primary btn-block" onClick={() => navigate('/')}>
        Listo
      </button>
    </>
  );
}
```

En `src/app/App.tsx` añadir el import y la ruta (antes de `</Routes>`):
```tsx
import { SummaryPage } from '../features/workout/SummaryPage';
```
```tsx
          <Route path="/workout/summary/:id" element={<SummaryPage />} />
```

- [ ] **Step 4: Ejecutar y comprobar que pasan**

Run: `npm test && npm run typecheck`
Expected: todos PASS y `tsc` sin errores.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: pantalla de inicio con ciclo de rutinas y resumen con récords"
```

---

### Task 14: Calculadora de discos y ajustes

**Files:**
- Create: `src/features/more/PlatesPage.tsx`, `src/features/more/SettingsPage.tsx`
- Modify: `src/app/App.tsx` (añadir dos rutas)
- Test: `src/features/more/PlatesPage.test.tsx`, `src/features/more/SettingsPage.test.tsx`

**Interfaces:**
- Consumes: `useSettings`, `updateSettings`, `getSettings`, `calculatePlates`, `NumberInput`, `parseDecimal`, `toDisplay`/`fromDisplay`/`formatNumber`/`formatWeight`.
- Produces: las rutas `/more/plates` (acepta `?kg=<peso en kg>`, por defecto 60) y `/more/settings`.
  - Calculadora: campo `Peso total`, contenedor `aria-label="Discos por lado"`, el mensaje `Solo la barra.` y el aviso `No se puede montar exacto. El más cercano es <peso>.`
  - Ajustes: los controles `Unidad de peso`, `Descanso por defecto (s)`, `Incremento por defecto (kg)`, `Peso de la barra (kg)`, `Discos disponibles (kg)` (texto separado por espacios) y `Vibrar al terminar el descanso`.

- [ ] **Step 1: Escribir los tests que fallan**

`src/features/more/PlatesPage.test.tsx`:
```tsx
import { screen, within } from '@testing-library/react';
import { PlatesPage } from './PlatesPage';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderPlates = (path = '/more/plates') => renderAt(path, { '/more/plates': <PlatesPage /> });

test('calcula los discos por lado con el peso de la URL', async () => {
  renderPlates('/more/plates?kg=100');
  const plates = await screen.findByLabelText('Discos por lado');
  expect(within(plates).getAllByText(/\d/).map((e) => e.textContent)).toEqual(['25', '15']);
  expect(screen.getByLabelText('Peso total')).toHaveValue('100');
});

test('avisa si el peso no se puede montar exacto', async () => {
  const { user } = renderPlates();
  const input = screen.getByLabelText('Peso total');
  expect(input).toHaveValue('60');
  await user.clear(input);
  await user.type(input, '61');
  await user.tab();
  expect(await screen.findByText('No se puede montar exacto. El más cercano es 60 kg.')).toBeInTheDocument();
});

test('solo la barra', async () => {
  renderPlates('/more/plates?kg=20');
  expect(await screen.findByText('Solo la barra.')).toBeInTheDocument();
});
```

`src/features/more/SettingsPage.test.tsx`:
```tsx
import { screen, waitFor } from '@testing-library/react';
import { SettingsPage } from './SettingsPage';
import { getSettings } from '../../db/settings';
import { resetAndSeed } from '../../test/db';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderSettings = () => renderAt('/more/settings', { '/more/settings': <SettingsPage /> });

test('cambia la unidad, el descanso y la vibración', async () => {
  const { user } = renderSettings();
  await user.selectOptions(await screen.findByLabelText('Unidad de peso'), 'lb');
  await waitFor(async () => expect((await getSettings()).unit).toBe('lb'));

  const rest = screen.getByLabelText('Descanso por defecto (s)');
  await user.clear(rest);
  await user.type(rest, '120');
  await user.tab();
  await waitFor(async () => expect((await getSettings()).defaultRestSec).toBe(120));

  await user.click(screen.getByLabelText('Vibrar al terminar el descanso'));
  await waitFor(async () => expect((await getSettings()).vibration).toBe(false));
});

test('guarda los discos ordenados y sin repetir, y rechaza valores no válidos', async () => {
  const { user } = renderSettings();
  const plates = await screen.findByLabelText('Discos disponibles (kg)');
  expect(plates).toHaveValue('25 20 15 10 5 2,5 1,25');
  await user.clear(plates);
  await user.type(plates, '10 20 1,25 20');
  await user.tab();
  await waitFor(async () => expect((await getSettings()).availablePlatesKg).toEqual([20, 10, 1.25]));

  await user.clear(plates);
  await user.type(plates, '10 abc');
  await user.tab();
  expect(await screen.findByRole('alert')).toHaveTextContent('Escribe los discos separados por espacios');
  expect((await getSettings()).availablePlatesKg).toEqual([20, 10, 1.25]);
});
```

- [ ] **Step 2: Ejecutar y comprobar que fallan**

Run: `npm test -- src/features/more/PlatesPage src/features/more/SettingsPage`
Expected: FAIL, no se resuelven `./PlatesPage` ni `./SettingsPage`.

- [ ] **Step 3: Implementar**

`src/features/more/PlatesPage.tsx`:
```tsx
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { NumberInput } from '../../components/NumberInput';
import { useSettings } from '../../db/settings';
import { calculatePlates } from '../../domain/plates';
import { formatNumber, formatWeight, fromDisplay, toDisplay } from '../../domain/units';

export function PlatesPage() {
  const settings = useSettings();
  const [params] = useSearchParams();
  const [totalKg, setTotalKg] = useState(() => Number(params.get('kg')) || 60);
  const unit = settings.unit;
  const result = calculatePlates(totalKg, settings.barKg, settings.availablePlatesKg);

  return (
    <>
      <header className="page-header">
        <h1>Calculadora de discos</h1>
      </header>
      <div className="field">
        <span>Peso total ({unit})</span>
        <NumberInput
          label="Peso total"
          value={toDisplay(totalKg, unit)}
          isValid={(n) => n <= 1000}
          onCommit={(n) => setTotalKg(fromDisplay(n, unit))}
        />
      </div>
      <p className="muted">Barra de {formatWeight(settings.barKg, unit)}. Discos en cada lado:</p>
      {result.perSide.length === 0 ? (
        <p>Solo la barra.</p>
      ) : (
        <div className="plates" aria-label="Discos por lado">
          {result.perSide.map((p, i) => (
            <span key={i} className="plate">
              {formatNumber(toDisplay(p, unit))}
            </span>
          ))}
        </div>
      )}
      {Math.abs(result.remainderKg) > 0.001 && (
        <p className="banner banner-warning">No se puede montar exacto. El más cercano es {formatWeight(result.achievedKg, unit)}.</p>
      )}
    </>
  );
}
```

`src/features/more/SettingsPage.tsx`:
```tsx
import { useEffect, useState } from 'react';
import { NumberInput } from '../../components/NumberInput';
import { updateSettings, useSettings } from '../../db/settings';
import type { Settings } from '../../db/types';
import { parseDecimal } from '../../domain/validation';

export function SettingsPage() {
  const s = useSettings();
  const [platesText, setPlatesText] = useState<string | null>(null);
  const [platesError, setPlatesError] = useState<string | null>(null);
  const [storage, setStorage] = useState<{ usedMb: number; persisted: boolean } | null>(null);

  useEffect(() => {
    void (async () => {
      if (!navigator.storage?.estimate) return;
      const estimate = await navigator.storage.estimate();
      const persisted = (await navigator.storage.persisted?.()) ?? false;
      setStorage({ usedMb: (estimate.usage ?? 0) / 1_048_576, persisted });
    })();
  }, []);

  const platesValue = platesText ?? s.availablePlatesKg.map((p) => String(p).replace('.', ',')).join(' ');

  function savePlates() {
    if (platesText === null) return;
    const parsed = platesText.split(/\s+/).filter(Boolean).map(parseDecimal);
    if (parsed.length === 0 || parsed.some((p) => p === null || p <= 0)) {
      setPlatesError('Escribe los discos separados por espacios, por ejemplo: 25 20 10 5 2,5');
      return;
    }
    setPlatesError(null);
    const unique = [...new Set(parsed as number[])].sort((a, b) => b - a);
    void updateSettings({ availablePlatesKg: unique }).then(() => setPlatesText(null));
  }

  return (
    <>
      <header className="page-header">
        <h1>Ajustes</h1>
      </header>
      <div className="field">
        <span>Unidad de peso</span>
        <select
          className="select"
          aria-label="Unidad de peso"
          value={s.unit}
          onChange={(e) => void updateSettings({ unit: e.target.value as Settings['unit'] })}
        >
          <option value="kg">Kilogramos (kg)</option>
          <option value="lb">Libras (lb)</option>
        </select>
      </div>
      <div className="grid-2">
        <div className="field">
          <span>Descanso por defecto (s)</span>
          <NumberInput
            integer
            label="Descanso por defecto (s)"
            value={s.defaultRestSec}
            isValid={(n) => n <= 900}
            onCommit={(n) => void updateSettings({ defaultRestSec: n })}
          />
        </div>
        <div className="field">
          <span>Incremento por defecto (kg)</span>
          <NumberInput
            label="Incremento por defecto (kg)"
            value={s.defaultIncrementKg}
            isValid={(n) => n <= 50}
            onCommit={(n) => void updateSettings({ defaultIncrementKg: n })}
          />
        </div>
      </div>
      <div className="field">
        <span>Peso de la barra (kg)</span>
        <NumberInput label="Peso de la barra (kg)" value={s.barKg} isValid={(n) => n <= 50} onCommit={(n) => void updateSettings({ barKg: n })} />
      </div>
      <div className="field">
        <span>Discos disponibles (kg)</span>
        <input
          className={`input ${platesError ? 'invalid' : ''}`}
          aria-label="Discos disponibles (kg)"
          inputMode="decimal"
          value={platesValue}
          onChange={(e) => setPlatesText(e.target.value)}
          onBlur={savePlates}
        />
      </div>
      {platesError && (
        <p role="alert" className="btn-danger">
          {platesError}
        </p>
      )}
      <label className="row" style={{ minHeight: 44 }}>
        <input type="checkbox" checked={s.vibration} onChange={(e) => void updateSettings({ vibration: e.target.checked })} />
        Vibrar al terminar el descanso
      </label>
      <p className="muted small">Los pesos se guardan siempre en kg; cambiar la unidad solo cambia cómo se muestran.</p>
      {storage && (
        <p className="muted small">
          Espacio usado: {storage.usedMb.toFixed(1)} MB · Protección contra borrado automático:{' '}
          {storage.persisted ? 'activada' : 'no disponible'}
        </p>
      )}
    </>
  );
}
```

En `src/app/App.tsx` añadir los imports y las rutas (antes de `</Routes>`):
```tsx
import { PlatesPage } from '../features/more/PlatesPage';
import { SettingsPage } from '../features/more/SettingsPage';
```
```tsx
          <Route path="/more/plates" element={<PlatesPage />} />
          <Route path="/more/settings" element={<SettingsPage />} />
```

- [ ] **Step 4: Ejecutar y comprobar que pasan**

Run: `npm test && npm run typecheck`
Expected: todos PASS y `tsc` sin errores.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: calculadora de discos y ajustes"
```

---

### Task 15: Copia de seguridad (exportar e importar)

**Files:**
- Create: `src/domain/backup.ts`, `src/db/backup.ts`, `src/features/more/BackupPage.tsx`
- Modify: `src/app/App.tsx` (añadir ruta)
- Test: `src/domain/backup.test.ts`, `src/db/backup.test.ts`, `src/features/more/BackupPage.test.tsx`

**Interfaces:**
- Consumes: `db`, `updateSettings`, `isoDate`, `formatDate`, tipos de types.ts.
- Produces:
  - Dominio: `BACKUP_APP = 'gym-app'`, `BACKUP_VERSION = 1`, `BackupPhoto`, `BackupData`, `BackupFile { app; version; exportedAt; includesPhotos; data }`, `validateBackup(input: unknown): { ok: true; backup } | { ok: false; error }`, `summarizeBackup(backup): string` y `backupFileName(ts): string` (`gym-backup-AAAA-MM-DD.json`).
  - BD: `blobToDataUrl(blob): Promise<string>`, `dataUrlToBlob(dataUrl): Blob`, `exportBackup(includePhotos): Promise<BackupFile>`, `importBackup(backup): Promise<void>` (reemplaza todo en una sola transacción y conserva las fotos actuales si la copia no las incluye) y `markBackupDone(): Promise<void>`.
  - La ruta `/more/backup`, con los botones `Exportar todo (con fotos)`, `Exportar sin fotos` y `Reemplazar mis datos`, el campo de archivo `aria-label="Archivo de copia"`, y los mensajes en `role="status"` (éxito) y `role="alert"` (error).

- [ ] **Step 1: Escribir los tests que fallan**

`src/domain/backup.test.ts`:
```ts
import { backupFileName, summarizeBackup, validateBackup } from './backup';

const valid = () => ({
  app: 'gym-app',
  version: 1,
  exportedAt: 1,
  includesPhotos: false,
  data: { exercises: [], routines: [], workouts: [], sets: [], bodyLogs: [], photos: [], settings: [] },
});

test('acepta una copia válida', () => {
  expect(validateBackup(valid()).ok).toBe(true);
});

test('rechaza lo que no es una copia de esta app', () => {
  const error = { ok: false, error: 'El archivo no es una copia de seguridad de esta app' };
  expect(validateBackup({ ...valid(), app: 'otra' })).toEqual(error);
  expect(validateBackup(null)).toEqual(error);
  expect(validateBackup([])).toEqual(error);
});

test('rechaza versiones más nuevas', () => {
  expect(validateBackup({ ...valid(), version: 2 })).toEqual({ ok: false, error: 'La copia es de una versión más nueva de la app' });
});

test('rechaza tablas que faltan o filas sin id', () => {
  const b = valid();
  const data: Record<string, unknown> = { ...b.data };
  delete data.routines;
  expect(validateBackup({ ...b, data })).toEqual({ ok: false, error: 'Datos no válidos en «routines»' });
  expect(validateBackup({ ...b, data: { ...b.data, sets: [{}] } })).toEqual({ ok: false, error: 'Datos no válidos en «sets»' });
});

test('rechaza series mal formadas', () => {
  const b = valid();
  const sets = [{ id: 's', workoutId: 'w', exerciseId: 'e', weightKg: '60', reps: 8 }];
  expect(validateBackup({ ...b, data: { ...b.data, sets } })).toEqual({ ok: false, error: 'Series no válidas' });
});

test('summarizeBackup y backupFileName', () => {
  const b = valid();
  const result = validateBackup({
    ...b,
    data: {
      ...b.data,
      workouts: [{ id: 'a' }, { id: 'b' }],
      routines: [{ id: 'r' }],
      exercises: [{ id: 'x', isCustom: true }, { id: 'y', isCustom: false }],
    },
  });
  if (!result.ok) throw new Error(result.error);
  expect(summarizeBackup(result.backup)).toBe('2 entrenos, 1 rutinas, 1 ejercicios propios, 0 registros corporales y 0 fotos');
  expect(backupFileName(new Date(2026, 11, 8, 10).getTime())).toBe('gym-backup-2026-12-08.json');
});
```

`src/db/backup.test.ts`:
```ts
import { blobToDataUrl, dataUrlToBlob, exportBackup, importBackup, markBackupDone } from './backup';
import { db } from './db';
import { createExercise } from './exercises';
import { getSettings } from './settings';
import { validateBackup } from '../domain/backup';
import { resetAndSeed, resetDb } from '../test/db';
import { createFinishedWorkout, createRoutineWith } from '../test/factories';

beforeEach(resetAndSeed);

test('exportar e importar conserva todos los datos', async () => {
  const routineId = await createRoutineWith('Pecho', [{ exerciseId: 'press-banca' }]);
  await createFinishedWorkout({ startedAt: 1_000_000, routineId, sets: [{ exerciseId: 'press-banca', weightKg: 60, reps: 8 }] });
  await createExercise({ name: 'Press landmine', primaryMuscle: 'hombros', secondaryMuscles: [], equipment: 'barra' });
  await db.bodyLogs.add({ id: 'b1', date: 1, weightKg: 80 });

  const backup = await exportBackup(false);
  const json = JSON.parse(JSON.stringify(backup));
  expect(validateBackup(json).ok).toBe(true);
  const before = {
    routines: await db.routines.toArray(),
    workouts: await db.workouts.toArray(),
    sets: await db.sets.toArray(),
    exercises: await db.exercises.count(),
  };

  await resetDb();
  await importBackup(json);
  expect(await db.routines.toArray()).toEqual(before.routines);
  expect(await db.workouts.toArray()).toEqual(before.workouts);
  expect(await db.sets.toArray()).toEqual(before.sets);
  expect(await db.exercises.count()).toBe(before.exercises);
  expect(await db.bodyLogs.get('b1')).toEqual({ id: 'b1', date: 1, weightKg: 80 });
  expect(await getSettings()).toMatchObject({ unit: 'kg', barKg: 20 });
});

test('importar una copia sin fotos conserva las fotos actuales', async () => {
  const backup = await exportBackup(false);
  // En jsdom un Blob no se puede guardar en IndexedDB; para esta prueba basta con un valor simple.
  await db.photos.add({ id: 'p1', date: 1, pose: 'frente', blob: 'x' as unknown as Blob });
  await importBackup(backup);
  expect(await db.photos.count()).toBe(1);
});

test('blobToDataUrl y dataUrlToBlob son inversas', async () => {
  const url = await blobToDataUrl(new Blob(['hola'], { type: 'text/plain' }));
  expect(url).toBe('data:text/plain;base64,aG9sYQ==');
  const blob = dataUrlToBlob(url);
  expect(blob.type).toBe('text/plain');
  expect(await blob.text()).toBe('hola');
});

test('markBackupDone guarda la fecha', async () => {
  await markBackupDone();
  expect((await getSettings()).lastBackupAt).toEqual(expect.any(Number));
});
```

`src/features/more/BackupPage.test.tsx`:
```tsx
import { fireEvent, screen } from '@testing-library/react';
import { BackupPage } from './BackupPage';
import { exportBackup } from '../../db/backup';
import { db } from '../../db/db';
import { getSettings } from '../../db/settings';
import { resetAndSeed } from '../../test/db';
import { createRoutineWith } from '../../test/factories';
import { renderAt } from '../../test/render';

beforeEach(resetAndSeed);

const renderBackup = () => renderAt('/more/backup', { '/more/backup': <BackupPage /> });
const jsonFile = (content: string) => new File([content], 'copia.json', { type: 'application/json' });

test('exportar descarga un archivo y guarda la fecha', async () => {
  URL.createObjectURL = vi.fn(() => 'blob:copia');
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const { user } = renderBackup();
  expect(await screen.findByText('Última copia: nunca')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Exportar sin fotos' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Copia exportada');
  expect(click).toHaveBeenCalled();
  expect((await getSettings()).lastBackupAt).toEqual(expect.any(Number));
});

test('importar valida, resume y reemplaza los datos', async () => {
  await createRoutineWith('Pecho', []);
  const backup = await exportBackup(false);
  await resetAndSeed();
  const { user } = renderBackup();
  fireEvent.change(await screen.findByLabelText('Archivo de copia'), { target: { files: [jsonFile(JSON.stringify(backup))] } });
  expect(await screen.findByText(/contiene 0 entrenos, 1 rutinas/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Reemplazar mis datos' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Datos restaurados correctamente.');
  expect(await db.routines.count()).toBe(1);
});

test('un archivo no válido muestra el error', async () => {
  renderBackup();
  const input = await screen.findByLabelText('Archivo de copia');
  fireEvent.change(input, { target: { files: [jsonFile('{"app":"otra"}')] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('El archivo no es una copia de seguridad de esta app');
  fireEvent.change(input, { target: { files: [jsonFile('esto no es json')] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo leer el archivo');
});
```

- [ ] **Step 2: Ejecutar y comprobar que fallan**

Run: `npm test -- backup`
Expected: FAIL, no se resuelven los módulos `backup` ni `BackupPage`.

- [ ] **Step 3: Implementar**

`src/domain/backup.ts`:
```ts
import type { BodyLog, Exercise, ProgressPhoto, Routine, Settings, Workout, WorkoutSet } from '../db/types';
import { isoDate } from './format';

export const BACKUP_APP = 'gym-app';
export const BACKUP_VERSION = 1;
export const BACKUP_TABLES = ['exercises', 'routines', 'workouts', 'sets', 'bodyLogs', 'photos', 'settings'] as const;

export type BackupPhoto = Omit<ProgressPhoto, 'blob'> & { dataUrl: string };

export interface BackupData {
  exercises: Exercise[];
  routines: Routine[];
  workouts: Workout[];
  sets: WorkoutSet[];
  bodyLogs: BodyLog[];
  photos: BackupPhoto[];
  settings: Settings[];
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: number;
  includesPhotos: boolean;
  data: BackupData;
}

export type ValidationResult = { ok: true; backup: BackupFile } | { ok: false; error: string };

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function validateBackup(input: unknown): ValidationResult {
  if (!isObject(input) || input.app !== BACKUP_APP) return { ok: false, error: 'El archivo no es una copia de seguridad de esta app' };
  if (typeof input.version !== 'number' || input.version > BACKUP_VERSION) {
    return { ok: false, error: 'La copia es de una versión más nueva de la app' };
  }
  if (typeof input.exportedAt !== 'number' || typeof input.includesPhotos !== 'boolean' || !isObject(input.data)) {
    return { ok: false, error: 'El archivo está incompleto' };
  }
  const data = input.data;
  for (const table of BACKUP_TABLES) {
    const rows = data[table];
    if (!Array.isArray(rows) || !rows.every((r) => isObject(r) && typeof r.id === 'string')) {
      return { ok: false, error: `Datos no válidos en «${table}»` };
    }
  }
  const sets = data.sets as Record<string, unknown>[];
  if (!sets.every((s) => typeof s.workoutId === 'string' && typeof s.exerciseId === 'string' && typeof s.weightKg === 'number' && typeof s.reps === 'number')) {
    return { ok: false, error: 'Series no válidas' };
  }
  const photos = data.photos as Record<string, unknown>[];
  if (!photos.every((p) => typeof p.dataUrl === 'string')) return { ok: false, error: 'Fotos no válidas' };
  return { ok: true, backup: input as unknown as BackupFile };
}

export function summarizeBackup(b: BackupFile): string {
  const d = b.data;
  const custom = d.exercises.filter((e) => e.isCustom).length;
  return `${d.workouts.length} entrenos, ${d.routines.length} rutinas, ${custom} ejercicios propios, ${d.bodyLogs.length} registros corporales y ${d.photos.length} fotos`;
}

export function backupFileName(ts: number): string {
  return `gym-backup-${isoDate(ts)}.json`;
}
```

`src/db/backup.ts`:
```ts
import { db } from './db';
import { updateSettings } from './settings';
import type { ProgressPhoto } from './types';
import { BACKUP_APP, BACKUP_VERSION, type BackupFile } from '../domain/backup';

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64 = ''] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(header)?.[1] ?? 'application/octet-stream';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function exportBackup(includePhotos: boolean): Promise<BackupFile> {
  // Se lee todo en una transacción y las fotos se convierten fuera (FileReader no es de IndexedDB).
  const [exercises, routines, workouts, sets, bodyLogs, photos, settings] = await db.transaction('r', db.tables, () =>
    Promise.all([
      db.exercises.toArray(),
      db.routines.toArray(),
      db.workouts.toArray(),
      db.sets.toArray(),
      db.bodyLogs.toArray(),
      includePhotos ? db.photos.toArray() : Promise.resolve([] as ProgressPhoto[]),
      db.settings.toArray(),
    ]),
  );
  const backupPhotos = await Promise.all(photos.map(async ({ blob, ...rest }) => ({ ...rest, dataUrl: await blobToDataUrl(blob) })));
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    includesPhotos: includePhotos,
    data: { exercises, routines, workouts, sets, bodyLogs, photos: backupPhotos, settings },
  };
}

export async function importBackup(backup: BackupFile): Promise<void> {
  const photos: ProgressPhoto[] = backup.data.photos.map(({ dataUrl, ...rest }) => ({ ...rest, blob: dataUrlToBlob(dataUrl) }));
  await db.transaction('rw', db.tables, async () => {
    await Promise.all([db.exercises.clear(), db.routines.clear(), db.workouts.clear(), db.sets.clear(), db.bodyLogs.clear(), db.settings.clear()]);
    await db.exercises.bulkPut(backup.data.exercises);
    await db.routines.bulkPut(backup.data.routines);
    await db.workouts.bulkPut(backup.data.workouts);
    await db.sets.bulkPut(backup.data.sets);
    await db.bodyLogs.bulkPut(backup.data.bodyLogs);
    await db.settings.bulkPut(backup.data.settings);
    if (backup.includesPhotos) {
      await db.photos.clear();
      await db.photos.bulkPut(photos);
    }
  });
}

export async function markBackupDone(): Promise<void> {
  await updateSettings({ lastBackupAt: Date.now() });
}
```

`src/features/more/BackupPage.tsx`:
```tsx
import { useState } from 'react';
import { exportBackup, importBackup, markBackupDone } from '../../db/backup';
import { useSettings } from '../../db/settings';
import { backupFileName, summarizeBackup, validateBackup, type BackupFile } from '../../domain/backup';
import { formatDate } from '../../domain/format';

export function BackupPage() {
  const settings = useSettings();
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleExport(includePhotos: boolean) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const backup = await exportBackup(includePhotos);
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = backupFileName(backup.exportedAt);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      await markBackupDone();
      setMessage('Copia exportada. Guárdala en un lugar seguro, por ejemplo en Google Drive.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo exportar la copia');
    } finally {
      setBusy(false);
    }
  }

  async function handleFile(file: File) {
    setError(null);
    setMessage(null);
    setPending(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setError('No se pudo leer el archivo');
      return;
    }
    const result = validateBackup(parsed);
    if (result.ok) setPending(result.backup);
    else setError(result.error);
  }

  async function confirmImport() {
    if (!pending) return;
    setBusy(true);
    try {
      await importBackup(pending);
      setPending(null);
      setMessage('Datos restaurados correctamente.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo importar la copia');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Copia de seguridad</h1>
      </header>
      <p className="muted">
        Tus datos solo están en este móvil. Exporta una copia de vez en cuando y guárdala fuera (Drive, correo…) para no perderlos si
        cambias de móvil o borras el navegador.
      </p>
      <p>Última copia: {settings.lastBackupAt ? formatDate(settings.lastBackupAt) : 'nunca'}</p>
      <button className="btn btn-primary btn-block" disabled={busy} onClick={() => void handleExport(true)}>
        Exportar todo (con fotos)
      </button>
      <button className="btn btn-block" disabled={busy} onClick={() => void handleExport(false)}>
        Exportar sin fotos
      </button>

      <h2 style={{ marginTop: 24 }}>Restaurar</h2>
      <label className="btn btn-block">
        Elegir archivo…
        <input
          type="file"
          accept=".json,application/json"
          aria-label="Archivo de copia"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = '';
          }}
        />
      </label>
      {pending && (
        <div className="card" style={{ marginTop: 12 }}>
          <p>
            La copia del {formatDate(pending.exportedAt)} contiene {summarizeBackup(pending)}.
          </p>
          <p className="banner banner-warning">
            Se reemplazarán los datos actuales{pending.includesPhotos ? '' : ' (tus fotos actuales se conservan)'}.
          </p>
          <button className="btn btn-danger btn-block" disabled={busy} onClick={() => void confirmImport()}>
            Reemplazar mis datos
          </button>
          <button className="btn btn-block" onClick={() => setPending(null)}>
            Cancelar
          </button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {error && (
        <p role="alert" className="btn-danger">
          {error}
        </p>
      )}
    </>
  );
}
```

En `src/app/App.tsx` añadir el import y la ruta (antes de `</Routes>`):
```tsx
import { BackupPage } from '../features/more/BackupPage';
```
```tsx
          <Route path="/more/backup" element={<BackupPage />} />
```

- [ ] **Step 4: Ejecutar y comprobar que pasan**

Run: `npm test && npm run typecheck`
Expected: todos PASS y `tsc` sin errores.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: exportar e importar copias de seguridad"
```

---

### Task 16: Modo sin conexión (PWA), iconos y publicación en GitHub Pages

**Files:**
- Create: `public/favicon.svg`, `scripts/make-icons.mjs`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-maskable-512.png`, `public/icons/apple-touch-icon.png` (generados), `src/app/UpdatePrompt.tsx`, `.github/workflows/deploy.yml`, `README.md`
- Modify: `vite.config.ts`, `index.html`, `src/vite-env.d.ts`, `src/main.tsx`, `src/app/styles.css`, `package.json`

**Interfaces:**
- Consumes: `App`, `ensureSeed`.
- Produces: `dist/manifest.webmanifest` y `dist/sw.js` al compilar, el aviso "Nueva versión disponible" y un workflow que publica en GitHub Pages en cada push a `main`.

- [ ] **Step 1: Instalar dependencias**

```bash
npm i -D vite-plugin-pwa@2 workbox-window@7 @playwright/test@1.63.0
npm pkg set scripts.icons="node scripts/make-icons.mjs"
```

- [ ] **Step 2: Icono y generador de PNG**

`public/favicon.svg`:
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#0f1115"/>
  <g fill="#4f8cff">
    <rect x="56" y="216" width="40" height="80" rx="10"/>
    <rect x="96" y="168" width="52" height="176" rx="14"/>
    <rect x="148" y="236" width="216" height="40" rx="8"/>
    <rect x="364" y="168" width="52" height="176" rx="14"/>
    <rect x="416" y="216" width="40" height="80" rx="10"/>
  </g>
</svg>
```

`scripts/make-icons.mjs`:
```js
import { chromium } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const publicDir = new URL('../public/', import.meta.url);
const svg = await readFile(new URL('favicon.svg', publicDir), 'utf8');
// Versión "maskable": sin esquinas redondeadas y con el dibujo dentro de la zona segura (80 %).
const maskable = svg
  .replace('rx="112"', 'rx="0"')
  .replace('<g fill="#4f8cff">', '<g fill="#4f8cff" transform="translate(76.8 76.8) scale(0.7)">');

const targets = [
  ['icon-192.png', 192, svg],
  ['icon-512.png', 512, svg],
  ['icon-maskable-512.png', 512, maskable],
  ['apple-touch-icon.png', 180, maskable],
];

await mkdir(new URL('icons/', publicDir), { recursive: true });
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage();
for (const [file, size, source] of targets) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${source.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`,
  );
  await page.locator('svg').screenshot({ path: fileURLToPath(new URL(`icons/${file}`, publicDir)), omitBackground: true });
}
await browser.close();
console.log('Iconos generados en public/icons/');
```

Run: `npm run icons && ls public/icons`
Expected: `apple-touch-icon.png  icon-192.png  icon-512.png  icon-maskable-512.png`. Si Chromium no se encuentra, ejecutar `CHROMIUM_PATH=/opt/pw-browsers/chromium npm run icons`.

- [ ] **Step 3: Configuración de la PWA**

Sustituir `vite.config.ts` por:
```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Gym · Mi entreno',
        short_name: 'Gym',
        description: 'Rutinas, registro de entrenos y progreso',
        lang: 'es',
        theme_color: '#0f1115',
        background_color: '#0f1115',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
```

Sustituir `index.html` por:
```html
<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#0f1115" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Gym" />
    <link rel="icon" href="./favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="./icons/apple-touch-icon.png" />
    <title>Gym</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Sustituir `src/vite-env.d.ts` por:
```ts
/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />
```

`src/app/UpdatePrompt.tsx`:
```tsx
import { useRegisterSW } from 'virtual:pwa-register/react';

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="banner banner-info update-banner" role="status">
      <span>Nueva versión disponible</span>
      <div className="row">
        <button className="btn btn-sm" onClick={() => setNeedRefresh(false)}>
          Luego
        </button>
        <button className="btn btn-primary btn-sm" onClick={() => void updateServiceWorker(true)}>
          Recargar
        </button>
      </div>
    </div>
  );
}
```

Añadir al final de `src/app/styles.css`:
```css
.update-banner { position: fixed; top: calc(env(safe-area-inset-top) + 8px); left: 12px; right: 12px; max-width: 616px; margin: 0 auto; z-index: 40; }
```

Sustituir `src/main.tsx` por:
```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { UpdatePrompt } from './app/UpdatePrompt';
import { ensureSeed } from './db/seed';
import './app/styles.css';

// Pide al navegador que no borre IndexedDB cuando falte espacio.
void navigator.storage?.persist?.().catch(() => false);

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
      <UpdatePrompt />
    </StrictMode>,
  );
}

ensureSeed()
  .catch((err) => console.error('No se pudo preparar la base de datos', err))
  .finally(render);
```

- [ ] **Step 4: Verificar el build de la PWA**

Run:
```bash
npm test && npm run build && ls dist/sw.js && node -e "const m=JSON.parse(require('fs').readFileSync('dist/manifest.webmanifest','utf8')); console.log(m.short_name, m.icons.length, m.start_url, m.display)"
```
Expected: todos los tests PASS, build sin errores, existe `dist/sw.js` y se imprime `Gym 3 ./ standalone`.

- [ ] **Step 5: Workflow de publicación y README**

`.github/workflows/deploy.yml`:
```yaml
name: Publicar en GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

`README.md`:
````markdown
# Gym · Mi entreno

App personal de gimnasio: rutinas, registro de series (peso, reps, RPE, tipos de serie, superseries), temporizador de descanso, sugerencia de progresión, récords, calculadora de discos y copias de seguridad. Funciona sin conexión y guarda los datos solo en el móvil.

## Desarrollo

```bash
npm install
npm run dev        # servidor local
npm test           # tests unitarios y de componentes
npm run e2e        # prueba de humo en navegador (viewport de móvil)
npm run build      # compila en dist/
```

## Publicar

1. Sube el repositorio a GitHub.
2. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Cada push a `main` compila, pasa los tests y publica en `https://<usuario>.github.io/<repositorio>/`.

## Instalar en el móvil

- **iPhone:** abre el enlace en Safari → botón Compartir → **Añadir a pantalla de inicio**.
- **Android:** abre el enlace en Chrome → menú ⋮ → **Instalar app**.

## Tus datos

Se guardan en el propio móvil (IndexedDB). Exporta una copia desde **Más → Copia de seguridad** de vez en cuando; la app te lo recuerda si pasan más de 30 días.
````

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: PWA instalable sin conexión, iconos y publicación en GitHub Pages"
```

---

### Task 17: Prueba de humo E2E en viewport de móvil

**Files:**
- Create: `playwright.config.ts`, `e2e/smoke.spec.ts`
- Modify: `package.json` (script `e2e`)

**Interfaces:**
- Consumes: la app compilada (`npm run build` + `vite preview`), con las etiquetas accesibles definidas en las tareas 9 a 13.
- Produces: `npm run e2e`, que recorre: crear rutina → entreno → recargar a mitad → terminar → segundo entreno → récord en el resumen.

- [ ] **Step 1: Configuración**

```bash
npm pkg set scripts.e2e="playwright test --trace off"
```

`playwright.config.ts`:
```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:4173/',
    trace: 'off',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
```

- [ ] **Step 2: Escribir la prueba**

`e2e/smoke.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

test('rutina → entreno → recuperación tras recargar → récord', async ({ page }) => {
  page.on('dialog', (dialog) => void dialog.accept());
  await page.goto('./');
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });

  // Crear la rutina «Pecho» con 2 series de press de banca
  await nav.getByRole('link', { name: /Rutinas/ }).click();
  await page.getByRole('button', { name: '+ Nueva' }).click();
  await page.getByLabel('Nombre').fill('Pecho');
  await page.getByRole('button', { name: '+ Añadir ejercicio' }).click();
  await page.getByLabel('Buscar ejercicio').fill('press de banca');
  await page.getByRole('button', { name: 'Press de banca', exact: true }).click();
  await page.getByLabel('Series', { exact: true }).fill('2');
  await page.getByLabel('Series', { exact: true }).press('Tab');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('heading', { name: 'Pecho' })).toBeVisible();

  // Primer entreno: 60 × 8
  await nav.getByRole('link', { name: /Entrenar/ }).click();
  await page.getByRole('button', { name: 'Empezar siguiente rutina: Pecho' }).click();
  await page.getByLabel('Peso serie 1').fill('60');
  await page.getByLabel('Peso serie 1').press('Tab');
  await page.getByLabel('Reps serie 1').fill('8');
  await page.getByLabel('Reps serie 1').press('Tab');
  await page.getByRole('button', { name: 'Completar serie 1' }).click();
  await expect(page.getByRole('timer', { name: 'Descanso' })).toBeVisible();

  // Recargar a mitad de entreno: todo sigue ahí
  await page.reload();
  await expect(page.getByLabel('Peso serie 1')).toHaveValue('60');
  await expect(page.getByRole('button', { name: 'Completar serie 1' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('timer', { name: 'Descanso' })).toBeVisible();

  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByRole('heading', { name: '¡Entreno terminado!' })).toBeVisible();
  await page.getByRole('button', { name: 'Listo' }).click();

  // Segundo entreno: 70 × 8 → récord
  await page.getByRole('button', { name: 'Empezar siguiente rutina: Pecho' }).click();
  await expect(page.getByLabel('Peso serie 1')).toHaveValue('60');
  await page.getByLabel('Peso serie 1').fill('70');
  await page.getByLabel('Peso serie 1').press('Tab');
  await page.getByRole('button', { name: 'Completar serie 1' }).click();
  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByText('🏆 Récords')).toBeVisible();
  await expect(page.getByText('Press de banca: nuevo 1RM estimado: 88,67 kg')).toBeVisible();
});
```

- [ ] **Step 3: Ejecutar**

Run: `npm run e2e`
Expected: `1 passed`. Si Playwright no encuentra el navegador, añadir `launchOptions: { executablePath: '/opt/pw-browsers/chromium' }` dentro de `use` en `playwright.config.ts` y repetir.

- [ ] **Step 4: Verificación final completa**

Run: `npm test && npm run typecheck && npm run build && npm run e2e`
Expected: todo en verde.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "test: prueba de humo E2E en móvil"
```

---

## Después de esta fase

1. **Publicar:** crear un repositorio en GitHub, conectarlo a esta sesión, hacer push y activar Pages con *Source: GitHub Actions* (ver README).
2. **Probar en el móvil real:** instalar desde Safari/Chrome y hacer un entreno.
3. **Fase 2 (Progreso)** y **Fase 3 (Cuerpo):** cada una tendrá su propio plan, escrito sobre el código ya existente.

## Cobertura del diseño en esta fase

| Sección del diseño | Tareas |
|---|---|
| 2 Decisiones (stack, PWA, HashRouter, Pages) | 1, 16 |
| 3 Arquitectura (`domain` puro, repositorios, `useLiveQuery`) | 2–7 |
| 4 Modelo de datos (todas las tablas, kg siempre) | 2 |
| 5.1 Entrenar (inicio, entreno en curso, resumen) | 11, 12, 13 |
| 5.2 Rutinas | 6, 10 |
| 5.3 Progreso | **Fase 2** (pestaña con aviso "próximamente") |
| 5.4 Cuerpo | **Fase 3** (tablas ya creadas; pestaña con aviso) |
| 5.5 Más (biblioteca, discos, ajustes, copia) | 9, 14, 15 |
| 6 Lógica de dominio | 3, 4, 5 |
| 7 Errores y casos límite (persistencia inmediata, `persist()`, validación, importación atómica, archivar en vez de borrar, aviso de actualización) | 7, 12, 15, 16 |
| 8 Pruebas (unitarias, repositorio, componentes, E2E) | todas, 17 |
| 9 Entrega (Actions → Pages, iconos, instalación) | 16 |
