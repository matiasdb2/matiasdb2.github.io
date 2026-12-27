/**
 * Chapter 4 (Apprentice): serving, table layout and maintenance, streaming, compute and cost.
 * Written from LEVELS.md, which is the source of truth for the text and the checks; change both
 * together. Designs here are shared constants: copy one (structuredClone) before editing it.
 */
import type { PropertyCondition } from '../../types';
import type { Goal, Level, NodeMatch, StoryCheck } from '../../types/story';
import { ADF_DAILY, SHOP, SHOP_FETCHED, SIMPLICITY, STEP_TYPES, build, goal, hints, t, type NodeSpec } from './authoring';
import { STEP, catalog, lake, layer, load, summarise, totals, workspace, type Links } from './chapter2';
import { FILES, INCREMENTAL, INCREMENTAL_LINKS, LAYERS, RUNS_ALONE, shortRuns, swap, withProps } from './chapter3';

// ── Checks shared by several levels ──────────────────────────────────────────

const WAREHOUSE: NodeMatch = { types: ['dbsql-warehouse'] };
const DASHBOARD: NodeMatch = { types: ['aibi-dashboards'] };
const HUB: NodeMatch = { types: ['event-hubs'] };
const SOURCE: NodeMatch = { types: ['source-rest-api', 'source-sftp'] };
const gold = (...conditions: PropertyCondition[]): NodeMatch => ({ types: ['delta-lake'], where: { all: [{ prop: 'layer', eq: 'gold' }, ...conditions] } });

/** People read the finished table through a warehouse, and nothing unfinished reaches them. */
const SERVED: StoryCheck = {
  kind: 'all',
  checks: [
    { kind: 'flow', steps: [layer('gold'), WAREHOUSE, DASHBOARD] },
    ...[FILES, layer('bronze'), layer('silver'), layer('quarantine')].map((from): StoryCheck => ({ kind: 'no-path', from, to: DASHBOARD, except: layer('gold') })),
  ],
};
/** Z-order also finds rows fast; keeping it that way is the upkeep goal. */
const FAST: PropertyCondition = { prop: 'dataLayout', in: ['clustering', 'zorder'] };
const FINDABLE: StoryCheck = {
  kind: 'all',
  checks: [
    { kind: 'flow', steps: [gold(FAST), WAREHOUSE, DASHBOARD] },
    { kind: 'not', check: { kind: 'flow', steps: [gold({ prop: 'dataLayout', in: ['none', 'partitioned'] }), WAREHOUSE] } },
    SERVED,
  ],
};
/** Predictive optimization looks after managed tables only. */
const MAINTAINED: StoryCheck = {
  kind: 'setting',
  types: ['delta-lake'],
  condition: { all: [{ prop: 'predictiveOptimization', eq: true }, { prop: 'tableType', eq: 'managed' }] },
  every: true,
};
const SMALL_WAREHOUSE: StoryCheck = {
  kind: 'setting',
  types: ['dbsql-warehouse'],
  condition: { all: [{ prop: 'size', in: ['2XS', 'XS'] }, { prop: 'minClusters', lte: 1 }, { prop: 'maxClusters', lte: 1 }] },
  every: true,
};
const AUTO_STOP: StoryCheck = { kind: 'setting', types: ['dbsql-warehouse'], condition: { all: [{ prop: 'autoStopMinutes', gte: 1 }, { prop: 'autoStopMinutes', lte: 15 }] }, every: true };
const NO_ALL_PURPOSE: StoryCheck = { kind: 'not', check: { kind: 'setting', types: ['databricks-compute'], condition: { prop: 'computeType', eq: 'all-purpose' } } };

const STREAM_WORK: PropertyCondition = { prop: 'workloadType', in: ['streaming', 'mixed'] };
const STREAM: NodeMatch = { types: ['databricks-compute'], where: STREAM_WORK };
const CONTINUOUS_JOB: NodeMatch = { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } };
/** A schedule runs a pipeline once per start, even when the pipeline's own mode is Continuous. */
const SCHEDULER: NodeMatch = { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } };
/**
 * A pipeline or a stream that never stops. For a pipeline: its own Continuous mode, or a continuous job that keeps it running
 * (what Databricks recommends for new pipelines). With the job, the hours must say all day, or the
 * cost estimate would be wrong.
 */
const LIVE: NodeMatch[] = [
  { types: ['lakeflow-pipelines'], where: { prop: 'mode', eq: 'continuous' }, notLinkedFrom: SCHEDULER },
  { types: ['lakeflow-pipelines'], where: { prop: 'hoursPerDay', gte: 24 }, linkedFrom: CONTINUOUS_JOB, notLinkedFrom: SCHEDULER },
  // Structured Streaming on a cluster, kept running by a continuous job. Serverless Compute cannot stream without stopping.
  { ...STREAM, where: { all: [STREAM_WORK, { prop: 'hoursPerDay', gte: 24 }, { prop: 'writeMode', neq: 'overwrite' }] }, linkedFrom: CONTINUOUS_JOB, notLinkedFrom: SCHEDULER },
];
/** On the way from Event Hubs, only tables and pipelines that never stop. Other steps may read the same tables on the side. */
const liveOnly = (...steps: (NodeMatch | NodeMatch[])[]): StoryCheck => ({ kind: 'flow', loose: true, through: [...LIVE, { types: ['delta-lake'] }], steps });
const LIVE_ORDERS: StoryCheck = {
  kind: 'all',
  checks: [{ kind: 'flow', steps: [SOURCE, HUB, LIVE] }, liveOnly(HUB, LIVE, layer('gold'), WAREHOUSE, DASHBOARD)],
};
/** The daily steps run every day of the month, and stop when they finish. */
const DAILY_RUNS: StoryCheck = {
  kind: 'all',
  checks: [
    { kind: 'not', check: { kind: 'setting', types: ['serverless-compute', 'databricks-compute'], condition: { prop: 'daysPerMonth', lte: 27 } } },
    { kind: 'not', check: { kind: 'flow', steps: [{ types: STEP_TYPES, where: { all: [{ prop: 'mode', neq: 'continuous' }, { prop: 'hoursPerDay', lte: 23.75 }] }, linkedFrom: CONTINUOUS_JOB }] } },
  ],
};
const WORKING_DAYS: StoryCheck = { kind: 'not', check: { kind: 'setting', types: ['dbsql-warehouse'], condition: { prop: 'daysPerMonth', lte: 19 } } };
/** A Bronze table, or Event Hubs Capture, which writes the events to storage by itself. */
const RAW_EVENTS: StoryCheck = {
  kind: 'any',
  checks: [
    { kind: 'flow', steps: [HUB, [{ types: ['lakeflow-pipelines'] }, STREAM], layer('bronze')] },
    { kind: 'flow', steps: [{ ...HUB, where: { prop: 'captureEnabled', eq: true } }, { types: ['adls'] }] },
  ],
};
const ONE_ROW_EACH: StoryCheck = { kind: 'flow', loose: true, steps: [HUB, { types: ['lakeflow-pipelines', 'databricks-compute'], where: { prop: 'writeMode', eq: 'merge' } }, layer('gold')] };
const BUDGET: StoryCheck = { kind: 'requirement', check: { type: 'budget' } };

// ── Designs ──────────────────────────────────────────────────────────────────

const SMALL_LAKE = { capacityTB: 0.1, transactionsMillions: 1 };
const warehouse: NodeSpec = { id: 'warehouse', type: 'dbsql-warehouse', x: 1680, y: 140, label: 'SQL Warehouse', props: { size: '2XS', maxClusters: 1, hoursPerDay: 4 } };
const board: NodeSpec = { id: 'board', type: 'aibi-dashboards', x: 1920, y: 140, label: 'Shop dashboard', props: { viewers: 5 } };
const SERVE_LINKS: Links = [['totals', 'warehouse'], ['warehouse', 'board'], ['workspace', 'warehouse']];

const DAILY = swap(INCREMENTAL, withProps(lake, SMALL_LAKE));
const L16_START = build('Monday’s spreadsheet', DAILY, INCREMENTAL_LINKS);
const SERVING = [...DAILY, warehouse, board];
const SERVING_LINKS: Links = [...INCREMENTAL_LINKS, ...SERVE_LINKS];
const L16_REF = build('Monday’s spreadsheet', SERVING, SERVING_LINKS);
const L16_FIXTURE = build('Monday’s spreadsheet', SERVING, SERVING_LINKS.map(([s, d]) => (s === 'totals' && d === 'warehouse' ? ['cleaned', 'warehouse'] : [s, d])));

// Level 17: the same platform, fed by the website's visits.
const visits = withProps({ ...totals, label: 'Visits by product' }, { predictiveOptimization: false, timeTravelDays: 90 });
const VISITS = swap(SERVING, withProps({ ...lake, label: 'Website files' }, { capacityTB: 1, transactionsMillions: 10 }), { ...summarise, label: 'Prepare', props: { hoursPerDay: 1, writeMode: 'merge' } }, visits, { ...board, label: 'Product search' });
const L17_START = build('Forty seconds', VISITS, SERVING_LINKS);
const L17_REF = build('Forty seconds', swap(VISITS, withProps(visits, { dataLayout: 'clustering', predictiveOptimization: true })), SERVING_LINKS);
const L17_FIXTURE = build('Forty seconds', swap(VISITS, withProps(visits, { dataLayout: 'partitioned', predictiveOptimization: true })), SERVING_LINKS);

// Level 18: only the orders, on their own small canvas.
const shop: NodeSpec = { id: 'shop', type: 'source-rest-api', x: 0, y: 140, label: 'Online shop', props: SHOP };
const orders: NodeSpec = { id: 'orders', type: 'delta-lake', x: 960, y: 140, label: 'Orders to pack', props: { layer: 'gold' } };
const receive: NodeSpec = { id: 'receive', type: 'lakeflow-pipelines', x: 720, y: 140, label: 'Receive orders', props: { hoursPerDay: 1 } };
const screen: NodeSpec[] = [
  { ...warehouse, x: 1200, y: 140, props: { ...warehouse.props, hoursPerDay: 9 } },
  { ...board, id: 'screen', x: 1440, y: 140, label: 'Warehouse screen' },
];
const ORDER_NODES = [withProps({ ...lake, x: 480, y: 140 }, SMALL_LAKE), orders, ...screen, { ...workspace, x: 720, y: 420 }, { ...catalog, x: 960, y: 0 }];
const ORDER_LINKS: Links = [['receive', 'orders'], ['orders', 'warehouse'], ['warehouse', 'screen'], ['workspace', 'receive'], ['workspace', 'warehouse'], ['catalog', 'orders']];
const L18_START = build(
  'The nine o’clock order',
  [{ ...shop, props: SHOP_FETCHED }, { id: 'adf', type: 'adf', x: 240, y: 140, props: ADF_DAILY }, ...ORDER_NODES, receive, { id: 'job', type: 'lakeflow-jobs', x: 480, y: 420, label: 'Daily job', props: { jobs: 1 } }],
  [['shop', 'adf'], ['adf', 'lake'], ['lake', 'receive'], ['job', 'receive'], ...ORDER_LINKS],
);
const hub: NodeSpec = { id: 'hub', type: 'event-hubs', x: 240, y: 280, label: 'Order events', props: { throughputUnits: 1 } };
const receiveLive = withProps(receive, { mode: 'continuous', dbuPerHour: 2 });
const rawOrders: NodeSpec = { id: 'raw-orders', type: 'delta-lake', x: 960, y: 280, label: 'Raw orders', props: { layer: 'bronze' } };
const L18_NODES = [shop, hub, ...ORDER_NODES, receiveLive, rawOrders];
const L18_LINKS: Links = [['shop', 'hub'], ['hub', 'receive'], ['receive', 'raw-orders'], ['catalog', 'raw-orders'], ...ORDER_LINKS];
const L18_REF = build('The nine o’clock order', L18_NODES, L18_LINKS);
const L18_FIXTURE = build('The nine o’clock order', swap(L18_NODES, withProps(receiveLive, { mode: 'triggered' })), L18_LINKS);

// Level 19: nothing is missing, but everything runs all day.
const cluster = (n: NodeSpec, writeMode: string): NodeSpec => ({
  ...n, type: 'databricks-compute',
  props: { computeType: 'all-purpose', nodeType: 'D4ds_v5', workers: 2, minWorkers: 1, hoursPerDay: 24, writeMode },
});
const alwaysOn = withProps(warehouse, { size: 'S', maxClusters: 1, hoursPerDay: 24, daysPerMonth: 30, autoStopMinutes: 0 });
const L19_START = build('Eleven thousand dollars', swap(SERVING, cluster(load, 'append'), cluster(summarise, 'merge'), alwaysOn), SERVING_LINKS);
const jobCluster = (n: NodeSpec, writeMode: string) => withProps(cluster(n, writeMode), { computeType: 'jobs', hoursPerDay: 1 });
const SIZED = swap(SERVING, jobCluster(load, 'append'), jobCluster(summarise, 'merge'));
const L19_REF = build('Eleven thousand dollars', SIZED, SERVING_LINKS);
const L19_FIXTURE = build('Eleven thousand dollars', swap(SIZED, withProps(alwaysOn, { autoStopMinutes: 10 })), SERVING_LINKS);

// Level 20: the daily path is there, on a cluster that never stops. The orders and the screens are not.
const shopBelow: NodeSpec = { ...shop, x: 0, y: 560 };
const L20_START = build('Hot Sale', [...swap(DAILY, cluster(load, 'append')), shopBelow], INCREMENTAL_LINKS);
const liveBoard: NodeSpec[] = [withProps(warehouse, { hoursPerDay: 10 }), { ...board, label: 'Sale dashboard' }];
const sale: NodeSpec[] = [
  { ...hub, y: 560 },
  { ...receiveLive, x: 720, y: 560 },
  { ...rawOrders, x: 960, y: 700 },
  { ...orders, x: 1200, y: 560, label: 'All orders', props: { layer: 'gold', dataLayout: 'clustering' } },
];
const L20_NODES = [...DAILY, shopBelow, ...sale, ...liveBoard];
const L20_LINKS: Links = [
  ...SERVING_LINKS, ['shop', 'hub'], ['hub', 'receive'], ['receive', 'raw-orders'], ['receive', 'orders'], ['orders', 'warehouse'],
  ['workspace', 'receive'], ['catalog', 'raw-orders'], ['catalog', 'orders'],
];
const L20_REF = build('Hot Sale', L20_NODES, L20_LINKS);
const L20_FIXTURE = build('Hot Sale', L20_NODES.map((n) => (n.id === 'orders' ? withProps(n, { dataLayout: 'none' }) : n)), L20_LINKS);

// ── Goals shared by several levels ───────────────────────────────────────────

const stillRuns = (en: string, es: string): Goal => goal({
  id: 'still-runs',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: { kind: 'all', checks: [RUNS_ALONE, DAILY_RUNS] },
  label: t('The job still builds the three layers', 'El job sigue armando las tres capas'),
  feedback: t(
    'The path from the files to the Gold table is broken, or there is a step that nothing starts, that does not run every day, that belongs to a job that never stops, or that would add the same rows twice.',
    'Se cortó el camino de los archivos a la tabla Gold, o hay un paso que no tiene nada que lo arranque, que no corre todos los días, que es parte de un job que no para nunca, o que sumaría dos veces las mismas filas.',
  ),
  hints: hints(
    t('This level started with the daily work already running.', 'Este nivel empezó con el trabajo diario funcionando.'),
    t('Every step needs data to read, a table to write and an arrow from the job.', 'Cada paso necesita datos para leer, una tabla para escribir y una flecha desde el job.'),
    t(en, es),
  ),
});
const PATH_EN = 'Check Shop files → Auto Loader → Load → Raw data → Check and clean → Clean data → Summarise → Daily totals, with an arrow from Daily job to each step. Keep Write mode on Append on Load and on Merge on Summarise. Keep Days per month on 30 on Load and Summarise, and Primary trigger on Schedule (cron) on the job.';
const PATH_ES = 'Revisá Archivos del negocio → Auto Loader → Cargar → Datos crudos → Revisar y limpiar → Datos limpios → Resumir → Totales diarios, con una flecha desde Job diario hasta cada paso. Dejá Modo de escritura en Append en Cargar y en Merge en Resumir. Dejá Días por mes en 30 en Cargar y Resumir, y Trigger principal en Programación (cron) en el job.';

const autoStop: Goal = goal({
  id: 'auto-stop',
  category: 'practice',
  weight: 1,
  mandatory: false,
  check: AUTO_STOP,
  label: t('The SQL Warehouse stops when nobody is using it', 'El SQL Warehouse se apaga cuando nadie lo usa'),
  feedback: t(
    'There is no SQL Warehouse, or it keeps running for a long time, or forever, after the last question.',
    'No hay un SQL Warehouse, o queda prendido mucho tiempo, o para siempre, después de la última consulta.',
  ),
  hints: hints(
    t('Think about what the warehouse does after the last person closes the dashboard.', 'Pensá qué hace el warehouse cuando la última persona cierra el dashboard.'),
    t('A SQL Warehouse can stop by itself after some idle minutes. A value of 0 means never.', 'Un SQL Warehouse puede apagarse solo después de unos minutos sin uso. El valor 0 significa nunca.'),
    t('Select the SQL Warehouse and set Auto stop after to 10.', 'Seleccioná el SQL Warehouse y poné Apagado automático después de en 10.'),
  ),
});

const rawEvents: Goal = goal({
  id: 'raw-events',
  category: 'practice',
  weight: 1,
  mandatory: false,
  check: RAW_EVENTS,
  label: t('Every order event is kept as it arrived', 'Cada evento de pedido se guarda como llegó'),
  feedback: t(
    'No pipeline writes the events from Event Hubs straight to a Bronze table, and Capture to ADLS is not saving them in storage. Event Hubs deletes each event after its retention time (one day by default), and then it cannot be processed again.',
    'Ningún pipeline escribe los eventos de Event Hubs directo en una tabla Bronze, y la opción Captura en ADLS tampoco los está guardando en el almacenamiento. Event Hubs borra cada evento después de su tiempo de retención (un día por defecto), y entonces no se puede volver a procesar.',
  ),
  hints: hints(
    t('Remember level 6: raw data and finished data are kept apart.', 'Acordate del nivel 6: los datos crudos y los terminados se guardan por separado.'),
    t('One pipeline can write several tables. One of them can hold the events as they arrived.', 'Un pipeline puede escribir varias tablas. Una de ellas puede guardar los eventos como llegaron.'),
    t(
      'Add a Delta Lake, set its Layer to Bronze and connect the pipeline that reads Event Hubs → the new table.',
      'Agregá un Delta Lake, poné su Capa en Bronze y conectá el pipeline que lee Event Hubs → la tabla nueva.',
    ),
  ),
});

const oneRowEach = {
  id: 'one-row-each',
  check: ONE_ROW_EACH,
  label: t('Show each order once, with its latest status (Write mode on the pipeline).', 'Mostrá cada pedido una sola vez, con su último estado (Modo de escritura en el pipeline).'),
};

// ── Levels ───────────────────────────────────────────────────────────────────

const L16: Level = {
  id: 'L16',
  chapter: 4,
  boss: false,
  npc: 'marta',
  title: t('Monday’s spreadsheet', 'La planilla del lunes'),
  concept: t('Serving: everyone reads the same table', 'Servir los datos: todos leen la misma tabla'),
  dialogue: {
    intro: [
      t(
        'Every morning someone copies the totals into a spreadsheet and emails it to me. To me, to Nico and to Rulo.',
        'Todas las mañanas alguien copia los totales en una planilla y me la manda por mail. A mí, a Nico y a Rulo.',
      ),
      t(
        'Yesterday Nico and I argued for twenty minutes about two numbers. Both were right. His was from Monday.',
        'Ayer discutí veinte minutos con Nico por dos números. Los dos estaban bien. El de él era del lunes.',
      ),
      t(
        'I want one place to look, with today’s number, for the three of us. And no attachments.',
        'Quiero un solo lugar donde mirar, con el número de hoy, para los tres. Y sin adjuntos.',
      ),
    ],
    success: [t('We opened it at the same time. We saw the same number. Nico looked disappointed.', 'Lo abrimos al mismo tiempo. Vimos el mismo número. Nico parecía decepcionado.')],
    failure: [t('I have received another attachment. It is called “final_final_2”.', 'Me llegó otro adjunto. Se llama “final_final_2”.')],
  },
  unlocked: ['dbsql-warehouse', 'aibi-dashboards'],
  start: L16_START,
  goals: [
    goal({
      id: 'serve',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: SERVED,
      label: t('Everyone sees the daily totals on one dashboard', 'Todos ven los totales diarios en un mismo dashboard'),
      feedback: t(
        'The totals do not reach a dashboard through a SQL Warehouse, or the dashboard also shows data that is not finished yet.',
        'Los totales no llegan a un dashboard a través de un SQL Warehouse, o el dashboard también muestra datos que todavía no están terminados.',
      ),
      hints: hints(
        t('Look in Analytics for something people can open and read.', 'Buscá en Analítica algo que la gente pueda abrir y leer.'),
        t(
          'A dashboard does not read tables by itself. A SQL Warehouse runs its queries.',
          'Un dashboard no lee las tablas por su cuenta. Un SQL Warehouse ejecuta sus consultas.',
        ),
        t(
          'Add a SQL Warehouse and AI/BI. Connect Daily totals → SQL Warehouse → AI/BI.',
          'Agregá un SQL Warehouse y AI/BI. Conectá Totales diarios → SQL Warehouse → AI/BI.',
        ),
      ),
    }),
    stillRuns(PATH_EN, PATH_ES),
    goal({
      id: 'small-warehouse',
      category: 'cost',
      weight: 1,
      mandatory: false,
      check: SMALL_WAREHOUSE,
      label: t('The SQL Warehouse is sized for three people', 'El SQL Warehouse tiene el tamaño justo para tres personas'),
      feedback: t(
        'There is no SQL Warehouse yet, or it is larger than three people need. It bills by size for every hour it runs.',
        'Todavía no hay un SQL Warehouse, o es más grande de lo que necesitan tres personas. Cobra según su tamaño por cada hora que corre.',
      ),
      hints: hints(
        t('Look at the settings of the SQL Warehouse.', 'Mirá la configuración del SQL Warehouse.'),
        t('Cluster size is for heavy queries. Max clusters is for many people at the same time.', 'Tamaño del cluster sirve para consultas pesadas. Clusters máximos sirve para mucha gente al mismo tiempo.'),
        t('Set Cluster size to 2X-Small, and Min clusters and Max clusters to 1.', 'Poné Tamaño del cluster en 2X-Small, y Clusters mínimos y Clusters máximos en 1.'),
      ),
    }),
    shortRuns,
  ],
  simplicity: { ...SIMPLICITY, accepted: ['adf'] },
  bonus: [
    {
      id: 'questions',
      check: { kind: 'setting', types: ['aibi-dashboards'], condition: { prop: 'genie', eq: true } },
      label: t('Let Nico ask the data questions in his own words (Genie).', 'Dejá que Nico le haga preguntas a los datos con sus propias palabras (Genie).'),
    },
  ],
  reference: L16_REF,
  failedFixture: { design: L16_FIXTURE, failsGoal: 'serve' },
};

const L17: Level = {
  id: 'L17',
  chapter: 4,
  boss: false,
  npc: 'vale',
  title: t('Forty seconds', 'Cuarenta segundos'),
  concept: t('Table layout: rows that are searched together are stored together', 'Organización de la tabla: las filas que se buscan juntas se guardan juntas'),
  dialogue: {
    intro: [
      t(
        'Hi again! We save every visit to the website. Every single one! Nine hundred million rows, super complete.',
        '¡Hola de nuevo! Guardamos cada visita a la web. ¡Todas! Novecientos millones de filas, súper completo.',
      ),
      t(
        'But when I search one product, it takes forty seconds. The SQL Warehouse reads almost the whole table to find one helmet.',
        'Pero cuando busco un producto, tarda cuarenta segundos. El SQL Warehouse lee casi toda la tabla para encontrar un casco.',
      ),
      t(
        'Rulo’s cousin says: one folder per product! We have ninety thousand products. That’s… super many folders?',
        'El primo de Rulo dice: ¡una carpeta por producto! Tenemos noventa mil productos. Son… ¿súper muchas carpetas?',
      ),
    ],
    success: [t('One second! I searched every helmet we have, just because I could. Super fun!', '¡Un segundo! Busqué todos los cascos que tenemos, nada más porque podía. ¡Súper divertido!')],
    failure: [t('Still loading… still loading… oh, wait. No. Still loading.', 'Sigue cargando… sigue cargando… ¡ah, pará! No. Sigue cargando.')],
  },
  unlocked: [],
  shownSettings: ['dataLayout'],
  start: L17_START,
  goals: [
    goal({
      id: 'layout',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: FINDABLE,
      label: t('A search reads only a small part of the table', 'Una búsqueda lee solo una parte chica de la tabla'),
      feedback: t(
        'A table that the SQL Warehouse reads has no layout chosen or is split into one folder per value, no Gold table reaches the dashboard through the SQL Warehouse, or the dashboard also shows data that is not finished yet.',
        'Una tabla que lee el SQL Warehouse no tiene una organización elegida o está dividida en una carpeta por valor, ninguna tabla Gold llega al dashboard a través del SQL Warehouse, o el dashboard también muestra datos que todavía no están terminados.',
      ),
      hints: hints(
        t('Look at the table that the warehouse reads.', 'Mirá la tabla que lee el warehouse.'),
        t(
          'The “Data layout” setting decides which rows are stored close together. Partitioning creates one folder per value: with ninety thousand products, that means a huge number of tiny files. It is only worth it for tables of 100 terabytes or more.',
          'La opción “Organización de los datos” decide qué filas se guardan cerca unas de otras. Particionar crea una carpeta por valor: con noventa mil productos, eso da una cantidad enorme de archivos diminutos. Solo vale la pena en tablas de 100 terabytes o más.',
        ),
        t('Select Visits by product and set Data layout to Liquid clustering.', 'Seleccioná Visitas por producto y poné Organización de los datos en Liquid clustering.'),
      ),
    }),
    stillRuns(PATH_EN.replace('Shop files', 'Website files').replaceAll('Summarise', 'Prepare').replace('Daily totals', 'Visits by product'), PATH_ES.replace('Shop files', 'Website files').replaceAll('Summarise', 'Prepare').replace('Daily totals', 'Visits by product')),
    goal({
      id: 'upkeep',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: { kind: 'all', checks: [MAINTAINED, { kind: 'flow', steps: [gold({ prop: 'dataLayout', eq: 'clustering' }), WAREHOUSE] }] },
      label: t('The tables stay in order without anyone looking after them', 'Las tablas se mantienen en orden sin que nadie se ocupe'),
      feedback: t(
        'Every night new rows arrive out of order. Predictive optimization is off on some table, some table is not a managed table, or the table that the SQL Warehouse reads does not use Liquid clustering, the only layout that automatic maintenance keeps in order.',
        'Todas las noches llegan filas nuevas desordenadas. Predictive optimization está desactivado en alguna tabla, alguna tabla no es administrada (Tablas managed), o la tabla que lee el SQL Warehouse no usa Liquid clustering, la única organización que el mantenimiento automático conserva.',
      ),
      hints: hints(
        t('New rows arrive every night. Who puts them in their place?', 'Todas las noches llegan filas nuevas. ¿Quién las pone en su lugar?'),
        t(
          'Predictive optimization runs the maintenance of managed tables by itself: it reorganizes the files and deletes the ones that are no longer used.',
          'Predictive optimization hace solo el mantenimiento de las tablas administradas: reorganiza los archivos y borra los que ya no se usan.',
        ),
        t(
          'On Visits by product, turn on Predictive optimization and use Liquid clustering. Keep Table type on Managed tables.',
          'En Visitas por producto, activá Predictive optimization y usá Liquid clustering. Dejá Tipo de tabla en Tablas managed.',
        ),
      ),
    }),
    shortRuns,
  ],
  simplicity: { ...SIMPLICITY, accepted: ['adf'] },
  bonus: [
    {
      id: 'short-history',
      check: { kind: 'not', check: { kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'timeTravelDays', gte: 8 }] } } },
      label: t(
        'Keep 7 days of history or less on the visits. Old versions of a large table take up storage.',
        'Guardá 7 días de historial o menos en la tabla de visitas. Las versiones viejas de una tabla grande ocupan almacenamiento.',
      ),
    },
  ],
  reference: L17_REF,
  failedFixture: { design: L17_FIXTURE, failsGoal: 'layout' },
};

const eventsHints: [ReturnType<typeof t>, ReturnType<typeof t>] = [
  t('The shop knows about each order immediately. Look at everything that waits after that.', 'La tienda se entera de cada pedido en el momento. Mirá todo lo que espera después.'),
  t(
    'Event Hubs receives events the moment they happen. A pipeline can read them without stopping: set its Pipeline mode to Continuous, or start it from a job with Primary trigger set to Continuous and set Running hours per day to 24 on the pipeline.',
    'Event Hubs recibe los eventos en el momento en que ocurren. Un pipeline puede leerlos sin parar: poné su Modo del pipeline en Continuous, o arrancalo desde un job con Trigger principal en Continuous y poné Horas de ejecución por día en 24 en el pipeline.',
  ),
];

const L18: Level = {
  id: 'L18',
  chapter: 4,
  boss: false,
  npc: 'rulo',
  title: t('The nine o’clock order', 'El pedido de las nueve'),
  concept: t('Streaming: process each event when it happens', 'Streaming: procesar cada evento en el momento en que ocurre'),
  dialogue: {
    intro: [
      t('Someone bought a bell at nine. They came to pick it up at ten. My screen said: no orders.', 'Alguien compró un timbre a las nueve. Vino a buscarlo a las diez. Mi pantalla decía: sin pedidos.'),
      t('My screen fills up at six in the morning. With yesterday.', 'Mi pantalla se llena a las seis de la mañana. Con lo de ayer.'),
      {
        ...t(
          'News! Until now you had to ask my site for the orders. Now it can send each one by itself, the moment it comes in! Super easy! It just needs something on the other side to receive it.',
          '¡Novedades! Hasta ahora había que pedirle los pedidos a mi web. ¡Ahora puede mandar cada uno sola, apenas entra! ¡Súper fácil! Solo necesita algo del otro lado que lo reciba.',
        ),
        speaker: 'vale',
      },
      {
        ...t(
          'Only the orders. My totals can stay daily. I look at them once a day, and I am not paying for the other twenty-three hours.',
          'Solo los pedidos. Mis totales pueden seguir siendo diarios. Los miro una vez por día, y no voy a pagar las otras veintitrés horas.',
        ),
        speaker: 'marta',
      },
    ],
    success: [
      {
        ...t(
          'I also set the screen to refresh by itself. Otherwise it would keep showing old orders.',
          'También configuré la pantalla para que se actualice sola. Si no, seguiría mostrando pedidos viejos.',
        ),
        speaker: 'ada',
      },
      t('They paid. I packed it. They arrived. I said: here. They jumped.', 'Pagó. Lo preparé. Llegó. Le dije: tomá. Se asustó.'),
    ],
    failure: [t('There’s a man at the door. The screen says he doesn’t exist.', 'Hay un señor en la puerta. La pantalla dice que no existe.')],
  },
  unlocked: ['event-hubs'],
  start: L18_START,
  goals: [
    goal({
      id: 'live',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: LIVE_ORDERS,
      label: t('An order reaches the screen a few minutes after it is placed', 'Un pedido llega a la pantalla pocos minutos después de la compra'),
      feedback: t(
        'The orders have to go from the shop straight to Event Hubs, and then through a pipeline, a Gold table and a SQL Warehouse to the screen. The pipeline has to run all day: in Continuous mode without a job, or started only by a job with a Continuous trigger.',
        'Los pedidos tienen que ir de la tienda directo a Event Hubs, y después pasar por un pipeline, una tabla Gold y un SQL Warehouse hasta la pantalla. El pipeline tiene que correr todo el día: en modo Continuous sin un job, o arrancado solo por un job con trigger Continuous.',
      ),
      hints: hints(
        ...eventsHints,
        t(
          'Remove Data Factory and the Daily job. Add Event Hubs and connect Online shop → Event Hubs → Receive orders. On Receive orders, set Pipeline mode to Continuous.',
          'Sacá Data Factory y el Job diario. Agregá Event Hubs y conectá Tienda online → Event Hubs → Recibir pedidos. En Recibir pedidos, poné Modo del pipeline en Continuous.',
        ),
      ),
    }),
    rawEvents,
    goal({
      id: 'live-size',
      category: 'cost',
      weight: 1,
      mandatory: false,
      check: {
        kind: 'all',
        checks: [
          { kind: 'setting', types: ['lakeflow-pipelines'], condition: { all: [{ prop: 'serverless', eq: true }, { prop: 'dbuPerHour', lte: 2 }] }, every: true },
          { kind: 'setting', types: ['event-hubs'], condition: { all: [{ prop: 'tier', eq: 'standard' }, { prop: 'throughputUnits', lte: 1 }] }, every: true },
          SMALL_WAREHOUSE,
          { kind: 'setting', types: ['dbsql-warehouse'], condition: { prop: 'hoursPerDay', lte: 12 }, every: true },
        ],
      },
      label: t('Everything has the right size for one online shop', 'Todo tiene el tamaño justo para una tienda online'),
      feedback: t(
        'Event Hubs, the pipeline or the SQL Warehouse is missing, the pipeline is not serverless, or one of the three is larger than the online shop needs or runs for more hours than it is used. What never stops is billed for every hour of the month.',
        'Falta Event Hubs, el pipeline o el SQL Warehouse, el pipeline no es serverless, o alguno de los tres es más grande de lo que necesita la tienda online o corre más horas de las que se usa. Lo que no para nunca se paga por cada hora del mes.',
      ),
      hints: hints(
        t('Look at the size of each component, and at how many hours it runs.', 'Mirá el tamaño de cada componente y cuántas horas corre.'),
        t('Event Hubs is paid by throughput units. A serverless pipeline adjusts its own size, and you enter an estimate of what it uses. Very little is enough for a few orders a minute. The SQL Warehouse is only needed while someone looks at the screen.', 'Event Hubs se paga por throughput units. Un pipeline serverless ajusta solo su tamaño, y vos cargás una estimación de lo que usa. Para unos pocos pedidos por minuto alcanza con muy poco. El SQL Warehouse hace falta solo mientras alguien mira la pantalla.'),
        t(
          'On Event Hubs, keep Tier on Standard and set Throughput / processing units to 1. On Receive orders, keep Serverless on and set Estimated DBU per running hour to 2. On SQL Warehouse, keep Cluster size on 2X-Small, Min clusters and Max clusters on 1, and Active hours per day on 12 or less.',
          'En Event Hubs, dejá Nivel de servicio en Standard y poné Throughput / processing units en 1. En Recibir pedidos, dejá Serverless activado y poné DBU estimadas por hora de ejecución en 2. En SQL Warehouse, dejá Tamaño del cluster en 2X-Small, Clusters mínimos y Clusters máximos en 1, y Horas activas por día en 12 o menos.',
        ),
      ),
    }),
  ],
  simplicity: { ...SIMPLICITY, accepted: ['lakeflow-jobs'] },
  bonus: [oneRowEach],
  reference: L18_REF,
  failedFixture: { design: L18_FIXTURE, failsGoal: 'live' },
};

const budgetHint = t('Select a component: the Inspect tab shows its monthly cost. Start with the most expensive one.', 'Seleccioná un componente: la pestaña Inspector muestra su costo mensual. Empezá por el más caro.');

const L19: Level = {
  id: 'L19',
  chapter: 4,
  boss: false,
  npc: 'nico',
  title: t('Eleven thousand dollars', 'Once mil dólares'),
  concept: t('Compute and cost: pay for what you use', 'Cómputo y costo: pagar solo por lo que se usa'),
  dialogue: {
    intro: [
      t(
        'Ada. The cloud bill came. I sat down to read it and then I had to sit down again.',
        'Ada. Llegó la cuenta de la nube. Me senté a leerla y después me tuve que volver a sentar.',
      ),
      t(
        'I tried to help! One night the job was slow, so I moved it to a shared cluster and left it on. And the SQL Warehouse too. So they’d be ready!',
        '¡Quise ayudar! Una noche el job andaba lento, así que lo pasé a un cluster compartido y lo dejé prendido. Y el SQL Warehouse también. ¡Para que estuvieran listos!',
      ),
      {
        ...t(
          'Eleven thousand dollars a month. The job works one hour a day. We look at the dashboard in the morning. The rest of the day we pay to heat an empty room.',
          'Once mil dólares por mes. El job trabaja una hora por día. El dashboard lo miramos a la mañana. El resto del día pagamos la calefacción de un cuarto vacío.',
        ),
        speaker: 'marta',
      },
      { ...t('One thousand. That is the budget. Everything must keep working.', 'Mil. Ese es el presupuesto. Y todo tiene que seguir funcionando.'), speaker: 'marta' },
    ],
    success: [
      t('Same dashboard, same numbers, less than a tenth of the bill. I’m not touching anything ever again!', 'El mismo dashboard, los mismos números, menos de la décima parte de la cuenta. ¡No toco nada nunca más!'),
      { ...t('I have that in writing.', 'Lo tengo por escrito.'), speaker: 'marta' },
    ],
    failure: [t('Marta printed the bill and stuck it on my bicycle.', 'Marta imprimió la cuenta y me la pegó en la bicicleta.')],
  },
  unlocked: ['databricks-compute'],
  start: L19_START,
  budgetUSD: 1000,
  goals: [
    goal({
      id: 'budget',
      category: 'cost',
      weight: 1,
      mandatory: true,
      check: BUDGET,
      label: t('The platform costs US$1,000 a month or less', 'La plataforma cuesta US$1.000 por mes o menos'),
      feedback: t(
        'The estimated cost is still over the budget. Something runs for more hours than it is used, or is larger than it needs to be.',
        'El costo estimado todavía supera el presupuesto. Algo corre más horas de las necesarias, o es más grande de lo que hace falta.',
      ),
      hints: hints(
        budgetHint,
        t(
          'This level starts with three components running 24 hours a day: Load, Summarise and the SQL Warehouse. The steps need one hour a day, and the dashboard is read for a few hours in the morning.',
          'Este nivel empieza con tres componentes que corren las 24 horas: Cargar, Resumir y el SQL Warehouse. Los pasos necesitan una hora por día, y el dashboard se lee unas pocas horas a la mañana.',
        ),
        t(
          'On Load and Summarise, set Compute type to Jobs compute and Running hours per day to 1. On SQL Warehouse, set Cluster size to 2X-Small, Active hours per day to 4 and Auto stop after to 10.',
          'En Cargar y Resumir, poné Tipo de cómputo en Jobs compute y Horas de ejecución por día en 1. En SQL Warehouse, poné Tamaño del cluster en 2X-Small, Horas activas por día en 4 y Apagado automático después de en 10.',
        ),
      ),
    }),
    goal({
      id: 'serve',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: { kind: 'all', checks: [SERVED, WORKING_DAYS] },
      label: t('Everyone still sees the daily totals', 'Todos siguen viendo los totales diarios'),
      feedback: t(
        'The totals no longer reach the dashboard through the SQL Warehouse, the dashboard also shows data that is not finished yet, or the SQL Warehouse is active fewer than 20 days a month.',
        'Los totales ya no llegan al dashboard a través del SQL Warehouse, el dashboard también muestra datos que todavía no están terminados, o el SQL Warehouse está activo menos de 20 días por mes.',
      ),
      hints: hints(
        t('The budget has to be met with the dashboard still working.', 'Hay que cumplir con el presupuesto y que el dashboard siga funcionando.'),
        t('The dashboard needs a warehouse, and the warehouse needs the Gold table.', 'El dashboard necesita un warehouse, y el warehouse necesita la tabla Gold.'),
        t('Connect Daily totals → SQL Warehouse → Shop dashboard, and keep Active days per month on 20 or more.', 'Conectá Totales diarios → SQL Warehouse → Dashboard del negocio, y dejá Días activos por mes en 20 o más.'),
      ),
    }),
    stillRuns(PATH_EN, PATH_ES),
    goal({
      id: 'job-compute',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: NO_ALL_PURPOSE,
      label: t('Scheduled work runs on compute made for jobs', 'El trabajo programado corre en cómputo hecho para jobs'),
      feedback: t(
        'At least one step runs on an all-purpose cluster. Those are for people who write code interactively, and each hour costs more than the same hour of jobs compute.',
        'Al menos un paso corre en un cluster all-purpose. Esos son para gente que escribe código de forma interactiva, y cada hora cuesta más que la misma hora de jobs compute.',
      ),
      hints: hints(
        t('Look at what kind of compute each step uses.', 'Mirá qué tipo de cómputo usa cada paso.'),
        t('Jobs compute starts for a run and stops at the end. Serverless Compute does the same, with no cluster to size.', 'Jobs compute arranca para una corrida y se apaga al final. Serverless Compute hace lo mismo, sin que haya que elegir el tamaño de un cluster.'),
        t('On Load and Summarise, set Compute type to Jobs compute.', 'En Cargar y Resumir, poné Tipo de cómputo en Jobs compute.'),
      ),
    }),
    autoStop,
  ],
  simplicity: { ...SIMPLICITY, accepted: ['adf', 'serverless-compute'] },
  bonus: [
    {
      id: 'serverless',
      check: { kind: 'all', checks: [{ kind: 'absent', types: ['databricks-compute'] }, LAYERS] },
      label: t('Run every step on serverless, so nobody can leave a cluster on.', 'Corré todos los pasos en serverless, para que nadie pueda dejar un cluster prendido.'),
    },
  ],
  reference: L19_REF,
  failedFixture: { design: L19_FIXTURE, failsGoal: 'budget' },
};

const L20: Level = {
  id: 'L20',
  chapter: 4,
  boss: true,
  npc: 'vale',
  title: t('Hot Sale', 'Hot Sale'),
  concept: t('Everything from Chapter 4, together', 'Todo el capítulo 4, junto'),
  dialogue: {
    intro: [
      t(
        'It’s Hot Sale week! Three days of discounts, super intense! Rulo’s screen was a small test. Now my site sends every order to the big platform, and nothing there receives them yet!',
        '¡Es la semana del Hot Sale! Tres días de descuentos, ¡súper intenso! Lo de la pantalla de Rulo fue una prueba chiquita. Ahora mi web manda cada pedido a la plataforma grande, ¡y ahí todavía no los recibe nadie!',
      ),
      { ...t('The test worked. For the sale I need all the orders on the screen. Right away. Not at six in the morning.', 'La prueba anduvo. Para el Hot Sale necesito todos los pedidos en la pantalla. En el momento. No a las seis de la mañana.'), speaker: 'rulo' },
      t(
        'And people write “where is my order?” all day. I search one order number at a time, in all the orders since we opened. It can’t take forty seconds!',
        'Y la gente escribe “¿dónde está mi pedido?” todo el día. Busco un número de pedido por vez, en todos los pedidos desde que abrimos. ¡No puede tardar cuarenta segundos!',
      ),
      {
        ...t(
          'I want my daily totals on the same dashboard. Three thousand dollars a month, everything included. Somebody left a cluster on again.',
          'Quiero mis totales diarios en el mismo dashboard. Tres mil dólares por mes, todo incluido. Alguien volvió a dejar un cluster prendido.',
        ),
        speaker: 'marta',
      },
      { ...t('It wasn’t me! …It was me.', '¡Yo no fui! …Fui yo.'), speaker: 'nico' },
    ],
    success: [
      t('Four thousand orders in three days, and I answered every “where is my order?” in one second. Super proud!', 'Cuatro mil pedidos en tres días, y contesté cada “¿dónde está mi pedido?” en un segundo. ¡Súper orgullosa!'),
      { ...t('I packed them all. My back knows the number.', 'Los preparé todos. Mi espalda sabe el número.'), speaker: 'rulo' },
      { ...t('Under budget. I checked it three times, because I didn’t believe it.', 'Por debajo del presupuesto. Lo revisé tres veces, porque no lo creía.'), speaker: 'marta' },
      { ...t('Ada, we sold the second tandem!', '¡Ada, vendimos el segundo tándem!'), speaker: 'nico' },
    ],
    failure: [t('There are two hundred people asking where their order is. I’m answering “super soon”.', 'Hay doscientas personas preguntando dónde está su pedido. Les contesto “súper pronto”.')],
  },
  unlocked: [],
  start: L20_START,
  budgetUSD: 3000,
  goals: [
    goal({
      id: 'live',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: LIVE_ORDERS,
      label: t('An order reaches the dashboard a few minutes after it is placed', 'Un pedido llega al dashboard pocos minutos después de la compra'),
      feedback: t(
        'The orders have to go from the shop straight to Event Hubs, and then through a pipeline, a Gold table and a SQL Warehouse to a dashboard. The pipeline has to run all day: in Continuous mode without a job, or started only by a job with a Continuous trigger. Classic Compute with a streaming workload also works, if a job like that keeps it running 24 hours a day. Its Write mode cannot be Overwrite, because each batch would erase the orders before it.',
        'Los pedidos tienen que ir de la tienda directo a Event Hubs, y después pasar por un pipeline, una tabla Gold y un SQL Warehouse hasta un dashboard. El pipeline tiene que correr todo el día: en modo Continuous sin un job, o arrancado solo por un job con trigger Continuous. También sirve Classic Compute con una carga de streaming, si un job así lo mantiene corriendo las 24 horas. Su Modo de escritura no puede ser Overwrite, porque cada tanda borraría los pedidos anteriores.',
      ),
      hints: hints(
        t('Remember level 18: the shop sends each order, and something has to receive it.', 'Acordate del nivel 18: la tienda manda cada pedido, y algo lo tiene que recibir.'),
        eventsHints[1],
        t(
          'Connect Online shop → Event Hubs → a new Declarative Pipelines → a new Delta Lake with Layer set to Gold → SQL Warehouse → AI/BI. On the new pipeline, set Pipeline mode to Continuous, and do not connect Daily job to it.',
          'Conectá Tienda online → Event Hubs → un Declarative Pipelines nuevo → un Delta Lake nuevo con Capa en Gold → SQL Warehouse → AI/BI. En el pipeline nuevo, poné Modo del pipeline en Continuous, y no lo conectes con Job diario.',
        ),
      ),
    }),
    goal({
      id: 'find-order',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: { kind: 'all', checks: [
        liveOnly(HUB, gold(FAST), WAREHOUSE, DASHBOARD),
        // Only the live tables: the daily totals are small.
        { kind: 'not', check: liveOnly(HUB, gold({ prop: 'dataLayout', in: ['none', 'partitioned'] }), WAREHOUSE) },
      ] },
      label: t('One order is found without reading all of them', 'Un pedido se encuentra sin leer todos los demás'),
      feedback: t(
        'The orders have to go from Event Hubs to a Gold table through steps that never stop, and from there to a dashboard through a SQL Warehouse. Every table with live orders that the SQL Warehouse reads needs a layout that helps to find one order.',
        'Los pedidos tienen que ir de Event Hubs a una tabla Gold por pasos que no paren nunca, y de ahí a un dashboard a través de un SQL Warehouse. Cada tabla con pedidos en vivo que lee el SQL Warehouse necesita una organización que ayude a encontrar un pedido.',
      ),
      hints: hints(
        t('Remember level 17: the search was slow because of how the table was stored.', 'Acordate del nivel 17: la búsqueda era lenta por cómo estaba guardada la tabla.'),
        t('Only the table with every order needs it. The daily totals are small.', 'Solo lo necesita la tabla que tiene todos los pedidos. Los totales diarios ocupan poco.'),
        t('On the Gold table with the live orders, set Data layout to Liquid clustering.', 'En la tabla Gold con los pedidos en vivo, poné Organización de los datos en Liquid clustering.'),
      ),
    }),
    goal({
      id: 'totals',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: { kind: 'all', checks: [
        LAYERS,
        { kind: 'idempotent' },
        { kind: 'each-linked', types: STEP_TYPES, where: { prop: 'mode', neq: 'continuous' }, from: ['lakeflow-jobs', 'adf'] },
        { kind: 'flow', steps: [layer('silver'), STEP, layer('gold'), WAREHOUSE, DASHBOARD] },
        SERVED,
        DAILY_RUNS,
        WORKING_DAYS,
      ] },
      label: t('Marta sees her daily totals on the dashboard', 'Marta ve sus totales diarios en el dashboard'),
      feedback: t(
        'The data has to go from the files through the three layers to a dashboard, through a SQL Warehouse that is active at least 20 days a month. The dashboard must not show unfinished data. Every step except the one that receives the live orders needs a job that starts it every day and stops when the work ends. No step can add the same rows twice.',
        'Los datos tienen que ir de los archivos, por las tres capas, hasta un dashboard, a través de un SQL Warehouse que esté activo al menos 20 días por mes. El dashboard no tiene que mostrar datos sin terminar. Todos los pasos, salvo el que recibe los pedidos en vivo, necesitan un job que los arranque todos los días y que pare cuando termina el trabajo. Ningún paso puede sumar dos veces las mismas filas.',
      ),
      hints: hints(
        t('Remember level 16: the totals are ready, but nobody can open them.', 'Acordate del nivel 16: los totales están listos, pero nadie los puede abrir.'),
        t('The same SQL Warehouse can read both Gold tables.', 'El mismo SQL Warehouse puede leer las dos tablas Gold.'),
        t('Connect Daily totals → SQL Warehouse → AI/BI, and Daily job → Load, Check and clean and Summarise. On Daily job, set Primary trigger to Schedule (cron). Set Write mode to Append on Load and to Merge on Summarise, and Days per month to 30 on both. On SQL Warehouse, keep Active days per month on 20 or more. On the new pipeline, set Pipeline mode to Continuous.', 'Conectá Totales diarios → SQL Warehouse → AI/BI, y Job diario → Cargar, Revisar y limpiar y Resumir. En Job diario, poné Trigger principal en Programación (cron). Poné Modo de escritura en Append en Cargar y en Merge en Resumir, y Días por mes en 30 en los dos. En SQL Warehouse, dejá Días activos por mes en 20 o más. En el pipeline nuevo, poné Modo del pipeline en Continuous.'),
      ),
    }),
    goal({
      id: 'budget',
      category: 'cost',
      weight: 1,
      mandatory: true,
      check: BUDGET,
      label: t('The platform costs US$3,000 a month or less', 'La plataforma cuesta US$3.000 por mes o menos'),
      feedback: t(
        'The estimated cost is over the budget. Something runs for more hours than it is used, or is larger than it needs to be.',
        'El costo estimado supera el presupuesto. Algo corre más horas de las necesarias, o es más grande de lo que hace falta.',
      ),
      hints: hints(
        budgetHint,
        t(
          'This level starts with Load on a cluster that never stops. The new pipeline has to run all day, so how much it uses matters most. Very little is enough for a few orders a minute.',
          'Este nivel empieza con Cargar en un cluster que no para nunca. El pipeline nuevo tiene que correr todo el día, así que lo que más importa es cuánto usa. Para unos pocos pedidos por minuto alcanza con muy poco.',
        ),
        t(
          'On Load, set Compute type to Jobs compute and Running hours per day to 1. On the new pipeline, set Estimated DBU per running hour to 2. On SQL Warehouse, set Cluster size to 2X-Small and Max clusters to 1.',
          'En Cargar, poné Tipo de cómputo en Jobs compute y Horas de ejecución por día en 1. En el pipeline nuevo, poné DBU estimadas por hora de ejecución en 2. En SQL Warehouse, poné Tamaño del cluster en 2X-Small y Clusters máximos en 1.',
        ),
      ),
    }),
    rawEvents,
    goal({
      id: 'nothing-idle',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: { kind: 'all', checks: [NO_ALL_PURPOSE, AUTO_STOP] },
      label: t('Nothing stays on without being used', 'Nada queda prendido sin que se use'),
      feedback: t(
        'A step runs on an all-purpose cluster, there is no SQL Warehouse, or the SQL Warehouse takes more than 15 idle minutes to stop, or never stops.',
        'Un paso corre en un cluster all-purpose, no hay un SQL Warehouse, o el SQL Warehouse tarda más de 15 minutos sin uso en apagarse, o no se apaga nunca.',
      ),
      hints: hints(
        t('Remember level 19: Nico left the clusters and the SQL Warehouse on.', 'Acordate del nivel 19: Nico dejó prendidos los clusters y el SQL Warehouse.'),
        t('Use jobs compute or serverless for the daily steps, and let the warehouse stop by itself.', 'Usá jobs compute o serverless para los pasos diarios, y dejá que el warehouse se apague solo.'),
        t('On every Classic Compute, set Compute type to Jobs compute. On SQL Warehouse, set Auto stop after to 10.', 'En cada Classic Compute, poné Tipo de cómputo en Jobs compute. En SQL Warehouse, poné Apagado automático después de en 10.'),
      ),
    }),
  ],
  simplicity: { ...SIMPLICITY, accepted: ['databricks-compute', 'adf'] },
  bonus: [
    oneRowEach,
    {
      id: 'upkeep',
      check: { kind: 'all', checks: [MAINTAINED, { kind: 'flow', loose: true, steps: [HUB, gold({ prop: 'dataLayout', eq: 'clustering' })] }] },
      label: t('Let the orders table keep itself in order (Liquid clustering and Predictive optimization).', 'Dejá que la tabla de pedidos se mantenga sola en orden (Liquid clustering y Predictive optimization).'),
    },
  ],
  reference: L20_REF,
  failedFixture: { design: L20_FIXTURE, failsGoal: 'find-order' },
};

export const CHAPTER_4: Level[] = [L16, L17, L18, L19, L20];
