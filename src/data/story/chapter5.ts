/**
 * Chapter 5 (Engineer): Git, pull requests, automated tests, deployment and bundles.
 * Written from LEVELS.md, which is the source of truth for the text and the checks; change both
 * together. Designs here are shared constants: copy one (structuredClone) before editing it.
 */
import type { Goal, Level, NodeMatch, StoryCheck } from '../../types/story';
import { SFTP, SIMPLICITY, STEP_TYPES, build, goal, hints, t, type NodeSpec } from './authoring';
import { LAKE, NO_JOBS, SCHEDULED, STEP, layer, type Links } from './chapter2';
import { FILES, gate, swap, withProps } from './chapter3';
import { labelEs } from './labels';

// ── Checks shared by several levels ──────────────────────────────────────────

const RUNNERS = [...STEP_TYPES, 'lakeflow-jobs'];
const REPO: NodeMatch = { types: ['devops-repos'] };
/** Some component on the canvas looks like this. */
export const exists = (m: NodeMatch): StoryCheck => ({ kind: 'flow', steps: [m] });
export const any = (...checks: StoryCheck[]): StoryCheck => ({ kind: 'any', checks });
export const all = (...checks: StoryCheck[]): StoryCheck => ({ kind: 'all', checks });
/** Code from `from` gets to what runs: a job or a step, or the workspace that hosts one. A workspace with nothing in it does not count. */
const intoWorkspace = (from: NodeMatch): StoryCheck => exists({ types: RUNNERS, linkedFrom: { types: ['databricks-workspace'], linkedFrom: from } });
const codeRuns = (from: NodeMatch): StoryCheck => any(exists({ types: RUNNERS, linkedFrom: from }), intoWorkspace(from));

const FIRST_CI: NodeMatch = { types: ['devops-pipelines'], linkedFrom: REPO };
/** The deployment may be a second DevOps Pipelines, fed by the one that runs the tests. */
export const viaCi = (check: (ci: NodeMatch) => StoryCheck): StoryCheck => any(check(FIRST_CI), check({ types: ['devops-pipelines'], linkedFrom: FIRST_CI }));

const IN_GIT = codeRuns(REPO);
const REVIEWED: StoryCheck = { kind: 'setting', types: ['devops-repos'], condition: { prop: 'branchPolicies', eq: true }, every: true };
/** Tests run on the code of the repository. Another DevOps Pipelines, one that only deploys, may leave them off. */
const TESTED = all(
  exists({ types: ['devops-pipelines'], where: { prop: 'automatedTests', eq: true }, linkedFrom: REPO }),
  { kind: 'each-linked', types: ['devops-repos'], to: ['devops-pipelines'] },
);
/** Nothing is deployed by a DevOps Pipelines that neither runs the tests nor comes after the one that does. */
const DEPLOYS_TESTED: StoryCheck = {
  kind: 'not',
  check: exists({
    types: ['databricks-workspace', 'asset-bundles', ...RUNNERS],
    linkedFrom: {
      types: ['devops-pipelines'],
      where: { prop: 'automatedTests', eq: false },
      notLinkedFrom: { types: ['devops-pipelines'], where: { prop: 'automatedTests', eq: true }, linkedFrom: REPO },
    },
  }),
};
const REVIEWED_AND_TESTED = all(REVIEWED, TESTED, DEPLOYS_TESTED);
/** The pipeline puts the code in place, alone or through a bundle. */
const DEPLOYED = viaCi((ci) => any(codeRuns(ci), codeRuns({ types: ['asset-bundles'], linkedFrom: ci })));
/** Every DevOps Pipelines that puts something in place waits for a person. One that only runs tests does not have to. */
const APPROVED = all(
  { kind: 'setting', types: ['devops-pipelines'], condition: { prop: 'approvalGates', eq: true } },
  {
    kind: 'not',
    check: exists({
      types: ['databricks-workspace', 'asset-bundles', ...RUNNERS],
      linkedFrom: { types: ['devops-pipelines'], where: { prop: 'approvalGates', eq: false } },
    }),
  },
);
/** One bundle into the workspace, or an arrow to each job and pipeline it defines. */
export const BUNDLED = viaCi((ci) => {
  const bundled: NodeMatch = { types: ['asset-bundles'], linkedFrom: ci };
  const defined = ['lakeflow-jobs', 'lakeflow-pipelines'];
  return any(
    intoWorkspace(bundled),
    all(exists({ types: defined, linkedFrom: bundled }), { kind: 'not', check: exists({ types: defined, notLinkedFrom: bundled }) }),
  );
});
const ROBOT_RUNS: StoryCheck = {
  kind: 'all',
  checks: [
    any(NO_JOBS, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'runAsServicePrincipal', eq: true }, every: true }),
    { kind: 'setting', types: ['asset-bundles'], condition: { prop: 'runAsServicePrincipal', eq: true }, every: true },
  ],
};
const FREE_REPO: StoryCheck = { kind: 'setting', types: ['devops-repos'], condition: { prop: 'users', lte: 5 }, every: true };
const FREE_CODE: StoryCheck = {
  kind: 'all',
  checks: [
    FREE_REPO,
    { kind: 'setting', types: ['devops-pipelines'], condition: { all: [{ prop: 'hostedParallelJobs', lte: 1 }, { prop: 'selfHostedParallelJobs', lte: 1 }] }, every: true },
  ],
};
/** The whole daily work is one pipeline box in this chapter. */
export const DAILY_WORK: StoryCheck = {
  kind: 'all',
  checks: [{ kind: 'flow', loose: true, steps: [LAKE, STEP, layer('gold')] }, SCHEDULED, { kind: 'idempotent' }],
};
const RULES_ON = all(
  { kind: 'flow', steps: [gate('quarantine'), layer('quarantine')] },
  { kind: 'no-path', from: FILES, to: layer('gold'), except: gate('quarantine') },
  // Rejected rows may go through the rules again, but not straight to the totals.
  { kind: 'no-path', from: layer('quarantine'), to: layer('gold'), except: gate('quarantine') },
);

// ── Designs ──────────────────────────────────────────────────────────────────

// The data runs along the bottom; the code comes in from the top. Column 0 stays empty up there: the legend covers it.
export const lake: NodeSpec = { id: 'lake', type: 'adls', x: 0, y: 420, label: 'Shop files', props: { capacityTB: 0.1, transactionsMillions: 1 } };
export const daily: NodeSpec = { id: 'daily', type: 'lakeflow-pipelines', x: 300, y: 420, label: 'Daily pipeline', props: { hoursPerDay: 1, expectationAction: 'quarantine', writeMode: 'merge' } };
export const totals: NodeSpec = { id: 'totals', type: 'delta-lake', x: 600, y: 420, label: 'Daily totals', props: { layer: 'gold' } };
export const rejected: NodeSpec = { id: 'rejected', type: 'delta-lake', x: 600, y: 560, label: 'Rejected rows', props: { layer: 'quarantine' } };
export const job: NodeSpec = { id: 'job', type: 'lakeflow-jobs', x: 300, y: 560, label: 'Daily job', props: { jobs: 1, runAsServicePrincipal: false, notifications: false } };
export const workspace: NodeSpec = { id: 'workspace', type: 'databricks-workspace', x: 300, y: 210 };
export const catalog: NodeSpec = { id: 'catalog', type: 'unity-catalog', x: 600, y: 210 };
const DAILY = [lake, daily, totals, rejected, job, workspace, catalog];
const DAILY_LINKS: Links = [['lake', 'daily'], ['daily', 'totals'], ['daily', 'rejected'], ['job', 'daily'], ['workspace', 'daily'], ['catalog', 'totals'], ['catalog', 'rejected']];

export const repo: NodeSpec = { id: 'repo', type: 'devops-repos', x: 300, y: 0, label: 'Shop code', props: { users: 5 } };
export const ci: NodeSpec = { id: 'ci', type: 'devops-pipelines', x: 600, y: 0, label: 'Test and deploy' };
export const bundle: NodeSpec = { id: 'bundle', type: 'asset-bundles', x: 900, y: 0, label: 'Shop bundle' };

const L21_START = build('Two in the morning', DAILY, DAILY_LINKS);
const IN_REPO: Links = [...DAILY_LINKS, ['repo', 'workspace']];
const L21_REF = build('Two in the morning', [...DAILY, repo], IN_REPO);
const L21_FIXTURE = build('Two in the morning', [...DAILY, repo], DAILY_LINKS);

const openRepo = withProps(repo, { branchPolicies: false });
const L22_START = build('Forty-one million in bells', [...DAILY, openRepo], IN_REPO);
const CHECKED_LINKS: Links = [...IN_REPO, ['repo', 'ci']];
const L22_REF = build('Forty-one million in bells', [...DAILY, repo, ci], CHECKED_LINKS);
const L22_FIXTURE = build('Forty-one million in bells', [...DAILY, repo, withProps(ci, { automatedTests: false })], CHECKED_LINKS);

const testsOnly: NodeSpec = withProps({ ...ci, label: 'Tests' }, { approvalGates: false });
// From here on the workspace runs a copy of the code, so the repository has no arrow to it.
const COPY_LINKS: Links = [...DAILY_LINKS, ['repo', 'ci']];
const L23_START = build('Three files out of four', [...DAILY, repo, testsOnly], COPY_LINKS);
const DEPLOYED_LINKS: Links = [...COPY_LINKS, ['ci', 'workspace']];
const L23_REF = build('Three files out of four', [...DAILY, repo, ci], DEPLOYED_LINKS);
const L23_FIXTURE = build('Three files out of four', [...DAILY, repo, ci], COPY_LINKS);

const L24_START = build('The cousin’s job', [...DAILY, repo, ci], DEPLOYED_LINKS);
export const BUNDLE_LINKS: Links = [...DEPLOYED_LINKS.filter(([s, d]) => !(s === 'ci' && d === 'workspace')), ['ci', 'bundle'], ['bundle', 'workspace']];
export const ROBOT = swap(DAILY, withProps(job, { runAsServicePrincipal: true }));
const L24_REF = build('The cousin’s job', [...ROBOT, repo, ci, bundle], BUNDLE_LINKS);
const L24_FIXTURE = build('The cousin’s job', [...ROBOT, repo, ci, bundle], BUNDLE_LINKS.filter(([s, d]) => !(s === 'ci' && d === 'bundle')));

// Level 25: a new shop to connect, rules someone loosened, and no code side at all.
const tills: NodeSpec[] = [
  { id: 'till-palermo', type: 'source-sftp', x: -300, y: 280, label: 'Till export · Palermo', props: SFTP },
  { id: 'till-belgrano', type: 'source-sftp', x: -300, y: 420, label: 'Till export · Belgrano', props: SFTP },
  { id: 'till-cordoba', type: 'source-sftp', x: -300, y: 560, label: 'Till export · Córdoba', props: SFTP },
];
const TILL_LINKS: Links = [['till-palermo', 'lake'], ['till-belgrano', 'lake']];
const L25_START = build('Tomi’s first day', [...tills, ...swap(DAILY, withProps(daily, { expectationAction: 'warn' }))], [...TILL_LINKS, ...DAILY_LINKS]);
const L25_NODES = [...tills, ...ROBOT, repo, ci, bundle];
const L25_LINKS: Links = [...TILL_LINKS, ['till-cordoba', 'lake'], ...BUNDLE_LINKS];
const L25_REF = build('Tomi’s first day', L25_NODES, L25_LINKS);
const L25_FIXTURE = build('Tomi’s first day', swap(L25_NODES, withProps(ci, { approvalGates: false })), L25_LINKS);

// ── Goals shared by several levels ───────────────────────────────────────────

const stillRuns: Goal = goal({
  id: 'still-runs',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: DAILY_WORK,
  label: t('The daily totals are still built every day', 'Los totales diarios se siguen armando todos los días'),
  feedback: t(
    'The data has to go from Shop files through Daily pipeline to Daily totals, the Gold table, and every step needs a job that starts it. No step may add the same rows twice.',
    'Los datos tienen que ir de Archivos del negocio a Totales diarios, la tabla Gold, pasando por Pipeline diario, y cada paso necesita un job que lo arranque. Ningún paso puede sumar dos veces las mismas filas.',
  ),
  hints: hints(
    t('This level started with the daily work already running.', 'Este nivel empezó con el trabajo diario funcionando.'),
    t('The code components do not replace the data path. They sit beside it.', 'Los componentes de código no reemplazan el camino de los datos. Van al lado.'),
    t('Connect Shop files → Daily pipeline → Daily totals, and Daily job → Daily pipeline.', 'Conectá Archivos del negocio → Pipeline diario → Totales diarios, y Job diario → Pipeline diario.'),
  ),
});

const freeCode = (check: StoryCheck, feedback: Goal['feedback'], h2: Goal['hints'][1], h3: Goal['hints'][2]): Goal => goal({
  id: 'free-plan',
  category: 'cost',
  weight: 1,
  mandatory: false,
  check,
  label: t('The code tools stay in the free plan', 'Las herramientas de código quedan dentro del plan gratis'),
  feedback,
  hints: hints(
    t('Compare the settings of the code tools with what the free plan includes.', 'Compará la configuración de las herramientas de código con lo que incluye el plan gratis.'),
    h2,
    h3,
  ),
});
const freeRepo = freeCode(
  FREE_REPO,
  t('The design needs a repository with five Basic users or fewer. Every user after the fifth is paid.', 'El diseño necesita un repositorio con cinco usuarios Basic o menos. Cada usuario después del quinto se paga.'),
  t('Azure DevOps includes five Basic users for free.', 'Azure DevOps incluye gratis cinco usuarios Basic.'),
  t('On DevOps Repos, set Basic users to 5.', 'En DevOps Repos, poné Usuarios Basic en 5.'),
);
const freeBoth = freeCode(
  FREE_CODE,
  t(
    'The design needs DevOps Repos with five Basic users or fewer, and DevOps Pipelines with no more than one parallel job of each kind. Anything above that is paid.',
    'El diseño necesita DevOps Repos con cinco usuarios Basic o menos, y DevOps Pipelines con un parallel job de cada tipo como máximo. Todo lo que pasa de ahí se paga.',
  ),
  t(
    'Azure DevOps includes five Basic users and one parallel job of each kind for free. One parallel job runs one set of tasks at a time.',
    'Azure DevOps incluye gratis cinco usuarios Basic y un parallel job de cada tipo. Un parallel job corre un grupo de tareas por vez.',
  ),
  t(
    'On the repository, set Basic users to 5. On DevOps Pipelines, keep Microsoft-hosted parallel jobs on 1 and Self-hosted parallel jobs on 0.',
    'En el repositorio, poné Usuarios Basic en 5. En DevOps Pipelines, dejá Parallel jobs alojados por Microsoft en 1 y Parallel jobs self-hosted en 0.',
  ),
);

const checkedChanges = (h1: Goal['hints'][0], h3: Goal['hints'][2]): Goal => goal({
  id: 'checked-changes',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: REVIEWED_AND_TESTED,
  label: t('Every change is reviewed and tested first', 'Cada cambio se revisa y se prueba antes'),
  feedback: t(
    'The repository has to require a review through branch policies, and DevOps Pipelines has to run automated tests on the code of that repository. If another DevOps Pipelines deploys, it has to run the tests too, or come after the one that runs them.',
    'El repositorio tiene que exigir una revisión con branch policies, y DevOps Pipelines tiene que correr pruebas automáticas sobre el código de ese repositorio. Si despliega otro DevOps Pipelines, también tiene que correr las pruebas, o ir después del que las corre.',
  ),
  hints: hints(
    h1,
    t('The review is a setting of the repository. The tests are a setting of DevOps Pipelines, which needs an arrow from the repository.', 'La revisión es una opción del repositorio. Las pruebas son una opción de DevOps Pipelines, que necesita una flecha desde el repositorio.'),
    h3,
  ),
});

/** The checks were already there: the last hint uses the names on the canvas. */
const keptChecks = (ciName: string): Goal => checkedChanges(
  t('This level started with the review and the tests working.', 'Este nivel empezó con la revisión y las pruebas funcionando.'),
  t(
    `Connect Shop code → ${ciName}. Turn on Branch policies (PR review required) on Shop code and Automated tests in CI on ${ciName}. If another DevOps Pipelines deploys, turn on Automated tests in CI there too.`,
    `Conectá Código del negocio → ${labelEs(ciName)}. Activá Branch policies (revisión de PR obligatoria) en Código del negocio y Pruebas automáticas en CI en ${labelEs(ciName)}. Si despliega otro DevOps Pipelines, activá Pruebas automáticas en CI ahí también.`,
  ),
);

const robotRuns: Goal = goal({
  id: 'no-person',
  category: 'practice',
  weight: 1,
  mandatory: false,
  check: ROBOT_RUNS,
  label: t('The job does not depend on anyone’s account', 'El job no depende de la cuenta de ninguna persona'),
  feedback: t(
    'Both the job and the bundle have to use a service principal, an account that does not belong to a person. The bundle’s setting covers the pipeline too. A job that runs as a person can fail when that person’s account is closed.',
    'Tanto el job como el bundle tienen que usar un service principal, una cuenta que no es de ninguna persona. La opción del bundle también vale para el pipeline. Un job que corre a nombre de una persona puede fallar cuando se cierra la cuenta de esa persona.',
  ),
  hints: hints(
    t('Look at whose name the daily job runs under.', 'Mirá a nombre de quién corre el job diario.'),
    t('A service principal is an account for a program, not for a person. It does not go on holiday or leave.', 'Un service principal es una cuenta para un programa, no para una persona. No se toma vacaciones ni renuncia.'),
    t(
      'Turn on Run as service principal on Daily job, and Production run-as service principal on Automation Bundles.',
      'Activá Ejecutar como service principal en Job diario, y Service principal para ejecutar en producción en Automation Bundles.',
    ),
  ),
});

export const alerts = {
  id: 'alerts',
  check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'notifications', eq: true }, every: true } as StoryCheck,
  label: t('Send a message when the daily job fails (Failure notifications).', 'Mandá un aviso cuando falle el job diario (Avisos de fallas).'),
};
export const dataHistory = {
  id: 'data-history',
  check: { kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'timeTravelDays', gte: 30 }] } } as StoryCheck,
  label: t(
    'Git can undo a change in the code, but not in the data. Keep 30 days of history on Daily totals.',
    'Git puede deshacer un cambio en el código, pero no en los datos. Guardá 30 días de historial en Totales diarios.',
  ),
};

// ── Levels ───────────────────────────────────────────────────────────────────

const L21: Level = {
  id: 'L21',
  chapter: 5,
  boss: false,
  npc: 'nico',
  title: t('Two in the morning', 'Las dos de la mañana'),
  concept: t('Git: every version of the code is kept', 'Git: se guarda cada versión del código'),
  dialogue: {
    intro: [
      t(
        'Last night at two I had an idea for the totals. So I opened the pipeline and improved it. A little.',
        'Anoche a las dos se me ocurrió una idea para los totales. Así que abrí el pipeline y lo mejoré. Un poquito.',
      ),
      t(
        'Now the totals are wrong and I don’t remember what I changed. I tried to put it back, and now it’s wrong in a different way!',
        'Ahora los totales están mal y no me acuerdo de qué cambié. Traté de dejarlo como estaba, ¡y ahora está mal de otra manera!',
      ),
      {
        ...t(
          'I want to know what changed, when, and who did it. Although I have a theory about who.',
          'Quiero saber qué cambió, cuándo y quién fue. Aunque sobre quién fue tengo una teoría.',
        ),
        speaker: 'marta',
      },
      {
        ...t(
          'To leave room for the code, I drew all the daily steps as one pipeline. It does the same work as before.',
          'Para dejarle lugar al código, dibujé todos los pasos diarios como un solo pipeline. Hace el mismo trabajo que antes.',
        ),
        speaker: 'ada',
      },
    ],
    success: [
      t('I did it again last night! And it’s all there: two seventeen in the morning, one line, my name. I put it back with one click!', '¡Anoche lo hice de nuevo! Y está todo: dos y diecisiete de la mañana, una línea, mi nombre. ¡Lo volví atrás con un clic!'),
      { ...t('The theory was correct.', 'La teoría era correcta.'), speaker: 'marta' },
    ],
    failure: [t('I found a file called “pipeline_good_THIS_ONE”. There are three of them.', 'Encontré un archivo que se llama “pipeline_bueno_ESTE”. Hay tres.')],
  },
  unlocked: ['devops-repos'],
  start: L21_START,
  goals: [
    goal({
      id: 'in-git',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: IN_GIT,
      label: t('The code that runs comes from a repository', 'El código que corre sale de un repositorio'),
      feedback: t(
        'The code needs a repository that keeps every version, and an arrow from that repository to the workspace that runs Daily pipeline.',
        'El código necesita un repositorio que guarde cada versión, y una flecha desde ese repositorio hasta el workspace que corre Pipeline diario.',
      ),
      hints: hints(
        t('Look in DevOps for a place to keep code.', 'Buscá en DevOps un lugar para guardar código.'),
        t(
          'A Git repository keeps every version of the code, with its date and its author. Databricks can read the code from there.',
          'Un repositorio de Git guarda cada versión del código, con su fecha y su autor. Databricks puede leer el código desde ahí.',
        ),
        t('Add DevOps Repos and connect DevOps Repos → Databricks Workspace.', 'Agregá DevOps Repos y conectá DevOps Repos → Databricks Workspace.'),
      ),
    }),
    stillRuns,
    freeRepo,
  ],
  simplicity: SIMPLICITY,
  bonus: [dataHistory],
  reference: L21_REF,
  failedFixture: { design: L21_FIXTURE, failsGoal: 'in-git' },
};

const L22: Level = {
  id: 'L22',
  chapter: 5,
  boss: false,
  npc: 'marta',
  title: t('Forty-one million in bells', 'Cuarenta y un millones en timbres'),
  concept: t('Pull requests: a change is reviewed and tested before it reaches the main version', 'Pull requests: un cambio se revisa y se prueba antes de llegar a la versión principal'),
  dialogue: {
    intro: [
      t('Yesterday we sold forty-one million pesos in bells. We sold nine bells.', 'Ayer vendimos cuarenta y un millones de pesos en timbres. Vendimos nueve timbres.'),
      {
        ...t(
          'It was one line! I moved a decimal point! It looked super fine on my screen, so I saved it straight to the main version.',
          '¡Fue una línea! ¡Corrí una coma! En mi pantalla se veía súper bien, así que la guardé directo en la versión principal.',
        ),
        speaker: 'vale',
      },
      t(
        'Nobody saw that line before it reached my totals. I want a second person to read every change. And I want something to check that nine bells do not cost forty-one million.',
        'Nadie vio esa línea antes de que llegara a mis totales. Quiero que otra persona lea cada cambio. Y quiero que algo revise que nueve timbres no cuesten cuarenta y un millones.',
      ),
    ],
    success: [
      t('Vale moved another decimal point. The test stopped it in two minutes. I didn’t find out until today.', 'Vale corrió otra coma. La prueba la frenó en dos minutos. Yo me enteré recién hoy.'),
      { ...t('And Rulo reviewed my change! He wrote “ok”. Super detailed!', '¡Y Rulo revisó mi cambio! Escribió “ok”. ¡Súper detallado!'), speaker: 'vale' },
    ],
    failure: [t('Today the bells are free. I would like to know since when.', 'Hoy los timbres son gratis. Me gustaría saber desde cuándo.')],
  },
  unlocked: ['devops-pipelines'],
  start: L22_START,
  goals: [
    goal({
      id: 'review',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: all(any(IN_GIT, DEPLOYED), REVIEWED),
      label: t('Another person approves each change', 'Otra persona aprueba cada cambio'),
      feedback: t(
        'The repository has to require a review before a change reaches the main version. Its code has to reach the workspace that runs Daily pipeline, directly or through DevOps Pipelines.',
        'El repositorio tiene que exigir una revisión antes de que un cambio llegue a la versión principal. Su código tiene que llegar al workspace que corre Pipeline diario, directamente o a través de DevOps Pipelines.',
      ),
      hints: hints(
        t('Look at the settings of the repository.', 'Mirá la configuración del repositorio.'),
        t(
          'In a pull request, someone proposes a change and another person reviews it. Branch policies make that mandatory.',
          'En un pull request, alguien propone un cambio y otra persona lo revisa. Las branch policies hacen que eso sea obligatorio.',
        ),
        t(
          'On Shop code, turn on Branch policies (PR review required). Keep Shop code → Databricks Workspace → Daily pipeline.',
          'En Código del negocio, activá Branch policies (revisión de PR obligatoria). Dejá Código del negocio → Databricks Workspace → Pipeline diario.',
        ),
      ),
    }),
    goal({
      id: 'tests',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: TESTED,
      label: t('Tests run on each change without anyone starting them', 'Las pruebas corren en cada cambio sin que nadie las arranque'),
      feedback: t(
        'DevOps Pipelines has to receive the code from the repository and have its automated tests turned on.',
        'DevOps Pipelines tiene que recibir el código del repositorio y tener activadas las pruebas automáticas.',
      ),
      hints: hints(
        t('Look in DevOps for something that acts when the code changes.', 'Buscá en DevOps algo que actúe cuando cambia el código.'),
        t(
          'DevOps Pipelines is not a data pipeline like Daily pipeline: it does not move data. It runs tasks on the code, such as tests, each time someone proposes a change. The branch policies can block the change until the tests pass.',
          'DevOps Pipelines no es un pipeline de datos como Pipeline diario: no mueve datos. Corre tareas sobre el código, como las pruebas, cada vez que alguien propone un cambio. Las branch policies pueden frenar el cambio hasta que las pruebas den bien.',
        ),
        t(
          'Add DevOps Pipelines, connect Shop code → DevOps Pipelines and keep Automated tests in CI turned on.',
          'Agregá DevOps Pipelines, conectá Código del negocio → DevOps Pipelines y dejá activado Pruebas automáticas en CI.',
        ),
      ),
    }),
    stillRuns,
    freeBoth,
  ],
  simplicity: SIMPLICITY,
  bonus: [dataHistory],
  reference: L22_REF,
  failedFixture: { design: L22_FIXTURE, failsGoal: 'tests' },
};

const L23: Level = {
  id: 'L23',
  chapter: 5,
  boss: false,
  npc: 'rulo',
  title: t('Three files out of four', 'Tres archivos de cuatro'),
  concept: t('Automatic deployment: what was tested is what runs', 'Despliegue automático: lo que se probó es lo que corre'),
  dialogue: {
    intro: [
      t('Friday, seven in the evening. Vale copied the new version to the workspace by hand. Three files.', 'Viernes, siete de la tarde. Vale copió a mano la versión nueva al workspace. Tres archivos.'),
      t('There were four.', 'Eran cuatro.'),
      { ...t('The tests passed! Everything was super green! I just… didn’t copy everything.', '¡Las pruebas habían pasado! ¡Estaba todo súper verde! Es que… no copié todo.'), speaker: 'vale' },
      t('Saturday, no totals. I want nobody to copy anything. And someone to say yes first. And never on a Friday.', 'Sábado, sin totales. Quiero que nadie copie nada. Y que alguien diga que sí antes. Y nunca un viernes.'),
      {
        ...t(
          'The workspace now runs a separate copy of the code, so nothing changes in the shops while we work. Until now we made that copy by hand. That is why the repository has no arrow to the workspace.',
          'Ahora el workspace corre una copia aparte del código, así nada cambia en los locales mientras trabajamos. Hasta ahora esa copia la hacíamos a mano. Por eso el repositorio no tiene una flecha hacia el workspace.',
        ),
        speaker: 'ada',
      },
    ],
    success: [t('Four files. They went in by themselves. Marta said yes. It was Tuesday.', 'Cuatro archivos. Entraron solos. Marta dijo que sí. Era martes.')],
    failure: [t('Vale is copying files. It’s Friday.', 'Vale está copiando archivos. Es viernes.')],
  },
  unlocked: [],
  start: L23_START,
  goals: [
    goal({
      id: 'deploy',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: DEPLOYED,
      label: t('Tested code reaches the workspace without anyone copying it', 'El código probado llega al workspace sin que nadie lo copie'),
      feedback: t(
        'The code has to go from the repository to DevOps Pipelines, and from there to the workspace that runs Daily pipeline. The arrows have to point in that direction.',
        'El código tiene que ir del repositorio a DevOps Pipelines, y de ahí al workspace que corre Pipeline diario. Las flechas tienen que apuntar en ese sentido.',
      ),
      hints: hints(
        t('The tests already run by themselves. Look at what happens after they pass.', 'Las pruebas ya corren solas. Mirá qué pasa después de que dan bien.'),
        t(
          'The same DevOps Pipelines that runs the tests can put each new version in the workspace, with all its files. This is called deploying.',
          'El mismo DevOps Pipelines que corre las pruebas puede poner cada versión nueva en el workspace, con todos sus archivos. A eso se le dice desplegar.',
        ),
        t('Connect Tests → Databricks Workspace.', 'Conectá Pruebas → Databricks Workspace.'),
      ),
    }),
    keptChecks('Tests'),
    stillRuns,
    goal({
      id: 'approval',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: APPROVED,
      label: t('Someone approves each new version before it goes in', 'Alguien aprueba cada versión nueva antes de que entre'),
      feedback: t(
        'DevOps Pipelines has to be on the canvas. The one that deploys has to have its approval gates turned on, so that a person approves each new version before it goes in.',
        'DevOps Pipelines tiene que estar en el lienzo. El que despliega tiene que tener activados los approval gates, para que una persona apruebe cada versión nueva antes de que entre.',
      ),
      hints: hints(
        t('Rulo wants someone to say yes first.', 'Rulo quiere que alguien diga que sí antes.'),
        t(
          'The review approves a change in the code. With an approval gate, a person decides when that change goes to production, which is what the shops really use.',
          'La revisión aprueba un cambio en el código. Con un approval gate, una persona decide cuándo ese cambio pasa a producción, que es lo que los locales usan de verdad.',
        ),
        t('On the DevOps Pipelines that deploys (Tests, unless you added another one), turn on Production approval gates.', 'En el DevOps Pipelines que despliega (Pruebas, salvo que hayas agregado otro), activá Approval gates para producción.'),
      ),
    }),
    freeBoth,
  ],
  simplicity: SIMPLICITY,
  bonus: [alerts],
  reference: L23_REF,
  failedFixture: { design: L23_FIXTURE, failsGoal: 'deploy' },
};

const L24: Level = {
  id: 'L24',
  chapter: 5,
  boss: false,
  npc: 'marta',
  title: t('The cousin’s job', 'El job del primo'),
  concept: t('Bundles: jobs and pipelines are defined in code too', 'Bundles: los jobs y los pipelines también se definen en código'),
  dialogue: {
    intro: [
      t(
        'The daily job used to start at six. Now it starts at nine. I asked who changed it. Nobody. I asked again, slowly. Nobody.',
        'El job diario arrancaba a las seis. Ahora arranca a las nueve. Pregunté quién lo cambió. Nadie. Volví a preguntar, despacio. Nadie.',
      ),
      t(
        'The code is in the repository. The start time, the retries and everything else about the job are not. Someone sets them by clicking on a screen.',
        'El código está en el repositorio. La hora de arranque, los reintentos y todo lo demás del job, no. Alguien lo configura haciendo clic en una pantalla.',
      ),
      { ...t('The job is in my cousin’s name. He said he would improve it. He doesn’t work here anymore.', 'El job está a nombre de mi primo. Dijo que lo iba a mejorar. Ya no trabaja acá.'), speaker: 'rulo' },
      t(
        'So on the day we close his account, there will be no totals. I would like to fix that before that day.',
        'O sea que el día que cerremos su cuenta, no va a haber totales. Me gustaría arreglarlo antes de ese día.',
      ),
    ],
    success: [
      t('Someone wanted to move the job to nine. They had to ask for it in writing. I said no.', 'Alguien quiso pasar el job a las nueve. Lo tuvo que pedir por escrito. Dije que no.'),
      { ...t('It was me. I like to sleep.', 'Fui yo. Me gusta dormir.'), speaker: 'nico' },
    ],
    failure: [t('Now it starts at eleven. Nobody did it. Again.', 'Ahora arranca a las once. No fue nadie. Otra vez.')],
  },
  unlocked: ['asset-bundles'],
  start: L24_START,
  goals: [
    goal({
      id: 'bundle',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: BUNDLED,
      label: t('The job and the pipeline are deployed from code', 'El job y el pipeline se despliegan desde el código'),
      feedback: t(
        'The settings of the job and the pipeline have to be in a bundle. DevOps Pipelines has to receive the code from the repository and deploy that bundle to the workspace that runs Daily pipeline. The arrows have to point in that direction.',
        'La configuración del job y del pipeline tiene que estar en un bundle. DevOps Pipelines tiene que recibir el código del repositorio y desplegar ese bundle en el workspace que corre Pipeline diario. Las flechas tienen que apuntar en ese sentido.',
      ),
      hints: hints(
        t('Look in DevOps for something that packs jobs and pipelines together with their code.', 'Buscá en DevOps algo que empaquete los jobs y los pipelines junto con su código.'),
        t(
          'A bundle describes the job, its schedule and its pipeline in a file. That file is kept in the repository, so it is reviewed like any other change.',
          'Un bundle describe en un archivo el job, su horario y su pipeline. Ese archivo se guarda en el repositorio, así que se revisa como cualquier otro cambio.',
        ),
        t(
          'Add Automation Bundles and connect Test and deploy → Automation Bundles → Databricks Workspace. You can delete Test and deploy → Databricks Workspace.',
          'Agregá Automation Bundles y conectá Probar y desplegar → Automation Bundles → Databricks Workspace. Podés borrar Probar y desplegar → Databricks Workspace.',
        ),
      ),
    }),
    keptChecks('Test and deploy'),
    stillRuns,
    robotRuns,
    freeBoth,
  ],
  simplicity: SIMPLICITY,
  bonus: [alerts],
  reference: L24_REF,
  failedFixture: { design: L24_FIXTURE, failsGoal: 'bundle' },
};

const L25: Level = {
  id: 'L25',
  chapter: 5,
  boss: true,
  npc: 'nico',
  title: t('Tomi’s first day', 'El primer día de Tomi'),
  concept: t('Everything from Chapter 5, together', 'Todo el capítulo 5, junto'),
  dialogue: {
    intro: [
      t(
        'We’re opening in Córdoba, Ada! Third shop! And we moved all three shops to a new platform. I also hired a developer. His name is Tomi. He’s nineteen and he types very fast. I gave up my place in the code tools for him. Marta was very happy about that.',
        '¡Abrimos en Córdoba, Ada! ¡Tercer local! Y pasamos los tres locales a una plataforma nueva. También contraté a un programador. Se llama Tomi. Tiene diecinueve años y escribe rapidísimo. Le dejé mi lugar en las herramientas de código. Marta se puso muy contenta.',
      ),
      {
        ...t(
          'On his first day he saw a lot of rejected rows. He set the quality rules to “Warn”. Now nothing is rejected. Not even a lock for minus eight hundred pesos.',
          'En su primer día vio muchas filas rechazadas. Puso las reglas de calidad en “Warn”. Ahora no se rechaza nada. Ni siquiera un candado a menos ochocientos pesos.',
        ),
        speaker: 'marta',
      },
      {
        ...t(
          'He’s super nice! But he changes things straight in production. Nobody reviews, nothing is tested, and I can’t see what he did.',
          '¡Es súper buena onda! Pero cambia todo directo en producción. Nadie revisa, no se prueba nada, y no puedo ver qué hizo.',
        ),
        speaker: 'vale',
      },
      {
        ...t('Córdoba’s till isn’t connected. And nothing should go in without a yes.', 'La caja de Córdoba no está conectada. Y que no entre nada sin que alguien diga que sí.'),
        speaker: 'rulo',
      },
    ],
    success: [
      t('Tomi proposed eleven changes this week, and nothing broke! He says he feels calmer. Me too!', '¡Tomi propuso once cambios esta semana y no se rompió nada! Dice que está más tranquilo. ¡Yo también!'),
      { ...t('I rejected four. He thanked me. I didn’t know what to say.', 'Rechacé cuatro. Me dio las gracias. No supe qué decir.'), speaker: 'marta' },
      { ...t('I reviewed six. Ok, ok, ok, ok, no, ok.', 'Revisé seis. Ok, ok, ok, ok, no, ok.'), speaker: 'rulo' },
    ],
    failure: [t('Tomi says he fixed it. He said it very fast.', 'Tomi dice que ya lo arregló. Lo dijo muy rápido.')],
  },
  unlocked: [],
  start: L25_START,
  goals: [
    goal({
      id: 'all-shops',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: { kind: 'all', checks: [{ kind: 'count', types: ['source-sftp'], min: 3 }, { kind: 'each-reaches', from: ['source-sftp'], to: 'lake-storage' }, { kind: 'each-reaches', from: ['source-sftp'], to: layer('gold') }, DAILY_WORK] },
      label: t('The daily totals include the three shops', 'Los totales diarios incluyen los tres locales'),
      feedback: t(
        'The files of the three tills have to reach storage. From there, Daily pipeline has to build Daily totals, the Gold table, and a job has to start it. No step may add the same rows twice.',
        'Los archivos de las tres cajas tienen que llegar al almacenamiento. Desde ahí, Pipeline diario tiene que armar Totales diarios, la tabla Gold, y un job lo tiene que arrancar. Ningún paso puede sumar dos veces las mismas filas.',
      ),
      hints: hints(
        t('Look for a till that is not connected to anything.', 'Buscá una caja que no esté conectada con nada.'),
        t('Each till leaves files, so they can go straight into storage.', 'Cada caja deja archivos, así que pueden ir directo al almacenamiento.'),
        t(
          'Connect Till export · Córdoba → Shop files. Keep Shop files → Daily pipeline → Daily totals, and Daily job → Daily pipeline.',
          'Conectá Exportación de caja · Córdoba → Archivos del negocio. Dejá Archivos del negocio → Pipeline diario → Totales diarios, y Job diario → Pipeline diario.',
        ),
      ),
    }),
    goal({
      id: 'rules-on',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: RULES_ON,
      label: t('Bad rows go to the rejected table again', 'Las filas malas vuelven a ir a la tabla de rechazadas'),
      feedback: t(
        'The pipeline has to check all the data before it reaches the totals, and send the bad rows to Rejected rows, the table whose Layer is Quarantine. Rejected rows must not feed the totals unless its rows go through the rules again.',
        'El pipeline tiene que revisar todos los datos antes de que lleguen a los totales, y mandar las filas malas a Filas rechazadas, la tabla que tiene Capa en Quarantine. Filas rechazadas no puede alimentar los totales, salvo que sus filas vuelvan a pasar por las reglas.',
      ),
      hints: hints(
        t('Remember levels 11 and 12. What does the pipeline do now when a row breaks a rule?', 'Acordate de los niveles 11 y 12. ¿Qué hace ahora el pipeline cuando una fila no cumple una regla?'),
        t('A rule that only warns still lets the row into the totals.', 'Una regla que solo avisa igual deja pasar la fila a los totales.'),
        t(
          'On Daily pipeline, keep Data-quality expectations turned on and set “When a row breaks a rule” to Quarantine. Keep Daily pipeline → Rejected rows.',
          'En Pipeline diario, dejá activado Expectations de calidad de datos y poné “Cuando una fila no cumple una regla” en Quarantine. Dejá Pipeline diario → Filas rechazadas.',
        ),
      ),
    }),
    checkedChanges(
      t('Remember levels 21 and 22: first a place for the code, then a review and tests.', 'Acordate de los niveles 21 y 22: primero un lugar para el código, después una revisión y pruebas.'),
      t(
        'Add DevOps Repos and DevOps Pipelines, and connect DevOps Repos → DevOps Pipelines. Keep Branch policies (PR review required) turned on in the first and Automated tests in CI in the second. If another DevOps Pipelines deploys, turn on Automated tests in CI there too.',
        'Agregá DevOps Repos y DevOps Pipelines, y conectá DevOps Repos → DevOps Pipelines. Dejá activado Branch policies (revisión de PR obligatoria) en el primero y Pruebas automáticas en CI en el segundo. Si despliega otro DevOps Pipelines, activá Pruebas automáticas en CI ahí también.',
      ),
    ),
    goal({
      id: 'bundle',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: BUNDLED,
      label: t('Everything that runs is deployed from code', 'Todo lo que corre se despliega desde el código'),
      feedback: t(
        'The code has to go from the repository to DevOps Pipelines, from there to a bundle, and from the bundle to the workspace that runs Daily pipeline. The arrows have to point in that direction.',
        'El código tiene que ir del repositorio a DevOps Pipelines, de ahí a un bundle, y del bundle al workspace que corre Pipeline diario. Las flechas tienen que apuntar en ese sentido.',
      ),
      hints: hints(
        t('Remember levels 23 and 24: nobody copies files, and nobody sets up jobs by clicking.', 'Acordate de los niveles 23 y 24: nadie copia archivos y nadie configura los jobs haciendo clic.'),
        t('You need three components from DevOps, one after the other: the repository, the one that tests and deploys, and the bundle.', 'Necesitás tres componentes de DevOps, uno después del otro: el repositorio, el que prueba y despliega, y el bundle.'),
        t('Add the three and connect DevOps Repos → DevOps Pipelines → Automation Bundles → Databricks Workspace.', 'Agregá los tres y conectá DevOps Repos → DevOps Pipelines → Automation Bundles → Databricks Workspace.'),
      ),
    }),
    goal({
      id: 'approval',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: APPROVED,
      label: t('Nothing goes to production without an approval', 'Nada pasa a producción sin una aprobación'),
      feedback: t(
        'DevOps Pipelines has to be on the canvas. The one that deploys has to have its approval gates turned on, so that a person approves each new version before it goes in.',
        'DevOps Pipelines tiene que estar en el lienzo. El que despliega tiene que tener activados los approval gates, para que una persona apruebe cada versión nueva antes de que entre.',
      ),
      hints: hints(
        t('Remember what Rulo asked for in level 23.', 'Acordate de lo que pidió Rulo en el nivel 23.'),
        t('It is a setting of the component that deploys.', 'Es una opción del componente que despliega.'),
        t('On the DevOps Pipelines that deploys, turn on Production approval gates.', 'En el DevOps Pipelines que despliega, activá Approval gates para producción.'),
      ),
    }),
    robotRuns,
    freeBoth,
  ],
  simplicity: SIMPLICITY,
  bonus: [dataHistory, alerts],
  reference: L25_REF,
  failedFixture: { design: L25_FIXTURE, failsGoal: 'approval' },
};

export const CHAPTER_5: Level[] = [L21, L22, L23, L24, L25];
