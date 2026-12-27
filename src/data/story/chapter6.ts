/**
 * Chapter 6 (Senior): secrets, environments, infrastructure as code and monitoring.
 * Written from LEVELS.md, which is the source of truth for the text and the checks; change both
 * together. Designs here are shared constants: copy one (structuredClone) before editing it.
 */
import type { Architecture } from '../../types';
import type { Goal, Level, StoryCheck } from '../../types/story';
import { ADF_DAILY, SHOP_FETCHED, SIMPLICITY, STEP_TYPES, build, goal, hints, t, type NodeSpec } from './authoring';
import { LAKE, NO_JOBS, STEP, layer, type Links } from './chapter2';
import { swap, withProps } from './chapter3';
import { BUNDLED, BUNDLE_LINKS, DAILY_WORK, ROBOT, alerts, all, any, bundle, catalog, ci, daily, exists, job, repo, viaCi, workspace } from './chapter5';

// ── Checks shared by several levels ──────────────────────────────────────────

export const COMPUTE = ['serverless-compute', 'databricks-compute'];
const SIGNS_IN = { prop: 'externalCredentials', eq: 'secret' };
/** The step that sends the orders still signs in to the supplier, and its password is not in the code. */
export const NOT_IN_CODE = all(
  exists({ types: COMPUTE, where: SIGNS_IN }),
  { kind: 'not', check: exists({ types: COMPUTE, where: { all: [SIGNS_IN, { prop: 'secretStore', eq: 'code' }] } }) },
  // A scope backed by Key Vault needs a Key Vault. The canvas accepts the arrow in both directions.
  any(
    { kind: 'not', check: exists({ types: COMPUTE, where: { all: [SIGNS_IN, { prop: 'secretStore', eq: 'key-vault' }] } }) },
    { kind: 'each-linked', types: COMPUTE, where: { all: [SIGNS_IN, { prop: 'secretStore', eq: 'key-vault' }] }, from: ['key-vault'], to: ['key-vault'] },
  ),
);
/** Data Factory and the compute read the same Key Vault. A Unity Catalog connection can take its secret from there too. */
const ONE_PLACE = all(
  { kind: 'count', types: ['key-vault'], min: 1, max: 1 },
  { kind: 'not', check: exists({ types: COMPUTE, where: { all: [SIGNS_IN, { prop: 'secretStore', in: ['code', 'databricks'] }] } }) },
  { kind: 'each-linked', types: COMPUTE, where: SIGNS_IN, from: ['key-vault'], to: ['key-vault'] },
  any({ kind: 'absent', types: ['adf'] }, { kind: 'each-linked', types: ['adf'], from: ['key-vault'], to: ['key-vault'] }),
);
/** The supplier's prices arrive, the daily totals are built, and the orders to the supplier are sent from them. */
export const DAILY_AND_ORDERS = all({ kind: 'flow', loose: true, steps: [{ types: ['source-rest-api'] }, LAKE, STEP, layer('gold')] }, DAILY_WORK, { kind: 'flow', loose: true, steps: [layer('gold'), { types: COMPUTE, where: SIGNS_IN }] });

const THREE_ENVIRONMENTS: StoryCheck = { kind: 'requirement', check: { type: 'environments', min: 3 } };
const OWN_CATALOGS: StoryCheck = { kind: 'setting', types: ['unity-catalog'], condition: { prop: 'catalogStrategy', eq: 'per-environment' }, every: true };
const OWN_WORKSPACES: StoryCheck = { kind: 'setting', types: ['databricks-workspace'], condition: { prop: 'workspaceStrategy', eq: 'per-environment' }, every: true };
const PROMOTED = all(BUNDLED, { kind: 'setting', types: ['asset-bundles'], condition: { prop: 'targets', gte: 3 }, every: true });

/** Terraform runs in DevOps Pipelines, from the repository, and never from anywhere else. */
const TERRAFORM_IN_CI = all(
  viaCi((from) => exists({ types: ['terraform'], linkedFrom: from })),
  { kind: 'not', check: exists({ types: ['terraform'], notLinkedFrom: { types: ['devops-pipelines'] } }) },
);
const SHARED_STATE: StoryCheck = { kind: 'setting', types: ['terraform'], condition: { prop: 'remoteState', eq: true }, every: true };
const AZURE_SERVICES = ['databricks-workspace', 'adls', 'key-vault', 'adf'];
const createdByTerraform = (types: string[]): StoryCheck => ({ kind: 'each-linked', types, from: ['terraform'] });
const PLAN_READ: StoryCheck = { kind: 'setting', types: ['terraform'], condition: { prop: 'planApproval', eq: true }, every: true };

const sendsToMonitor = (type: string): StoryCheck => ({ kind: 'each-linked', types: [type], from: ['azure-monitor'], to: ['azure-monitor'] });
const DIAGNOSTICS_ON: StoryCheck = { kind: 'setting', types: ['azure-monitor'], condition: { prop: 'diagnosticSettings', eq: true }, every: true };
/** Data Factory's metrics get to Azure Monitor with no diagnostic settings, and an alert can read them. */
const FACTORY_WATCHED = sendsToMonitor('adf');
/** The job sends its own messages, its logs go to Azure Monitor, or Data Factory starts every step and its alert covers them. */
const JOB_WATCHED = any(
  all(NO_JOBS, { kind: 'each-linked', types: STEP_TYPES, from: ['adf'] }),
  { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'notifications', eq: true }, every: true },
  all(sendsToMonitor('databricks-workspace'), DIAGNOSTICS_ON),
);
const SOMEONE_TOLD: StoryCheck = {
  kind: 'setting', types: ['azure-monitor'], condition: { all: [{ prop: 'alertRules', gte: 1 }, { prop: 'alertRoute', neq: 'none' }] }, every: true,
};
const FRESHNESS: StoryCheck = { kind: 'setting', types: ['unity-catalog'], condition: { prop: 'dataQualityMonitoring', eq: true }, every: true };
const WITHIN_BUDGET: StoryCheck = { kind: 'requirement', check: { type: 'budget' } };

// ── Designs ──────────────────────────────────────────────────────────────────

/** Columns 230 px apart instead of 300: this chapter needs six, and the boxes have to stay readable. */
export const inEnvironments = (a: Architecture, ...environments: string[]): Architecture => ({
  ...a,
  nodes: a.nodes.map((n) => ({ ...n, position: { ...n.position, x: Math.round((n.position.x * 230) / 300) } })),
  settings: { ...a.settings, environments },
});
export const ALL_THREE = ['dev', 'test', 'prod'];

// The platform of Chapter 5, plus the parts supplier: its prices come in on the left, the orders go out on the right.
export const supplier: NodeSpec = { id: 'supplier', type: 'source-rest-api', x: -600, y: 420, label: 'Supplier API', props: SHOP_FETCHED };
export const adf: NodeSpec = { id: 'adf', type: 'adf', x: -300, y: 420, props: ADF_DAILY };
export const orders: NodeSpec = { id: 'orders', type: 'serverless-compute', x: 900, y: 420, label: 'Send orders', props: { hoursPerDay: 0.25, dbuPerHour: 4, externalCredentials: 'secret', secretStore: 'key-vault' } };
export const vault: NodeSpec = { id: 'vault', type: 'key-vault', x: 0, y: 700 };
const terraform: NodeSpec = { id: 'terraform', type: 'terraform', x: 0, y: 280 };
const monitor: NodeSpec = { id: 'monitor', type: 'azure-monitor', x: -300, y: 280, props: { ingestGBPerDay: 0.5, retentionDays: 31 } };

export const dailyJob: NodeSpec = { ...withProps(job, { runAsServicePrincipal: true }), x: 600, y: 700 };
// The workspace and the catalog are on different rows: the arrow to Send orders passes between them and the tables.
export const host: NodeSpec = { ...workspace, y: 280 };
export const governed: NodeSpec = { ...catalog, y: 140 };
const PLATFORM = [supplier, adf, ...swap(ROBOT, dailyJob, host, governed), orders, repo, ci, bundle];
const PLATFORM_LINKS: Links = [...BUNDLE_LINKS, ['supplier', 'adf'], ['adf', 'lake'], ['totals', 'orders'], ['job', 'orders'], ['workspace', 'orders']];

const oneOfEach = [withProps(host, { workspaceStrategy: 'shared' }), withProps(governed, { catalogStrategy: 'single' }), withProps(bundle, { targets: 1 })];
const inCode = withProps(orders, { secretStore: 'code' });
const VAULT_LINKS: Links = [...PLATFORM_LINKS, ['vault', 'adf'], ['vault', 'orders']];

const SAFE = [...PLATFORM, vault];
const L26_START = inEnvironments(build('Line twelve', swap(PLATFORM, inCode, ...oneOfEach), PLATFORM_LINKS), 'prod');
const L26_REF = inEnvironments(build('Line twelve', swap(SAFE, ...oneOfEach), VAULT_LINKS), 'prod');
const L26_FIXTURE = inEnvironments(build('Line twelve', swap(SAFE, inCode, ...oneOfEach), VAULT_LINKS), 'prod');

/** Twice the time it needs: with three environments, that no longer fits the budget. */
const slow = withProps(daily, { hoursPerDay: 2 });
const L27_START = inEnvironments(build('Eleven minutes', swap(SAFE, slow, ...oneOfEach), VAULT_LINKS), 'prod');
const L27_REF = inEnvironments(build('Eleven minutes', SAFE, VAULT_LINKS), ...ALL_THREE);
const L27_FIXTURE = inEnvironments(build('Eleven minutes', swap(SAFE, withProps(governed, { catalogStrategy: 'single' })), VAULT_LINKS), ...ALL_THREE);

const laptop = withProps(terraform, { remoteState: false, planApproval: false });
const L28_START = inEnvironments(build('Sand in the keyboard', [...SAFE, laptop], [...VAULT_LINKS, ['terraform', 'workspace']]), ...ALL_THREE);
const BUILT = [...SAFE, terraform];
const TERRAFORM_LINKS: Links = [...VAULT_LINKS, ['ci', 'terraform'], ['terraform', 'workspace'], ['terraform', 'lake'], ['terraform', 'vault'], ['terraform', 'adf']];
const L28_REF = inEnvironments(build('Sand in the keyboard', BUILT, TERRAFORM_LINKS), ...ALL_THREE);
const L28_FIXTURE = inEnvironments(build('Sand in the keyboard', swap(BUILT, withProps(terraform, { remoteState: false })), TERRAFORM_LINKS), ...ALL_THREE);

const loudJob = withProps(dailyJob, { notifications: true });
const watchedCatalog = withProps(governed, { dataQualityMonitoring: true });
const WATCHED = [...swap(BUILT, loudJob, watchedCatalog), monitor];
const WATCHED_LINKS: Links = [...TERRAFORM_LINKS, ['workspace', 'monitor'], ['adf', 'monitor']];
const L29_START = inEnvironments(build('Three identical days', BUILT, TERRAFORM_LINKS), ...ALL_THREE);
const L29_REF = inEnvironments(build('Three identical days', WATCHED, WATCHED_LINKS), ...ALL_THREE);
const L29_FIXTURE = inEnvironments(build('Three identical days', swap(WATCHED, withProps(monitor, { alertRoute: 'none' })), WATCHED_LINKS), ...ALL_THREE);

// Level 30: another shop's platform, with none of the chapter in place.
const L30_LINKS: Links = [...WATCHED_LINKS, ['terraform', 'monitor']];
const L30_START = inEnvironments(build('The man with the folder', swap(PLATFORM, inCode, ...oneOfEach.slice(1)), PLATFORM_LINKS), 'prod');
const L30_REF = inEnvironments(build('The man with the folder', WATCHED, L30_LINKS), ...ALL_THREE);
const L30_FIXTURE = inEnvironments(build('The man with the folder', swap(WATCHED, inCode), L30_LINKS), ...ALL_THREE);

// ── Goals shared by several levels ───────────────────────────────────────────

const stillRunsWith = (check: StoryCheck, more: { en: string; es: string }): Goal => goal({
  id: 'still-runs',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check,
  label: t('The supplier’s prices still arrive, and the totals and the orders still run, every day', 'Los precios del proveedor siguen llegando, y los totales y los pedidos siguen corriendo, todos los días'),
  feedback: t(
    `The supplier’s prices have to get to Shop files. From there, the data has to go through Daily pipeline to Daily totals, the Gold table, and then to Send orders, which signs in to the supplier with a stored credential. Every step needs a job that starts it, and no step may add the same rows twice.${more.en}`,
    `Los precios del proveedor tienen que llegar a Archivos del negocio. Desde ahí, los datos tienen que pasar por Pipeline diario, llegar a Totales diarios, la tabla Gold, y después a Enviar pedidos, que entra al sistema del proveedor con una credencial guardada. Cada paso necesita un job que lo arranque, y ningún paso puede sumar dos veces las mismas filas.${more.es}`,
  ),
  hints: hints(
    t('This level started with the daily work already running.', 'Este nivel empezó con el trabajo diario funcionando.'),
    t('The components of this chapter do not replace the data path. They sit beside it.', 'Los componentes de este capítulo no reemplazan el camino de los datos. Van al lado.'),
    t(
      `Connect Supplier API → Data Factory → Shop files → Daily pipeline → Daily totals → Send orders, and connect Daily job to Daily pipeline and to Send orders. On Send orders, keep “Calls other systems with a stored credential” on “Yes: an API key, password or client secret”.${more.en && ' Set “Where the credential is kept” to Key Vault-backed secret scope, and keep Key Vault → Send orders.'}`,
      `Conectá API del proveedor → Data Factory → Archivos del negocio → Pipeline diario → Totales diarios → Enviar pedidos, y conectá Job diario con Pipeline diario y con Enviar pedidos. En Enviar pedidos, dejá “Llama a otros sistemas con una credencial guardada” en “Sí: una API key, una contraseña o un client secret”.${more.es && ' Poné “Dónde se guarda la credencial” en Secret scope respaldado por Key Vault, y dejá Key Vault → Enviar pedidos.'}`,
    ),
  ),
});
const stillRuns = stillRunsWith(DAILY_AND_ORDERS, { en: '', es: '' });
/** For the levels after 26 that have no goal of their own about the password. */
const stillRunsSafely = stillRunsWith(all(DAILY_AND_ORDERS, NOT_IN_CODE), {
  en: ' The password has to stay in a secret store that Send orders can read, as in level 26.',
  es: ' La contraseña tiene que seguir en un almacén de secretos que Enviar pedidos pueda leer, como en el nivel 26.',
});

const secretGoal = (h1: Goal['hints'][0]): Goal => goal({
  id: 'not-in-code',
  category: 'flow',
  weight: 2,
  mandatory: true,
  check: NOT_IN_CODE,
  label: t('The supplier’s password is not in the code', 'La contraseña del proveedor no está en el código'),
  feedback: t(
    'Send orders has to sign in to the supplier with a stored credential, and read it from a secret store, not from the code. If that store is Key Vault, the Key Vault has to be on the canvas and connected to Send orders.',
    'Enviar pedidos tiene que entrar al sistema del proveedor con una credencial guardada, y leerla de un almacén de secretos, no del código. Si ese almacén es Key Vault, el Key Vault tiene que estar en el lienzo y conectado con Enviar pedidos.',
  ),
  hints: hints(
    h1,
    t(
      'A secret store keeps passwords apart from the code. The code asks for the password by its name each time it runs. In Databricks, a secret scope is a group of secrets that the code can read.',
      'Un almacén de secretos guarda las contraseñas separadas del código. El código pide la contraseña por su nombre cada vez que corre. En Databricks, un secret scope es un grupo de secretos que el código puede leer.',
    ),
    t(
      'Add Key Vault and connect Key Vault → Send orders. On Send orders, keep “Calls other systems with a stored credential” on “Yes: an API key, password or client secret”, and set “Where the credential is kept” to Key Vault-backed secret scope.',
      'Agregá Key Vault y conectá Key Vault → Enviar pedidos. En Enviar pedidos, dejá “Llama a otros sistemas con una credencial guardada” en “Sí: una API key, una contraseña o un client secret”, y poné “Dónde se guarda la credencial” en Secret scope respaldado por Key Vault.',
    ),
  ),
});

const onePlace: Goal = goal({
  id: 'one-place',
  category: 'practice',
  weight: 1,
  mandatory: false,
  check: ONE_PLACE,
  label: t('The password is kept in one place', 'La contraseña se guarda en un solo lugar'),
  feedback: t(
    'Data Factory and Send orders sign in to the same supplier, so both have to read the password from the same Key Vault. With two copies, someone has to change both.',
    'Data Factory y Enviar pedidos entran al sistema del mismo proveedor, así que los dos tienen que leer la contraseña del mismo Key Vault. Con dos copias, alguien tiene que cambiar las dos.',
  ),
  hints: hints(
    t('Two components sign in to the supplier. Look for the second one.', 'Dos componentes entran al sistema del proveedor. Buscá el segundo.'),
    t(
      'Data Factory has no built-in way to read a secret that is kept inside Databricks. Key Vault is an Azure service, so both can read it.',
      'Data Factory no trae una forma de leer un secreto que está guardado dentro de Databricks. Key Vault es un servicio de Azure, así que lo pueden leer los dos.',
    ),
    t(
      'Connect one Key Vault to Data Factory and to Send orders, and keep Send orders on Key Vault-backed secret scope.',
      'Conectá un solo Key Vault con Data Factory y con Enviar pedidos, y dejá Enviar pedidos en Secret scope respaldado por Key Vault.',
    ),
  ),
});

const environmentsGoal = (weight: number): Goal => goal({
  id: 'three-places',
  category: 'flow',
  weight,
  mandatory: true,
  check: all(THREE_ENVIRONMENTS, OWN_CATALOGS),
  label: t('There is a place to try things and a place to check them, each with its own data', 'Hay un lugar para probar cosas y otro para revisarlas, cada uno con sus propios datos'),
  feedback: t(
    'The design needs three environments: dev, to try things; test, to check a change; and prod, which the shops use. Unity Catalog has to keep a separate catalog for each one, so that a change in dev has its own tables to work on.',
    'El diseño necesita tres entornos: dev, para probar cosas; test, para revisar un cambio; y prod, que es el que usan los locales. Unity Catalog tiene que tener un catálogo separado para cada uno, para que un cambio en dev trabaje con sus propias tablas.',
  ),
  hints: hints(
    t('Look at the environments in the goals panel, and at how Unity Catalog separates the data.', 'Mirá los entornos en el panel de objetivos, y cómo separa los datos Unity Catalog.'),
    t(
      'In dev, people try things. In test, they check a change before it is real. Prod is what the shops use. Each one needs its own tables.',
      'En dev se prueban cosas. En test se revisa un cambio antes de que sea real. Prod es lo que usan los locales. Cada uno necesita sus propias tablas.',
    ),
    t(
      'In the goals panel, turn on dev and test. On Unity Catalog, set Catalog strategy to “Catalog per environment (dev / test / prod)”.',
      'En el panel de objetivos, activá dev y test. En Unity Catalog, poné Estrategia de catálogos en “Un catálogo por entorno (dev / test / prod)”.',
    ),
  ),
});

const promoted: Goal = goal({
  id: 'same-code',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: PROMOTED,
  label: t('The same code goes through the three environments', 'El mismo código pasa por los tres entornos'),
  feedback: t(
    'The bundle needs a target, a place to deploy to, for each of the three environments. The code has to go from the repository to DevOps Pipelines, from there to the bundle, and from the bundle to the workspace that runs Daily pipeline.',
    'El bundle necesita un target, es decir, un destino donde desplegar, para cada uno de los tres entornos. El código tiene que ir del repositorio a DevOps Pipelines, de ahí al bundle, y del bundle al workspace que corre Pipeline diario.',
  ),
  hints: hints(
    t('Look at the settings of the bundle.', 'Mirá la configuración del bundle.'),
    t('A target tells the bundle where to deploy. The bundle needs one for each environment.', 'Un target le dice al bundle dónde desplegar. El bundle necesita uno para cada entorno.'),
    t(
      'On Shop bundle, set Targets to 3. Keep Shop code → Test and deploy → Shop bundle → Databricks Workspace.',
      'En Bundle del negocio, poné Targets en 3. Dejá Código del negocio → Probar y desplegar → Bundle del negocio → Databricks Workspace.',
    ),
  ),
});

const ownWorkspaces: Goal = goal({
  id: 'own-workspaces',
  category: 'practice',
  weight: 1,
  mandatory: false,
  check: OWN_WORKSPACES,
  label: t('Each environment has its own workspace', 'Cada entorno tiene su propio workspace'),
  feedback: t(
    'Every environment has to have its own Databricks Workspace. In a shared one, the jobs and the permissions of dev sit next to those of prod. With separate workspaces, the catalog of prod can be limited to the workspace of prod.',
    'Cada entorno tiene que tener su propio Databricks Workspace. En uno compartido, los jobs y los permisos de dev están al lado de los de prod. Con workspaces separados, el catálogo de prod se puede limitar al workspace de prod.',
  ),
  hints: hints(
    t('Look at the settings of Databricks Workspace.', 'Mirá la configuración de Databricks Workspace.'),
    t('One component on the canvas can stand for several workspaces. A setting says how many there are.', 'Un componente del lienzo puede representar varios workspaces. Una opción dice cuántos hay.'),
    t('On Databricks Workspace, set Environment isolation to One workspace per environment.', 'En Databricks Workspace, poné Separación de entornos en Un workspace por entorno.'),
  ),
});

const terraformInCi = (h1: Goal['hints'][0], h3: Goal['hints'][2]): Goal => goal({
  id: 'not-a-laptop',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: all(TERRAFORM_IN_CI, SHARED_STATE),
  label: t('Terraform does not depend on anyone’s laptop', 'Terraform no depende de la notebook de nadie'),
  feedback: t(
    'DevOps Pipelines has to run Terraform with the code from the repository. Terraform also has to keep its state, the list of what it created, in Azure Storage and not on a laptop.',
    'DevOps Pipelines tiene que correr Terraform con el código del repositorio. Además, Terraform tiene que guardar su estado, la lista de lo que creó, en Azure Storage y no en una notebook.',
  ),
  hints: hints(
    h1,
    t(
      'Terraform compares its code with its state to know what to change. Without the state, it does not know what already exists.',
      'Terraform compara su código con su estado para saber qué cambiar. Sin el estado, no sabe qué existe.',
    ),
    h3,
  ),
});

const allInTerraform = (types: string[], also: { en: string; es: string }, h3: Goal['hints'][2]): Goal => goal({
  id: 'rebuilt',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: createdByTerraform(types),
  label: t('Everything in Azure is created from code', 'Todo lo que hay en Azure se crea desde el código'),
  feedback: t(
    `Terraform has to create every Azure service on the canvas: ${also.en}. Each one needs an arrow that comes from Terraform.`,
    `Terraform tiene que crear todos los servicios de Azure que hay en el lienzo: ${also.es}. Cada uno necesita una flecha que venga de Terraform.`,
  ),
  hints: hints(
    t('Look for the Azure services that no code creates.', 'Buscá los servicios de Azure que ningún código crea.'),
    t(
      'The bundle deploys what is inside Databricks: jobs and pipelines. Terraform creates the Azure services around it. It can also take over the ones that already exist, which is called an import.',
      'El bundle despliega lo que está adentro de Databricks: jobs y pipelines. Terraform crea los servicios de Azure que están alrededor. También puede hacerse cargo de los que ya existen, y a eso se le dice importar.',
    ),
    h3,
  ),
});

const planRead: Goal = goal({
  id: 'plan-read',
  category: 'practice',
  weight: 1,
  mandatory: false,
  check: PLAN_READ,
  label: t('Someone reads what Terraform will change before it does it', 'Alguien lee qué va a cambiar Terraform antes de que lo haga'),
  feedback: t(
    'A person has to review Terraform’s plan, the list of what it will create, change and delete, before it is applied. A small change in the code can delete a storage account.',
    'Una persona tiene que revisar el plan de Terraform, la lista de lo que va a crear, cambiar y borrar, antes de que se aplique. Un cambio chico en el código puede borrar una cuenta de almacenamiento.',
  ),
  hints: hints(
    t('Look at the settings of Terraform.', 'Mirá la configuración de Terraform.'),
    t('Before it changes anything, Terraform can write a plan: what it will create, change and delete.', 'Antes de cambiar algo, Terraform puede escribir un plan: qué va a crear, qué va a cambiar y qué va a borrar.'),
    t('On Terraform, turn on Plan reviewed before apply.', 'En Terraform, activá Plan revisado antes de aplicar.'),
  ),
});

const watched = (weight: number): Goal => goal({
  id: 'watched',
  category: 'flow',
  weight,
  mandatory: true,
  check: all(FACTORY_WATCHED, JOB_WATCHED, SOMEONE_TOLD),
  label: t('A failure in Databricks or in Data Factory sends a message to a person', 'Una falla en Databricks o en Data Factory le manda un aviso a una persona'),
  feedback: t(
    'Data Factory has to be connected to Azure Monitor, which needs at least one alert rule and an action group, the list of people who get the alert. For Databricks there are two ways: connect the workspace to Azure Monitor too, with diagnostic settings turned on to send its logs, or turn on Failure notifications on the job. If Data Factory starts every step, its alert is enough.',
    'Data Factory tiene que estar conectado con Azure Monitor, que necesita al menos una regla de alerta y un action group, la lista de personas que reciben la alerta. Para Databricks hay dos formas: conectar también el workspace con Azure Monitor, con los diagnostic settings activados para que mande sus logs, o activar Avisos de fallas en el job. Si Data Factory arranca todos los pasos, alcanza con su alerta.',
  ),
  hints: hints(
    t('Look in Governance for something that collects logs from the other services.', 'Buscá en Gobierno algo que junte los logs de los otros servicios.'),
    t(
      'An alert has three parts: the logs or metrics that arrive, a rule that reads them, and someone who gets the message. If one is missing, nobody finds out. The job can send its own messages, but not those of Data Factory.',
      'Una alerta tiene tres partes: los logs o las métricas que llegan, una regla que los lee y alguien que recibe el aviso. Si falta una, no se entera nadie. El job puede mandar sus propios avisos, pero no los de Data Factory.',
    ),
    t(
      'Add Azure Monitor. Connect Databricks Workspace → Azure Monitor and Data Factory → Azure Monitor. Keep Diagnostic settings on all resources turned on, Alert rules at 1 or more, and Alert notification route on Action group to an owning team.',
      'Agregá Azure Monitor. Conectá Databricks Workspace → Azure Monitor y Data Factory → Azure Monitor. Dejá activado Diagnostic settings en todos los recursos, Reglas de alerta en 1 o más, y Destino de los avisos de alerta en Action group de un equipo responsable.',
    ),
  ),
});

const freshness: Goal = goal({
  id: 'fresh',
  category: 'practice',
  weight: 1,
  mandatory: false,
  check: FRESHNESS,
  label: t('The system notices when a table stops getting new data', 'El sistema se da cuenta cuando una tabla deja de recibir datos nuevos'),
  feedback: t(
    'Unity Catalog has to monitor the tables. A job can finish without errors and still add nothing new.',
    'Unity Catalog tiene que monitorear las tablas. Un job puede terminar sin errores y no agregar nada nuevo.',
  ),
  hints: hints(
    t('Look at the component that holds the catalog of the tables.', 'Mirá el componente que tiene el catálogo de las tablas.'),
    t(
      'Logs say whether a job failed. Data quality monitoring learns how often a table is updated, and detects when an update is late.',
      'Los logs dicen si un job falló. Monitoreo de calidad de datos aprende cada cuánto se actualiza una tabla, y detecta cuando una actualización se atrasa.',
    ),
    t('On Unity Catalog, turn on Data quality monitoring.', 'En Unity Catalog, activá Monitoreo de calidad de datos.'),
  ),
});

export const withinBudget = (amount: { en: string; es: string }, h2: Goal['hints'][1], h3: Goal['hints'][2]): Goal => goal({
  id: 'budget',
  category: 'cost',
  weight: 1,
  mandatory: false,
  check: WITHIN_BUDGET,
  label: t(`The platform costs US$${amount.en} a month or less`, `La plataforma cuesta US$${amount.es} por mes o menos`),
  feedback: t(
    `The estimated cost has to be US$${amount.en} a month or less, with every environment included.`,
    `El costo estimado tiene que ser de US$${amount.es} por mes o menos, con todos los entornos incluidos.`,
  ),
  hints: hints(
    t('The goals panel shows the estimated cost. It changes while you edit.', 'El panel de objetivos muestra el costo estimado. Cambia mientras editás.'),
    h2,
    h3,
  ),
});
const logsBudget = withinBudget(
  { en: '400', es: '400' },
  t('Azure Monitor charges for each gigabyte of logs, and for keeping them longer than a month.', 'Azure Monitor cobra por cada gigabyte de logs, y por guardarlos más de un mes.'),
  t(
    'On Azure Monitor, set Log ingestion per day to 0.5 and Retention to 31. On Daily pipeline, keep Running hours per day on 1.',
    'En Azure Monitor, poné Ingesta de logs por día en 0,5 y Retención en 31. En Pipeline diario, dejá Horas de ejecución por día en 1.',
  ),
);

const vaultLogs = {
  id: 'vault-logs',
  check: all(sendsToMonitor('key-vault'), DIAGNOSTICS_ON),
  label: t('Keep a record of who reads the password (Key Vault → Azure Monitor).', 'Guardá un registro de quién lee la contraseña (Key Vault → Azure Monitor).'),
};

// ── Levels ───────────────────────────────────────────────────────────────────

const L26: Level = {
  id: 'L26',
  chapter: 6,
  boss: false,
  npc: 'vale',
  title: t('Line twelve', 'La línea doce'),
  concept: t('Secrets: passwords are kept apart from the code', 'Secretos: las contraseñas se guardan separadas del código'),
  dialogue: {
    intro: [
      t(
        'Super weird morning! The parts supplier sent us six hundred tandem pedals. And we have one tandem!',
        '¡Qué mañana súper rara! El proveedor de repuestos nos mandó seiscientos pedales de tándem. ¡Y tenemos un solo tándem!',
      ),
      {
        ...t(
          'The order came in with our password. The password is in the code, on line twelve. And Tomi put the code on the internet, so that his mother could see it.',
          'El pedido entró con nuestra contraseña. La contraseña está en el código, en la línea doce. Y Tomi subió el código a internet, para que lo viera la mamá.',
        ),
        speaker: 'marta',
      },
      t(
        'I deleted the line! But the repository keeps every version. That was super useful until today.',
        '¡Borré la línea! Pero el repositorio guarda todas las versiones. Hasta hoy eso era súper útil.',
      ),
      {
        ...t(
          'Data Factory brings the supplier’s prices, and Send orders asks them for parts. Both sign in with that password. We will ask for a new one, and that one will not go in the code. To make room, I left the shops’ tills out of the drawing.',
          'Data Factory trae los precios del proveedor, y Enviar pedidos le pide repuestos. Los dos entran con esa contraseña. Vamos a pedir una nueva, y esa no va a ir en el código. Para hacer lugar, no dibujé las cajas registradoras de los locales.',
        ),
        speaker: 'ada',
      },
    ],
    success: [
      t('We have a new password! I don’t know what it is. Nobody does! It’s super relaxing.', '¡Tenemos contraseña nueva! No sé cuál es. ¡No la sabe nadie! Es súper relajante.'),
      { ...t('I have six hundred pedals. For one tandem.', 'Tengo seiscientos pedales. Para un tándem.'), speaker: 'rulo' },
    ],
    failure: [t('Another order went out! Four hundred bells! It wasn’t me!', '¡Salió otro pedido! ¡Cuatrocientos timbres! ¡Yo no fui!')],
  },
  unlocked: ['key-vault'],
  shownSettings: ['secretStore'],
  start: L26_START,
  goals: [
    secretGoal(t('Look at the settings of Send orders.', 'Mirá la configuración de Enviar pedidos.')),
    stillRuns,
    onePlace,
  ],
  simplicity: SIMPLICITY,
  bonus: [alerts],
  reference: L26_REF,
  failedFixture: { design: L26_FIXTURE, failsGoal: 'not-in-code' },
};

const L27: Level = {
  id: 'L27',
  chapter: 6,
  boss: false,
  npc: 'nico',
  title: t('Eleven minutes', 'Once minutos'),
  concept: t('Environments: a change is tried away from the real data', 'Entornos: un cambio se prueba lejos de los datos reales'),
  dialogue: {
    intro: [
      t('Marta called me yesterday at ten. She said we had never sold a bike. Never, in our whole life!', 'Ayer a las diez me llamó Marta. Me dijo que nunca habíamos vendido una bici. ¡Nunca, en toda la vida!'),
      {
        ...t(
          'The totals said zero. Eleven minutes later they came back. By then I had already called the bank.',
          'Los totales decían cero. A los once minutos volvieron. Para entonces yo ya había llamado al banco.',
        ),
        speaker: 'marta',
      },
      {
        ...t(
          'Tomi was trying a change! He did it super right, with a review and with tests. But the only totals we have are the real ones.',
          '¡Tomi estaba probando un cambio! Lo hizo súper bien, con revisión y con pruebas. Pero los únicos totales que tenemos son los reales.',
        ),
        speaker: 'vale',
      },
      {
        ...t(
          'I want a place where he can break things. And another one where I can look at a change before it is real. And the whole platform for US$300 a month, at most.',
          'Quiero un lugar donde él pueda romper cosas. Y otro donde yo pueda mirar un cambio antes de que sea real. Y toda la plataforma por US$300 por mes, como mucho.',
        ),
        speaker: 'marta',
      },
      {
        ...t(
          'I’ll choose the environments in the goals panel. After that, a component such as Daily pipeline stands for one copy in each environment.',
          'Los entornos los elijo en el panel de objetivos. Después de eso, un componente como Pipeline diario representa una copia en cada entorno.',
        ),
        speaker: 'ada',
      },
    ],
    success: [
      t('Tomi deleted everything again! In dev! Nobody noticed!', '¡Tomi borró todo otra vez! ¡En dev! ¡Nadie se dio cuenta!'),
      { ...t('I looked at his next change in test. It was wrong. It stayed there.', 'Miré su siguiente cambio en test. Estaba mal. Se quedó ahí.'), speaker: 'marta' },
    ],
    failure: [t('Marta called me again. We have still never sold a bike.', 'Me volvió a llamar Marta. Seguimos sin haber vendido nunca una bici.')],
  },
  unlocked: [],
  start: L27_START,
  choosesEnvironments: true,
  budgetUSD: 300,
  goals: [
    environmentsGoal(2),
    promoted,
    stillRunsSafely,
    ownWorkspaces,
    withinBudget(
      { en: '300', es: '300' },
      t('Each environment adds a smaller copy of the components that cost money. The one that costs the most is Daily pipeline, and its work fits in one hour a day.', 'Cada entorno suma una copia más chica de los componentes que cuestan plata. El que más cuesta es Pipeline diario, y su trabajo entra en una hora por día.'),
      t('On Daily pipeline, set Running hours per day to 1. On Send orders, set it to 0.25.', 'En Pipeline diario, poné Horas de ejecución por día en 1. En Enviar pedidos, ponelo en 0,25.'),
    ),
  ],
  simplicity: SIMPLICITY,
  bonus: [alerts],
  reference: L27_REF,
  failedFixture: { design: L27_FIXTURE, failsGoal: 'three-places' },
};

const L28: Level = {
  id: 'L28',
  chapter: 6,
  boss: false,
  npc: 'rulo',
  title: t('Sand in the keyboard', 'Arena en el teclado'),
  concept: t('Infrastructure as code: every environment is built the same way', 'Infraestructura como código: todos los entornos se arman igual'),
  dialogue: {
    intro: [
      t('Test works. Prod doesn’t. Same code.', 'Test anda. Prod no. El mismo código.'),
      {
        ...t(
          'Someone changed a setting in test by hand, and nobody remembers which one! So Tomi started to write it all down in Terraform. That way the three come out super identical.',
          'Alguien cambió algo en test a mano, ¡y nadie se acuerda de qué! Así que Tomi empezó a escribir todo en Terraform. Así los tres salen súper iguales.',
        ),
        speaker: 'vale',
      },
      t('Good idea. He runs it from his laptop.', 'Buena idea. Lo corre desde su notebook.'),
      t('The laptop is at the beach. Tomi too.', 'La notebook está en la playa. Tomi también.'),
    ],
    success: [
      t('Tomi came back. The laptop didn’t. Nothing happened.', 'Volvió Tomi. La notebook no. No pasó nada.'),
      { ...t('And I created a fourth environment by accident! And deleted it! It took six minutes!', '¡Y yo creé un cuarto entorno sin querer! ¡Y lo borré! ¡Tardé seis minutos!'), speaker: 'nico' },
    ],
    failure: [t('I called Tomi. I heard waves.', 'Llamé a Tomi. Se escuchaban olas.')],
  },
  unlocked: ['terraform'],
  start: L28_START,
  goals: [
    terraformInCi(
      t('Look at where Tomi’s Terraform runs, and at its settings.', 'Mirá dónde corre el Terraform de Tomi, y su configuración.'),
      t(
        'Connect Test and deploy → Terraform. On Terraform, turn on Remote state in Azure Storage (locked).',
        'Conectá Probar y desplegar → Terraform. En Terraform, activá Estado remoto en Azure Storage (con bloqueo).',
      ),
    ),
    allInTerraform(AZURE_SERVICES, { en: 'the workspace, the storage, Data Factory and Key Vault', es: 'el workspace, el almacenamiento, Data Factory y Key Vault' }, t(
      'Connect Terraform → Databricks Workspace, Terraform → Shop files, Terraform → Data Factory and Terraform → Key Vault.',
      'Conectá Terraform → Databricks Workspace, Terraform → Archivos del negocio, Terraform → Data Factory y Terraform → Key Vault.',
    )),
    stillRunsSafely,
    planRead,
  ],
  simplicity: SIMPLICITY,
  bonus: [alerts],
  reference: L28_REF,
  failedFixture: { design: L28_FIXTURE, failsGoal: 'not-a-laptop' },
};

const L29: Level = {
  id: 'L29',
  chapter: 6,
  boss: false,
  npc: 'marta',
  title: t('Three identical days', 'Tres días iguales'),
  concept: t('Monitoring: the system says when it fails', 'Monitoreo: el sistema avisa cuando falla'),
  dialogue: {
    intro: [
      t(
        'On Monday we sold 21,400,000 pesos. On Tuesday, 21,400,000 pesos. On Wednesday, 21,400,000 pesos.',
        'El lunes vendimos 21.400.000 pesos. El martes, 21.400.000 pesos. El miércoles, 21.400.000 pesos.',
      ),
      t(
        'The daily job stopped on Sunday, and so did Data Factory. The totals did not move for three days, and nobody noticed until I got suspicious.',
        'El job diario dejó de correr el domingo, y Data Factory también. Los totales no se movieron en tres días, y nadie se dio cuenta hasta que yo sospeché.',
      ),
      { ...t('My cousin used to look at it every morning. That was his whole job.', 'Mi primo lo miraba todas las mañanas. Ese era todo su trabajo.'), speaker: 'rulo' },
      t(
        'I want someone to get a message when the daily job or Data Factory fails. And I have seen what they charge for each gigabyte of logs. No more than US$400 a month for everything.',
        'Quiero que a alguien le llegue un aviso cuando falle el job diario o Data Factory. Y ya vi lo que cobran por cada gigabyte de logs. No más de US$400 por mes por todo.',
      ),
    ],
    success: [
      t('The job failed on Thursday at ten past six. By half past six there was a message. At nine I had my totals.', 'El job falló el jueves a las seis y diez. A las seis y media ya había un aviso. A las nueve yo tenía mis totales.'),
      { ...t('The message came to me! At half past six in the morning! Can it go to someone else?', '¡El aviso me llegó a mí! ¡A las seis y media de la mañana! ¿Le puede llegar a otro?'), speaker: 'nico' },
    ],
    failure: [t('Thursday: 21,400,000 pesos.', 'Jueves: 21.400.000 pesos.')],
  },
  unlocked: ['azure-monitor'],
  start: L29_START,
  budgetUSD: 400,
  goals: [
    watched(2),
    stillRunsSafely,
    freshness,
    logsBudget,
  ],
  simplicity: SIMPLICITY,
  bonus: [vaultLogs, alerts],
  reference: L29_REF,
  failedFixture: { design: L29_FIXTURE, failsGoal: 'watched' },
};

const L30: Level = {
  id: 'L30',
  chapter: 6,
  boss: true,
  npc: 'nico',
  title: t('The man with the folder', 'El señor de la carpeta'),
  concept: t('Everything from Chapter 6, together', 'Todo el capítulo 6, junto'),
  dialogue: {
    intro: [
      t(
        'We bought a bike shop in Rosario, Ada! It comes with four mechanics, a dog and its own data platform!',
        '¡Compramos una bicicletería en Rosario, Ada! ¡Viene con cuatro mecánicos, un perro y su propia plataforma de datos!',
      ),
      {
        ...t(
          'I looked at the platform. The supplier’s password is in the code! There’s only prod! Everything in Azure was made by hand, and nobody is watching it. The dog is super nice, though.',
          'Miré la plataforma. ¡La contraseña del proveedor está en el código! ¡Hay un solo entorno, prod! Todo lo de Azure está hecho a mano, y no lo vigila nadie. El perro es súper bueno, eso sí.',
        ),
        speaker: 'vale',
      },
      { ...t('A cousin made it. Not mine.', 'La hizo un primo. Mío no.'), speaker: 'rulo' },
      {
        ...t(
          'On Monday a Mr. Victor Ledger is coming to look at our systems. He sent one question: “What happens if someone deletes all this on a Sunday?” I like him. The limit is US$400 a month.',
          'El lunes viene un tal Victor Ledger a mirar nuestros sistemas. Mandó una sola pregunta: “¿Qué pasa si alguien borra todo esto un domingo?”. Me cae bien. El límite es US$400 por mes.',
        ),
        speaker: 'marta',
      },
    ],
    success: [
      t('Victor opened his folder, asked eleven questions and closed it. He didn’t write anything down! Is that good?', 'Victor abrió la carpeta, hizo once preguntas y la cerró. ¡No anotó nada! ¿Eso es bueno?'),
      { ...t('It is very good. The platform comes back from the code. He also asked where the copy of the data is. I told him that Ada would explain it.', 'Es muy bueno. La plataforma se vuelve a armar desde el código. También preguntó dónde está la copia de los datos. Le dije que se lo iba a explicar Ada.'), speaker: 'marta' },
      t('He left a card for you, Ada. It says “Principal Architect”. He wants to talk to you!', 'Te dejó una tarjeta, Ada. Dice “Principal Architect”. ¡Quiere hablar con vos!'),
    ],
    failure: [{ ...t('The dog is fine. The platform isn’t.', 'El perro está bien. La plataforma no.'), speaker: 'rulo' }],
  },
  unlocked: [],
  start: L30_START,
  choosesEnvironments: true,
  budgetUSD: 400,
  goals: [
    secretGoal(t('Remember level 26. Look at where Send orders keeps the password.', 'Acordate del nivel 26. Mirá dónde guarda la contraseña Enviar pedidos.')),
    environmentsGoal(1),
    promoted,
    terraformInCi(
      t('Remember level 28: DevOps Pipelines runs Terraform, with the code from the repository.', 'Acordate del nivel 28: DevOps Pipelines corre Terraform, con el código del repositorio.'),
      t(
        'Add Terraform and connect Test and deploy → Terraform. On Terraform, keep Remote state in Azure Storage (locked) turned on.',
        'Agregá Terraform y conectá Probar y desplegar → Terraform. En Terraform, dejá activado Estado remoto en Azure Storage (con bloqueo).',
      ),
    ),
    allInTerraform([...AZURE_SERVICES, 'azure-monitor'], { en: 'the workspace, the storage, Data Factory, Key Vault and Azure Monitor', es: 'el workspace, el almacenamiento, Data Factory, Key Vault y Azure Monitor' }, t(
      'Connect Terraform → Databricks Workspace, Terraform → Shop files and Terraform → Data Factory. Once you add them, connect Terraform → Key Vault and Terraform → Azure Monitor too.',
      'Conectá Terraform → Databricks Workspace, Terraform → Archivos del negocio y Terraform → Data Factory. Cuando los agregues, conectá también Terraform → Key Vault y Terraform → Azure Monitor.',
    )),
    watched(1),
    stillRuns,
    onePlace,
    freshness,
    logsBudget,
  ],
  simplicity: SIMPLICITY,
  bonus: [vaultLogs, alerts],
  reference: L30_REF,
  failedFixture: { design: L30_FIXTURE, failsGoal: 'not-in-code' },
};

export const CHAPTER_6: Level[] = [L26, L27, L28, L29, L30];
