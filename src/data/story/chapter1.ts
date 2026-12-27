/**
 * Chapter 1 (Novice): source, destination, connections, batch ingestion, formats.
 * Written from LEVELS.md, which is the source of truth for the text and the checks; change both
 * together. Designs here are shared constants: copy one (structuredClone) before editing it.
 */
import type { Level, StoryCheck } from '../../types/story';
import { ADF_DAILY, ADF_ONCE, COMPUTE_SHORT, METHODS_MATCH, SFTP, SHOP, SHOP_FETCHED, SIMPLICITY, build, goal, hints, t, type NodeSpec } from './authoring';

// Positions on the canvas, left to right in the direction data moves.
const till: NodeSpec = { id: 'till', type: 'source-sftp', x: 0, y: 0, label: 'Till export', props: SFTP };
const stock: NodeSpec = { id: 'stock', type: 'source-sftp', x: 0, y: 140, label: 'Stock export', props: SFTP };
const shop: NodeSpec = { id: 'shop', type: 'source-rest-api', x: 0, y: 280, label: 'Online shop API', props: SHOP };
const shopFetched: NodeSpec = { ...shop, props: SHOP_FETCHED };
const adf: NodeSpec = { id: 'adf', type: 'adf', x: 300, y: 280, props: ADF_DAILY };
const lake: NodeSpec = { id: 'lake', type: 'adls', x: 600, y: 140 };
const compute: NodeSpec = { id: 'compute', type: 'serverless-compute', x: 900, y: 140, props: { hoursPerDay: 1 } };
const table: NodeSpec = { id: 'table', type: 'delta-lake', x: 1200, y: 140 };
// The Databricks platform Serverless Compute runs in, pre-placed from L04 on so the Free Mode dependency checks pass.
const workspace: NodeSpec = { id: 'workspace', type: 'databricks-workspace', x: 900, y: 0 };
const catalog: NodeSpec = { id: 'catalog', type: 'unity-catalog', x: 1200, y: 0 };
const PLATFORM_LINKS: [string, string][] = [['workspace', 'compute'], ['catalog', 'table']];

// ── Checks shared by several levels ──────────────────────────────────────────

const NO_REVERSED: StoryCheck = { kind: 'no-finding', ruleId: 'graph-hygiene', idPrefix: 'reversed:', atLeast: 'recommendation' };
const FETCHED: StoryCheck = {
  kind: 'all',
  checks: [
    { kind: 'lesson', check: { kind: 'edge', from: ['source-rest-api'], to: ['adf'] } },
    { kind: 'lesson', check: { kind: 'path', from: ['adf'], to: ['adls'] } },
  ],
};
/** The files are read by the same step that writes the table, so two unrelated halves do not count. */
const TABLE_BUILT: StoryCheck = { kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute'] }, { types: ['delta-lake'] }] };
/** One table with everything. A file in a storage account that no step reads never gets to it. */
const SOURCES_IN_TABLE: StoryCheck = { kind: 'each-reaches', from: ['source-sftp', 'source-rest-api'], to: { types: ['delta-lake'] } };
/** Once compute is unlocked, custom code on it can call the API as well as Data Factory can. */
const API_FETCHED: StoryCheck = { kind: 'each-linked', types: ['source-rest-api'], to: ['adf', 'serverless-compute'] };
const ADF_ONCE_IF_USED: StoryCheck = { kind: 'any', checks: [{ kind: 'absent', types: ['adf'] }, ADF_ONCE] };
const LRS: StoryCheck = { kind: 'setting', types: ['adls'], condition: { prop: 'redundancy', eq: 'LRS' } };
const MONTH_HISTORY: StoryCheck = { kind: 'setting', types: ['delta-lake'], condition: { prop: 'timeTravelDays', gte: 30 } };

// ── Designs ──────────────────────────────────────────────────────────────────

const L01_REF = build('From here to there', [till, lake], [['till', 'lake']]);
const L02_START = build('Two files, one direction', [till, stock, lake], [['till', 'lake']]);
const L02_REF = build('Two files, one direction', [till, stock, lake], [['till', 'lake'], ['stock', 'lake']]);
const L03_START = build('Someone has to go get it', [till, stock, shop, lake], [['till', 'lake'], ['stock', 'lake']]);
const L03_LINKS: [string, string][] = [['till', 'lake'], ['stock', 'lake'], ['shop', 'adf'], ['adf', 'lake']];
const L03_REF = build('Someone has to go get it', [till, stock, shopFetched, adf, lake], L03_LINKS);
const L04_START = build('The spreadsheet that broke', [till, stock, shopFetched, adf, lake, workspace, catalog], L03_LINKS);
const L04_REF = build(
  'The spreadsheet that broke',
  [till, stock, shopFetched, adf, lake, workspace, catalog, compute, table],
  [...L03_LINKS, ['lake', 'compute'], ['compute', 'table'], ...PLATFORM_LINKS],
);

// Level 5: two tills, stock and the shop; the rest of the flow sits a row lower to make room.
const tillPalermo: NodeSpec = { ...till, id: 'till-palermo', label: 'Till export · Palermo' };
const tillBelgrano: NodeSpec = { ...till, id: 'till-belgrano', y: 140, label: 'Till export · Belgrano' };
const stock5: NodeSpec = { ...stock, y: 280 };
const shop5: NodeSpec = { ...shop, y: 420 };
const lower = (n: NodeSpec): NodeSpec => ({ ...n, y: n.y + 70 });
const L05_START = build('Opening day', [tillPalermo, tillBelgrano, stock5, shop5, lower(workspace), lower(catalog)], []);
const L05_EXPORTS: [string, string][] = [['till-palermo', 'lake'], ['till-belgrano', 'lake'], ['stock', 'lake']];
const L05_REF = build(
  'Opening day',
  [tillPalermo, tillBelgrano, stock5, { ...shop5, props: SHOP_FETCHED }, { ...adf, y: 420 }, lower(lake), lower(workspace), lower(catalog), lower(compute), lower(table)],
  [...L05_EXPORTS, ['shop', 'adf'], ['adf', 'lake'], ['lake', 'compute'], ['compute', 'table'], ...PLATFORM_LINKS],
);
const L05_FIXTURE = build(
  'Opening day',
  [tillPalermo, tillBelgrano, stock5, shop5, lower(lake), lower(workspace), lower(catalog), lower(compute), lower(table)],
  [...L05_EXPORTS, ['shop', 'lake'], ['lake', 'compute'], ['compute', 'table'], ...PLATFORM_LINKS],
);

// ── Levels ───────────────────────────────────────────────────────────────────

const L01: Level = {
  id: 'L01',
  chapter: 1,
  boss: false,
  npc: 'nico',
  title: t('From here to there', 'De acá para allá'),
  concept: t('A source and a destination', 'Un origen y un destino'),
  dialogue: {
    intro: [
      t('Ada! You’re a lifesaver. Every night my till drops a sales file on that little server.', '¡Ada! Me salvás la vida. Todas las noches la caja deja un archivo de ventas en ese servidorcito.'),
      t('Problem is, the server throws away anything older than a week. Last month I lost the whole Black Friday.', 'El tema es que el servidor borra todo lo que tiene más de una semana. El mes pasado perdí todo el Black Friday.'),
      t('I just need those files to live somewhere they won’t disappear. Can you set that up?', 'Necesito que esos archivos vivan en algún lugar donde no desaparezcan. ¿Me lo armás?'),
    ],
    success: [t('That’s it? They just go there now and stay? Ada, you’re a genius.', '¿Eso es todo? ¿Ahora van ahí y se quedan? Ada, sos lo más.')],
    failure: [t('Hmm, I still don’t see where the files end up.', 'Mmm, todavía no veo dónde terminan los archivos.')],
  },
  unlocked: ['source-sftp', 'adls'],
  start: build('From here to there', [till], []),
  goals: [
    goal({
      id: 'connect',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: { kind: 'lesson', check: { kind: 'path', from: ['source-sftp'], to: ['adls'] } },
      label: t('Get the till files into storage', 'Llevá los archivos de la caja a un almacenamiento'),
      feedback: t(
        'The files still have nowhere to go. Until they reach storage, the server keeps deleting Nico’s history.',
        'Los archivos todavía no tienen adónde ir. Hasta que lleguen a un almacenamiento, el servidor sigue borrando el historial de Nico.',
      ),
      hints: hints(
        t('Nico needs a place where files stay. Look in the Storage category.', 'Nico necesita un lugar donde los archivos queden guardados. Mirá en la categoría Almacenamiento.'),
        t('Azure Data Lake Storage Gen2 keeps files for as long as you want. Add it to the canvas.', 'Azure Data Lake Storage Gen2 guarda archivos todo el tiempo que quieras. Agregalo al lienzo.'),
        t('Drag from the handle on the right of “Till export” to the handle on the left of the storage account.', 'Arrastrá desde el punto a la derecha de “Exportación de caja” hasta el punto a la izquierda del almacenamiento.'),
      ),
    }),
  ],
  simplicity: SIMPLICITY,
  bonus: [{ id: 'cheap-copy', check: LRS, label: t('Use the cheapest redundancy (LRS). It still keeps three copies, all in one datacenter: a trade-off a small shop can accept.', 'Usá la redundancia más barata (LRS). Igual guarda tres copias, todas en un mismo centro de datos: un riesgo que un local chico puede aceptar.') }],
  reference: L01_REF,
  failedFixture: { design: build('From here to there', [till, lake], []), failsGoal: 'connect' },
};

const L02: Level = {
  id: 'L02',
  chapter: 1,
  boss: false,
  npc: 'nico',
  title: t('Two files, one direction', 'Dos archivos, una dirección'),
  concept: t('Data flows from source to destination', 'Los datos van del origen al destino'),
  dialogue: {
    intro: [
      t('Remember the warehouse guy, Rulo? His system exports stock counts every night now.', '¿Te acordás de Rulo, el del depósito? Su sistema ahora exporta el stock todas las noches.'),
      t('I want those next to the sales files. And Rulo says your drawing should make it obvious where things go.', 'Lo quiero al lado de las ventas. Y Rulo dice que tu dibujo tiene que dejar clarísimo para dónde va cada cosa.'),
      t('He reads diagrams left to right, like a comic.', 'Él lee los diagramas de izquierda a derecha, como una historieta.'),
    ],
    success: [t('Rulo looked at it for two seconds and said “ah, OK”. That never happens.', 'Rulo lo miró dos segundos y dijo “ah, listo”. Eso no pasa nunca.')],
    failure: [t('Rulo says something’s pointing the wrong way, or something isn’t connected.', 'Rulo dice que hay algo apuntando para el otro lado, o algo que no está conectado.')],
  },
  unlocked: [],
  start: L02_START,
  goals: [
    goal({
      id: 'both-land',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: { kind: 'each-reaches', from: ['source-sftp'], to: 'lake-storage' },
      label: t('Both exports reach storage', 'Las dos exportaciones llegan al almacenamiento'),
      feedback: t(
        'One of the exports does not reach storage yet, so its history is still being deleted every week.',
        'Una de las exportaciones todavía no llega al almacenamiento, así que su historial se sigue borrando cada semana.',
      ),
      hints: hints(
        t('Count the arrows that end at storage. There should be one per export.', 'Contá las flechas que terminan en el almacenamiento. Tiene que haber una por cada exportación.'),
        t('You can reuse the storage account you already have. One destination can take many sources.', 'Podés reusar el almacenamiento que ya tenés. Un destino puede recibir muchos orígenes.'),
        t('Drag from the right handle of “Stock export” to the left handle of the storage account.', 'Arrastrá desde el punto derecho de “Exportación de stock” hasta el punto izquierdo del almacenamiento.'),
      ),
    }),
    goal({
      id: 'direction',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: NO_REVERSED,
      label: t('Every arrow points the way the data moves', 'Todas las flechas apuntan para donde van los datos'),
      feedback: t(
        'An arrow points from storage back to an export. The files move the other way, so anyone reading the diagram gets the story backwards.',
        'Hay una flecha que va del almacenamiento hacia una exportación. Los archivos van para el otro lado, así que quien lea el diagrama entiende la historia al revés.',
      ),
      hints: hints(
        t('Select each connection: the Inspect tab shows it as source → destination.', 'Seleccioná cada conexión: la pestaña Inspector la muestra como origen → destino.'),
        t('Data starts at the exports and ends in storage. The arrow should start at an export.', 'Los datos arrancan en las exportaciones y terminan en el almacenamiento. La flecha tiene que salir de una exportación.'),
        t('Select the backwards connection and use Reverse direction in the Inspect tab.', 'Seleccioná la conexión al revés y usá Invertir dirección en la pestaña Inspector.'),
      ),
    }),
  ],
  simplicity: SIMPLICITY,
  bonus: [{ id: 'one-account', check: { kind: 'count', types: ['adls'], max: 1 }, label: t('Use one storage account for both files.', 'Usá un solo almacenamiento para los dos archivos.') }],
  reference: L02_REF,
  failedFixture: { design: build('Two files, one direction', [till, stock, lake], [['till', 'lake'], ['lake', 'stock']]), failsGoal: 'direction' },
};

const L03: Level = {
  id: 'L03',
  chapter: 1,
  boss: false,
  npc: 'nico',
  title: t('Someone has to go get it', 'Alguien tiene que ir a buscarlo'),
  concept: t('Batch ingestion on a schedule', 'Ingesta batch programada'),
  dialogue: {
    intro: [
      t('Big news: the website sells more than the shop now. Don’t tell the shop.', 'Notición: la web ya vende más que el local. No le digas al local.'),
      t(
        'But the website people say they don’t “send files”. They say I have to “call the API”. I don’t even know what that means.',
        'Pero los de la web dicen que ellos no “mandan archivos”. Dicen que tengo que “llamar a la API”. Ni sé qué significa eso.',
      ),
      t('Once a day is plenty. I just want yesterday’s orders with everything else.', 'Con una vez por día me sobra. Quiero los pedidos de ayer junto con todo lo demás.'),
    ],
    success: [t('So something goes and asks the website every morning, and the orders show up. I love that.', 'O sea que algo va y le pregunta a la web todas las mañanas, y aparecen los pedidos. Me encanta.')],
    failure: [t('The website’s orders still aren’t showing up with the rest.', 'Los pedidos de la web todavía no aparecen con el resto.')],
  },
  unlocked: ['adf', 'source-rest-api'],
  start: L03_START,
  goals: [
    goal({
      id: 'fetch',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: FETCHED,
      label: t('Fetch the online orders into storage', 'Traé los pedidos de la web al almacenamiento'),
      feedback: t(
        'The orders are not reaching storage through something that fetches them. The platform never sends data by itself, so a direct arrow means nothing arrives. If the arrow goes from Data Factory to the API, reverse it: arrows follow the data.',
        'Los pedidos no llegan al almacenamiento a través de algo que los vaya a buscar. La plataforma nunca manda datos sola, así que una flecha directa significa que no llega nada. Si la flecha va de Data Factory a la API, dala vuelta: las flechas siguen a los datos.',
      ),
      hints: hints(
        t('The API only answers when asked. Look in Ingestion for a service that asks.', 'La API solo responde cuando le preguntan. Buscá en Ingesta un servicio que pregunte.'),
        t('Azure Data Factory copies data from APIs and other systems into storage on a schedule.', 'Azure Data Factory copia datos de APIs y otros sistemas al almacenamiento de forma programada.'),
        t('Connect Online shop API → Data Factory → storage account.', 'Conectá API de la tienda online → Data Factory → almacenamiento.'),
      ),
    }),
    goal({
      id: 'exports',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: { kind: 'each-reaches', from: ['source-sftp'], to: 'lake-storage' },
      label: t('The till and stock exports still reach storage', 'Las exportaciones de la caja y del stock siguen llegando al almacenamiento'),
      feedback: t(
        'An export from the till or the warehouse no longer reaches storage. The online orders are an addition; they do not replace the files.',
        'Una exportación de la caja o del depósito dejó de llegar al almacenamiento. Los pedidos de la web se suman a los archivos, no los reemplazan.',
      ),
      hints: hints(
        t('This level started with two exports already connected.', 'Este nivel empezó con dos exportaciones ya conectadas.'),
        t('Till export and Stock export each need their own arrow into storage.', 'Exportación de caja y Exportación de stock necesitan cada una su propia flecha hacia el almacenamiento.'),
        t('Connect Till export and Stock export to the storage account.', 'Conectá Exportación de caja y Exportación de stock con el almacenamiento.'),
      ),
    }),
    goal({
      id: 'method',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: METHODS_MATCH,
      label: t('Each source says how it is ingested', 'Cada origen dice cómo se ingiere'),
      feedback: t(
        'A source’s “Ingestion method” does not match what the diagram shows. Whoever builds this will follow the setting, not the picture.',
        'El “Método de ingesta” de un origen no coincide con lo que muestra el diagrama. Quien lo construya va a seguir la configuración, no el dibujo.',
      ),
      hints: hints(
        t('Select each source and look at its settings in the Inspect tab.', 'Seleccioná cada origen y mirá su configuración en la pestaña Inspector.'),
        t('The online shop is fetched by Data Factory, but its method still says custom code.', 'A la tienda online la busca Data Factory, pero su método todavía dice Código propio (REST API / JDBC).'),
        t('Select Online shop API and set Ingestion method to “Azure Data Factory copy”.', 'Seleccioná API de la tienda online y poné Método de ingesta en “Copia con Azure Data Factory”.'),
      ),
    }),
    goal({
      id: 'daily',
      category: 'cost',
      weight: 1,
      mandatory: false,
      check: ADF_ONCE,
      label: t('Run the copy once a day', 'Hacé la copia una vez por día'),
      feedback: t(
        'There is no copy set to run once a day. Every extra run is billed, and yesterday’s orders do not change during the day.',
        'No hay una copia configurada para correr una vez por día. Cada corrida extra se cobra, y los pedidos de ayer no cambian durante el día.',
      ),
      hints: hints(
        t('Nico said once a day is plenty. Check how often the copy runs.', 'Nico dijo que con una vez por día le sobra. Fijate cada cuánto corre la copia.'),
        t('Data Factory has a “Runs per pipeline per day” setting.', 'Data Factory tiene una opción “Corridas por pipeline por día”.'),
        t('Select Data Factory and set Runs per pipeline per day to 1.', 'Seleccioná Data Factory y poné Corridas por pipeline por día en 1.'),
      ),
    }),
  ],
  simplicity: SIMPLICITY,
  bonus: [
    {
      id: 'right-size',
      check: { kind: 'setting', types: ['adf'], condition: { prop: 'dataMovementGBPerDay', lte: 5 } },
      label: t(
        'Size the daily copy to Nico’s real volume (a few GB at most) and watch the estimate drop.',
        'Ajustá la copia diaria al volumen real de Nico (unos pocos GB como mucho) y mirá cómo baja la estimación.',
      ),
    },
  ],
  reference: L03_REF,
  failedFixture: { design: build('Someone has to go get it', [till, stock, shop, lake], [['till', 'lake'], ['stock', 'lake'], ['shop', 'lake']]), failsGoal: 'fetch' },
};

const L04: Level = {
  id: 'L04',
  chapter: 1,
  boss: false,
  npc: 'marta',
  title: t('The spreadsheet that broke', 'La planilla que se rompió'),
  concept: t('File formats: text files and tables', 'Formatos: archivos de texto y tablas'),
  dialogue: {
    intro: [
      t('You’re Ada. Nico said you’d fix my spreadsheet. It isn’t the spreadsheet.', 'Vos sos Ada. Nico dijo que me ibas a arreglar la planilla. El problema no es la planilla.'),
      t(
        'Someone sold a “Bike, red, 26 inch”. Those commas moved every column two places to the right. March is off by 41,000 pesos.',
        'Alguien vendió una “Bici, roja, rodado 26”. Esas comas corrieron todas las columnas dos lugares a la derecha. Marzo está desfasado 41.000 pesos.',
      ),
      t(
        'I want a table where a price is a number and a date is a date. And I want to keep the originals, in case I need to prove anything.',
        'Quiero una tabla donde un precio sea un número y una fecha sea una fecha. Y quiero conservar los originales, por si tengo que demostrar algo.',
      ),
      t(
        'The Databricks workspace and Unity Catalog are already set up on your canvas. Leave them be: what I need is the table.',
        'El workspace de Databricks y Unity Catalog ya están armados en tu lienzo. Dejalos como están: lo que necesito es la tabla.',
      ),
    ],
    success: [t('March matches to the cent. I checked twice. Fine. Good work.', 'Marzo da al centavo. Lo revisé dos veces. Bien. Buen trabajo.')],
    failure: [t('There’s still no table I can trust, or the originals are gone.', 'Todavía no hay una tabla en la que pueda confiar, o los originales desaparecieron.')],
  },
  unlocked: ['serverless-compute', 'delta-lake', 'databricks-workspace', 'unity-catalog'],
  start: L04_START,
  goals: [
    goal({
      id: 'table',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: TABLE_BUILT,
      label: t('Turn the raw files into a typed table', 'Convertí los archivos crudos en una tabla con tipos'),
      feedback: t(
        'There is no step that reads the raw files and writes a table. Marta is still reading text files, so prices can still turn into words.',
        'No hay un paso que lea los archivos crudos y escriba una tabla. Marta sigue leyendo archivos de texto, así que los precios todavía pueden convertirse en palabras.',
      ),
      hints: hints(
        t('Something has to read the files and write them again in a better format. Look in Processing and Storage.', 'Algo tiene que leer los archivos y escribirlos de nuevo en un formato mejor. Mirá en Procesamiento y Almacenamiento.'),
        t('Databricks Serverless Compute reads the files; Delta Lake stores the result as a table with types.', 'Databricks Serverless Compute lee los archivos; Delta Lake guarda el resultado como una tabla con tipos.'),
        t('Connect storage account → Serverless Compute → Delta Lake.', 'Conectá almacenamiento → Serverless Compute → Delta Lake.'),
      ),
    }),
    goal({
      id: 'keep-raw',
      category: 'practice',
      weight: 1,
      mandatory: false,
      check: { kind: 'each-reaches', from: ['source-sftp', 'source-rest-api'], to: 'lake-storage' },
      label: t('Keep every original file in storage', 'Conservá todos los archivos originales en el almacenamiento'),
      feedback: t(
        'At least one source does not land in storage first. If the table is ever wrong, Marta has no original to rebuild it from.',
        'Al menos un origen no pasa primero por el almacenamiento. Si alguna vez la tabla está mal, Marta no tiene un original para reconstruirla.',
      ),
      hints: hints(
        t('Follow each source. Does every one of them stop in storage before the table?', 'Seguí cada origen. ¿Todos pasan por el almacenamiento antes de la tabla?'),
        t('The table is a second copy built from the files. It does not replace them.', 'La tabla es una segunda copia hecha a partir de los archivos. No los reemplaza.'),
        t(
          'Make sure every source still connects to the storage account, and only the storage account feeds the compute.',
          'Fijate que todos los orígenes sigan conectados al almacenamiento, y que solo el almacenamiento alimente al cómputo.',
        ),
      ),
    }),
    goal({
      id: 'short-run',
      category: 'cost',
      weight: 1,
      mandatory: false,
      check: COMPUTE_SHORT,
      label: t('One short run a day is enough', 'Con una corrida corta por día alcanza'),
      feedback: t(
        'There is no compute step set to one short run a day. A few small files take minutes, and serverless bills while it runs.',
        'No hay un paso de cómputo configurado para una corrida corta por día. Unos pocos archivos chicos tardan minutos, y serverless cobra mientras corre.',
      ),
      hints: hints(
        t('Look at how long the compute is expected to run each day.', 'Mirá cuánto se espera que corra el cómputo cada día.'),
        t('Serverless Compute has a “Running hours per day” setting.', 'Serverless Compute tiene una opción “Horas de ejecución por día”.'),
        t('Select Serverless Compute and set Running hours per day to 1.', 'Seleccioná Serverless Compute y poné Horas de ejecución por día en 1.'),
      ),
    }),
  ],
  simplicity: SIMPLICITY,
  bonus: [
    {
      id: 'month-close',
      check: MONTH_HISTORY,
      label: t(
        'Keep 30 days of table history, so Marta can see the table as it was at the last month-end close.',
        'Guardá 30 días de historial de la tabla, para que Marta pueda verla como estaba en el último cierre de mes.',
      ),
    },
  ],
  reference: L04_REF,
  failedFixture: {
    design: build('The spreadsheet that broke', [till, stock, shopFetched, adf, lake, workspace, catalog, table], [...L03_LINKS, ['adf', 'table'], ['catalog', 'table']]),
    failsGoal: 'table',
  },
};

const L05: Level = {
  id: 'L05',
  chapter: 1,
  boss: true,
  npc: 'nico',
  title: t('Opening day', 'Día de inauguración'),
  concept: t('Everything from Chapter 1, together', 'Todo el capítulo 1, junto'),
  dialogue: {
    intro: [
      t('Ada. Ada! We opened a second shop in Belgrano! There’s cake.', 'Ada. ¡Ada! ¡Abrimos otro local en Belgrano! Hay torta.'),
      t(
        'So now there are two tills, the stock export and the website. Marta wants one table with all of it by Monday.',
        'Así que ahora hay dos cajas, el stock y la web. Marta quiere una tabla con todo para el lunes.',
      ),
      { ...t('And the originals kept. All of them. I will check.', 'Y los originales guardados. Todos. Lo voy a revisar.'), speaker: 'marta' },
    ],
    success: [
      t('Two shops, one table, zero lost files. Ada, you’re officially on the team.', 'Dos locales, una tabla, cero archivos perdidos. Ada, ya sos oficialmente del equipo.'),
      { ...t('It adds up.', 'Cierra.'), speaker: 'marta' },
    ],
    failure: [t('Marta’s checking it now. She doesn’t look happy.', 'Marta lo está revisando. No parece contenta.')],
  },
  unlocked: [],
  start: L05_START,
  goals: [
    goal({
      id: 'all-land',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: { kind: 'each-reaches', from: ['source-sftp', 'source-rest-api'], to: 'lake-storage' },
      label: t('Every source reaches storage', 'Todos los orígenes llegan al almacenamiento'),
      feedback: t('At least one source never reaches storage, so its data is lost for both shops.', 'Al menos un origen nunca llega al almacenamiento, así que sus datos se pierden para los dos locales.'),
      hints: hints(
        t('Four sources, four routes into storage. Count them.', 'Cuatro orígenes, cuatro caminos al almacenamiento. Contalos.'),
        t('The tills and the stock export push their files; they can connect straight to storage.', 'Las cajas y el sistema de stock mandan sus archivos por su cuenta; pueden conectarse directo al almacenamiento.'),
        t('Add a storage account and Data Factory. Connect each export to the storage account, and the online shop through Data Factory.', 'Agregá un almacenamiento y Data Factory. Conectá cada exportación al almacenamiento, y la tienda online a través de Data Factory.'),
      ),
    }),
    goal({
      id: 'fetch',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: API_FETCHED,
      label: t('Fetch the online orders', 'Traé los pedidos de la web'),
      feedback: t(
        'Nothing on the diagram fetches the website’s orders. The platform does not send them: something has to ask for them. If the arrow goes from Data Factory to the API, reverse it: arrows follow the data.',
        'Nada en el diagrama va a buscar los pedidos de la web. La plataforma no los manda: algo los tiene que pedir. Si la flecha va de Data Factory a la API, dala vuelta: las flechas siguen a los datos.',
      ),
      hints: hints(
        t('Remember level 3: the API only answers when asked.', 'Acordate del nivel 3: la API solo responde cuando le preguntan.'),
        t('Data Factory is the service that asks.', 'Data Factory es el servicio que pregunta.'),
        t('Connect Online shop API → Data Factory → storage account.', 'Conectá API de la tienda online → Data Factory → almacenamiento.'),
      ),
    }),
    goal({
      id: 'table',
      category: 'flow',
      weight: 2,
      mandatory: true,
      check: { kind: 'all', checks: [TABLE_BUILT, SOURCES_IN_TABLE] },
      label: t('Build the daily sales table from all the originals', 'Armá la tabla de ventas diaria a partir de todos los originales'),
      feedback: t(
        'There is no typed table built from the stored files, or the data of at least one source never gets to it. Marta wants one table with everything.',
        'No hay una tabla con tipos hecha a partir de los archivos guardados, o los datos de al menos un origen nunca llegan a ella. Marta quiere una tabla con todo.',
      ),
      hints: hints(
        t('Remember level 4: read the files, write a table.', 'Acordate del nivel 4: leer los archivos, escribir una tabla.'),
        t('Serverless Compute reads from storage and writes to Delta Lake.', 'Serverless Compute lee del almacenamiento y escribe en Delta Lake.'),
        t(
          'Connect storage account → Serverless Compute → Delta Lake. Every source has to end up in that same storage account.',
          'Conectá almacenamiento → Serverless Compute → Delta Lake. Todos los orígenes tienen que terminar en ese mismo almacenamiento.',
        ),
      ),
    }),
    goal({
      id: 'direction',
      category: 'flow',
      weight: 1,
      mandatory: true,
      check: NO_REVERSED,
      label: t('Every arrow points the way the data moves', 'Todas las flechas apuntan para donde van los datos'),
      feedback: t('An arrow points against the data flow. Rulo will read the diagram backwards.', 'Hay una flecha en contra del flujo de datos. Rulo va a leer el diagrama al revés.'),
      hints: hints(
        t('Select each connection and check which end is the source.', 'Seleccioná cada conexión y fijate qué punta es el origen.'),
        t('Data moves from the sources, through storage, to the table.', 'Los datos van de los orígenes, pasando por el almacenamiento, hasta la tabla.'),
        t('Select the backwards connection and use Reverse direction.', 'Seleccioná la conexión al revés y usá Invertir dirección.'),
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
        t('Check each source’s settings.', 'Revisá la configuración de cada origen.'),
        t('The online shop is still set to custom code.', 'La tienda online todavía dice Código propio (REST API / JDBC).'),
        t('Set Online shop API’s Ingestion method to “Azure Data Factory copy”.', 'Poné el Método de ingesta de API de la tienda online en “Copia con Azure Data Factory”.'),
      ),
    }),
    goal({
      id: 'lean',
      category: 'cost',
      weight: 2,
      mandatory: false,
      check: { kind: 'all', checks: [{ kind: 'count', types: ['adls'], max: 1 }, ADF_ONCE_IF_USED, COMPUTE_SHORT] },
      label: t('One storage account, one daily copy, one short run', 'Un almacenamiento, una copia diaria, una corrida corta'),
      feedback: t(
        'The design should have one storage account, one daily copy and one short compute run. Something is missing, or set higher than two shops need.',
        'El diseño tendría que tener un almacenamiento, una copia diaria y una corrida corta de cómputo. Falta algo, o está configurado por encima de lo que necesitan dos locales.',
      ),
      hints: hints(
        t('Look for duplicates and for settings left at their defaults.', 'Buscá duplicados y opciones que quedaron con el valor por defecto.'),
        t('Both shops can share one storage account. Daily means once a day.', 'Los dos locales pueden compartir un almacenamiento. Diario es una vez por día.'),
        t(
          'Keep one storage account, set Data Factory to 1 run per day and Serverless Compute to 1 hour per day.',
          'Dejá un solo almacenamiento, poné Data Factory en 1 corrida por día y Serverless Compute en 1 hora por día.',
        ),
      ),
    }),
  ],
  simplicity: SIMPLICITY,
  bonus: [
    { id: 'cheap-copy', check: LRS, label: t('Pick the cheapest redundancy (LRS): three copies in one datacenter are enough for two small shops.', 'Elegí la redundancia más barata (LRS): tres copias en un mismo centro de datos alcanzan para dos locales chicos.') },
    { id: 'month-close', check: MONTH_HISTORY, label: t('Keep 30 days of table history for Marta’s month-end close.', 'Guardá 30 días de historial de la tabla para el cierre de mes de Marta.') },
  ],
  reference: L05_REF,
  failedFixture: { design: L05_FIXTURE, failsGoal: 'fetch' },
};

export const CHAPTER_1: Level[] = [L01, L02, L03, L04, L05];
