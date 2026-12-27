/**
 * Chapter 7 (Architect): cost attribution, access to customer data, recovery and private networking.
 * Written from LEVELS.md, which is the source of truth for the text and the checks; change both
 * together. Designs here are shared constants: copy one (structuredClone) before editing it.
 */
import type { PropertyCondition } from '../../types';
import type { Goal, Level, StoryCheck } from '../../types/story';
import { SIMPLICITY, build, goal, hints, t, type NodeSpec } from './authoring';
import { layer, type Links } from './chapter2';
import { gate, swap, withProps } from './chapter3';
import { all, any, daily, dataHistory, exists, lake, rejected, totals } from './chapter5';
import { ALL_THREE, DAILY_AND_ORDERS, NOT_IN_CODE, adf, dailyJob, governed, host, inEnvironments, orders, supplier, vault, withinBudget } from './chapter6';

// ── Checks shared by several levels ──────────────────────────────────────────

const not = (check: StoryCheck): StoryCheck => ({ kind: 'not', check });
const WAREHOUSE = { types: ['dbsql-warehouse'] };
const SCREEN = { types: ['aibi-dashboards'] };
/** The daily work of Chapter 6, plus the shop screen with the totals and the customers. */
const EVERYTHING_RUNS = all(
  DAILY_AND_ORDERS,
  NOT_IN_CODE,
  { kind: 'flow', steps: [layer('gold'), WAREHOUSE, SCREEN] },
  { kind: 'flow', loose: true, steps: [{ types: ['adls'] }, layer('silver'), WAREHOUSE, SCREEN] },
  { kind: 'flow', steps: [gate('quarantine'), layer('quarantine')] },
  exists({ types: ['databricks-workspace'] }),
  exists({ types: ['unity-catalog'] }),
);

/** Serverless usage gets its tags from a usage policy; the rest takes tags directly. */
const ATTRIBUTED = not(any(
  exists({ types: ['serverless-compute', 'databricks-compute', 'dbsql-warehouse', 'lakeflow-pipelines'], where: { prop: 'costAttribution', eq: 'none' } }),
  exists({ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'serverless', eq: true }, { prop: 'costAttribution', eq: 'tags' }] } }),
  exists({ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'serverless', eq: false }, { prop: 'costAttribution', eq: 'usage-policy' }] } }),
));

const MASKED = all(
  { kind: 'setting', types: ['unity-catalog'], condition: { any: [{ prop: 'columnMasks', eq: true }, { prop: 'abacPolicies', eq: true }] }, every: true },
  { kind: 'each-linked', types: ['delta-lake'], from: ['unity-catalog'], to: ['unity-catalog'] },
);
/** With the publisher's permissions, a mask shows everyone what the publisher can see. */
const VIEWER_DECIDES: StoryCheck = { kind: 'setting', types: ['aibi-dashboards'], condition: { prop: 'sharing', eq: 'viewer' }, every: true };
const NO_SIDE_DOOR: StoryCheck = { kind: 'setting', types: ['adls'], condition: { prop: 'directAccess', eq: 'uc-only' }, every: true };
const GROUPS = all(
  { kind: 'setting', types: ['unity-catalog'], condition: { prop: 'groupBasedGrants', eq: true }, every: true },
  { kind: 'setting', types: ['entra-id'], condition: { prop: 'scimProvisioning', eq: true }, every: true },
  { kind: 'each-linked', types: ['entra-id'], from: ['databricks-workspace', 'unity-catalog'], to: ['databricks-workspace', 'unity-catalog'] },
);

/** Silver holds the masked columns, and time travel does not work on a table with column masks. */
const CAN_UNDO = all(
  { kind: 'setting', types: ['adls'], condition: { prop: 'softDelete', eq: true }, every: true },
  { kind: 'setting', types: ['delta-lake'], condition: { any: [{ prop: 'layer', eq: 'silver' }, { prop: 'timeTravelDays', gte: 7 }] }, every: true },
);
const SECOND_REGION = all(
  { kind: 'setting', types: ['adls'], condition: { prop: 'redundancy', in: ['GRS', 'RA-GRS'] }, every: true },
  { kind: 'setting', types: ['databricks-workspace'], condition: { prop: 'drPattern', neq: 'none' }, every: true },
);
const REHEARSED: StoryCheck = { kind: 'setting', types: ['databricks-workspace'], condition: { all: [{ prop: 'drPattern', neq: 'none' }, { prop: 'failoverTested', eq: true }] }, every: true };
const ONE_AT_A_TIME: StoryCheck = { kind: 'setting', types: ['databricks-workspace'], condition: { prop: 'drPattern', neq: 'active' }, every: true };

/** Only the private endpoints that reach the storage are checked; another service may have its own. */
const BAD_DOOR: PropertyCondition = { any: [{ prop: 'status', neq: 'approved' }, { prop: 'privateDns', neq: true }, { prop: 'endpoints', lte: 1 }, { prop: 'storageSubresources', neq: 'dfs-blob' }] };
const CLOSED = all(
  { kind: 'setting', types: ['adls'], condition: { prop: 'storagePublicAccess', eq: 'disabled' }, every: true },
  { kind: 'each-linked', types: ['adls'], from: ['private-link'], to: ['private-link'] },
  not(exists({ types: ['adls'], linkedFrom: { types: ['private-link'], where: BAD_DOOR } })),
  not(exists({ types: ['private-link'], where: BAD_DOOR, linkedFrom: { types: ['adls'] } })),
);
const SERVERLESS_INSIDE = all(
  { kind: 'each-linked', types: ['databricks-workspace'], from: ['databricks-ncc'], to: ['databricks-ncc'] },
  { kind: 'setting', types: ['databricks-ncc'], condition: { prop: 'privateEndpoints', gte: 2 }, every: true },
);
const WAREHOUSE_STOPS: StoryCheck = { kind: 'setting', types: ['dbsql-warehouse'], condition: { prop: 'autoStopMinutes', gte: 1 }, every: true };
const KNOWN_ADDRESSES: StoryCheck = { kind: 'setting', types: ['databricks-ncc'], condition: { prop: 'egressPolicy', eq: 'restricted' }, every: true };

// ── Designs ──────────────────────────────────────────────────────────────────

// The platform of Chapter 6 without its code and monitoring side, plus a customers table and the shop screen.
const customers: NodeSpec = { id: 'customers', type: 'delta-lake', x: 600, y: 560, label: 'Customers', props: { layer: 'silver' } };
const lowRejected: NodeSpec = { ...rejected, x: 450, y: 700 };
const sideVault: NodeSpec = { ...vault, x: -300 };
const lowJob: NodeSpec = { ...dailyJob, x: 300, y: 840 };
const warehouse: NodeSpec = { id: 'warehouse', type: 'dbsql-warehouse', x: 900, y: 560, label: 'SQL Warehouse', props: { size: '2XS', maxClusters: 1, hoursPerDay: 4 } };
const screen: NodeSpec = { id: 'screen', type: 'aibi-dashboards', x: 1200, y: 560, label: 'Shop screen', props: { viewers: 30, sharing: 'publisher' } };
const NODES = [supplier, adf, lake, daily, totals, customers, lowRejected, lowJob, host, governed, orders, sideVault, warehouse, screen];
const LINKS: Links = [
  ['supplier', 'adf'], ['adf', 'lake'], ['lake', 'daily'], ['daily', 'totals'], ['daily', 'customers'], ['daily', 'rejected'],
  ['totals', 'orders'], ['totals', 'warehouse'], ['customers', 'warehouse'], ['warehouse', 'screen'],
  ['job', 'daily'], ['job', 'orders'], ['workspace', 'daily'], ['workspace', 'orders'], ['workspace', 'warehouse'],
  ['catalog', 'totals'], ['catalog', 'customers'], ['catalog', 'rejected'], ['vault', 'adf'], ['vault', 'orders'],
];
const design = (name: string, nodes: NodeSpec[], links: Links) => inEnvironments(build(name, nodes, links), ...ALL_THREE);

const NAMED = swap(
  NODES,
  withProps(daily, { costAttribution: 'usage-policy' }),
  withProps(orders, { costAttribution: 'usage-policy' }),
  withProps(warehouse, { costAttribution: 'tags' }),
);
const mystery: NodeSpec = { id: 'mystery', type: 'databricks-compute', x: 0, y: 560, label: 'Cluster (2)', props: { computeType: 'all-purpose', workers: 2, minWorkers: 1, hoursPerDay: 3 } };
const MYSTERY_LINKS: Links = [...LINKS, ['lake', 'mystery'], ['workspace', 'mystery'], ['job', 'mystery']];
const L31_START = design('A man called Compute', [...NODES, mystery], MYSTERY_LINKS);
const L31_REF = design('A man called Compute', NAMED, LINKS);
const L31_FIXTURE = design('A man called Compute', swap(NAMED, withProps(warehouse, { costAttribution: 'none' })), LINKS);

const openLake = withProps(lake, { directAccess: 'broad' });
const loose = withProps(governed, { groupBasedGrants: false });
const L32_START = design('Happy birthday', swap(NAMED, openLake, loose), LINKS);
const entra: NodeSpec = { id: 'entra', type: 'entra-id', x: 0, y: 140 };
const maskedCatalog = withProps(governed, { columnMasks: true });
const ownEyes = withProps(screen, { sharing: 'viewer' });
const PRIVATE = [...swap(NAMED, withProps(lake, { directAccess: 'uc-only' }), maskedCatalog, ownEyes), entra];
const PRIVATE_LINKS: Links = [...LINKS, ['entra', 'workspace']];
const L32_REF = design('Happy birthday', PRIVATE, PRIVATE_LINKS);
const L32_FIXTURE = design('Happy birthday', swap(PRIVATE, screen), PRIVATE_LINKS);

const L33_START = design(
  'The Sunday question',
  swap(PRIVATE, withProps(lake, { directAccess: 'uc-only', softDelete: false }), withProps(totals, { timeTravelDays: 0 })),
  PRIVATE_LINKS,
);
const copiedLake = withProps(lake, { directAccess: 'uc-only', redundancy: 'GRS' });
const twinHost = withProps(host, { drPattern: 'passive', failoverTested: true });
const SAFE = swap(PRIVATE, copiedLake, twinHost);
const L33_REF = design('The Sunday question', SAFE, PRIVATE_LINKS);
const L33_FIXTURE = design('The Sunday question', swap(SAFE, withProps(copiedLake, { redundancy: 'ZRS' })), PRIVATE_LINKS);

const door: NodeSpec = { id: 'door', type: 'private-link', x: 0, y: 280, props: { endpoints: 2, dataProcessedTB: 1 } };
const ncc: NodeSpec = { id: 'ncc', type: 'databricks-ncc', x: 300, y: 140, props: { privateEndpoints: 2, dataProcessedTB: 1, egressPolicy: 'restricted' } };
const L34_START = design('The door to the street', SAFE, PRIVATE_LINKS);
const INDOORS = [...swap(SAFE, withProps(copiedLake, { storagePublicAccess: 'disabled' })), door, ncc];
const INDOOR_LINKS: Links = [...PRIVATE_LINKS, ['door', 'lake'], ['ncc', 'workspace']];
const L34_REF = design('The door to the street', INDOORS, INDOOR_LINKS);
const L34_FIXTURE = design('The door to the street', INDOORS, INDOOR_LINKS.filter(([s]) => s !== 'ncc'));

// Level 35: another platform with every problem of the chapter, and a warehouse that never stops.
const sleepless = withProps(warehouse, { hoursPerDay: 24, daysPerMonth: 30, autoStopMinutes: 0 });
const L35_START = design(
  'The folder',
  swap(NODES, withProps(openLake, { softDelete: false }), loose, sleepless, withProps(totals, { timeTravelDays: 0 })),
  LINKS,
);
const L35_REF = design('The folder', INDOORS, INDOOR_LINKS);
const L35_FIXTURE = design('The folder', swap(INDOORS, screen), INDOOR_LINKS);

// ── Goals shared by several levels ───────────────────────────────────────────

/** `kept` names what earlier levels fixed and this one has no goal about, so it cannot be undone. */
const stillRunsWith = (kept: StoryCheck[], extra: { en: string; es: string }, how: { en: string; es: string }): Goal => goal({
  id: 'still-runs',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: all(EVERYTHING_RUNS, ...kept),
  label: t('The totals, the supplier orders and the shop screen still work as before', 'Los totales, los pedidos al proveedor y la pantalla del local siguen funcionando como antes'),
  feedback: t(
    `Everything that worked at the start of the level has to keep working: the supplier’s prices, Daily totals, Customers, Rejected rows, Send orders with its password in Key Vault, and Shop screen through SQL Warehouse. Databricks Workspace and Unity Catalog have to stay on the canvas. Every step needs a job that starts it, and no step may add the same rows twice.${extra.en}`,
    `Todo lo que funcionaba al principio del nivel tiene que seguir funcionando: los precios del proveedor, Totales diarios, Clientes, Filas rechazadas, Enviar pedidos con su contraseña en Key Vault, y Pantalla del local a través de SQL Warehouse. Databricks Workspace y Unity Catalog tienen que quedar en el lienzo. Cada paso necesita un job que lo arranque, y ningún paso puede sumar dos veces las mismas filas.${extra.es}`,
  ),
  hints: hints(
    t('This level started with the daily work already running.', 'Este nivel empezó con el trabajo diario funcionando.'),
    t('Compare the connections and the settings with the ones the level started with. Restart level brings them back.', 'Compará las conexiones y las opciones con las del principio del nivel. Reiniciar nivel las recupera.'),
    t(
      `Connect Supplier API → Data Factory → Shop files → Daily pipeline → Daily totals → Send orders. Connect Daily pipeline → Customers and Rejected rows, Daily totals and Customers → SQL Warehouse → Shop screen, Daily job to Daily pipeline and Send orders, and Key Vault to Send orders. On Daily pipeline, keep “When a row breaks a rule” on Quarantine. Keep Databricks Workspace, and Unity Catalog connected to the three tables.${how.en}`,
      `Conectá API del proveedor → Data Factory → Archivos del negocio → Pipeline diario → Totales diarios → Enviar pedidos. Conectá Pipeline diario → Clientes y Filas rechazadas, Totales diarios y Clientes → SQL Warehouse → Pantalla del local, Job diario con Pipeline diario y con Enviar pedidos, y Key Vault con Enviar pedidos. En Pipeline diario, dejá “Cuando una fila no cumple una regla” en Quarantine. Dejá Databricks Workspace, y Unity Catalog conectado con las tres tablas.${how.es}`,
    ),
  ),
});
const NOTHING = { en: '', es: '' };
const stillRuns = stillRunsWith([], NOTHING, NOTHING);
const COSTS_KEPT = { en: ' Everything that runs code or queries has to keep its tag (level 31).', es: ' Todo lo que corre código o consultas tiene que conservar su etiqueta (nivel 31).' };
const CUSTOMERS_KEPT = {
  en: ' Customer data has to stay protected (level 32): masks in Unity Catalog, which has to be connected to every table, each viewer’s own permissions on Shop screen, and no direct access to the files.',
  es: ' Los datos de los clientes tienen que seguir protegidos (nivel 32): máscaras en Unity Catalog, que tiene que estar conectado con todas las tablas, los permisos de cada persona en Pantalla del local, y nada de acceso directo a los archivos.',
};
const RECOVERY_KEPT = {
  en: ' Soft delete, the table history and the second region have to stay as they were (level 33).',
  es: ' Soft delete, el historial de las tablas y la segunda región tienen que quedar como estaban (nivel 33).',
};
const COSTS_HOW = { en: ' Keep “Cost attributed with” as in level 31.', es: ' Dejá “Costo atribuido con” como en el nivel 31.' };
const CUSTOMERS_HOW = {
  en: ' Keep Column masks turned on, “Viewers query data with” on Each viewer’s own permissions, and Direct data access to the storage account on Only the Unity Catalog access connector.',
  es: ' Dejá Máscaras de columnas activado, “Quienes lo ven consultan los datos con” en Los permisos propios de cada persona, y Acceso directo a los datos de la cuenta de almacenamiento en Solo el access connector de Unity Catalog.',
};
const RECOVERY_HOW = {
  en: ' Keep Soft delete for blobs and containers turned on, Time-travel window at 7 or more on Daily totals and Rejected rows, Redundancy on GRS, and Disaster recovery on “Passive secondary region (customer-managed)”.',
  es: ' Dejá Soft delete para blobs y contenedores activado, Ventana de time travel en 7 o más en Totales diarios y Filas rechazadas, Redundancia en GRS, y Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)”.',
};
const joined = (...parts: { en: string; es: string }[]) => ({ en: parts.map((p) => p.en).join(''), es: parts.map((p) => p.es).join('') });
const CUSTOMERS_SAFE = [MASKED, VIEWER_DECIDES, NO_SIDE_DOOR];
const stillRuns32 = stillRunsWith([ATTRIBUTED], COSTS_KEPT, COSTS_HOW);
const stillRuns33 = stillRunsWith([ATTRIBUTED, ...CUSTOMERS_SAFE], joined(COSTS_KEPT, CUSTOMERS_KEPT), joined(COSTS_HOW, CUSTOMERS_HOW));
const stillRuns34 = stillRunsWith([ATTRIBUTED, ...CUSTOMERS_SAFE, CAN_UNDO, SECOND_REGION], joined(COSTS_KEPT, CUSTOMERS_KEPT, RECOVERY_KEPT), joined(COSTS_HOW, CUSTOMERS_HOW, RECOVERY_HOW));

const attributed = (h1: Goal['hints'][0], h3: Goal['hints'][2]): Goal => goal({
  id: 'whose-cost',
  category: 'flow',
  weight: 2,
  mandatory: true,
  check: ATTRIBUTED,
  label: t('The bill says who each compute cost belongs to', 'La factura dice de quién es cada gasto de cómputo'),
  feedback: t(
    'Everything that runs code or queries has to carry a tag, a label with the name of its team. Daily pipeline and Send orders are serverless: they get their tags from a serverless usage policy, a rule that adds them. SQL Warehouse, and any compute that is not serverless, takes custom tags.',
    'Todo lo que corre código o consultas tiene que llevar una etiqueta con el nombre de su equipo. Pipeline diario y Enviar pedidos son serverless: reciben sus etiquetas de una serverless usage policy, una regla que se las agrega. SQL Warehouse, y cualquier cómputo que no sea serverless, usa custom tags.',
  ),
  hints: hints(
    h1,
    t(
      'A tag is a label that appears on the bill next to a cost, such as “team: online shop”. It shows who spends. It does not limit how much.',
      'Una etiqueta aparece en la factura al lado de un gasto, por ejemplo “equipo: tienda online”. Muestra quién gasta. No limita cuánto.',
    ),
    h3,
  ),
});

const sideDoor: Goal = goal({
  id: 'side-door',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: NO_SIDE_DOOR,
  label: t('Nobody can read the files without going through Unity Catalog', 'Nadie puede leer los archivos sin pasar por Unity Catalog'),
  feedback: t(
    'Only Unity Catalog and Data Factory may have direct access to the storage. Data Factory needs it to write the supplier’s files. A person who has it can open the files and see the customers’ data without any mask.',
    'Solo Unity Catalog y Data Factory pueden tener acceso directo al almacenamiento. Data Factory lo necesita para escribir los archivos del proveedor. Una persona que lo tenga puede abrir los archivos y ver los datos de los clientes sin ninguna máscara.',
  ),
  hints: hints(
    t('The tables are made of files. Look at who can open those files.', 'Las tablas están hechas de archivos. Mirá quién puede abrir esos archivos.'),
    t('Unity Catalog’s rules work for whoever asks Databricks. They do not work for whoever opens the storage directly.', 'Las reglas de Unity Catalog valen para quien le pide los datos a Databricks. No valen para quien abre el almacenamiento directamente.'),
    t(
      'On Shop files, set Direct data access to the storage account to Only the Unity Catalog access connector.',
      'En Archivos del negocio, poné Acceso directo a los datos de la cuenta de almacenamiento en Solo el access connector de Unity Catalog.',
    ),
  ),
});

const groups = (h3: Goal['hints'][2]): Goal => goal({
  id: 'groups',
  category: 'practice',
  weight: 1,
  mandatory: false,
  check: GROUPS,
  label: t('Permissions go to groups, not to people', 'Los permisos se dan a grupos, no a personas'),
  feedback: t(
    'Unity Catalog has to give permissions only to groups. Microsoft Entra ID, the service that knows who works here, has to be connected to Databricks Workspace or to Unity Catalog and send it those groups.',
    'Unity Catalog tiene que dar permisos solo a grupos. Microsoft Entra ID, el servicio que sabe quién trabaja acá, tiene que estar conectado con Databricks Workspace o con Unity Catalog y mandarle esos grupos.',
  ),
  hints: hints(
    t('Think about what happens to the permissions when someone leaves the shop.', 'Pensá qué pasa con los permisos cuando alguien deja de trabajar en el local.'),
    t(
      'With groups, a person who changes jobs changes group, and nobody has to edit the permissions of each table. Entra ID keeps the list of people and groups.',
      'Con grupos, una persona que cambia de puesto cambia de grupo, y nadie tiene que cambiar los permisos de cada tabla. Entra ID guarda la lista de personas y grupos.',
    ),
    h3,
  ),
});

const canUndo: Goal = goal({
  id: 'undo',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: CAN_UNDO,
  label: t('What someone deletes by mistake can be brought back', 'Lo que alguien borra por error se puede recuperar'),
  feedback: t(
    'Shop files has to keep deleted files for a while. Daily totals and Rejected rows have to keep at least seven days of history. Customers does not need it, because Daily pipeline can build it again from Shop files.',
    'Archivos del negocio tiene que guardar los archivos borrados durante un tiempo. Totales diarios y Filas rechazadas tienen que guardar al menos siete días de historial. Clientes no lo necesita, porque Pipeline diario la puede armar de nuevo desde Archivos del negocio.',
  ),
  hints: hints(
    t('There are two things to bring back: the files and the tables. Each one has its own setting.', 'Hay dos cosas para recuperar: los archivos y las tablas. Cada una tiene su propia opción.'),
    t(
      'Soft delete keeps deleted files for some days. Time travel takes a table back to how it was on another day, but it does not work on tables with column masks, such as Customers. If someone deletes a whole table, Unity Catalog can bring it back for seven days.',
      'Soft delete guarda los archivos borrados durante unos días. Time travel hace que una tabla vuelva a estar como estaba otro día, pero no funciona en tablas con column masks, como Clientes. Si alguien borra una tabla entera, Unity Catalog la puede recuperar durante siete días.',
    ),
    t(
      'On Shop files, turn on Soft delete for blobs and containers. On Daily totals, set Time-travel window to 7, and keep it at 7 or more on Rejected rows.',
      'En Archivos del negocio, activá Soft delete para blobs y contenedores. En Totales diarios, poné Ventana de time travel en 7, y dejalo en 7 o más en Filas rechazadas.',
    ),
  ),
});

const secondRegion = (weight: number): Goal => goal({
  id: 'second-region',
  category: 'flow',
  weight,
  mandatory: true,
  check: SECOND_REGION,
  label: t('The platform can start again in another region', 'La plataforma puede volver a arrancar en otra región'),
  feedback: t(
    'Shop files has to copy its files to another region. Databricks Workspace needs a second workspace there, with a copy of the tables or a way to build them again. A region is a group of data centers in one part of the world.',
    'Archivos del negocio tiene que copiar sus archivos a otra región. Databricks Workspace necesita un segundo workspace ahí, con una copia de las tablas o una forma de armarlas de nuevo. Una región es un grupo de centros de datos en una parte del mundo.',
  ),
  hints: hints(
    t('Look at the settings of Shop files and of Databricks Workspace.', 'Mirá la configuración de Archivos del negocio y de Databricks Workspace.'),
    t(
      'Copies in the same region do not help when the whole region stops. GRS copies the files to another region. A job copies the tables too, but tables with masks, such as Customers, are built again from the files after the move. Mistakes are copied too, so soft delete is still needed.',
      'Las copias en la misma región no sirven cuando se cae la región entera. GRS copia los archivos a otra región. Un job copia también las tablas, pero las que tienen máscaras, como Clientes, se arman de nuevo desde los archivos después del cambio de región. Los errores también se copian, así que soft delete sigue haciendo falta.',
    ),
    t(
      'On Shop files, set Redundancy to “GRS — replicated to paired region”. On Databricks Workspace, set Disaster recovery to “Passive secondary region (customer-managed)”.',
      'En Archivos del negocio, poné Redundancia en “GRS — replicado en la región emparejada”. En Databricks Workspace, poné Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)”.',
    ),
  ),
});

const closed = (h3: Goal['hints'][2]): Goal => goal({
  id: 'closed',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: CLOSED,
  label: t('The storage does not answer from the internet', 'El almacenamiento no responde desde internet'),
  feedback: t(
    'Shop files has to have its public network access disabled and a Private Link connected to it. That Private Link has to be approved and have private DNS, which finds the private address. It also needs two private endpoints, one for each storage sub-resource (dfs and blob).',
    'Archivos del negocio tiene que tener deshabilitado el acceso desde la red pública y un Private Link conectado. Ese Private Link tiene que estar aprobado y tener DNS privado, que encuentra la dirección privada. También necesita dos private endpoints, uno para cada subrecurso del almacenamiento (dfs y blob).',
  ),
  hints: hints(
    t('Look at how Shop files can be reached. Then look in Network for something that gives it a private address.', 'Mirá cómo se puede llegar a Archivos del negocio. Después buscá en Network algo que le dé una dirección privada.'),
    t(
      'A private endpoint gives a service an address inside your own network. Then its public address can be turned off.',
      'Un private endpoint le da a un servicio una dirección adentro de tu propia red. Después se puede apagar su dirección pública.',
    ),
    h3,
  ),
});

const serverlessInside = (h3: Goal['hints'][2]): Goal => goal({
  id: 'serverless-inside',
  category: 'flow',
  weight: 1,
  mandatory: true,
  check: SERVERLESS_INSIDE,
  label: t('Serverless compute can still reach the storage', 'El cómputo serverless puede seguir llegando al almacenamiento'),
  feedback: t(
    'Daily pipeline, Send orders and SQL Warehouse run on serverless compute, outside your network. Serverless NCC has to be connected to Databricks Workspace, with two private endpoints to the storage.',
    'Pipeline diario, Enviar pedidos y SQL Warehouse corren en cómputo serverless, fuera de tu red. Serverless NCC tiene que estar conectado con Databricks Workspace, con dos private endpoints hacia el almacenamiento.',
  ),
  hints: hints(
    t('Think about which of our own components are left outside once the public address is off.', 'Pensá cuáles de nuestros propios componentes quedan afuera cuando se apaga la dirección pública.'),
    t(
      'Serverless compute runs in Databricks’ network, so the private endpoints of your network do not help it. It needs its own, and a Network Connectivity Configuration (NCC) creates them.',
      'El cómputo serverless corre en la red de Databricks, así que los private endpoints de tu red no le sirven. Necesita los suyos, y los crea una Network Connectivity Configuration (NCC).',
    ),
    h3,
  ),
});

const rowsByShop = {
  id: 'rows-by-shop',
  check: { kind: 'setting', types: ['unity-catalog'], condition: { any: [{ prop: 'rowFilters', eq: true }, { prop: 'abacPolicies', eq: true }] } } as StoryCheck,
  label: t('Each shop sees only its own customers (Row filters).', 'Cada local ve solo sus propios clientes (Filtros de filas).'),
};

const rehearsedBonus = { id: 'rehearsed', check: REHEARSED, label: t('Practise the move to the other region before you need it (Failover tested).', 'Practicá el paso a la otra región antes de necesitarlo (Failover probado).') };
const addressesBonus = {
  id: 'known-addresses',
  check: KNOWN_ADDRESSES,
  label: t('Let serverless code connect only to approved addresses (Serverless network policy).', 'Dejá que el código serverless se conecte solo a direcciones aprobadas (Política de red serverless).'),
};

/** Levels 34 and 35: the budget, plus two costs that the estimate does not show. */
const leanBudget = (h2: Goal['hints'][1], h3: Goal['hints'][2]): Goal => {
  const base = withinBudget({ en: '800', es: '800' }, h2, h3);
  return {
    ...base,
    check: all(base.check, any({ kind: 'absent', types: ['databricks-workspace'] }, ONE_AT_A_TIME), any({ kind: 'absent', types: ['dbsql-warehouse'] }, WAREHOUSE_STOPS)),
    label: t('The platform costs US$800 a month or less, and nothing runs when it is not needed', 'La plataforma cuesta US$800 por mes o menos, y nada queda prendido cuando no hace falta'),
    feedback: t(
      'The estimated cost has to be US$800 a month or less, with every environment included. SQL Warehouse has to stop by itself when nobody uses it. The second region must not run all the time: the estimate does not show it, but two active regions cost about twice as much.',
      'El costo estimado tiene que ser de US$800 por mes o menos, con todos los entornos incluidos. SQL Warehouse tiene que apagarse solo cuando nadie lo usa. La segunda región no puede funcionar todo el tiempo: la estimación no lo muestra, pero dos regiones activas cuestan más o menos el doble.',
    ),
  };
};

const nccSetup = t(
  'Add Serverless NCC and connect Serverless NCC → Databricks Workspace. Keep Private endpoints at 2.',
  'Agregá Serverless NCC y conectá Serverless NCC → Databricks Workspace. Dejá Private endpoints en 2.',
);
const doorSetup = t(
  'Add Private Link and connect Private Link → Shop files. Set Private endpoints to 2. Keep Connection status on Approved, Private DNS zones configured turned on, and Storage sub-resources on dfs and blob. On Shop files, set Public network access to Disabled.',
  'Agregá Private Link y conectá Private Link → Archivos del negocio. Poné Private endpoints en 2. Dejá Estado de la conexión en Aprobada, Zonas de DNS privado configuradas activado, y Sub-recursos de almacenamiento en dfs y blob. En Archivos del negocio, poné Acceso desde la red pública en Deshabilitado.',
);
const groupsSetup = t(
  'On Unity Catalog, turn on Grants to groups only. Add Entra ID, connect Entra ID → Databricks Workspace, and keep Automatic group provisioning into Databricks turned on.',
  'En Unity Catalog, activá Permisos solo a grupos. Agregá Entra ID, conectá Entra ID → Databricks Workspace, y dejá activado Provisión automática de grupos en Databricks.',
);

// ── Levels ───────────────────────────────────────────────────────────────────

const L31: Level = {
  id: 'L31',
  chapter: 7,
  boss: false,
  npc: 'victor',
  title: t('A man called Compute', 'Un tal Compute'),
  concept: t('Cost attribution: every cost has an owner', 'Atribución de costos: cada gasto tiene dueño'),
  dialogue: {
    intro: [
      t(
        'Good morning, Ada. On the first day I ask eleven questions. After that, one a day. Today’s question: who spent this?',
        'Buen día, Ada. El primer día hago once preguntas. Después, una por día. La de hoy: ¿quién gastó esto?',
      ),
      {
        ...t(
          'The bill says “Compute”. I don’t know anyone called Compute.',
          'La factura dice “Compute”. No conozco a ningún Compute.',
        ),
        speaker: 'marta',
      },
      { ...t('Maybe he works in Rosario! I haven’t met everyone yet!', '¡Capaz que trabaja en Rosario! ¡Todavía no los conozco a todos!'), speaker: 'nico' },
      t(
        'There is also a cluster that reads every file, every day, and writes nothing. I would like to know what it is for.',
        'También hay un cluster que lee todos los archivos, todos los días, y no escribe nada. Me gustaría saber para qué está.',
      ),
      {
        ...t(
          'To make room, I left the code and the monitoring out of the drawing. They are still there. The shop screen is used Monday to Friday. The limit is US$750 a month.',
          'Para hacer lugar, no dibujé el código ni el monitoreo. Siguen estando. La pantalla del local se usa de lunes a viernes. El límite es US$750 por mes.',
        ),
        speaker: 'ada',
      },
    ],
    success: [
      { ...t('The cluster was my cousin’s.', 'El cluster era de mi primo.'), speaker: 'rulo' },
      { ...t('I have sent him the bill. By registered post.', 'Le mandé la factura. Por carta documento.'), speaker: 'marta' },
      t('Good. Until tomorrow.', 'Bien. Hasta mañana.'),
    ],
    failure: [{ ...t('The new bill is here. Mr. Compute has been busy.', 'Llegó la factura nueva. El señor Compute anduvo ocupado.'), speaker: 'marta' }],
  },
  unlocked: [],
  shownSettings: ['costAttribution'],
  start: L31_START,
  budgetUSD: 750,
  goals: [
    attributed(
      t('Look for every component that runs code or queries, and look at its settings.', 'Buscá todos los componentes que corren código o consultas, y mirá su configuración.'),
      t(
        'Set “Cost attributed with” to Serverless usage policy on Daily pipeline and Send orders, and to Custom tags on SQL Warehouse. Do the same on Cluster (2), or delete it.',
        'Poné “Costo atribuido con” en Serverless usage policy en Pipeline diario y Enviar pedidos, y en Custom tags en SQL Warehouse. Hacé lo mismo en Cluster (2), o borralo.',
      ),
    ),
    stillRuns,
    withinBudget(
      { en: '750', es: '750' },
      t('A component that reads data and writes nothing costs money and changes nothing.', 'Un componente que lee datos y no escribe nada cuesta plata y no cambia nada.'),
      t('Delete Cluster (2).', 'Borrá Cluster (2).'),
    ),
  ],
  simplicity: SIMPLICITY,
  bonus: [],
  reference: L31_REF,
  failedFixture: { design: L31_FIXTURE, failsGoal: 'whose-cost' },
};

const L32: Level = {
  id: 'L32',
  chapter: 7,
  boss: false,
  npc: 'vale',
  title: t('Happy birthday', 'Feliz cumpleaños'),
  concept: t('Access: each person sees only what their work needs', 'Acceso: cada persona ve solo lo que necesita para su trabajo'),
  dialogue: {
    intro: [
      t('A customer called me, super confused. Rulo had phoned her to wish her a happy birthday. She doesn’t know Rulo!', 'Me llamó una clienta, súper confundida. Rulo la había llamado para desearle feliz cumpleaños. ¡Ella no conoce a Rulo!'),
      { ...t('It was on the shop screen. The date and the phone number. We talked for twenty minutes.', 'Estaba en la pantalla del local. La fecha y el teléfono. Hablamos veinte minutos.'), speaker: 'rulo' },
      { ...t('Today’s question: who else can see that screen?', 'La pregunta de hoy: ¿quién más puede ver esa pantalla?'), speaker: 'victor' },
      { ...t('Everyone! It’s next to the coffee machine!', '¡Todos! ¡Está al lado de la máquina de café!'), speaker: 'nico' },
    ],
    success: [
      { ...t('Now I see little stars where the phone number was.', 'Ahora veo estrellitas donde estaba el teléfono.'), speaker: 'rulo' },
      { ...t('Good. Until tomorrow.', 'Bien. Hasta mañana.'), speaker: 'victor' },
      { ...t('She called me back.', 'Después me llamó ella.'), speaker: 'rulo' },
    ],
    failure: [{ ...t('Tomorrow is Victor’s birthday. I have his number.', 'Mañana cumple años Victor. Tengo su número.'), speaker: 'rulo' }],
  },
  unlocked: ['entra-id'],
  start: L32_START,
  goals: [
    goal({
      id: 'masked',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: MASKED,
      label: t('Phone numbers and birthdays are hidden from people who do not need them', 'Los teléfonos y los cumpleaños están ocultos para quien no los necesita'),
      feedback: t(
        'Unity Catalog has to hide those columns with column masks, which change what a person sees in a column. ABAC policies, which apply masks by tag, also work. Unity Catalog has to be connected to every table.',
        'Unity Catalog tiene que ocultar esas columnas con column masks, que cambian lo que una persona ve en una columna. También sirven las ABAC policies, que aplican máscaras según una etiqueta. Unity Catalog tiene que estar conectado con todas las tablas.',
      ),
      hints: hints(
        t('Look at the component that holds the permissions of the tables.', 'Mirá el componente que tiene los permisos de las tablas.'),
        t('A column mask changes what a person sees in a column. The data in the table stays the same.', 'Una column mask cambia lo que una persona ve en una columna. Los datos de la tabla no cambian.'),
        t('On Unity Catalog, turn on Column masks. Keep its arrows to Daily totals, Customers and Rejected rows.', 'En Unity Catalog, activá Máscaras de columnas. Dejá sus flechas hacia Totales diarios, Clientes y Filas rechazadas.'),
      ),
    }),
    goal({
      id: 'own-eyes',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: VIEWER_DECIDES,
      label: t('The shop screen applies the permissions of the person who looks at it', 'La pantalla del local aplica los permisos de quien la mira'),
      feedback: t(
        'Shop screen has to query the data with each viewer’s own permissions. With the publisher’s permissions, everyone sees what the person who published the screen can see, even the columns that should be hidden from them.',
        'Pantalla del local tiene que consultar los datos con los permisos de cada persona que mira. Con los permisos de quien la publicó, todos ven lo mismo que puede ver esa persona, incluso las columnas que deberían estar ocultas para ellos.',
      ),
      hints: hints(
        t('A mask depends on who asks for the data. Look at who asks when someone opens the screen.', 'Una máscara depende de quién pide los datos. Mirá quién los pide cuando alguien abre la pantalla.'),
        t('A dashboard can ask for the data as the person who published it, or as the person who is looking. On a shared screen, the permissions are those of the account that is signed in.', 'Un dashboard puede pedir los datos como la persona que lo publicó, o como la persona que lo está mirando. En una pantalla compartida, valen los permisos de la cuenta que inició sesión.'),
        t('On Shop screen, set “Viewers query data with” to Each viewer’s own permissions.', 'En Pantalla del local, poné “Quienes lo ven consultan los datos con” en Los permisos propios de cada persona.'),
      ),
    }),
    sideDoor,
    stillRuns32,
    groups(groupsSetup),
  ],
  simplicity: SIMPLICITY,
  bonus: [rowsByShop],
  reference: L32_REF,
  failedFixture: { design: L32_FIXTURE, failsGoal: 'own-eyes' },
};

const L33: Level = {
  id: 'L33',
  chapter: 7,
  boss: false,
  npc: 'victor',
  title: t('The Sunday question', 'La pregunta del domingo'),
  concept: t('Recovery: after a mistake or an outage, the data comes back', 'Recuperación: después de un error o de una caída, los datos vuelven'),
  dialogue: {
    intro: [
      t(
        'Today’s question is an old one. Someone deletes everything on a Sunday. What happens on Monday?',
        'La pregunta de hoy es vieja. Alguien borra todo un domingo. ¿Qué pasa el lunes?',
      ),
      { ...t('The platform comes back from the code! We did that already!', '¡La plataforma se vuelve a armar desde el código! ¡Eso ya lo hicimos!'), speaker: 'nico' },
      t('The platform, yes. And three years of sales?', 'La plataforma, sí. ¿Y los tres años de ventas?'),
      { ...t('…', '…'), speaker: 'nico' },
      {
        ...t(
          'I can do one day by hand, not two. That goes for a mistake, and also if the whole region goes down. But I am not paying for two platforms that run at the same time.',
          'Puedo hacer un día a mano, dos no. Eso vale para un error, y también si se cae la región entera. Pero no voy a pagar dos plataformas funcionando al mismo tiempo.',
        ),
        speaker: 'marta',
      },
    ],
    success: [
      t('I deleted a table on Sunday. Just to see.', 'El domingo borré una tabla. Para ver.'),
      { ...t('That was you?!', '¡¿Fuiste vos?!'), speaker: 'nico' },
      t('It was back in four minutes. I wrote it down.', 'En cuatro minutos estaba de vuelta. Lo anoté.'),
    ],
    failure: [{ ...t('It’s Monday. Marta has started counting by hand. Don’t talk to her.', 'Es lunes. Marta empezó a contar a mano. No le hables.'), speaker: 'nico' }],
  },
  unlocked: [],
  start: L33_START,
  goals: [
    canUndo,
    secondRegion(1),
    stillRuns33,
    goal({
      id: 'rehearsed',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: REHEARSED,
      label: t('Someone has already practised the move to the other region', 'Alguien ya practicó el paso a la otra región'),
      feedback: t(
        'The move to the second region has to exist and be tested. A plan that nobody has tried usually fails because of something small, such as a password that was not copied.',
        'El paso a la segunda región tiene que existir y estar probado. Un plan que nadie probó suele fallar por algo chico, como una contraseña que no se copió.',
      ),
      hints: hints(
        t('Look at Databricks Workspace, after you choose how it recovers.', 'Mirá Databricks Workspace, después de elegir cómo se recupera.'),
        t('Moving the work to the other region is called a failover.', 'Pasar el trabajo a la otra región se llama failover.'),
        t('On Databricks Workspace, set Disaster recovery to “Passive secondary region (customer-managed)” and turn on Failover tested.', 'En Databricks Workspace, poné Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)” y activá Failover probado.'),
      ),
    }),
    goal({
      id: 'one-at-a-time',
      category: 'cost',
      weight: 1,
      mandatory: false,
      check: ONE_AT_A_TIME,
      label: t('Only one of the two platforms runs at a time', 'Solo una de las dos plataformas funciona a la vez'),
      feedback: t(
        'The second region has to wait until it is needed. Two active regions recover faster, but the shops can wait one day, and two platforms cost about twice as much.',
        'La segunda región tiene que esperar hasta que haga falta. Dos regiones activas se recuperan más rápido, pero los locales pueden esperar un día, y dos plataformas cuestan más o menos el doble.',
      ),
      hints: hints(
        t('Read again how long Marta can work by hand.', 'Volvé a leer cuánto tiempo puede trabajar a mano Marta.'),
        t('A passive region is ready but does not run. An active one runs all the time.', 'Una región pasiva está lista pero no funciona. Una activa funciona todo el tiempo.'),
        t('On Databricks Workspace, set Disaster recovery to “Passive secondary region (customer-managed)”.', 'En Databricks Workspace, poné Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)”.'),
      ),
    }),
  ],
  simplicity: SIMPLICITY,
  bonus: [dataHistory],
  reference: L33_REF,
  failedFixture: { design: L33_FIXTURE, failsGoal: 'second-region' },
};

const L34: Level = {
  id: 'L34',
  chapter: 7,
  boss: false,
  npc: 'victor',
  title: t('The door to the street', 'La puerta de calle'),
  concept: t('Private networking: the data has no public address', 'Red privada: los datos no tienen dirección pública'),
  dialogue: {
    intro: [
      t(
        'I am in a café two streets away. From here I can reach your storage. It asks for a password, but it answers. Today’s question: who else does it answer?',
        'Estoy en un café a dos cuadras. Desde acá llego a tu almacenamiento. Me pide una contraseña, pero me responde. La pregunta de hoy: ¿a quién más le responde?',
      ),
      { ...t('Is the coffee good?', '¿Es rico el café?'), speaker: 'nico' },
      { ...t('My warehouse has one door. It doesn’t face the street.', 'Mi depósito tiene una sola puerta. No da a la calle.'), speaker: 'rulo' },
      {
        ...t(
          'If I turn off the public address, our own serverless compute stays outside too. It doesn’t run in our network. In the drawing, Private Link also stands for the private connection of Data Factory. The limit is now US$800 a month.',
          'Si apago la dirección pública, nuestro propio cómputo serverless también queda afuera. No corre en nuestra red. En el dibujo, Private Link también representa la conexión privada de Data Factory. Ahora el límite es US$800 por mes.',
        ),
        speaker: 'ada',
      },
    ],
    success: [
      t('I went back to the café. Nothing answered. I had a second coffee.', 'Volví al café. No me respondió nadie. Me tomé otro café.'),
      { ...t('Good door.', 'Buena puerta.'), speaker: 'rulo' },
    ],
    failure: [{ ...t('I asked Victor how it’s going. He ordered another coffee.', 'Le pregunté a Victor cómo va. Pidió otro café.'), speaker: 'nico' }],
  },
  unlocked: ['private-link', 'databricks-ncc'],
  shownSettings: ['storagePublicAccess'],
  start: L34_START,
  budgetUSD: 800,
  goals: [
    closed(doorSetup),
    serverlessInside(nccSetup),
    stillRuns34,
    goal({
      id: 'known-addresses',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: KNOWN_ADDRESSES,
      label: t('The code can only connect to addresses that someone approved', 'El código solo se puede conectar con direcciones que alguien aprobó'),
      feedback: t(
        'Serverless NCC has to restrict where serverless compute can connect. Without that, code that should not be there can send the customers’ data anywhere on the internet.',
        'Serverless NCC tiene que limitar con qué se puede conectar el cómputo serverless. Sin eso, código que no debería estar ahí puede mandar los datos de los clientes a cualquier lugar de internet.',
      ),
      hints: hints(
        t('Private endpoints control how the storage is reached. Now think about where the code can send data. Look at the settings of Serverless NCC.', 'Los private endpoints controlan cómo se llega al almacenamiento. Ahora pensá a dónde puede mandar datos el código. Mirá la configuración de Serverless NCC.'),
        t('A network policy is a list of the destinations that serverless compute may use, such as the supplier’s address.', 'Una network policy es una lista de los destinos que puede usar el cómputo serverless, como la dirección del proveedor.'),
        t('On Serverless NCC, set Serverless network policy to Restricted to approved destinations.', 'En Serverless NCC, poné Política de red serverless en Restringido a destinos aprobados.'),
      ),
    }),
    leanBudget(
      t('Private endpoints are charged by the hour, and the data that goes through them by the gigabyte.', 'Los private endpoints se cobran por hora, y los datos que pasan por ellos, por gigabyte.'),
      t(
        'On Private Link, set Private endpoints to 2 and Data processed per month to 1. On Serverless NCC, set Data processed per month to 1 and keep Private endpoints at 2. Keep Auto stop after at 10 on SQL Warehouse, and Disaster recovery on “Passive secondary region (customer-managed)”.',
        'En Private Link, poné Private endpoints en 2 y Datos procesados por mes en 1. En Serverless NCC, poné Datos procesados por mes en 1 y dejá Private endpoints en 2. Dejá Apagado automático después de en 10 en SQL Warehouse, y Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)”.',
      ),
    ),
  ],
  simplicity: SIMPLICITY,
  bonus: [],
  reference: L34_REF,
  failedFixture: { design: L34_FIXTURE, failsGoal: 'serverless-inside' },
};

const L35: Level = {
  id: 'L35',
  chapter: 7,
  boss: true,
  npc: 'victor',
  title: t('The folder', 'La carpeta'),
  concept: t('Everything from Chapter 7, together', 'Todo el capítulo 7, junto'),
  dialogue: {
    intro: [
      t(
        'I have no question today. I have decided. I am putting in the money: thirty shops, all on what you built.',
        'Hoy no tengo pregunta. Ya decidí. Pongo la plata: treinta locales, todos sobre lo que armaste.',
      ),
      { ...t('Thirty! We have four!', '¡Treinta! ¡Tenemos cuatro!'), speaker: 'nico' },
      {
        ...t(
          'The next one is in Montevideo. I looked at its platform. Nobody knows who spends, everyone sees the customers, there are no copies, and it answers from the internet. It’s super complete!',
          'El próximo está en Montevideo. Miré su plataforma. Nadie sabe quién gasta, todos ven los clientes, no hay copias y responde desde internet. ¡Es súper completa!',
        ),
        speaker: 'vale',
      },
      { ...t('A cousin?', '¿Un primo?'), speaker: 'rulo' },
      { ...t('A consulting firm.', 'Una consultora.'), speaker: 'vale' },
      { ...t('US$800 a month. The shop screen is used four hours a day, Monday to Friday. I counted.', 'US$800 por mes. La pantalla del local la miran cuatro horas por día, de lunes a viernes. Las conté.'), speaker: 'marta' },
    ],
    success: [
      { ...t('I checked the numbers. It adds up. To the cent.', 'Revisé los números. Cierra. Al centavo.'), speaker: 'marta' },
      t('Then I can retire. The card I left you was not mine, Ada. Look at the back.', 'Entonces me puedo jubilar. La tarjeta que te dejé no era mía, Ada. Mirá el dorso.'),
      { ...t('It has your name on it! Ada, Principal Architect!', '¡Tiene tu nombre! ¡Ada, Principal Architect!'), speaker: 'nico' },
      t(
        'And in the folder there is one page. A file server, an arrow and a storage account. It is the first thing you drew. Nico sent it to me.',
        'Y en la carpeta hay una sola hoja. Un servidor de archivos, una flecha y un almacenamiento. Es lo primero que dibujaste. Me la mandó Nico.',
      ),
      { ...t('I kept it! The first thing we never lost!', '¡La guardé! ¡Lo primero que no perdimos nunca!'), speaker: 'nico' },
      { ...t('So. What do we build next?', 'Bueno. ¿Qué armamos ahora?'), speaker: 'ada' },
    ],
    failure: [t('Take your time. I have not closed the folder.', 'Tomate tu tiempo. Todavía no cerré la carpeta.')],
  },
  unlocked: [],
  start: L35_START,
  budgetUSD: 800,
  goals: [
    attributed(
      t('Remember level 31. Three components run code or queries.', 'Acordate del nivel 31. Hay tres componentes que corren código o consultas.'),
      t(
        'Set “Cost attributed with” to Serverless usage policy on Daily pipeline and Send orders, and to Custom tags on SQL Warehouse.',
        'Poné “Costo atribuido con” en Serverless usage policy en Pipeline diario y Enviar pedidos, y en Custom tags en SQL Warehouse.',
      ),
    ),
    goal({
      id: 'customers-hidden',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: all(MASKED, VIEWER_DECIDES),
      label: t('Each person sees only the customer data they need', 'Cada persona ve solo los datos de clientes que necesita'),
      feedback: t(
        'Unity Catalog has to hide the private columns with column masks, or with ABAC policies, which apply masks by tag, and be connected to every table. Shop screen has to query the data with each viewer’s own permissions.',
        'Unity Catalog tiene que ocultar las columnas privadas con column masks, o con ABAC policies, que aplican máscaras según una etiqueta, y estar conectado con todas las tablas. Pantalla del local tiene que consultar los datos con los permisos de cada persona que mira.',
      ),
      hints: hints(
        t('Remember level 32. There are two settings, in two components.', 'Acordate del nivel 32. Son dos opciones, en dos componentes.'),
        t('A mask depends on who asks for the data, so the screen has to ask as the person who is looking.', 'Una máscara depende de quién pide los datos, así que la pantalla los tiene que pedir como la persona que está mirando.'),
        t(
          'On Unity Catalog, turn on Column masks and keep its arrows to the three tables. On Shop screen, set “Viewers query data with” to Each viewer’s own permissions.',
          'En Unity Catalog, activá Máscaras de columnas y dejá sus flechas hacia las tres tablas. En Pantalla del local, poné “Quienes lo ven consultan los datos con” en Los permisos propios de cada persona.',
        ),
      ),
    }),
    sideDoor,
    canUndo,
    secondRegion(1),
    closed(doorSetup),
    serverlessInside(nccSetup),
    stillRuns,
    groups(groupsSetup),
    leanBudget(
      t('A SQL Warehouse that never stops costs money all night. Private endpoints also cost by the hour.', 'Un SQL Warehouse que no para nunca cuesta plata toda la noche. Los private endpoints también se cobran por hora.'),
      t(
        'On SQL Warehouse, set Auto stop after to 10, Active hours per day to 4 and Active days per month to 22. On Databricks Workspace, set Disaster recovery to “Passive secondary region (customer-managed)”. On Private Link, set Private endpoints to 2. On Private Link and Serverless NCC, set Data processed per month to 1.',
        'En SQL Warehouse, poné Apagado automático después de en 10, Horas activas por día en 4 y Días activos por mes en 22. En Databricks Workspace, poné Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)”. En Private Link, poné Private endpoints en 2. En Private Link y Serverless NCC, poné Datos procesados por mes en 1.',
      ),
    ),
  ],
  simplicity: SIMPLICITY,
  bonus: [rowsByShop, dataHistory, rehearsedBonus, addressesBonus],
  reference: L35_REF,
  failedFixture: { design: L35_FIXTURE, failsGoal: 'customers-hidden' },
};

export const CHAPTER_7: Level[] = [L31, L32, L33, L34, L35];
