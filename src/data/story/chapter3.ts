/**
 * Chapter 3 (Trainee): quality gates, quarantine, MERGE, incremental processing.
 * Written from LEVELS.md, which is the source of truth for the text and the checks; change both
 * together. Designs here are shared constants: copy one (structuredClone) before editing it.
 */
import type { PropertyValue } from '../../types';
import type { Goal, Level, NodeMatch, StoryCheck } from '../../types/story';
import { SFTP, SIMPLICITY, STEPS_SHORT, STEP_TYPES, build, goal, hints, t, type NodeSpec } from './authoring';
import {
  CLEAN_HISTORY, LAKE, LOAD_LINKS, NO_JOBS, ONE_JOB, RETRIES, SCHEDULED, STEP, TOTAL_LINKS, type Links,
  catalog, cleaned, job, lake, layer, load, raw, safe, summarise, totals, workspace,
} from './chapter2';

// ── Checks shared by several levels ──────────────────────────────────────────

const LOADER: NodeMatch = { types: ['auto-loader'] };
/** Data that no rule has checked yet: the sources, their files and the raw table. */
export const FILES: NodeMatch = { types: ['source-sftp', 'source-rest-api', 'adls'] };
const RESULTS: NodeMatch = { types: ['delta-lake'], where: { prop: 'layer', in: ['silver', 'gold'] } };
/** A pipeline whose rules do something about a bad row. Classic compute needs the edition that has rules. */
export const gate = (...actions: string[]): NodeMatch => ({
  types: ['lakeflow-pipelines'],
  where: {
    all: [
      { prop: 'expectations', eq: true },
      { prop: 'expectationAction', in: actions },
      { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] },
    ],
  },
});
/** Good rows go through the rules to the clean table, and no route to it or to the totals avoids them. */
const gated = (...actions: string[]): StoryCheck[] => [
  { kind: 'flow', loose: true, steps: [layer('bronze'), gate(...actions), layer('silver')] },
  { kind: 'no-path', from: FILES, to: RESULTS, except: gate(...actions) },
  { kind: 'no-path', from: layer('bronze'), to: RESULTS, except: gate(...actions) },
];
/** `fail` is not accepted: it stops the whole run until a person fixes it, and Marta asked not to be that person. */
const GATED: StoryCheck = { kind: 'all', checks: gated('drop', 'quarantine') };
const QUARANTINED: StoryCheck = {
  kind: 'all',
  checks: [
    ...gated('quarantine'),
    { kind: 'flow', steps: [gate('quarantine'), layer('quarantine')] },
    // A row that Marta approves may go back to the clean table, but not straight to the totals.
    { kind: 'no-path', from: layer('quarantine'), to: layer('gold'), except: layer('silver') },
  ],
};
const MERGED: StoryCheck = {
  kind: 'all',
  checks: [
    { kind: 'flow', loose: true, steps: [layer('bronze'), { ...STEP, where: { prop: 'writeMode', eq: 'merge' } }, layer('silver')] },
    { kind: 'not', check: { kind: 'flow', steps: [{ ...STEP, where: { prop: 'writeMode', in: ['append', 'overwrite'] } }, layer('silver')] } },
  ],
};
/** The three layers in one unbroken path. Other components may sit in between, such as Auto Loader or a working table. */
export const LAYERS: StoryCheck = { kind: 'flow', loose: true, steps: [LAKE, STEP, layer('bronze'), STEP, layer('silver'), STEP, layer('gold')] };
export const RUNS_ALONE: StoryCheck = { kind: 'all', checks: [LAYERS, SCHEDULED, { kind: 'idempotent' }] };
const NEW_FILES: StoryCheck = {
  kind: 'all',
  checks: [{ kind: 'flow', steps: [LAKE, LOADER, STEP, layer('bronze')] }, { kind: 'no-path', from: FILES, to: layer('bronze'), except: LOADER }],
};
/** A serverless pipeline refreshes its materialized views with only what changed, without the table's change data feed. */
const silverFeed = (on: boolean): NodeMatch => ({ types: ['delta-lake'], where: { all: [{ prop: 'layer', eq: 'silver' }, { prop: 'changeDataFeed', eq: on }] } });
const CHANGED_ROWS: StoryCheck = {
  kind: 'all',
  checks: [
    { kind: 'flow', steps: [layer('silver'), STEP, layer('gold')] },
    { kind: 'not', check: { kind: 'flow', steps: [silverFeed(false), [{ types: ['serverless-compute', 'databricks-compute'] }, { types: ['lakeflow-pipelines'], where: { prop: 'serverless', eq: false } }], layer('gold')] } },
  ],
};
/** A step that receives only new data must not replace its table with it. Pipelines have no overwrite. */
const OVERWRITES: NodeMatch = { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'writeMode', eq: 'overwrite' } };
const KEEPS_ROWS: StoryCheck = {
  kind: 'all',
  checks: [
    { kind: 'flow', steps: [LOADER, STEP, layer('bronze')] },
    { kind: 'flow', steps: [layer('silver'), STEP, layer('gold')] },
    { kind: 'not', check: { kind: 'flow', steps: [LOADER, OVERWRITES] } },
    { kind: 'not', check: { kind: 'flow', steps: [layer('silver'), OVERWRITES, layer('gold')] } },
  ],
};
/** New files come several times a day. Data Factory has no such trigger in the catalogue, so its runs per day stand for it. */
const ON_ARRIVAL: StoryCheck = {
  kind: 'any',
  checks: [
    { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'file-arrival' }, every: true },
    { kind: 'all', checks: [
      { kind: 'any', checks: [NO_JOBS, { kind: 'each-linked', types: ['lakeflow-jobs'], from: ['adf'] }] },
      { kind: 'setting', types: ['adf'], condition: { prop: 'runsPerDay', gte: 4 }, every: true },
    ] },
  ],
};
export const RIGHT_SIZE: StoryCheck = { kind: 'setting', types: STEP_TYPES, condition: { prop: 'dbuPerHour', lte: 4 }, every: true };

// ── Designs ──────────────────────────────────────────────────────────────────

export const withProps = (n: NodeSpec, props: Record<string, PropertyValue>): NodeSpec => ({ ...n, props: { ...n.props, ...props } });
export const swap = (nodes: NodeSpec[], ...changed: NodeSpec[]) => nodes.map((n) => changed.find((c) => c.id === n.id) ?? n);

// Same layout as Chapter 2; the pipeline takes the place of the Clean step.
const oldClean: NodeSpec = { id: 'clean', type: 'serverless-compute', x: 720, y: 280, label: 'Clean', props: { hoursPerDay: 1, writeMode: 'overwrite' } };
const check: NodeSpec = { id: 'check', type: 'lakeflow-pipelines', x: 720, y: 280, label: 'Check and clean', props: { hoursPerDay: 1, expectationAction: 'drop' } };
const checkQ = withProps(check, { expectationAction: 'quarantine' });
const checkMerge = withProps(checkQ, { writeMode: 'merge' });
const rejected: NodeSpec = { id: 'rejected', type: 'delta-lake', x: 960, y: 280, label: 'Rejected rows', props: { layer: 'quarantine' } };
const loader: NodeSpec = { id: 'loader', type: 'auto-loader', x: 0, y: 280, label: 'Auto Loader' };

const middle = (id: string): Links => [['raw', id], [id, 'cleaned'], ['workspace', id], ['catalog', 'cleaned']];
const jobs = (id: string): Links => [['job', 'load'], ['job', id], ['job', 'summarise']];
const REJECTED_LINKS: Links = [['check', 'rejected'], ['catalog', 'rejected']];
const AROUND = [lake, safe(load), raw, cleaned, safe(summarise), totals, workspace, catalog, job];

const L11_START = build('Minus three hundred thousand', [...AROUND, oldClean], [...LOAD_LINKS, ...middle('clean'), ...TOTAL_LINKS, ...jobs('clean')]);
const CHECKED = [...AROUND, check];
const CHECKED_LINKS: Links = [...LOAD_LINKS, ...middle('check'), ...TOTAL_LINKS, ...jobs('check')];
const L11_REF = build('Minus three hundred thousand', CHECKED, CHECKED_LINKS);
const L11_FIXTURE = build('Minus three hundred thousand', swap(CHECKED, withProps(check, { expectationAction: 'warn' })), CHECKED_LINKS);

const L12_START = build('The tandem', CHECKED, CHECKED_LINKS);
const QUARANTINE_LINKS: Links = [...CHECKED_LINKS, ...REJECTED_LINKS];
const WITH_QUARANTINE = [...AROUND, checkQ, rejected];
const L12_REF = build('The tandem', WITH_QUARANTINE, QUARANTINE_LINKS);
const L12_FIXTURE = build('The tandem', [...CHECKED, rejected], QUARANTINE_LINKS);

const L13_START = build('One order, three times', WITH_QUARANTINE, QUARANTINE_LINKS);
const MERGING = swap(WITH_QUARANTINE, checkMerge);
const L13_REF = build('One order, three times', MERGING, QUARANTINE_LINKS);

// Level 14: the run takes four hours in all, because every step starts from the first day.
const SLOW = swap(MERGING, withProps(safe(load), { hoursPerDay: 1.5 }), withProps(checkMerge, { hoursPerDay: 1 }), withProps(safe(summarise), { hoursPerDay: 1.5 }));
const L14_START = build('Ten in the morning', SLOW, QUARANTINE_LINKS);
const loadNew = withProps(load, { writeMode: 'append' });
const cleanedFeed = withProps(cleaned, { changeDataFeed: true });
export const INCREMENTAL = [...swap(MERGING, loadNew, cleanedFeed, withProps(summarise, { writeMode: 'merge' })), loader];
export const INCREMENTAL_LINKS: Links = [...QUARANTINE_LINKS.filter(([s, d]) => !(s === 'lake' && d === 'load')), ['lake', 'loader'], ['loader', 'load']];
const L14_REF = build('Ten in the morning', INCREMENTAL, INCREMENTAL_LINKS);
const L14_FIXTURE = build('Ten in the morning', swap(INCREMENTAL, cleaned), INCREMENTAL_LINKS);

const supplier: NodeSpec = { id: 'supplier', type: 'source-sftp', x: -300, y: 140, label: 'Supplier price list', props: SFTP };
const L15_START = build('The price list', [supplier, lake, workspace, catalog], []);
const L15_NODES = [supplier, ...swap(INCREMENTAL, { ...totals, label: 'Prices and margins' }, withProps(job, { trigger: 'file-arrival' }))];
const L15_LINKS: Links = [['supplier', 'lake'], ...INCREMENTAL_LINKS];
const L15_REF = build('The price list', L15_NODES, L15_LINKS);
const L15_FIXTURE = build('The price list', swap(L15_NODES, withProps(checkMerge, { expectationAction: 'drop' })), L15_LINKS);

// ── Goals shared by several levels ───────────────────────────────────────────

export const shortRuns = goal({
  id: 'short-runs',
  category: 'cost',
  weight: 1,
  mandatory: false,
  check: STEPS_SHORT,
  label: t('No step runs for more than an hour a day', 'Ningún paso corre más de una hora por día'),
  feedback: t(
    'There are no steps yet, at least one is set to run for more than an hour a day, or the job or a pipeline is in continuous mode and never stops. Both serverless compute and serverless pipelines bill while they run.',
    'Todavía no hay pasos, al menos uno está configurado para correr más de una hora por día, o el job o un pipeline está en modo continuo y no para nunca. Tanto el cómputo serverless como los pipelines serverless cobran mientras corren.',
  ),
  hints: hints(
    t('Look at how long each step is expected to run each day.', 'Mirá cuánto se espera que corra cada paso por día.'),
    t('Look at “Running hours per day” on every compute and every pipeline.', 'Mirá “Horas de ejecución por día” en cada cómputo y en cada pipeline.'),
    t('Set Running hours per day to 1 on every Serverless Compute and every Declarative Pipelines. If Pipeline mode or the job’s Primary trigger is Continuous, change it.', 'Poné Horas de ejecución por día en 1 en cada Serverless Compute y en cada Declarative Pipelines. Si Modo del pipeline o el Trigger principal del job está en Continuous, cambialo.'),
  ),
});

const runsAlone: Goal = {
  id: 'runs-alone',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: RUNS_ALONE,
  label: t('The job still runs the three layers, and running it twice leaves the same data', 'El job sigue corriendo las tres capas, y correrlo dos veces deja los mismos datos'),
  feedback: t(
    'The path from the files to the totals is broken, a step has nothing that starts it, or a step would add the same rows twice.',
    'Se cortó el camino de los archivos a los totales, un paso no tiene nada que lo arranque, o un paso sumaría dos veces las mismas filas.',
  ),
  hints: hints(
    t('Follow the arrows from the files to the totals. Then check that the job reaches every step.', 'Seguí las flechas desde los archivos hasta los totales. Después fijate que el job llegue a cada paso.'),
    t(
      'A step you add needs a table to read, a table to write and an arrow from the job.',
      'Un paso que agregás necesita una tabla para leer, una para escribir y una flecha desde el job.',
    ),
    t(
      'Connect Daily job → the new step, and check Shop files → Load → Raw data → the new step → Clean data → Summarise → Daily totals. Keep Write mode on Overwrite in Load and Summarise.',
      'Conectá Job diario → el paso nuevo, y revisá Archivos del negocio → Cargar → Datos crudos → el paso nuevo → Datos limpios → Resumir → Totales diarios. Dejá Modo de escritura en Overwrite en Cargar y Resumir.',
    ),
  ),
};

/** The same goal in the levels where no step is new. The last hint ends with the write modes that are safe there. */
const stillRuns = (en: string, es: string): Goal => ({
  ...runsAlone,
  hints: hints(
    runsAlone.hints[0],
    t('Every step needs data to read, a table to write and an arrow from the job.', 'Cada paso necesita datos para leer, una tabla para escribir y una flecha desde el job.'),
    t(
      `Check Load → Raw data → Check and clean → Clean data → Summarise → Daily totals, with an arrow from Daily job to each step. ${en}`,
      `Revisá Cargar → Datos crudos → Revisar y limpiar → Datos limpios → Resumir → Totales diarios, con una flecha desde Job diario hasta cada paso. ${es}`,
    ),
  ),
});
const stillRunsSafe = stillRuns('Keep Write mode on Overwrite or Merge in Load and Summarise.', 'Dejá Modo de escritura en Overwrite o Merge en Cargar y Resumir.');

const gateKept: Goal = {
  id: 'quarantine-kept',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: QUARANTINED,
  label: t('Bad rows still go to the rejected table', 'Las filas malas siguen yendo a la tabla de rechazadas'),
  feedback: t(
    'The raw data no longer goes through the rules to the clean table, bad rows are not sent to a table marked Quarantine, some data skips the rules, or the rejected rows go straight to the totals.',
    'Los datos crudos ya no pasan por las reglas para llegar a la tabla limpia, las filas malas no van a una tabla marcada como Quarantine, hay datos que se saltean las reglas, o las filas rechazadas van directo a los totales.',
  ),
  hints: hints(
    t('This level started with the rules already working.', 'Este nivel empezó con las reglas funcionando.'),
    t('Check and clean writes two tables: the clean one and the rejected one.', 'Revisar y limpiar escribe dos tablas: la limpia y la de rechazadas.'),
    t(
      'Connect Raw data → Check and clean → Clean data and Check and clean → Rejected rows, with “When a row breaks a rule” set to Quarantine.',
      'Conectá Datos crudos → Revisar y limpiar → Datos limpios y Revisar y limpiar → Filas rechazadas, con “Cuando una fila no cumple una regla” en Quarantine.',
    ),
  ),
};

// ── Levels ───────────────────────────────────────────────────────────────────

const L11: Level = {
  id: 'L11',
  chapter: 3,
  boss: false,
  npc: 'marta',
  title: t('Minus three hundred thousand', 'Menos trescientos mil'),
  concept: t('Quality rules: every row is checked before it reaches the totals', 'Reglas de calidad: cada fila se revisa antes de llegar a los totales'),
  dialogue: {
    intro: [
      t('Yesterday we sold a bicycle for minus 300,000 pesos. According to the totals.', 'Ayer vendimos una bicicleta a menos 300.000 pesos. Según los totales.'),
      t(
        'The till had a bad night. The row was loaded, cleaned and added up, and nothing stopped it.',
        'La caja tuvo una mala noche. La fila se cargó, se limpió y se sumó, y nada la frenó.',
      ),
      t(
        'A price is never below zero. A sale is never dated next year. I want those rules checked on every row, before the totals, every day. Not by me.',
        'Un precio nunca es menor que cero. Una venta nunca tiene fecha del año que viene. Quiero que esas reglas se revisen en cada fila, antes de los totales, todos los días. Y que no las revise yo.',
      ),
    ],
    success: [t('Two rows broke a rule last night. Neither reached the totals. I didn’t have to look for them.', 'Anoche dos filas no cumplieron una regla. Ninguna llegó a los totales. No tuve que buscarlas.')],
    failure: [t('There is still a negative bicycle in my totals.', 'Todavía hay una bicicleta negativa en mis totales.')],
  },
  unlocked: ['lakeflow-pipelines'],
  shownSettings: ['expectationAction'],
  start: L11_START,
  goals: [
    goal({
      id: 'gate',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: GATED,
      label: t('Bad rows are left out, and the good ones reach the clean table', 'Las filas malas quedan afuera, y las buenas llegan a la tabla limpia'),
      feedback: t(
        'Bad rows are not handled the way Marta needs: there is no pipeline between the raw and the clean table, its rules are off, only warn or stop the whole run, or some data reaches the clean table or the totals without going through it.',
        'Las filas malas no se tratan como Marta necesita: falta un pipeline entre la tabla cruda y la limpia, sus reglas están desactivadas, solo avisan o frenan toda la corrida, o hay datos que llegan a la tabla limpia o a los totales sin pasar por él.',
      ),
      hints: hints(
        t('Look in Processing for a component that checks data against rules.', 'Buscá en Procesamiento un componente que revise los datos contra reglas.'),
        t(
          'Lakeflow Declarative Pipelines can check every row against rules, called expectations. By default they only warn.',
          'Lakeflow Declarative Pipelines puede revisar cada fila contra reglas, llamadas expectations. Por defecto solo avisan.',
        ),
        t(
          'Remove Clean: the pipeline cleans and checks in one step. Add Lakeflow Declarative Pipelines, connect Raw data → the pipeline → Clean data, and set “When a row breaks a rule” to Drop the row.',
          'Sacá Limpiar: el pipeline limpia y revisa en un solo paso. Agregá Lakeflow Declarative Pipelines, conectá Datos crudos → el pipeline → Datos limpios, y poné “Cuando una fila no cumple una regla” en Drop: descartar la fila.',
        ),
      ),
    }),
    runsAlone,
    shortRuns,
  ],
  simplicity: { ...SIMPLICITY, accepted: ['adf'] },
  bonus: [
    {
      id: 'right-size',
      check: RIGHT_SIZE,
      label: t(
        'Size every step for two small shops (Estimated DBU per running hour: 4 at most).',
        'Ajustá cada paso a dos locales chicos (DBU estimadas por hora de ejecución: 4 como mucho).',
      ),
    },
  ],
  reference: L11_REF,
  failedFixture: { design: L11_FIXTURE, failsGoal: 'gate' },
};

const L12: Level = {
  id: 'L12',
  chapter: 3,
  boss: false,
  npc: 'nico',
  title: t('The tandem', 'El tándem'),
  concept: t('Quarantine: rejected rows are kept apart, not lost', 'Cuarentena: las filas rechazadas se apartan, no se pierden'),
  dialogue: {
    intro: [
      t('I sold a tandem! Two seats, three million pesos. I rang the bell and everything.', '¡Vendí un tándem! Dos asientos, tres millones de pesos. Hasta toqué la bocina.'),
      t(
        'And it’s not in the totals. Marta added a rule that says no bike costs more than two million, so the tandem got thrown out. My tandem!',
        'Y no está en los totales. Marta agregó una regla que dice que ninguna bici cuesta más de dos millones, así que el tándem quedó afuera. ¡Mi tándem!',
      ),
      {
        ...t(
          'The rule is reasonable. Losing the row is not. I want to see what was rejected and decide myself.',
          'La regla es razonable. Perder la fila, no. Quiero ver qué se rechazó y decidir yo.',
        ),
        speaker: 'marta',
      },
    ],
    success: [
      t('Marta found the tandem in the rejected rows and approved it. Then she asked if it comes in grey.', 'Marta encontró el tándem en las filas rechazadas y lo aprobó. Después preguntó si viene en gris.'),
      { ...t('It was a question.', 'Era una pregunta.'), speaker: 'marta' },
    ],
    failure: [t('The tandem still doesn’t show up anywhere Marta can see it.', 'El tándem todavía no aparece en ningún lugar donde Marta lo pueda ver.')],
  },
  unlocked: [],
  start: L12_START,
  goals: [
    goal({
      id: 'quarantine',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: QUARANTINED,
      label: t('Rejected rows go to a table of their own', 'Las filas rechazadas van a una tabla propia'),
      feedback: t(
        'Rejected rows need two things: rules that send them to quarantine, and a table marked Quarantine that the pipeline writes. That table must not feed the totals directly, and all the data has to go through the rules to reach the clean table.',
        'Las filas rechazadas necesitan dos cosas: reglas que las manden a cuarentena y una tabla marcada como Quarantine que escriba el pipeline. Esa tabla no puede alimentar los totales directamente, y todos los datos tienen que pasar por las reglas para llegar a la tabla limpia.',
      ),
      hints: hints(
        t('Look at what the pipeline does when a row breaks a rule.', 'Mirá qué hace el pipeline cuando una fila no cumple una regla.'),
        t('The pipeline can write two tables: one for good rows and one for rejected rows.', 'El pipeline puede escribir dos tablas: una para las filas buenas y otra para las rechazadas.'),
        t(
          'On Check and clean, set “When a row breaks a rule” to Quarantine. Add a Delta Lake, set its Layer to Quarantine and connect Check and clean → the new table.',
          'En Revisar y limpiar, poné “Cuando una fila no cumple una regla” en Quarantine. Agregá un Delta Lake, poné su Capa en Quarantine y conectá Revisar y limpiar → la tabla nueva.',
        ),
      ),
    }),
    stillRunsSafe,
    shortRuns,
  ],
  simplicity: { ...SIMPLICITY, accepted: ['adf'] },
  bonus: [
    {
      id: 'rejected-history',
      check: { kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'quarantine' }, { prop: 'timeTravelDays', gte: 30 }] } },
      label: t(
        'Keep 30 days of history on the rejected rows, so Marta can see what was there before each decision.',
        'Guardá 30 días de historial de las filas rechazadas, para que Marta pueda ver qué había antes de cada decisión.',
      ),
    },
  ],
  reference: L12_REF,
  failedFixture: { design: L12_FIXTURE, failsGoal: 'quarantine' },
};

const L13: Level = {
  id: 'L13',
  chapter: 3,
  boss: false,
  npc: 'vale',
  title: t('One order, three times', 'Un pedido, tres veces'),
  concept: t('Merge: update what exists, add what is new', 'Merge: actualizar lo que existe, agregar lo nuevo'),
  dialogue: {
    intro: [
      t('Hi! I’m Vale, I run the online shop for Nico. Super quick question.', '¡Hola! Soy Vale, le manejo la tienda online a Nico. Una preguntita súper rápida.'),
      t(
        'When an order changes, it shows up in our API again with the new status: paid, shipped, returned. Always the same order number. Super standard!',
        'Cuando un pedido cambia, vuelve a aparecer en nuestra API con el estado nuevo: pagado, enviado, devuelto. Siempre con el mismo número de pedido. ¡Súper estándar!',
      ),
      t(
        'But your clean table has order 5501 three times. It’s one helmet. And it was returned!',
        'Pero en la tabla limpia de ustedes el pedido 5501 está tres veces. Es un casco. ¡Y encima lo devolvieron!',
      ),
    ],
    success: [t('Order 5501, once, returned. Super clear! I’m telling everyone at the office.', 'Pedido 5501, una vez, devuelto. ¡Súper claro! Se lo voy a contar a toda la oficina.')],
    failure: [t('Hmm, I still see order 5501 three times. Maybe refresh?', 'Mmm, sigo viendo el pedido 5501 tres veces. ¿Y si actualizás la página?')],
  },
  unlocked: [],
  start: L13_START,
  goals: [
    goal({
      id: 'merge',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: MERGED,
      label: t('Each order appears once, with its latest status', 'Cada pedido aparece una vez, con su último estado'),
      feedback: t(
        'No step takes the raw data and updates the clean table with it, or another step adds rows to that table or overwrites it. If every change of an order is one more row, one helmet counts three times.',
        'Ningún paso toma los datos crudos y actualiza con ellos la tabla limpia, o hay otro paso que le agrega filas o la sobrescribe. Si cada cambio de un pedido es una fila más, un casco cuenta tres veces.',
      ),
      hints: hints(
        t('The raw table is right to keep all three versions. Look at the step after it.', 'Está bien que la tabla cruda guarde las tres versiones. Mirá el paso que sigue.'),
        t(
          'The “Write mode” setting can update rows that match a key, such as the order number. On a pipeline that is called AUTO CDC. It uses a date or a number in the data to know which version is the latest. You don’t have to set that here.',
          'La opción “Modo de escritura” puede actualizar las filas que coinciden en una clave, como el número de pedido. En un pipeline eso se llama AUTO CDC. Usa una fecha o un número de los datos para saber cuál es la última versión. Eso no hace falta configurarlo acá.',
        ),
        t('Select Check and clean and set Write mode to Merge (AUTO CDC).', 'Seleccioná Revisar y limpiar y poné Modo de escritura en Merge (AUTO CDC).'),
      ),
    }),
    gateKept,
    stillRunsSafe,
    shortRuns,
  ],
  simplicity: { ...SIMPLICITY, accepted: ['adf'] },
  bonus: [
    {
      id: 'clean-history',
      check: CLEAN_HISTORY,
      label: t(
        'Keep 30 days of history on the clean table, so you can look up the status an order had last week.',
        'Guardá 30 días de historial en la tabla limpia, para poder ver qué estado tenía un pedido la semana pasada.',
      ),
    },
  ],
  reference: L13_REF,
  failedFixture: { design: build('One order, three times', WITH_QUARANTINE, QUARANTINE_LINKS), failsGoal: 'merge' },
};

const newFilesGoal = (weight: number, h3: ReturnType<typeof t>): Goal => ({
  id: 'new-files',
  category: 'flow',
  weight,
  mandatory: true,
  check: NEW_FILES,
  label: t('Read only the files that are new', 'Leé solo los archivos nuevos'),
  feedback: t(
    'The raw table has to be loaded only from new files. Something has to remember which files were already read, every file has to go through it, and a step has to write the raw table from there.',
    'La tabla cruda se tiene que cargar solo con los archivos nuevos. Algo tiene que recordar qué archivos ya se leyeron, todos los archivos tienen que pasar por ahí, y un paso tiene que escribir la tabla cruda a partir de eso.',
  ),
  hints: hints(
    t('Look in Ingestion for something that keeps track of files.', 'Buscá en Ingesta algo que lleve un registro de los archivos ya leídos.'),
    t('Auto Loader remembers which files it has read, and hands over each one once. It goes between storage and the first step.', 'Auto Loader recuerda qué archivos ya leyó y entrega cada uno una sola vez. Va entre el almacenamiento y el primer paso.'),
    h3,
  ),
});
const changedRowsGoal = (weight: number, h3: ReturnType<typeof t>): Goal => ({
  id: 'changed-rows',
  category: 'flow',
  weight,
  mandatory: true,
  check: CHANGED_ROWS,
  label: t('Recalculate only what changed', 'Recalculá solo lo que cambió'),
  feedback: t(
    'No step reads the clean table to write the Gold table, or a step that does has no way to know which rows changed, so it recalculates the results from the first day on every run. A compute step needs the clean table to record its changes. A serverless pipeline can work without that record.',
    'Ningún paso lee la tabla limpia para escribir la tabla Gold, o hay un paso que la lee pero no tiene cómo saber qué filas cambiaron, y recalcula los resultados desde el primer día en cada corrida. Un paso de cómputo necesita que la tabla limpia registre sus cambios. Un pipeline serverless puede trabajar sin ese registro.',
  ),
  hints: hints(
    t('The last step reads the clean table. How could it know which rows are different today?', 'El último paso lee la tabla limpia. ¿Cómo podría saber qué filas son distintas hoy?'),
    t('Delta Lake can record which rows were inserted, updated or deleted. The setting is “Change data feed”.', 'Delta Lake puede registrar qué filas se insertaron, se actualizaron o se borraron. La opción es “Change data feed”.'),
    h3,
  ),
});
const keepsRows = (h3: ReturnType<typeof t>): Goal => ({
  id: 'keeps-rows',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: KEEPS_ROWS,
  label: t('New data does not erase what was already there', 'Los datos nuevos no borran lo que ya estaba'),
  feedback: t(
    'The step after Auto Loader or the step that writes the Gold table is missing, or one of them overwrites its table. When a step receives only new data, overwriting can erase the rows from earlier runs.',
    'Falta el paso que sigue a Auto Loader o el que escribe la tabla Gold, o uno de los dos sobrescribe su tabla. Cuando un paso recibe solo datos nuevos, sobrescribir puede borrar las filas de las corridas anteriores.',
  ),
  hints: hints(
    t('In level 9 Overwrite was safe because each run read everything again. Is that still the case?', 'En el nivel 9 Overwrite era seguro porque cada corrida volvía a leer todo. ¿Sigue siendo así?'),
    t(
      'Behind Auto Loader each file arrives once, so Append no longer duplicates rows. The Gold table keeps the results of earlier runs, so its step has to update them.',
      'Detrás de Auto Loader cada archivo llega una sola vez, así que Append ya no duplica filas. La tabla Gold guarda los resultados de las corridas anteriores, así que su paso tiene que actualizarlos.',
    ),
    h3,
  ),
});

const L14: Level = {
  id: 'L14',
  chapter: 3,
  boss: false,
  npc: 'rulo',
  title: t('Ten in the morning', 'Las diez de la mañana'),
  concept: t('Incremental processing: work only on what is new', 'Procesamiento incremental: trabajar solo con lo nuevo'),
  dialogue: {
    intro: [
      t('The job starts at six. It ends at ten. I open at eight.', 'El job arranca a las seis. Termina a las diez. Yo abro a las ocho.'),
      t(
        'It reads every file since the first day. Then it adds up every sale since the first day. Every day.',
        'Lee todos los archivos desde el primer día. Después suma todas las ventas desde el primer día. Todos los días.',
      ),
      t(
        'My cousin wrote a program that compares every row with yesterday’s. It takes longer than the job. I only want the work of one day.',
        'Mi primo hizo un programa que compara cada fila con las de ayer. Tarda más que el job. Yo quiero el trabajo de un día. Nada más.',
      ),
    ],
    success: [t('Ten past six. Finished. I had breakfast sitting down.', 'Seis y diez. Terminó. Desayuné sentado.')],
    failure: [t('It’s nine. It’s still reading March.', 'Son las nueve. Sigue leyendo marzo.')],
  },
  unlocked: ['auto-loader'],
  start: L14_START,
  goals: [
    newFilesGoal(2, t(
      'Delete the connection Shop files → Load. Add Auto Loader and connect Shop files → Auto Loader → Load.',
      'Borrá la conexión Archivos del negocio → Cargar. Agregá Auto Loader y conectá Archivos del negocio → Auto Loader → Cargar.',
    )),
    changedRowsGoal(2, t(
      'Select Clean data and turn on Change data feed.',
      'Seleccioná Datos limpios y activá Change data feed.',
    )),
    stillRuns('Append on Load is only safe behind Auto Loader. Summarise needs Merge.', 'Append en Cargar solo es seguro detrás de Auto Loader. Resumir necesita Merge.'),
    gateKept,
    keepsRows(t('Set Write mode to Append on Load and to Merge on Summarise.', 'Poné Modo de escritura en Append en Cargar y en Merge en Resumir.')),
    shortRuns,
  ],
  simplicity: { ...SIMPLICITY, accepted: ['adf'] },
  bonus: [
    {
      id: 'raw-history',
      check: { kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'bronze' }, { prop: 'timeTravelDays', gte: 30 }] } },
      label: t('Keep 30 days of history on the raw table, so you can go back if a file with errors is loaded.', 'Guardá 30 días de historial en la tabla cruda, para poder volver atrás si se carga un archivo con errores.'),
    },
  ],
  reference: L14_REF,
  failedFixture: { design: L14_FIXTURE, failsGoal: 'changed-rows' },
};

const L15: Level = {
  id: 'L15',
  chapter: 3,
  boss: true,
  npc: 'nico',
  title: t('The price list', 'La lista de precios'),
  concept: t('Everything from Chapter 3, together', 'Todo el capítulo 3, junto'),
  dialogue: {
    intro: [
      t(
        'New supplier, Ada! Great prices. They left the whole price list on a server, and several times a day they add a file with the prices that changed. Those prices never sit still.',
        '¡Proveedor nuevo, Ada! Precios buenísimos. Dejaron la lista completa en un servidor, y varias veces por día agregan un archivo con los precios que cambiaron. ¡Esos precios no se quedan quietos!',
      ),
      {
        ...t(
          'On Monday the list had a helmet at minus 4,500 pesos. I don’t want impossible prices in my margins. And I want to see every row that was rejected.',
          'El lunes la lista tenía un casco a menos 4.500 pesos. No quiero precios imposibles en mis márgenes. Y quiero ver cada fila que se rechazó.',
        ),
        speaker: 'marta',
      },
      {
        ...t(
          'The website reads those prices too! One product, one price, the latest one. If a helmet shows up with two prices, people screenshot it.',
          '¡La web también usa esos precios! Un producto, un precio, el último. Si un casco aparece con dos precios, la gente saca captura.',
        ),
        speaker: 'vale',
      },
      {
        ...t('Ninety thousand products on the list. Ten in each new file. I’m not waiting for ninety thousand. And I’m not pressing buttons.', 'Noventa mil productos en la lista. Diez en cada archivo nuevo. No voy a esperar a los noventa mil. Y no aprieto botones.'),
        speaker: 'rulo',
      },
    ],
    success: [
      t('We changed prices four times today and nobody noticed. That’s the best compliment!', 'Hoy cambiamos los precios cuatro veces y nadie se dio cuenta. ¡No hay mejor elogio!'),
      { ...t('Eleven rows rejected. I read all eleven. They deserved it.', 'Once filas rechazadas. Leí las once. Se lo merecían.'), speaker: 'marta' },
      { ...t('Super fast!', '¡Súper rápido!'), speaker: 'vale' },
      { ...t('Four minutes. Fine.', 'Cuatro minutos. Está bien.'), speaker: 'rulo' },
    ],
    failure: [t('Vale sent me a screenshot. A helmet with two prices. She added a sad face.', 'Vale me mandó una captura. Un casco con dos precios. Le puso una carita triste.')],
  },
  unlocked: [],
  start: L15_START,
  goals: [
    goal({
      id: 'land',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: { kind: 'each-reaches', from: ['source-sftp'], to: 'lake-storage' },
      label: t('The price list reaches storage', 'La lista de precios llega al almacenamiento'),
      feedback: t('The supplier’s files do not reach storage, so there is nothing to work with.', 'Los archivos del proveedor no llegan al almacenamiento, así que no hay nada con qué trabajar.'),
      hints: hints(
        t('Start where Chapter 1 started.', 'Empezá por donde empezó el capítulo 1.'),
        t('The supplier leaves files, so they can go straight into storage.', 'El proveedor deja archivos, así que pueden ir directo al almacenamiento.'),
        t('Connect Supplier price list → Shop files.', 'Conectá Lista de precios del proveedor → Archivos del negocio.'),
      ),
    }),
    newFilesGoal(2, t(
      'Add Auto Loader, a Serverless Compute and a Delta Lake with Layer set to Bronze. Connect Shop files → Auto Loader → Serverless Compute → the Bronze table.',
      'Agregá Auto Loader, un Serverless Compute y un Delta Lake con Capa en Bronze. Conectá Archivos del negocio → Auto Loader → Serverless Compute → la tabla Bronze.',
    )),
    goal({
      id: 'quarantine',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: QUARANTINED,
      label: t('Impossible prices are set apart, and Marta can see them', 'Los precios imposibles se apartan, y Marta los puede ver'),
      feedback: t(
        'A pipeline has to write the clean table, and its rules have to send bad rows to a table marked Quarantine. No data can reach the clean table or the margins without those rules, and the Quarantine table must not feed the margins directly.',
        'Un pipeline tiene que escribir la tabla limpia, y sus reglas tienen que mandar las filas malas a una tabla marcada como Quarantine. Ningún dato puede llegar a la tabla limpia ni a los márgenes sin pasar por esas reglas, y la tabla Quarantine no puede alimentar los márgenes directamente.',
      ),
      hints: hints(
        t('Remember levels 11 and 12: first a rule, then a place for what breaks it.', 'Acordate de los niveles 11 y 12: primero una regla, después un lugar para lo que no la cumple.'),
        t(
          'Use Lakeflow Declarative Pipelines with two Delta Lake tables after it: Silver for good rows and Quarantine for rejected ones.',
          'Usá Lakeflow Declarative Pipelines con dos tablas Delta Lake después: Silver para las filas buenas y Quarantine para las rechazadas.',
        ),
        t(
          'Connect the Bronze table → the pipeline → a Silver table, and the pipeline → a Quarantine table. Set “When a row breaks a rule” to Quarantine.',
          'Conectá la tabla Bronze → el pipeline → una tabla Silver, y el pipeline → una tabla Quarantine. Poné “Cuando una fila no cumple una regla” en Quarantine.',
        ),
      ),
    }),
    goal({
      id: 'merge',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: MERGED,
      label: t('Each product has one price, the latest', 'Cada producto tiene un solo precio, el último'),
      feedback: t(
        'No step takes the raw data and updates the clean table with it, or another step adds rows to that table or overwrites it. If each new price is one more row, a helmet ends up with several prices.',
        'Ningún paso toma los datos crudos y actualiza con ellos la tabla limpia, o hay otro paso que le agrega filas o la sobrescribe. Si cada precio nuevo es una fila más, un casco termina con varios precios.',
      ),
      hints: hints(
        t('Remember level 13: order 5501 was in the table three times.', 'Acordate del nivel 13: el pedido 5501 estaba tres veces en la tabla.'),
        t('The step that writes the clean table has to update the products that are already in it.', 'El paso que escribe la tabla limpia tiene que actualizar los productos que ya están en ella.'),
        t('On the pipeline, set Write mode to Merge (AUTO CDC).', 'En el pipeline, poné Modo de escritura en Merge (AUTO CDC).'),
      ),
    }),
    changedRowsGoal(2, t(
      'Add a Serverless Compute and a Delta Lake with Layer set to Gold. Connect the Silver table → Serverless Compute → the Gold table, and turn on Change data feed on the Silver table.',
      'Agregá un Serverless Compute y un Delta Lake con Capa en Gold. Conectá la tabla Silver → Serverless Compute → la tabla Gold, y activá Change data feed en la tabla Silver.',
    )),
    goal({
      id: 'runs-alone',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: { kind: 'all', checks: [RUNS_ALONE, { kind: 'each-reaches', from: ['source-sftp'], to: layer('gold') }] },
      label: t('Everything runs on its own, and running it twice leaves the same data', 'Todo corre solo, y correrlo dos veces deja los mismos datos'),
      feedback: t(
        'The price list and the layers do not form one path, a step has nothing that starts it, or a step would add the same rows twice.',
        'La lista de precios y las capas no forman un solo camino, un paso no tiene nada que lo arranque, o un paso sumaría dos veces las mismas filas.',
      ),
      hints: hints(
        t('Remember levels 8 and 9: who starts each step, and what happens when it runs again?', 'Acordate de los niveles 8 y 9: ¿quién arranca cada paso y qué pasa cuando vuelve a correr?'),
        t(
          'Lakeflow Jobs starts the steps, including the pipeline. On a Serverless Compute, Append is only safe right after Auto Loader.',
          'Lakeflow Jobs arranca los pasos, incluido el pipeline. En un Serverless Compute, Append solo es seguro justo después de Auto Loader.',
        ),
        t(
          'Add Lakeflow Jobs and connect it to every compute and to the pipeline. Set Write mode to Merge on the step that writes the Gold table. Supplier price list has to end up in Shop files.',
          'Agregá Lakeflow Jobs y conectalo con cada cómputo y con el pipeline. Poné Modo de escritura en Merge en el paso que escribe la tabla Gold. Lista de precios del proveedor tiene que terminar en Archivos del negocio.',
        ),
      ),
    }),
    keepsRows(t(
      'Set Write mode to Append on the step after Auto Loader, and to Merge on the step that writes the Gold table.',
      'Poné Modo de escritura en Append en el paso que sigue a Auto Loader, y en Merge en el paso que escribe la tabla Gold.',
    )),
    goal({
      id: 'one-job',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: { kind: 'all', checks: [ONE_JOB, RETRIES] },
      label: t('One job runs the steps in order and retries failures', 'Un solo job corre los pasos en orden y reintenta si algo falla'),
      feedback: t(
        'The steps are not all inside one job, or the job does not retry.',
        'Los pasos no están todos dentro de un solo job, o el job no reintenta.',
      ),
      hints: hints(
        t('Look at the settings of Lakeflow Jobs.', 'Mirá la configuración de Lakeflow Jobs.'),
        t('One job can hold every step, and the pipeline is one of them.', 'Un solo job puede tener todos los pasos, y el pipeline es uno de ellos.'),
        t('On Lakeflow Jobs, set Jobs to 1 and Retries per task to 1 or more.', 'En Lakeflow Jobs, poné Jobs en 1 y Reintentos por tarea en 1 o más.'),
      ),
    }),
    goal({
      id: 'on-arrival',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: ON_ARRIVAL,
      label: t('New prices are loaded when their file arrives', 'Los precios nuevos se cargan cuando llega su archivo'),
      feedback: t(
        'The steps do not start when a new file arrives. The supplier adds files several times a day. If the steps start only once a day, the website shows old prices until the next morning.',
        'Los pasos no arrancan cuando llega un archivo nuevo. El proveedor agrega archivos varias veces por día. Si los pasos arrancan una sola vez por día, la web muestra precios viejos hasta la mañana siguiente.',
      ),
      hints: hints(
        t('Vale wants the latest price. When does the job find out that there is one?', 'Vale quiere el último precio. ¿Cuándo se entera el job de que hay uno nuevo?'),
        t('A job can start at a fixed hour, or when something happens. The setting is “Primary trigger”.', 'Un job puede arrancar a una hora fija, o cuando pasa algo. La opción es “Trigger principal”.'),
        t(
          'On Lakeflow Jobs, set Primary trigger to File arrival. If Data Factory starts the job or the steps, set its Runs per pipeline per day to 4 or more instead.',
          'En Lakeflow Jobs, poné Trigger principal en Llegada de archivos. Si Data Factory arranca el job o los pasos, poné en cambio sus Corridas por pipeline por día en 4 o más.',
        ),
      ),
    }),
    shortRuns,
  ],
  simplicity: { ...SIMPLICITY, accepted: ['adf'] },
  bonus: [
    {
      id: 'clean-history',
      check: CLEAN_HISTORY,
      label: t('Keep 30 days of history on the clean table, so Marta can see last week’s prices.', 'Guardá 30 días de historial en la tabla limpia, para que Marta pueda ver los precios de la semana pasada.'),
    },
  ],
  reference: L15_REF,
  failedFixture: { design: L15_FIXTURE, failsGoal: 'quarantine' },
};

export const CHAPTER_3: Level[] = [L11, L12, L13, L14, L15];
