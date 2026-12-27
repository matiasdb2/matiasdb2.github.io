/**
 * Chapter 2 (Rookie): bronze/silver/gold, transformations, orchestration, loads that can run twice.
 * Written from LEVELS.md, which is the source of truth for the text and the checks; change both
 * together. Designs here are shared constants: copy one (structuredClone) before editing it.
 */
import type { Level, NodeMatch, StoryCheck } from '../../types/story';
import { ADF_DAILY, ADF_ONCE, COMPUTE_SHORT, JOB_STOPS, METHODS_MATCH, SFTP, SHOP, SHOP_FETCHED, SIMPLICITY, STEP_TYPES, build, goal, hints, t, type NodeSpec } from './authoring';

// ── Checks shared by several levels ──────────────────────────────────────────

export const LAKE: NodeMatch = { types: ['adls'] };
export const STEP: NodeMatch = { types: STEP_TYPES };
export const layer = (name: 'bronze' | 'silver' | 'gold' | 'quarantine'): NodeMatch => ({ types: ['delta-lake'], where: { prop: 'layer', eq: name } });

/** Each layer is written by a processing step that reads the one before it. */
const BRONZE: StoryCheck = { kind: 'flow', steps: [LAKE, STEP, layer('bronze')] };
const SILVER: StoryCheck = { kind: 'flow', steps: [layer('bronze'), STEP, layer('silver')] };
/** The step that writes the totals reads the clean table and never the raw one. */
const GOLD: StoryCheck = {
  kind: 'all',
  checks: [
    { kind: 'flow', steps: [layer('silver'), STEP, layer('gold')] },
    { kind: 'not', check: { kind: 'flow', steps: [layer('bronze'), STEP, layer('gold')] } },
  ],
};
/** One unbroken path, so separate fragments that each look right do not count. */
const RAW_TO_CLEAN = [LAKE, STEP, layer('bronze'), STEP, layer('silver')];
export const LAYERS: StoryCheck = { kind: 'flow', steps: [...RAW_TO_CLEAN, STEP, layer('gold')] };

/** Data Factory can run Databricks jobs too, so either orchestrator counts. */
const ORCHESTRATORS = ['lakeflow-jobs', 'adf'];
export const SCHEDULED: StoryCheck = { kind: 'each-linked', types: STEP_TYPES, from: ORCHESTRATORS };
export const NO_JOBS: StoryCheck = { kind: 'absent', types: ['lakeflow-jobs'] };
export const ONE_JOB: StoryCheck = {
  kind: 'all',
  checks: [
    // The same scheduler starts every step: two of them would not wait for each other.
    { kind: 'any', checks: ORCHESTRATORS.map((o): StoryCheck => ({ kind: 'each-linked', types: STEP_TYPES, from: [o] })) },
    { kind: 'count', types: ['lakeflow-jobs'], max: 1 },
    { kind: 'count', types: ['adf'], max: 1 },
    { kind: 'any', checks: [NO_JOBS, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'jobs', lte: 1 }, every: true }] },
  ],
};
export const RETRIES: StoryCheck = { kind: 'any', checks: [NO_JOBS, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'retries', gte: 1 }, every: true }] };
const RERUN_SAFE: StoryCheck = { kind: 'setting', types: ['serverless-compute'], condition: { prop: 'writeMode', in: ['overwrite', 'merge'] }, every: true };
export const CLEAN_HISTORY: StoryCheck = {
  kind: 'setting',
  types: ['delta-lake'],
  condition: { all: [{ prop: 'layer', eq: 'silver' }, { prop: 'timeTravelDays', gte: 30 }] },
};

// ── Designs ──────────────────────────────────────────────────────────────────

// Levels 6 to 9 start at storage: the sources and their ingestion were solved in Chapter 1.
// Tables sit on the upper row and the steps that write them on the lower one, left to right.
export const lake: NodeSpec = { id: 'lake', type: 'adls', x: 0, y: 140, label: 'Shop files' };
const HOUR = { hoursPerDay: 1 };
export const load: NodeSpec = { id: 'load', type: 'serverless-compute', x: 240, y: 280, label: 'Load', props: HOUR };
const clean: NodeSpec = { id: 'clean', type: 'serverless-compute', x: 720, y: 280, label: 'Clean', props: HOUR };
export const summarise: NodeSpec = { id: 'summarise', type: 'serverless-compute', x: 1200, y: 280, label: 'Summarise', props: HOUR };
const salesTable: NodeSpec = { id: 'raw', type: 'delta-lake', x: 480, y: 140, label: 'Sales table' };
export const raw: NodeSpec = { ...salesTable, label: 'Raw data', props: { layer: 'bronze' } };
export const cleaned: NodeSpec = { id: 'cleaned', type: 'delta-lake', x: 960, y: 140, label: 'Clean data', props: { layer: 'silver' } };
export const totals: NodeSpec = { id: 'totals', type: 'delta-lake', x: 1440, y: 140, label: 'Daily totals', props: { layer: 'gold' } };
export const catalog: NodeSpec = { id: 'catalog', type: 'unity-catalog', x: 960, y: 0 };
export const workspace: NodeSpec = { id: 'workspace', type: 'databricks-workspace', x: 480, y: 420 };
export const job: NodeSpec = { id: 'job', type: 'lakeflow-jobs', x: 960, y: 420, label: 'Daily job', props: { jobs: 1 } };
export const safe = (n: NodeSpec): NodeSpec => ({ ...n, props: { ...n.props, writeMode: 'overwrite' } });

export type Links = [string, string][];
export const LOAD_LINKS: Links = [['lake', 'load'], ['load', 'raw'], ['workspace', 'load'], ['catalog', 'raw']];
const CLEAN_LINKS: Links = [['raw', 'clean'], ['clean', 'cleaned'], ['workspace', 'clean'], ['catalog', 'cleaned']];
export const TOTAL_LINKS: Links = [['cleaned', 'summarise'], ['summarise', 'totals'], ['workspace', 'summarise'], ['catalog', 'totals']];
const JOB_LINKS: Links = [['job', 'load'], ['job', 'clean'], ['job', 'summarise']];

const TWO_LAYERS = [lake, load, raw, clean, cleaned, workspace, catalog];
const TWO_LAYER_LINKS: Links = [...LOAD_LINKS, ...CLEAN_LINKS];
const THREE_LAYERS = [...TWO_LAYERS, summarise, totals];
const THREE_LAYER_LINKS: Links = [...TWO_LAYER_LINKS, ...TOTAL_LINKS];
const SCHEDULED_LINKS: Links = [...THREE_LAYER_LINKS, ...JOB_LINKS];

const L06_START = build('What the till really sent', [lake, load, salesTable, workspace, catalog], LOAD_LINKS);
const L06_REF = build('What the till really sent', TWO_LAYERS, TWO_LAYER_LINKS);
const L07_START = build('Three lines, please', TWO_LAYERS, TWO_LAYER_LINKS);
const L07_REF = build('Three lines, please', THREE_LAYERS, THREE_LAYER_LINKS);
const L08_START = build('Six in the morning', THREE_LAYERS, THREE_LAYER_LINKS);
const L08_REF = build('Six in the morning', [...THREE_LAYERS, job], SCHEDULED_LINKS);
const L09_START = build('Tuesday, twice', [...THREE_LAYERS, job], SCHEDULED_LINKS);
const SAFE_LAYERS = [lake, safe(load), raw, safe(clean), cleaned, workspace, catalog, safe(summarise), totals, job];
const L09_REF = build('Tuesday, twice', SAFE_LAYERS, SCHEDULED_LINKS);
const L09_FIXTURE = build('Tuesday, twice', SAFE_LAYERS.map((n) => (n.id === 'load' ? load : n)), SCHEDULED_LINKS);

// Level 10: every source from Chapter 1 plus a new one, to the left of storage.
const FILES: NodeSpec[] = [
  { id: 'till-palermo', type: 'source-sftp', x: -600, y: -140, label: 'Till export · Palermo', props: SFTP },
  { id: 'till-belgrano', type: 'source-sftp', x: -600, y: 0, label: 'Till export · Belgrano', props: SFTP },
  { id: 'stock', type: 'source-sftp', x: -600, y: 140, label: 'Stock export', props: SFTP },
  { id: 'shop', type: 'source-rest-api', x: -600, y: 280, label: 'Online shop API', props: SHOP_FETCHED },
];
const repairs: NodeSpec = { id: 'repairs', type: 'source-rest-api', x: -600, y: 420, label: 'Repair bookings API', props: SHOP };
const adf: NodeSpec = { id: 'adf', type: 'adf', x: -300, y: 280, props: ADF_DAILY };
const FILE_LINKS: Links = [['till-palermo', 'lake'], ['till-belgrano', 'lake'], ['stock', 'lake'], ['shop', 'adf'], ['adf', 'lake']];
const L10_START = build('The long weekend', [...FILES, repairs, adf, lake, workspace, catalog], FILE_LINKS);
const L10_NODES = [...FILES, { ...repairs, props: SHOP_FETCHED }, adf, ...SAFE_LAYERS];
const L10_LINKS: Links = [...FILE_LINKS, ['repairs', 'adf'], ...SCHEDULED_LINKS];
const L10_REF = build('The long weekend', L10_NODES, L10_LINKS);
const L10_FIXTURE = build('The long weekend', L10_NODES, L10_LINKS.filter(([s, d]) => !(s === 'job' && d === 'summarise')));

// ── Levels ───────────────────────────────────────────────────────────────────

const shortRuns = goal({
  id: 'short-runs',
  category: 'cost',
  weight: 1,
  mandatory: false,
  check: COMPUTE_SHORT,
  label: t('Every step is one short run a day', 'Cada paso es una corrida corta por día'),
  feedback: t(
    'At least one step is sized to run for hours. Serverless bills while it runs, and a day of sales takes minutes.',
    'Al menos un paso está pensado para correr horas. Serverless cobra mientras corre, y un día de ventas tarda minutos.',
  ),
  hints: hints(
    t('A compute you have just added comes with its default settings.', 'Un cómputo recién agregado viene con la configuración por defecto.'),
    t('Look at “Running hours per day” on every Serverless Compute.', 'Mirá “Horas de ejecución por día” en cada Serverless Compute.'),
    t('Select each Serverless Compute and set Running hours per day to 1.', 'Seleccioná cada Serverless Compute y poné Horas de ejecución por día en 1.'),
  ),
});

/** From level 8 on there is a job, and it can be set to run without stopping. */
const shortJob: typeof shortRuns = {
  ...shortRuns,
  check: { kind: 'all', checks: [COMPUTE_SHORT, JOB_STOPS] },
  feedback: t(
    'There are no steps, at least one is sized to run for hours, or the job is set to Continuous, so it starts again every time it ends. A continuous job also cannot make a step wait for the one before it. Serverless bills while it runs, and a day of sales takes minutes.',
    'No hay pasos, al menos uno está pensado para correr horas, o el job está en Continuous y vuelve a arrancar cada vez que termina. Además, en un job continuo un paso no puede esperar al anterior. Serverless cobra mientras corre, y un día de ventas tarda minutos.',
  ),
  hints: hints(
    t('Look at how long each step runs, and at how often the job starts.', 'Mirá cuánto corre cada paso y cada cuánto arranca el job.'),
    t('Look at “Running hours per day” on every Serverless Compute, and at “Primary trigger” on the job.', 'Mirá “Horas de ejecución por día” en cada Serverless Compute, y “Trigger principal” en el job.'),
    t(
      'Set Running hours per day to 1 on every Serverless Compute. If the job’s Primary trigger is Continuous, change it to Schedule (cron).',
      'Poné Horas de ejecución por día en 1 en cada Serverless Compute. Si el Trigger principal del job está en Continuous, cambialo a Programación (cron).',
    ),
  ),
};

const L06: Level = {
  id: 'L06',
  chapter: 2,
  boss: false,
  npc: 'marta',
  title: t('What the till really sent', 'Lo que realmente mandó la caja'),
  concept: t('Bronze and silver: raw data and a clean copy', 'Bronze y Silver: datos crudos y una copia limpia'),
  dialogue: {
    intro: [
      t(
        'Ada. The files arrive and the table gets built. Good. The problem is what people do to the table afterwards.',
        'Ada. Los archivos llegan y la tabla se arma. Bien. El problema es lo que le hacen después a la tabla.',
      ),
      t(
        'The Belgrano till sends test sales of one peso and, sometimes, the same sale twice. Someone has been fixing them by hand. In my table.',
        'La caja de Belgrano manda ventas de prueba de un peso y, a veces, la misma venta dos veces. Alguien las viene corrigiendo a mano. En mi tabla.',
      ),
      t(
        'Now I can’t tell what the till sent from what we corrected. I need to see both, side by side.',
        'Ya no puedo distinguir lo que mandó la caja de lo que corregimos nosotros. Necesito ver las dos cosas, una al lado de la otra.',
      ),
      {
        ...t(
          'The files from both shops and the website already reach storage, so I left the sources off this canvas.',
          'Los archivos de los dos locales y de la web ya llegan al almacenamiento, así que dejé los orígenes fuera de este lienzo.',
        ),
        speaker: 'ada',
      },
    ],
    success: [
      t(
        'Last week the till sent 312 sales. Nine were tests or repeats. I can see all 312 and I can use 303. That is how it should be.',
        'La semana pasada la caja mandó 312 ventas. Nueve eran pruebas o repetidas. Puedo ver las 312 y puedo usar 303. Así tiene que ser.',
      ),
    ],
    failure: [t('I still can’t compare what arrived with what we corrected.', 'Todavía no puedo comparar lo que llegó con lo que corregimos.')],
  },
  unlocked: [],
  shownSettings: ['layer'],
  start: L06_START,
  goals: [
    goal({
      id: 'bronze',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: BRONZE,
      label: t('Keep one table exactly as the data arrived', 'Dejá una tabla tal como llegaron los datos'),
      feedback: t(
        'No table loaded straight from the files is marked Bronze. While people correct the only copy, nobody can say what the till sent.',
        'Ninguna tabla cargada directo de los archivos está marcada como Bronze. Mientras se corrija la única copia, nadie puede decir qué mandó la caja.',
      ),
      hints: hints(
        t('You already have a table that is loaded straight from the files.', 'Ya tenés una tabla que se carga directo de los archivos.'),
        t('Delta Lake has a “Layer” setting. The layer for raw data is Bronze.', 'Delta Lake tiene una opción “Capa”. La capa para los datos crudos es Bronze.'),
        t('Select “Sales table” and set Layer to Bronze.', 'Seleccioná “Tabla de ventas” y poné Capa en Bronze.'),
      ),
    }),
    goal({
      id: 'silver',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: SILVER,
      label: t('Build a clean table from the raw one', 'Armá una tabla limpia a partir de la cruda'),
      feedback: t(
        'No step reads the raw table and writes a clean one, or the new table is not marked Silver. Without that step, the corrections are made by hand, and they are lost the next time the table is rebuilt.',
        'No hay un paso que lea la tabla cruda y escriba una limpia, o la tabla nueva no está marcada como Silver. Sin ese paso, las correcciones se hacen a mano y se pierden la próxima vez que se rearma la tabla.',
      ),
      hints: hints(
        t('Think of level 4: a step reads one place and writes to another. This time it reads a table.', 'Pensá en el nivel 4: un paso lee de un lugar y escribe en otro. Esta vez lee una tabla.'),
        t('Add another Serverless Compute and another Delta Lake: each step has its own box. The clean layer is Silver.', 'Agregá otro Serverless Compute y otro Delta Lake: cada paso tiene su propia caja. La capa limpia es Silver.'),
        t(
          'Connect Sales table → the new Serverless Compute → the new Delta Lake, and set the new table’s Layer to Silver.',
          'Conectá Tabla de ventas → el Serverless Compute nuevo → el Delta Lake nuevo, y poné la Capa de la tabla nueva en Silver.',
        ),
      ),
    }),
    shortRuns,
  ],
  simplicity: SIMPLICITY,
  bonus: [
    {
      id: 'clean-history',
      check: CLEAN_HISTORY,
      label: t('Keep 30 days of history on the clean table, so a wrong correction can be undone.', 'Guardá 30 días de historial en la tabla limpia, para poder deshacer una corrección equivocada.'),
    },
  ],
  reference: L06_REF,
  failedFixture: {
    // The clean table is built from the files, not from the raw table.
    design: build('What the till really sent', TWO_LAYERS, [...LOAD_LINKS, ['lake', 'clean'], ['clean', 'cleaned'], ['workspace', 'clean'], ['catalog', 'cleaned']]),
    failsGoal: 'silver',
  },
};

const L07: Level = {
  id: 'L07',
  chapter: 2,
  boss: false,
  npc: 'nico',
  title: t('Three lines, please', 'Tres renglones, por favor'),
  concept: t('Gold: a table that answers a question', 'Gold: una tabla que responde una pregunta'),
  dialogue: {
    intro: [
      t('Marta smiled. Marta! I took a photo so people would believe me.', 'Marta sonrió. ¡Marta! Le saqué una foto para que me crean.'),
      t(
        'So I opened the clean table to see which shop sold more yesterday. Four thousand rows. I closed it.',
        'Entonces abrí la tabla limpia para ver qué local vendió más ayer. Cuatro mil filas. La cerré.',
      ),
      t(
        'I want one line per shop per day, and one for the website: how many sales, how much money. And the same number Marta gets, or we’ll argue all week.',
        'Quiero un renglón por local por día, y uno para la web: cuántas ventas, cuánta plata. Y que dé lo mismo que le da a Marta, o discutimos toda la semana.',
      ),
    ],
    success: [t('Palermo 41, Belgrano 38, the website 97. Three lines! I read them with one hand, fixing a wheel with the other.', 'Palermo 41, Belgrano 38, la web 97. ¡Tres renglones! Los leí con una mano mientras arreglaba una rueda con la otra.')],
    failure: [t('I still have to add it up myself. I did it twice and got two different numbers.', 'Todavía lo tengo que sumar yo. Lo hice dos veces y me dieron dos números distintos.')],
  },
  unlocked: [],
  start: L07_START,
  goals: [
    goal({
      id: 'gold',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: GOLD,
      label: t('Build a daily totals table from the clean one', 'Armá una tabla de totales diarios a partir de la limpia'),
      feedback: t(
        'No totals table is built only from the clean one, or it is not marked Gold. Totals taken from the raw table would count the test sales and the repeats, and they would not match Marta’s.',
        'No hay una tabla de totales hecha solo a partir de la limpia, o no está marcada como Gold. Unos totales sacados de la tabla cruda contarían las ventas de prueba y las repetidas, y no coincidirían con los de Marta.',
      ),
      hints: hints(
        t('Marta’s numbers come from the clean table. Start from there.', 'Los números de Marta salen de la tabla limpia. Empezá por ahí.'),
        t('Add one more step and one more table. The layer that answers business questions is Gold.', 'Agregá un paso más y una tabla más. La capa que responde preguntas del negocio es Gold.'),
        t(
          'Connect Clean data → a new Serverless Compute → a new Delta Lake, and set that table’s Layer to Gold.',
          'Conectá Datos limpios → un Serverless Compute nuevo → un Delta Lake nuevo, y poné la Capa de esa tabla en Gold.',
        ),
      ),
    }),
    goal({
      id: 'clean-kept',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: { kind: 'flow', steps: RAW_TO_CLEAN },
      label: t('Keep the raw and clean tables in place', 'Mantené la tabla cruda y la limpia en su lugar'),
      feedback: t(
        'The path from the files to the raw table, and from there to the clean one, is broken. Marta still needs both tables.',
        'Se cortó el camino de los archivos a la tabla cruda, y de ahí a la limpia. Marta sigue necesitando las dos tablas.',
      ),
      hints: hints(
        t('Follow the arrows from the files. They should pass through the raw table and then the clean one.', 'Seguí las flechas desde los archivos. Tienen que pasar por la tabla cruda y después por la limpia.'),
        t('The totals are a third table. They do not replace the other two.', 'Los totales son una tercera tabla. No reemplazan a las otras dos.'),
        t('Check Shop files → Load → Raw data (Bronze) → Clean → Clean data (Silver).', 'Revisá Archivos del negocio → Cargar → Datos crudos (Bronze) → Limpiar → Datos limpios (Silver).'),
      ),
    }),
    shortRuns,
  ],
  simplicity: SIMPLICITY,
  bonus: [
    {
      id: 'right-size',
      check: { kind: 'setting', types: ['serverless-compute'], condition: { prop: 'dbuPerHour', lte: 4 }, every: true },
      label: t('Size every step for two small shops (Estimated DBU per running hour: 4 at most) and watch the estimate drop.', 'Ajustá cada paso a dos locales chicos (DBU estimadas por hora de ejecución: 4 como mucho) y mirá cómo baja la estimación.'),
    },
  ],
  reference: L07_REF,
  failedFixture: {
    // The totals are built from the raw table.
    design: build('Three lines, please', THREE_LAYERS, [...TWO_LAYER_LINKS, ['raw', 'summarise'], ['summarise', 'totals'], ['workspace', 'summarise'], ['catalog', 'totals']]),
    failsGoal: 'gold',
  },
};

const layersKept = goal({
  id: 'layers',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: LAYERS,
  label: t('Keep the three layers connected', 'Mantené las tres capas conectadas'),
  feedback: t(
    'The path from the files to the raw, clean and totals tables is broken, so there is nothing complete to run.',
    'Se cortó el camino de los archivos a las tablas cruda, limpia y de totales, así que no hay nada completo para correr.',
  ),
  hints: hints(
    t('Follow the arrows from the files to the daily totals.', 'Seguí las flechas desde los archivos hasta los totales diarios.'),
    t('Every table is written by a step that reads the layer before it.', 'Cada tabla la escribe un paso que lee la capa anterior.'),
    t('Check Shop files → Load → Raw data → Clean → Clean data → Summarise → Daily totals.', 'Revisá Archivos del negocio → Cargar → Datos crudos → Limpiar → Datos limpios → Resumir → Totales diarios.'),
  ),
});

const L08: Level = {
  id: 'L08',
  chapter: 2,
  boss: false,
  npc: 'rulo',
  title: t('Six in the morning', 'Las seis de la mañana'),
  concept: t('Orchestration: steps that run on their own, in order', 'Orquestación: pasos que corren solos y en orden'),
  dialogue: {
    intro: [
      t('Hi. Rulo, from the warehouse. I’m the one who presses the buttons.', 'Hola. Rulo, el del depósito. Soy el que aprieta los botones.'),
      t(
        'Every morning at six: load, clean, totals. On Thursday I pressed the third one before the second had finished. Nico got Tuesday’s numbers and ordered forty helmets.',
        'Todas las mañanas a las seis: cargar, limpiar, totales. El jueves apreté el tercero antes de que terminara el segundo. Nico recibió los números del martes y pidió cuarenta cascos.',
      ),
      t(
        'I don’t want to press anything. And no step should start until the one before it is done.',
        'No quiero apretar nada. Y que ningún paso arranque hasta que termine el anterior.',
      ),
    ],
    success: [t('I slept until seven. The numbers were there. I don’t know what to do with my hands.', 'Dormí hasta las siete. Los números estaban. No sé qué hacer con las manos.')],
    failure: [t('Somebody still has to press something. That somebody is me.', 'Alguien todavía tiene que apretar algo. Ese alguien soy yo.')],
  },
  unlocked: ['lakeflow-jobs'],
  start: L08_START,
  goals: [
    goal({
      id: 'scheduled',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: SCHEDULED,
      label: t('Something starts every step', 'Algo arranca todos los pasos'),
      feedback: t(
        'At least one step has nothing that starts it. The arrow goes from the job to the step. If Rulo forgets, or presses too early, Nico gets old numbers.',
        'Al menos un paso no tiene nada que lo arranque. La flecha va del job al paso. Si Rulo se olvida, o aprieta antes de tiempo, Nico recibe números viejos.',
      ),
      hints: hints(
        t('Look in the Orchestration category for something that runs other things.', 'Buscá en la categoría Orquestación algo que haga correr otras cosas.'),
        t('Lakeflow Jobs runs steps on a schedule, in order, and retries the ones that fail. Add it.', 'Lakeflow Jobs corre los pasos de forma programada, en orden, y reintenta los que fallan. Agregalo.'),
        t('Draw a connection from Lakeflow Jobs to each step: Load, Clean and Summarise.', 'Dibujá una conexión desde Lakeflow Jobs hasta cada paso: Cargar, Limpiar y Resumir.'),
      ),
    }),
    layersKept,
    goal({
      id: 'one-job',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: ONE_JOB,
      label: t('The three steps belong to one job', 'Los tres pasos son parte de un solo job'),
      feedback: t(
        'The steps are not all inside one job. When each step runs on its own schedule, the totals can start before the cleaning ends. Inside one job, each step waits for the one before.',
        'Los pasos no están todos dentro de un solo job. Si cada paso corre con su propia programación, los totales pueden arrancar antes de que termine la limpieza. Dentro de un solo job, cada paso espera al anterior.',
      ),
      hints: hints(
        t('Look at how many jobs the design declares.', 'Mirá cuántos jobs declara el diseño.'),
        t('Lakeflow Jobs has a “Jobs” setting. One job can hold many steps.', 'Lakeflow Jobs tiene una opción “Jobs”. Un solo job puede tener muchos pasos.'),
        t('Keep one Lakeflow Jobs component and set Jobs to 1.', 'Dejá un solo componente Lakeflow Jobs y poné Jobs en 1.'),
      ),
    }),
    shortJob,
  ],
  simplicity: { ...SIMPLICITY, accepted: ['adf'] },
  bonus: [
    {
      id: 'file-arrival',
      check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'file-arrival' } },
      label: t('Start the job when new files arrive, instead of at a fixed hour.', 'Hacé que el job arranque cuando lleguen archivos nuevos, en vez de a una hora fija.'),
    },
  ],
  reference: L08_REF,
  failedFixture: { design: build('Six in the morning', [...THREE_LAYERS, job], SCHEDULED_LINKS.filter(([s, d]) => !(s === 'job' && d !== 'load'))), failsGoal: 'scheduled' },
};

const L09: Level = {
  id: 'L09',
  chapter: 2,
  boss: false,
  npc: 'marta',
  title: t('Tuesday, twice', 'Martes, dos veces'),
  concept: t('Idempotent loads: running twice gives the same result', 'Cargas idempotentes: correrlas dos veces da el mismo resultado'),
  dialogue: {
    intro: [
      t(
        'On Wednesday a step wrote Tuesday’s sales, failed right after, and ran again on its own. Good. Except that Tuesday is now in the tables twice.',
        'El miércoles un paso escribió las ventas del martes, falló justo después y volvió a correr solo. Bien. Salvo que ahora el martes está dos veces en las tablas.',
      ),
      t(
        'According to the totals we sold 84 bicycles that day. We don’t have 84 bicycles. I counted.',
        'Según los totales, ese día vendimos 84 bicicletas. No tenemos 84 bicicletas. Las conté.',
      ),
      t(
        'It will fail again some day. Things do. When it runs again, I want the same total, to the cent.',
        'Algún día va a fallar de nuevo. Las cosas fallan. Cuando vuelva a correr, quiero el mismo total, al centavo.',
      ),
    ],
    success: [t('I ran it three times on purpose. The same total three times. I’m going home early.', 'Lo corrí tres veces a propósito. El mismo total las tres veces. Hoy me voy temprano.')],
    failure: [t('I ran it twice and got two different totals.', 'Lo corrí dos veces y me dieron dos totales distintos.')],
  },
  unlocked: [],
  shownSettings: ['writeMode'],
  start: L09_START,
  goals: [
    goal({
      id: 'rerun-safe',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: RERUN_SAFE,
      label: t('Running a step twice leaves the same data', 'Correr un paso dos veces deja los mismos datos'),
      feedback: t(
        'At least one step still appends: each time it runs, it adds the same rows again. That is how 42 bicycles became 84.',
        'Al menos un paso todavía agrega filas: cada vez que corre, suma otra vez las mismas. Así es como 42 bicicletas se convirtieron en 84.',
      ),
      hints: hints(
        t('The job did what it was told. Look at how each step writes its table.', 'El job hizo lo que le pidieron. Mirá cómo escribe su tabla cada paso.'),
        t('Serverless Compute has a “Write mode” setting. Append adds the rows again on every run; the other two do not.', 'Serverless Compute tiene una opción “Modo de escritura”. Append agrega las filas otra vez en cada corrida; las otras dos, no.'),
        t('Select Load, Clean and Summarise, and set Write mode to Overwrite (or Merge) on each.', 'Seleccioná Cargar, Limpiar y Resumir, y poné Modo de escritura en Overwrite (o Merge) en cada uno.'),
      ),
    }),
    goal({
      id: 'still-runs',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: { kind: 'all', checks: [LAYERS, SCHEDULED] },
      label: t('Keep the job running the three layers', 'Hacé que el job siga corriendo las tres capas'),
      feedback: t(
        'A layer or a step is no longer connected, so the job cannot get from the files to the totals.',
        'Una capa o un paso quedó desconectado, así que el job no puede llegar de los archivos a los totales.',
      ),
      hints: hints(
        t('Nothing has to be added or removed in this level.', 'En este nivel no hace falta agregar ni sacar nada.'),
        t('Every step needs a table to read, a table to write and the job that starts it. Load reads the files.', 'Cada paso necesita una tabla para leer, una para escribir y el job que lo arranca. Cargar lee los archivos.'),
        t('Undo your changes to the connections, or use Restart level.', 'Deshacé los cambios en las conexiones, o usá Reiniciar nivel.'),
      ),
    }),
    goal({
      id: 'retries',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: RETRIES,
      label: t('The job still retries when a step fails', 'El job sigue reintentando cuando falla un paso'),
      feedback: t(
        'Retries are off. That may avoid the duplicates, but now a short network failure leaves everyone without numbers until someone notices.',
        'Los reintentos están desactivados. Eso puede evitar los duplicados, pero ahora un corte breve de red deja a todos sin números hasta que alguien se dé cuenta.',
      ),
      hints: hints(
        t('The retry was not the mistake. Writing the rows twice was.', 'El error no fue reintentar. Fue escribir las filas dos veces.'),
        t('Lakeflow Jobs has a “Retries per task” setting.', 'Lakeflow Jobs tiene una opción “Reintentos por tarea”.'),
        t('Select Daily job and set Retries per task to 1 or more.', 'Seleccioná Job diario y poné Reintentos por tarea en 1 o más.'),
      ),
    }),
    shortJob,
  ],
  simplicity: { ...SIMPLICITY, accepted: ['adf'] },
  bonus: [
    {
      id: 'merge-clean',
      check: { kind: 'flow', steps: [layer('bronze'), { ...STEP, where: { prop: 'writeMode', eq: 'merge' } }, layer('silver')] },
      label: t('Use Merge for the clean table, so a corrected sale updates its row.', 'Usá Merge para la tabla limpia, así una venta corregida actualiza su fila.'),
    },
  ],
  reference: L09_REF,
  failedFixture: { design: L09_FIXTURE, failsGoal: 'rerun-safe' },
};

const L10: Level = {
  id: 'L10',
  chapter: 2,
  boss: true,
  npc: 'nico',
  title: t('The long weekend', 'El fin de semana largo'),
  concept: t('Everything from Chapter 2, together', 'Todo el capítulo 2, junto'),
  dialogue: {
    intro: [
      t('Four days off, Ada! I’m cycling to the coast. Nobody will be near a computer.', '¡Cuatro días libres, Ada! Me voy en bici a la costa. Nadie va a estar cerca de una computadora.'),
      t(
        'Oh, and we do repairs now. People book them on a website that isn’t ours. Same story as the online shop: it only answers when you ask.',
        'Ah, y ahora hacemos reparaciones. La gente saca turno en una web que no es nuestra. La misma historia que la tienda: solo responde cuando le preguntan.',
      ),
      {
        ...t(
          'When I’m back on Tuesday I want one line per shop per day, repairs included. And the raw data, untouched, to check it against.',
          'Cuando vuelva el martes quiero un renglón por local por día, con las reparaciones incluidas. Y los datos crudos, sin tocar, para poder comparar.',
        ),
        speaker: 'marta',
      },
      {
        ...t('Connections drop at night. Something will fail and run again. I won’t be there.', 'De noche se cortan las conexiones. Algo va a fallar y va a correr de nuevo. Yo no voy a estar.'),
        speaker: 'rulo',
      },
    ],
    success: [
      t('Four days, zero calls. I saw the numbers every morning from the beach.', 'Cuatro días, cero llamadas. Vi los números todas las mañanas desde la playa.'),
      { ...t('They add up. All four days.', 'Cierran. Los cuatro días.'), speaker: 'marta' },
      { ...t('I pressed nothing.', 'No apreté nada.'), speaker: 'rulo' },
    ],
    failure: [t('Marta just called me at the beach. It wasn’t to say hi.', 'Me acaba de llamar Marta a la playa. No era para saludar.')],
  },
  unlocked: [],
  start: L10_START,
  goals: [
    goal({
      id: 'all-land',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: {
        kind: 'all',
        checks: [
          { kind: 'each-reaches', from: ['source-sftp', 'source-rest-api'], to: 'lake-storage' },
          { kind: 'each-linked', types: ['source-rest-api'], to: ['adf', 'serverless-compute'] },
        ],
      },
      label: t('Every source reaches storage, repairs included', 'Todos los orígenes llegan al almacenamiento, también las reparaciones'),
      feedback: t(
        'At least one source does not reach storage, or an API is drawn as if it sent its data. Something has to go and fetch it. If the arrow goes from Data Factory to the API, reverse it: arrows follow the data.',
        'Al menos un origen no llega al almacenamiento, o hay una API dibujada como si mandara sus datos. Algo tiene que ir a buscarlos. Si la flecha va de Data Factory a la API, dala vuelta: las flechas siguen a los datos.',
      ),
      hints: hints(
        t('One source is new, and nothing reads it yet.', 'Hay un origen nuevo y todavía nada lo lee.'),
        t('Remember level 3: Data Factory asks the online shop. It can ask another API too.', 'Acordate del nivel 3: Data Factory le pregunta a la tienda online. También le puede preguntar a otra API.'),
        t('Connect Repair bookings API → Data Factory.', 'Conectá API de reparaciones → Data Factory.'),
      ),
    }),
    goal({
      id: 'layers',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: { kind: 'all', checks: [LAYERS, { kind: 'each-reaches', from: ['source-sftp', 'source-rest-api'], to: layer('gold') }] },
      label: t('Build the raw, clean and daily totals tables', 'Armá las tablas cruda, limpia y de totales diarios'),
      feedback: t(
        'One of the three layers is missing, is not marked with its Layer, or is not built from the layer before it, or a source never gets to the tables. Marta needs the raw data to check, and Nico needs the totals.',
        'Falta una de las tres capas, no tiene puesta su Capa o no está hecha a partir de la anterior, o hay un origen que nunca llega a las tablas. Marta necesita los datos crudos para comparar y Nico necesita los totales.',
      ),
      hints: hints(
        t('Remember levels 6 and 7: raw, then clean, then totals.', 'Acordate de los niveles 6 y 7: cruda, después limpia, después totales.'),
        t('You need three Delta Lake tables (Bronze, Silver, Gold) and a Serverless Compute step before each one.', 'Necesitás tres tablas Delta Lake (Bronze, Silver, Gold) y un paso de Serverless Compute antes de cada una.'),
        t(
          'Connect Shop files → compute → Bronze → compute → Silver → compute → Gold, and set the Layer of each table. Every source has to end up in Shop files.',
          'Conectá Archivos del negocio → cómputo → Bronze → cómputo → Silver → cómputo → Gold, y poné la Capa de cada tabla. Todos los orígenes tienen que terminar en Archivos del negocio.',
        ),
      ),
    }),
    goal({
      id: 'scheduled',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: SCHEDULED,
      label: t('Every step starts without anyone pressing a button', 'Todos los pasos arrancan sin que nadie apriete un botón'),
      feedback: t(
        'At least one step has nothing that starts it, and this weekend nobody will be there to do it.',
        'Al menos un paso no tiene nada que lo arranque, y este fin de semana no va a haber nadie para hacerlo.',
      ),
      hints: hints(
        t('Remember level 8: Rulo stopped pressing buttons.', 'Acordate del nivel 8: Rulo dejó de apretar botones.'),
        t('Lakeflow Jobs starts the steps. It needs a connection to every one of them.', 'Lakeflow Jobs arranca los pasos. Necesita una conexión con cada uno.'),
        t('Add Lakeflow Jobs and draw a connection from it to every Serverless Compute.', 'Agregá Lakeflow Jobs y dibujá una conexión desde ahí hasta cada Serverless Compute.'),
      ),
    }),
    goal({
      id: 'rerun-safe',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: RERUN_SAFE,
      label: t('Running a step twice leaves the same data', 'Correr un paso dos veces deja los mismos datos'),
      feedback: t(
        'At least one step appends. When a step fails and runs again, those sales are counted twice.',
        'Al menos un paso agrega filas. Cuando un paso falle y corra de nuevo, esas ventas se van a contar dos veces.',
      ),
      hints: hints(
        t('Remember level 9: 42 bicycles, not 84.', 'Acordate del nivel 9: 42 bicicletas, no 84.'),
        t('Check the “Write mode” of every step. New steps append by default.', 'Revisá el “Modo de escritura” de cada paso. Los pasos nuevos usan Append por defecto.'),
        t('Set Write mode to Overwrite (or Merge) on every Serverless Compute.', 'Poné Modo de escritura en Overwrite (o Merge) en cada Serverless Compute.'),
      ),
    }),
    goal({
      id: 'one-job',
      category: 'practice',
      weight: 2,
      mandatory: false,
      check: { kind: 'all', checks: [ONE_JOB, RETRIES] },
      label: t('One job runs the steps in order and retries failures', 'Un solo job corre los pasos en orden y reintenta si algo falla'),
      feedback: t(
        'The steps are not all inside one job, or the job does not retry. Either way, one failure at night can leave everyone without numbers in the morning.',
        'Los pasos no están todos dentro de un solo job, o el job no reintenta. En cualquiera de los dos casos, una falla a la noche puede dejar a todos sin números a la mañana.',
      ),
      hints: hints(
        t('Look at the settings of Lakeflow Jobs.', 'Mirá la configuración de Lakeflow Jobs.'),
        t('One job can hold every step. Retries repeat a step that failed.', 'Un solo job puede tener todos los pasos. Los reintentos repiten un paso que falló.'),
        t('On Lakeflow Jobs, set Jobs to 1 and Retries per task to 1 or more.', 'En Lakeflow Jobs, poné Jobs en 1 y Reintentos por tarea en 1 o más.'),
      ),
    }),
    goal({
      id: 'methods',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: METHODS_MATCH,
      label: t('Each source says how it is ingested', 'Cada origen dice cómo se ingiere'),
      feedback: t('A source’s Ingestion method does not match the diagram.', 'El Método de ingesta de un origen no coincide con el diagrama.'),
      hints: hints(
        t('Check the settings of the new source.', 'Revisá la configuración del origen nuevo.'),
        t('Repair bookings API is still set to custom code.', 'API de reparaciones todavía dice Código propio (REST API / JDBC).'),
        t('Set Repair bookings API’s Ingestion method to “Azure Data Factory copy”.', 'Poné el Método de ingesta de API de reparaciones en “Copia con Azure Data Factory”.'),
      ),
    }),
    goal({
      id: 'lean',
      category: 'cost',
      weight: 1,
      mandatory: false,
      check: {
        kind: 'all',
        checks: [{ kind: 'count', types: ['adls'], max: 1 }, { kind: 'any', checks: [{ kind: 'absent', types: ['adf'] }, ADF_ONCE] }, COMPUTE_SHORT, JOB_STOPS],
      },
      label: t('One storage account, one daily copy, short runs', 'Un almacenamiento, una copia diaria, corridas cortas'),
      feedback: t(
        'The design should have one storage account, one daily copy, short compute runs and a job that is not set to Continuous. Something is missing, or set higher than two shops need.',
        'El diseño tendría que tener un almacenamiento, una copia diaria, corridas cortas de cómputo y un job que no esté en Continuous. Falta algo, o está configurado por encima de lo que necesitan dos locales.',
      ),
      hints: hints(
        t('Look for settings left at their defaults on the steps you added.', 'Buscá opciones que quedaron por defecto en los pasos que agregaste.'),
        t('A day of sales takes minutes, not hours. Once a day is enough for the copy.', 'Un día de ventas tarda minutos, no horas. Con una copia por día alcanza.'),
        t(
          'Keep one storage account, leave Data Factory at 1 run per day and set Running hours per day to 1 on every Serverless Compute. If the job’s Primary trigger is Continuous, change it to Schedule (cron).',
          'Dejá un solo almacenamiento, Data Factory en 1 corrida por día y Horas de ejecución por día en 1 en cada Serverless Compute. Si el Trigger principal del job está en Continuous, cambialo a Programación (cron).',
        ),
      ),
    }),
  ],
  simplicity: SIMPLICITY,
  bonus: [
    {
      id: 'clean-history',
      check: CLEAN_HISTORY,
      label: t('Keep 30 days of history on the clean table, so Marta can go back to any day of the weekend.', 'Guardá 30 días de historial en la tabla limpia, para que Marta pueda volver a cualquier día del fin de semana.'),
    },
    {
      id: 'after-the-copy',
      check: {
        kind: 'any',
        checks: [
          { kind: 'lesson', check: { kind: 'edge', from: ['adf'], to: ['lakeflow-jobs'] } },
          { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'file-arrival' } },
        ],
      },
      label: t(
        'Start the job once the day’s data is there: connect Data Factory to the job, or use the File arrival trigger.',
        'Arrancá el job recién cuando estén los datos del día: conectá Data Factory con el job, o usá el trigger Llegada de archivos.',
      ),
    },
  ],
  reference: L10_REF,
  failedFixture: { design: L10_FIXTURE, failsGoal: 'scheduled' },
};

export const CHAPTER_2: Level[] = [L06, L07, L08, L09, L10];
