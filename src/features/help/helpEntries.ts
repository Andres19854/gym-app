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
