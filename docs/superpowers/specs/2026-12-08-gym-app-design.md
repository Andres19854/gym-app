# App de gimnasio personal — Documento de diseño

**Fecha:** 2026-12-08
**Estado:** Pendiente de revisión por el usuario

## 1. Objetivo

Una app de móvil para uso personal en el gimnasio que permita planificar rutinas, registrar cada entreno serie a serie, ver el progreso con gráficas y récords, y llevar el control del peso corporal, las medidas y las fotos de progreso. Debe funcionar sin conexión y no depender de cuentas ni servidores.

### Criterios de éxito

- Se instala en la pantalla de inicio de un iPhone o Android desde un enlace y abre sin conexión.
- Registrar una serie durante el entreno cuesta como máximo 2 toques si se repiten el peso y las reps previstos.
- Ningún dato del entreno en curso se pierde si la app se cierra o el móvil se apaga.
- Toda la información se puede exportar a un archivo y restaurar en otro móvil.

### Fuera de alcance (v1)

- Nutrición (calorías, macros, agua).
- Sincronización en la nube, cuentas de usuario o funciones sociales.
- Calentamiento automático.
- Notificaciones con la pantalla bloqueada.
- Vídeos o animaciones de los ejercicios.

## 2. Decisiones

| Decisión | Elección | Motivo |
|---|---|---|
| Plataforma | PWA (web app instalable) | Funciona en iOS y Android sin tiendas de apps ni cuenta de desarrollador; se actualiza sola |
| Tecnología | React + TypeScript + Vite | Base sólida y modular, fácil de probar y de ampliar |
| Almacenamiento | IndexedDB mediante Dexie | Sin servidor, funciona sin conexión, capacidad para años de datos y fotos |
| Sin conexión | `vite-plugin-pwa` (Workbox) | Service worker y manifest generados automáticamente |
| Gráficas | Recharts | Librería madura de gráficas para React |
| Enrutado | React Router (modo hash) | Funciona en GitHub Pages sin configuración del servidor |
| Alojamiento | GitHub Pages | Gratis, con HTTPS (requisito para instalar una PWA) |
| Idioma y unidades | Español; kg por defecto (lb opcional) | Preferencia del usuario |
| Pruebas | Vitest + Testing Library + `fake-indexeddb` | Rápidas y nativas de Vite |

## 3. Arquitectura

```
src/
  db/            Esquema Dexie, tipos, datos semilla (biblioteca de ejercicios), migraciones
  domain/        Lógica pura sin React: 1RM, récords, progresión, discos, volumen, backup
  features/
    workout/     Inicio de entreno, entreno en curso, temporizador de descanso, resumen
    routines/    Lista y editor de rutinas
    progress/    Historial, calendario, detalle por ejercicio, volumen semanal
    body/        Peso, medidas, fotos y comparador
    more/        Biblioteca de ejercicios, calculadora de discos, ajustes, backup
  components/    Componentes de interfaz compartidos (botones, teclado numérico, gráficas, hojas modales)
  app/           Enrutado, navegación inferior, layout, registro del service worker
```

**Principios:**

- `domain/` contiene funciones puras con pruebas unitarias. No importa nada de React ni de Dexie (recibe y devuelve datos simples).
- Cada `feature/` accede a los datos con hooks (`useLiveQuery` de Dexie), de modo que la interfaz se actualiza sola cuando cambian los datos.
- Las escrituras pasan por funciones de repositorio en `db/` (por ejemplo `completeSet`, `finishWorkout`) para que las reglas de integridad estén en un solo sitio.

## 4. Modelo de datos (IndexedDB)

Todos los IDs son cadenas UUID. Las fechas se guardan como milisegundos desde epoch (`number`). Los pesos se guardan **siempre en kg**; la conversión a lb solo se hace al mostrar e introducir datos.

```ts
Exercise {
  id; name; primaryMuscle: Muscle; secondaryMuscles: Muscle[];
  equipment: 'barra' | 'mancuerna' | 'maquina' | 'polea' | 'peso_corporal' | 'kettlebell' | 'otro';
  isCustom: boolean; archived: boolean; notes?: string
}

Routine {
  id; name; order: number; createdAt; updatedAt;
  exercises: RoutineExercise[]
}
RoutineExercise {
  exerciseId; sets: number; repMin: number; repMax: number;
  restSec: number; incrementKg: number; supersetGroup?: string; targetWeightKg?: number
}

Workout {
  id; routineId?: string; name: string; startedAt; endedAt?: number;
  status: 'in_progress' | 'finished'; notes?: string;
  exerciseOrder: { exerciseId; supersetGroup?; note? }[]
}

WorkoutSet {
  id; workoutId; exerciseId; index: number;
  weightKg: number; reps: number;
  type: 'normal' | 'warmup' | 'dropset' | 'failure';
  rpe?: number;            // 6–10 en pasos de 0,5
  completed: boolean; completedAt?: number
}

BodyLog {
  id; date; weightKg?; bodyFatPct?;
  measurements?: Partial<Record<'cintura'|'pecho'|'brazo'|'muslo'|'cadera'|'cuello'|'gemelo', number>> // cm
}

ProgressPhoto { id; date; pose: 'frente' | 'lado' | 'espalda'; blob: Blob }  // JPEG, lado largo máx. 1280 px

Settings (un único registro) {
  unit: 'kg' | 'lb'; defaultRestSec: 90; defaultIncrementKg: 2.5;
  barKg: 20; availablePlatesKg: [25, 20, 15, 10, 5, 2.5, 1.25];
  vibration: boolean; nextRoutineId?: string
}
```

**Índices:** `sets` por `workoutId` y por `[exerciseId+completedAt]`; `workouts` por `startedAt` y `status`; `bodyLogs` y `photos` por `date`.

**Datos derivados (no se guardan):** récords, 1RM estimado, volumen y la sugerencia de progresión se calculan a partir de `sets`. Así siguen siendo correctos aunque se edite un entreno antiguo.

**Regla:** solo puede haber un entreno con `status = 'in_progress'` a la vez.

## 5. Pantallas

Navegación inferior: **Entrenar · Rutinas · Progreso · Cuerpo · Más**. Tema oscuro, objetivos táctiles de al menos 44 px y uso pensado para una mano.

### 5.1 Entrenar
- **Inicio:**
  - Si hay un entreno en curso, un banner para "Continuar entreno".
  - Botón principal "Empezar [siguiente rutina]".
  - Lista de rutinas y un botón de "Entreno libre".
  - Tarjeta semanal: días entrenados, volumen total y racha.
- **Entreno en curso:**
  - Cabecera con el nombre, un cronómetro y el botón Terminar.
  - Una tarjeta por ejercicio. Cada fila de serie muestra: tipo, "anterior" (peso × reps de la última sesión, en gris), peso, reps, RPE opcional y un botón ✓.
  - Las series nuevas se rellenan con los valores de la última vez o con la sugerencia de progresión.
  - Al pulsar ✓ se guarda la serie y arranca el temporizador de descanso. El tiempo sale del descanso del ejercicio en la rutina o del valor por defecto.
  - El temporizador es una barra flotante con −15 s, +15 s y Saltar. Al terminar vibra (si el dispositivo lo permite) y emite un sonido corto.
  - En las superseries, los ejercicios del mismo grupo se muestran unidos y el descanso empieza solo al terminar la última serie de la ronda.
  - El chip de sugerencia ("↑ 62,5 kg" o "= mantener, busca 10 reps") se aplica con un toque.
  - El menú del ejercicio permite: añadir o quitar series, notas, sustituir el ejercicio, reordenar, quitar el ejercicio y abrir la calculadora de discos con el peso actual.
  - "Añadir ejercicio" abre la biblioteca.
- **Resumen:** duración, series completadas, volumen total, récords batidos y el botón "Actualizar rutina con los pesos de hoy". Las series sin completar se descartan al terminar, previa confirmación.

### 5.2 Rutinas
- Lista de rutinas, que se pueden reordenar, duplicar y borrar.
- Editor de rutina: nombre y ejercicios. Para cada ejercicio se configuran las series, el rango de reps, el descanso, el incremento, el grupo de superserie y el orden.

### 5.3 Progreso
- **Historial:** sesiones por fecha. El detalle permite editar las series, cambiar fechas y borrar.
- **Calendario:** vista mensual con los días entrenados marcados y la racha actual y máxima, contada en semanas con al menos un entreno.
- **Ejercicio:** gráficas del 1RM estimado, del peso máximo y del volumen por sesión (rango 1M, 3M, 1A, todo), tabla de récords (mejor 1RM, mejor peso para 1, 3, 5, 8, 10 y 12 reps, mayor volumen en una sesión) e historial de series.
- **Volumen semanal:** series de trabajo por grupo muscular en las últimas 8 semanas.

### 5.4 Cuerpo
- **Peso:** registro rápido, gráfica con una media móvil de 7 días y la diferencia frente a hace 30 días.
- **Medidas y % de grasa:** formulario por fecha y gráfica por medida.
- **Fotos:** se pueden hacer con la cámara o elegir de la galería. Se guardan en una cuadrícula por fecha y se pueden comparar dos lado a lado (antes y después).

### 5.5 Más
- **Biblioteca:** unos 80 ejercicios en español con buscador y filtro por músculo y equipo. Se pueden crear, editar y archivar ejercicios propios; los precargados también se pueden archivar, pero no borrar.
- **Calculadora de discos:** introduces el peso total y muestra los discos por lado según la barra y los discos de los ajustes. Si el peso exacto no se puede montar, indica el más cercano.
- **Ajustes:** unidad, descanso por defecto, incremento por defecto, barra, discos disponibles y vibración.
- **Copia de seguridad:** exportar (descarga un `.json` con todas las tablas, con las fotos en base64; o sin fotos, a elegir) e importar (valida el archivo, muestra un resumen y reemplaza los datos tras confirmar).

## 6. Lógica de dominio (`src/domain`)

- **1RM estimado (Epley):** `peso × (1 + reps/30)`. Si reps = 1, devuelve el peso. Solo se calcula con series completadas no de calentamiento y con reps entre 1 y 12.
- **Volumen:** suma de `peso × reps` de las series de trabajo completadas, sin contar el calentamiento.
- **Récords:** para cada ejercicio, el mejor 1RM estimado, el mejor peso para cada número de reps (1, 3, 5, 8, 10, 12, contando las series con al menos esas reps) y el mayor volumen en una sesión. El resumen de un entreno marca un récord nuevo si supera los valores de todas las sesiones anteriores.
- **Sugerencia de progresión:** se fija en las series de trabajo (`normal`/`failure`) de la última sesión del ejercicio.
  - El peso de trabajo es el mayor peso usado en esas series. Si todas las series con ese peso llegaron a `repMax`, sugiere `peso + incremento`, redondeado al múltiplo montable más cercano con los discos disponibles.
  - Si no, sugiere mantener el peso con el objetivo de sumar repeticiones.
  - Si no hay historial, no sugiere nada.
  - En entrenos libres (sin rango definido), usa el rango 8–12 por defecto.
- **Calculadora de discos:** algoritmo voraz sobre los discos disponibles por lado, `(total − barra) / 2`. Si sobra peso, devuelve también el peso alcanzable más cercano.
- **Siguiente rutina:** la rutina siguiente en orden a la última que se completó, volviendo al principio al llegar al final.
- **Racha:** semanas consecutivas (de lunes a domingo) con al menos un entreno terminado.

## 7. Errores y casos límite

- **Persistencia inmediata:** cada cambio de serie se escribe al momento en IndexedDB. Al abrir la app, si existe un entreno `in_progress`, se ofrece continuarlo o descartarlo.
- **Almacenamiento persistente:** al arrancar se llama a `navigator.storage.persist()` para reducir el riesgo de que el sistema borre los datos. Ajustes muestra el espacio usado y recuerda exportar una copia si la última tiene más de 30 días.
- **Validación de entradas:** peso ≥ 0 con un decimal o en pasos de 0,25; reps entre 0 y 100; RPE de 6 a 10. Los valores no válidos no se guardan y se marca el campo.
- **Importación:** se comprueban la versión y la forma del archivo antes de tocar nada. Si falla, los datos actuales quedan intactos, porque el reemplazo se hace en una única transacción.
- **Borrar un ejercicio con historial:** no se permite; solo se puede archivar.
- **Fotos:** se comprimen antes de guardar. Si no hay espacio (`QuotaExceededError`), se muestra un mensaje claro.
- **Actualizaciones de la app:** el service worker detecta la versión nueva y muestra "Nueva versión disponible · Recargar", nunca a mitad de un entreno sin preguntar.
- **Migraciones:** el esquema de Dexie lleva versión, y cada cambio futuro añade una migración.

## 8. Pruebas

- **Unitarias (Vitest):** todo `src/domain`, es decir 1RM, récords, progresión, discos, volumen, racha, siguiente rutina, conversión de unidades y validación del backup.
- **Repositorio (Vitest + `fake-indexeddb`):** completar series, terminar un entreno, la regla de un solo entreno en curso, el ida y vuelta de exportar e importar, y el archivado de ejercicios.
- **Componentes (Testing Library):** el flujo del entreno en curso (completar una serie arranca el temporizador, la sugerencia se aplica), el editor de rutinas y la calculadora de discos.
- **Prueba de humo E2E (Playwright, viewport de móvil):** crear una rutina, hacer un entreno completo, ver el récord en Progreso, recargar a mitad de un entreno y comprobar que se recupera.
- **Build:** `npm run build` sin errores de TypeScript, y que el manifest y el service worker se generen.

## 9. Entrega

1. El código vive en un repositorio de GitHub del usuario.
2. Un workflow de GitHub Actions compila y publica en GitHub Pages en cada push a `main`.
3. Instalación:
   - **iPhone:** abrir el enlace en Safari, Compartir → "Añadir a pantalla de inicio".
   - **Android:** abrir el enlace en Chrome, menú → "Instalar app".
4. Iconos de la app (192, 512 y maskable) y una pantalla de inicio con el color del tema.
