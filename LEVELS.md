# Story Mode levels

The level content for Story Mode, written to the schema in `PLAN.md` section 5a. Every player-facing line is given in English and in Rioplatense Spanish with voseo. Component types, capabilities and settings are the ids in `src/data/components/`. Product names stay in English in both languages.

Status: All seven chapters written.

## Cast

| id | Name | Role | Personality and way of asking | Sprite notes |
|---|---|---|---|---|
| `ada` | Ada Delta | The player: a new data professional | Speaks rarely; her lines are short confirmations. The player's name replaces "Ada" if they change it. | Short dark hair, teal jacket, laptop under one arm |
| `nico` | Nico | Ada's friend; runs Nico's Bikes, a bike shop with a website | Warm, informal, a little chaotic. Describes what hurts, never how to fix it. Starts many lines with a story about his day. | Curly hair, cycling cap, grease on one cheek, orange apron |
| `marta` | Marta Ríos | Nico's accountant | Dry, precise, patient. Asks in numbers ("Does it add up to the cent?"). Distrusts anything she cannot check against the original. | Glasses on a chain, grey bob, cardigan, calculator |
| `rulo` | Rulo | Runs the warehouse | Few words, practical, deadpan. Reads diagrams like comics. The nickname means "curl"; he is bald. | Shaved head, full beard, hi-vis vest, clipboard |
| `vale` | Vale | Runs the online shop | Quick, friendly, everything is "super". Describes the shop's API as if everyone knew it. | Long red hair, headset, green top, phone |
| `victor` | Victor Ledger | Principal Architect, retiring | Calm, short sentences. Asks one question a day and carries a folder. First named in Chapter 6. | White hair combed back, white moustache, dark suit, burgundy tie, folder under one arm |

## Chapter 1: Novice

Concepts: source, destination, connections, batch ingestion, formats. Levels 1 to 4 introduce one idea each; level 5 combines them.

Shared settings for the chapter:
- `simplicity.penaltyPerExtra`: 10 (a component the level does not need costs 10 of the 20 cost points).
- Sources are preset to settings that keep networking out of the chapter: SFTP servers are hosted in the cloud (`location: 'cloud'`), the online shop is SaaS. On-premises sources arrive in a later chapter.
- No budget checks and no environments in this chapter.

Unlocks, cumulative:

| Level | New component types | Available in total |
|---|---|---|
| L01 | `source-sftp`, `adls` | 2 |
| L02 | none (the new idea is direction, not a component) | 2 |
| L03 | `adf`, `source-rest-api` | 4 |
| L04 | `serverless-compute`, `delta-lake`, plus `databricks-workspace` and `unity-catalog` pre-placed | 8 |
| L05 (boss) | none | 8 |

---

### L01 · From here to there

| Field | Value |
|---|---|
| NPC | Nico |
| Concept | A source holds the data; a destination is where it needs to be. |
| Unlocked | `source-sftp`, `adls` |
| Start | One `source-sftp` node, label "Till export", `location: 'cloud'`, `method: 'file-export'`, `authentication: 'key-pair'` |
| Accepted extras | none |

**Brief.** Nico's shop till writes one sales file every night to a small SFTP server, and the server deletes files older than a week. Nico wants the files kept somewhere safe.

**Title:** From here to there · De acá para allá

**Concept:** A source and a destination · Un origen y un destino

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Ada! You're a lifesaver. Every night my till drops a sales file on that little server. | ¡Ada! Me salvás la vida. Todas las noches la caja deja un archivo de ventas en ese servidorcito. |
| intro 2 | Problem is, the server throws away anything older than a week. Last month I lost the whole Black Friday. | El tema es que el servidor borra todo lo que tiene más de una semana. El mes pasado perdí todo el Black Friday. |
| intro 3 | I just need those files to live somewhere they won't disappear. Can you set that up? | Necesito que esos archivos vivan en algún lugar donde no desaparezcan. ¿Me lo armás? |
| success | That's it? They just go there now and stay? Ada, you're a genius. | ¿Eso es todo? ¿Ahora van ahí y se quedan? Ada, sos lo más. |
| failure | Hmm, I still don't see where the files end up. | Mmm, todavía no veo dónde terminan los archivos. |

**Goals**

1. `connect` · flow · weight 1 · mandatory

```ts
{ kind: 'lesson', check: { kind: 'path', from: ['source-sftp'], to: ['adls'] } }
```

| | English | Español |
|---|---|---|
| label | Get the till files into storage | Llevá los archivos de la caja a un almacenamiento |
| feedback | The files still have nowhere to go. Until they reach storage, the server keeps deleting Nico's history. | Los archivos todavía no tienen adónde ir. Hasta que lleguen a un almacenamiento, el servidor sigue borrando el historial de Nico. |
| hint 1 | Nico needs a place where files stay. Look in the Storage category. | Nico necesita un lugar donde los archivos queden guardados. Mirá en la categoría Almacenamiento. |
| hint 2 | Azure Data Lake Storage Gen2 keeps files for as long as you want. Add it to the canvas. | Azure Data Lake Storage Gen2 guarda archivos todo el tiempo que quieras. Agregalo al lienzo. |
| hint 3 | Drag from the handle on the right of "Till export" to the handle on the left of the storage account. | Arrastrá desde el punto a la derecha de "Exportación de caja" hasta el punto a la izquierda del almacenamiento. |

**Bonus**

- `cheap-copy`: `{ kind: 'setting', types: ['adls'], condition: { prop: 'redundancy', eq: 'LRS' } }`
  - EN: Use the cheapest redundancy (LRS). It still keeps three copies, all in one datacenter: a trade-off a small shop can accept.
  - ES: Usá la redundancia más barata (LRS). Igual guarda tres copias, todas en un mismo centro de datos: un riesgo que un local chico puede aceptar.

**Reference (S):** Till export (`source-sftp`, as started) → `adls` (defaults). One data connection.

**Failed fixture:** `adls` on the canvas, not connected. Fails `connect`.

---

### L02 · Two files, one direction

| Field | Value |
|---|---|
| NPC | Nico |
| Concept | A connection is an arrow: data moves from source to destination. Several sources can feed one destination. |
| Unlocked | none new |
| Start | L01 reference, plus a second `source-sftp` node, label "Stock export", same settings |
| Accepted extras | none |

**Brief.** The warehouse system now exports stock levels to the same kind of server. Both files must land in storage, and the diagram must show which way the data moves.

**Title:** Two files, one direction · Dos archivos, una dirección

**Concept:** Data flows from source to destination · Los datos van del origen al destino

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Remember the warehouse guy, Rulo? His system exports stock counts every night now. | ¿Te acordás de Rulo, el del depósito? Su sistema ahora exporta el stock todas las noches. |
| intro 2 | I want those next to the sales files. And Rulo says your drawing should make it obvious where things go. | Lo quiero al lado de las ventas. Y Rulo dice que tu dibujo tiene que dejar clarísimo para dónde va cada cosa. |
| intro 3 | He reads diagrams left to right, like a comic. | Él lee los diagramas de izquierda a derecha, como una historieta. |
| success | Rulo looked at it for two seconds and said "ah, OK". That never happens. | Rulo lo miró dos segundos y dijo "ah, listo". Eso no pasa nunca. |
| failure | Rulo says something's pointing the wrong way, or something isn't connected. | Rulo dice que hay algo apuntando para el otro lado, o algo que no está conectado. |

**Goals**

1. `both-land` · flow · weight 2 · mandatory

```ts
{ kind: 'each-reaches', from: ['source-sftp'], to: 'lake-storage' }
```

| | English | Español |
|---|---|---|
| label | Both exports reach storage | Las dos exportaciones llegan al almacenamiento |
| feedback | One of the exports does not reach storage yet, so its history is still being deleted every week. | Una de las exportaciones todavía no llega al almacenamiento, así que su historial se sigue borrando cada semana. |
| hint 1 | Count the arrows that end at storage. There should be one per export. | Contá las flechas que terminan en el almacenamiento. Tiene que haber una por cada exportación. |
| hint 2 | You can reuse the storage account you already have. One destination can take many sources. | Podés reusar el almacenamiento que ya tenés. Un destino puede recibir muchos orígenes. |
| hint 3 | Drag from the right handle of "Stock export" to the left handle of the storage account. | Arrastrá desde el punto derecho de "Exportación de stock" hasta el punto izquierdo del almacenamiento. |

2. `direction` · flow · weight 1 · mandatory

```ts
{ kind: 'no-finding', ruleId: 'graph-hygiene', idPrefix: 'reversed:', atLeast: 'recommendation' }
// passes when no reversed connection exists
```

| | English | Español |
|---|---|---|
| label | Every arrow points the way the data moves | Todas las flechas apuntan para donde van los datos |
| feedback | An arrow points from storage back to an export. The files move the other way, so anyone reading the diagram gets the story backwards. | Hay una flecha que va del almacenamiento hacia una exportación. Los archivos van para el otro lado, así que quien lea el diagrama entiende la historia al revés. |
| hint 1 | Select each connection: the Inspect tab shows it as source → destination. | Seleccioná cada conexión: la pestaña Inspector la muestra como origen → destino. |
| hint 2 | Data starts at the exports and ends in storage. The arrow should start at an export. | Los datos arrancan en las exportaciones y terminan en el almacenamiento. La flecha tiene que salir de una exportación. |
| hint 3 | Select the backwards connection and use Reverse direction in the Inspect tab. | Seleccioná la conexión al revés y usá Invertir dirección en la pestaña Inspector. |

**Bonus**

- `one-account`: `{ kind: 'count', types: ['adls'], max: 1 }`
  - EN: Use one storage account for both files.
  - ES: Usá un solo almacenamiento para los dos archivos.

**Reference (S):** Till export → `adls` ← Stock export, both arrows drawn from the exports.

**Failed fixture:** Till export → `adls`, and a connection drawn from `adls` to Stock export. The engine treats it as reversed data flow, so `both-land` passes and the design fails `direction` only.

---

### L03 · Someone has to go get it

| Field | Value |
|---|---|
| NPC | Nico |
| Concept | Batch ingestion: when a source cannot send its data, an ingestion service fetches it on a schedule. |
| Unlocked | `adf`, `source-rest-api` |
| Start | L02 reference, plus `source-rest-api`, label "Online shop API", `location: 'saas'`, `authentication: 'api-key'`, `method` left at its default (`custom-code`) |
| Accepted extras | none |

**Brief.** Nico's online shop runs on a hosted platform. It does not export files; it only answers when asked through an API. The orders need to be fetched once a day and kept next to the till and stock files.

**Title:** Someone has to go get it · Alguien tiene que ir a buscarlo

**Concept:** Batch ingestion on a schedule · Ingesta batch programada

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Big news: the website sells more than the shop now. Don't tell the shop. | Notición: la web ya vende más que el local. No le digas al local. |
| intro 2 | But the website people say they don't "send files". They say I have to "call the API". I don't even know what that means. | Pero los de la web dicen que ellos no "mandan archivos". Dicen que tengo que "llamar a la API". Ni sé qué significa eso. |
| intro 3 | Once a day is plenty. I just want yesterday's orders with everything else. | Con una vez por día me sobra. Quiero los pedidos de ayer junto con todo lo demás. |
| success | So something goes and asks the website every morning, and the orders show up. I love that. | O sea que algo va y le pregunta a la web todas las mañanas, y aparecen los pedidos. Me encanta. |
| failure | The website's orders still aren't showing up with the rest. | Los pedidos de la web todavía no aparecen con el resto. |

**Goals**

1. `fetch` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [
  { kind: 'lesson', check: { kind: 'edge', from: ['source-rest-api'], to: ['adf'] } },
  { kind: 'lesson', check: { kind: 'path', from: ['adf'], to: ['adls'] } },
] }
```

| | English | Español |
|---|---|---|
| label | Fetch the online orders into storage | Traé los pedidos de la web al almacenamiento |
| feedback | The orders are not reaching storage through something that fetches them. The platform never sends data by itself, so a direct arrow means nothing arrives. If the arrow goes from Data Factory to the API, reverse it: arrows follow the data. | Los pedidos no llegan al almacenamiento a través de algo que los vaya a buscar. La plataforma nunca manda datos sola, así que una flecha directa significa que no llega nada. Si la flecha va de Data Factory a la API, dala vuelta: las flechas siguen a los datos. |
| hint 1 | The API only answers when asked. Look in Ingestion for a service that asks. | La API solo responde cuando le preguntan. Buscá en Ingesta un servicio que pregunte. |
| hint 2 | Azure Data Factory copies data from APIs and other systems into storage on a schedule. | Azure Data Factory copia datos de APIs y otros sistemas al almacenamiento de forma programada. |
| hint 3 | Connect Online shop API → Data Factory → storage account. | Conectá API de la tienda online → Data Factory → almacenamiento. |

2. `exports` · flow · weight 1 · mandatory

```ts
{ kind: 'each-reaches', from: ['source-sftp'], to: 'lake-storage' }
```

| | English | Español |
|---|---|---|
| label | The till and stock exports still reach storage | Las exportaciones de la caja y del stock siguen llegando al almacenamiento |
| feedback | An export from the till or the warehouse no longer reaches storage. The online orders are an addition; they do not replace the files. | Una exportación de la caja o del depósito dejó de llegar al almacenamiento. Los pedidos de la web se suman a los archivos, no los reemplazan. |
| hint 1 | This level started with two exports already connected. | Este nivel empezó con dos exportaciones ya conectadas. |
| hint 2 | Till export and Stock export each need their own arrow into storage. | Exportación de caja y Exportación de stock necesitan cada una su propia flecha hacia el almacenamiento. |
| hint 3 | Connect Till export and Stock export to the storage account. | Conectá Exportación de caja y Exportación de stock con el almacenamiento. |

3. `method` · practice · weight 1 · optional

```ts
{ kind: 'no-finding', ruleId: 'sources', atLeast: 'warning' }
```

| | English | Español |
|---|---|---|
| label | Each source says how it is ingested | Cada origen dice cómo se ingiere |
| feedback | A source's "Ingestion method" does not match what the diagram shows. Whoever builds this will follow the setting, not the picture. | El "Método de ingesta" de un origen no coincide con lo que muestra el diagrama. Quien lo construya va a seguir la configuración, no el dibujo. |
| hint 1 | Select each source and look at its settings in the Inspect tab. | Seleccioná cada origen y mirá su configuración en la pestaña Inspector. |
| hint 2 | The online shop is fetched by Data Factory, but its method still says custom code. | A la tienda online la busca Data Factory, pero su método todavía dice Código propio (REST API / JDBC). |
| hint 3 | Select Online shop API and set Ingestion method to "Azure Data Factory copy". | Seleccioná API de la tienda online y poné Método de ingesta en "Copia con Azure Data Factory". |

4. `daily` · cost · weight 1 · optional

```ts
{ kind: 'setting', types: ['adf'], condition: { prop: 'runsPerDay', lte: 1 }, every: true }
```

| | English | Español |
|---|---|---|
| label | Run the copy once a day | Hacé la copia una vez por día |
| feedback | There is no copy set to run once a day. Every extra run is billed, and yesterday's orders do not change during the day. | No hay una copia configurada para correr una vez por día. Cada corrida extra se cobra, y los pedidos de ayer no cambian durante el día. |
| hint 1 | Nico said once a day is plenty. Check how often the copy runs. | Nico dijo que con una vez por día le sobra. Fijate cada cuánto corre la copia. |
| hint 2 | Data Factory has a "Runs per pipeline per day" setting. | Data Factory tiene una opción "Corridas por pipeline por día". |
| hint 3 | Select Data Factory and set Runs per pipeline per day to 1. | Seleccioná Data Factory y poné Corridas por pipeline por día en 1. |

**Bonus**

- `right-size`: `{ kind: 'setting', types: ['adf'], condition: { prop: 'dataMovementGBPerDay', lte: 5 } }`
  - EN: Size the daily copy to Nico's real volume (a few GB at most) and watch the estimate drop.
  - ES: Ajustá la copia diaria al volumen real de Nico (unos pocos GB como mucho) y mirá cómo baja la estimación.

**Reference (S):** L02 reference, plus Online shop API (`method: 'adf'`) → `adf` (`pipelines: 1`, `runsPerDay: 1`, `activitiesPerRun: 2`, `dataMovementGBPerDay: 1`) → the same `adls`.

**Failed fixture:** Online shop API connected straight to `adls`, no Data Factory. Fails `fetch`.

---

### L04 · The spreadsheet that broke

| Field | Value |
|---|---|
| NPC | Marta |
| Concept | Formats: CSV is text with no enforced types; Delta Lake stores data as typed columns (Parquet files) with a transaction log, so a table can be queried and trusted. Raw files stay as they arrived. |
| Unlocked | `serverless-compute`, `delta-lake`, `databricks-workspace`, `unity-catalog` |
| Start | L03 reference, plus `databricks-workspace` and `unity-catalog` (defaults), pre-placed and not connected. Serverless Compute needs both, or Free Mode shows an error on it. No goal checks them: the platform gets its own level later. |
| Accepted extras | none |

**Brief.** Marta opens the CSV exports in a spreadsheet. Prices come out as text, a comma in a product name shifts the columns, and the monthly totals never match. She wants one sales table with proper types, built from the original files, which must be kept unchanged.

**Title:** The spreadsheet that broke · La planilla que se rompió

**Concept:** File formats: text files and tables · Formatos: archivos de texto y tablas

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | You're Ada. Nico said you'd fix my spreadsheet. It isn't the spreadsheet. | Vos sos Ada. Nico dijo que me ibas a arreglar la planilla. El problema no es la planilla. |
| intro 2 | Someone sold a "Bike, red, 26 inch". Those commas moved every column two places to the right. March is off by 41,000 pesos. | Alguien vendió una "Bici, roja, rodado 26". Esas comas corrieron todas las columnas dos lugares a la derecha. Marzo está desfasado 41.000 pesos. |
| intro 3 | I want a table where a price is a number and a date is a date. And I want to keep the originals, in case I need to prove anything. | Quiero una tabla donde un precio sea un número y una fecha sea una fecha. Y quiero conservar los originales, por si tengo que demostrar algo. |
| intro 4 | The Databricks workspace and Unity Catalog are already set up on your canvas. Leave them be: what I need is the table. | El workspace de Databricks y Unity Catalog ya están armados en tu lienzo. Dejalos como están: lo que necesito es la tabla. |
| success | March matches to the cent. I checked twice. Fine. Good work. | Marzo da al centavo. Lo revisé dos veces. Bien. Buen trabajo. |
| failure | There's still no table I can trust, or the originals are gone. | Todavía no hay una tabla en la que pueda confiar, o los originales desaparecieron. |

**Goals**

1. `table` · flow · weight 2 · mandatory

```ts
{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute'] }, { types: ['delta-lake'] }] }
```

| | English | Español |
|---|---|---|
| label | Turn the raw files into a typed table | Convertí los archivos crudos en una tabla con tipos |
| feedback | There is no step that reads the raw files and writes a table. Marta is still reading text files, so prices can still turn into words. | No hay un paso que lea los archivos crudos y escriba una tabla. Marta sigue leyendo archivos de texto, así que los precios todavía pueden convertirse en palabras. |
| hint 1 | Something has to read the files and write them again in a better format. Look in Processing and Storage. | Algo tiene que leer los archivos y escribirlos de nuevo en un formato mejor. Mirá en Procesamiento y Almacenamiento. |
| hint 2 | Databricks Serverless Compute reads the files; Delta Lake stores the result as a table with types. | Databricks Serverless Compute lee los archivos; Delta Lake guarda el resultado como una tabla con tipos. |
| hint 3 | Connect storage account → Serverless Compute → Delta Lake. | Conectá almacenamiento → Serverless Compute → Delta Lake. |

2. `keep-raw` · practice · weight 1 · optional

```ts
{ kind: 'each-reaches', from: ['source-sftp', 'source-rest-api'], to: 'lake-storage' }
```

| | English | Español |
|---|---|---|
| label | Keep every original file in storage | Conservá todos los archivos originales en el almacenamiento |
| feedback | At least one source does not land in storage first. If the table is ever wrong, Marta has no original to rebuild it from. | Al menos un origen no pasa primero por el almacenamiento. Si alguna vez la tabla está mal, Marta no tiene un original para reconstruirla. |
| hint 1 | Follow each source. Does every one of them stop in storage before the table? | Seguí cada origen. ¿Todos pasan por el almacenamiento antes de la tabla? |
| hint 2 | The table is a second copy built from the files. It does not replace them. | La tabla es una segunda copia hecha a partir de los archivos. No los reemplaza. |
| hint 3 | Make sure every source still connects to the storage account, and only the storage account feeds the compute. | Fijate que todos los orígenes sigan conectados al almacenamiento, y que solo el almacenamiento alimente al cómputo. |

3. `short-run` · cost · weight 1 · optional

```ts
{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }
```

| | English | Español |
|---|---|---|
| label | One short run a day is enough | Con una corrida corta por día alcanza |
| feedback | There is no compute step set to one short run a day. A few small files take minutes, and serverless bills while it runs. | No hay un paso de cómputo configurado para una corrida corta por día. Unos pocos archivos chicos tardan minutos, y serverless cobra mientras corre. |
| hint 1 | Look at how long the compute is expected to run each day. | Mirá cuánto se espera que corra el cómputo cada día. |
| hint 2 | Serverless Compute has a "Running hours per day" setting. | Serverless Compute tiene una opción "Horas de ejecución por día". |
| hint 3 | Select Serverless Compute and set Running hours per day to 1. | Seleccioná Serverless Compute y poné Horas de ejecución por día en 1. |

**Bonus**

- `month-close`: `{ kind: 'setting', types: ['delta-lake'], condition: { prop: 'timeTravelDays', gte: 30 } }`
  - EN: Keep 30 days of table history, so Marta can see the table as it was at the last month-end close.
  - ES: Guardá 30 días de historial de la tabla, para que Marta pueda verla como estaba en el último cierre de mes.

**Reference (S):** L03 reference, plus `adls` → `serverless-compute` (`hoursPerDay: 1`) → `delta-lake` (defaults), with `databricks-workspace` → `serverless-compute` and `unity-catalog` → `delta-lake`.

**Failed fixture:** L03 reference and the platform, plus `adf` → `delta-lake` directly and no compute. Fails `table`.

---

### L05 · Opening day (boss)

| Field | Value |
|---|---|
| NPC | Nico, with Marta |
| Concept | Combines the chapter: sources, one destination, correct direction, batch ingestion, and a typed table built from kept originals. |
| Unlocked | none new |
| Start | Four sources plus the pre-placed `databricks-workspace` and `unity-catalog` from L04, no other components: "Till export · Palermo" and "Till export · Belgrano" (`source-sftp`, `method: 'file-export'`), "Stock export" (`source-sftp`, `method: 'file-export'`), "Online shop API" (`source-rest-api`, `method: 'custom-code'`, `authentication: 'api-key'`) |
| Accepted extras | none |

**Brief.** Nico opens a second shop. Starting from the four sources and the Databricks platform, build the whole flow: every source kept in one storage account, the online orders fetched once a day, and a daily sales table Marta can trust.

**Title:** Opening day · Día de inauguración

**Concept:** Everything from Chapter 1, together · Todo el capítulo 1, junto

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Ada. Ada! We opened a second shop in Belgrano! There's cake. | Ada. ¡Ada! ¡Abrimos otro local en Belgrano! Hay torta. |
| intro 2 | So now there are two tills, the stock export and the website. Marta wants one table with all of it by Monday. | Así que ahora hay dos cajas, el stock y la web. Marta quiere una tabla con todo para el lunes. |
| intro 3 (Marta) | And the originals kept. All of them. I will check. | Y los originales guardados. Todos. Lo voy a revisar. |
| success (Nico) | Two shops, one table, zero lost files. Ada, you're officially on the team. | Dos locales, una tabla, cero archivos perdidos. Ada, ya sos oficialmente del equipo. |
| success (Marta) | It adds up. | Cierra. |
| failure | Marta's checking it now. She doesn't look happy. | Marta lo está revisando. No parece contenta. |

**Goals**

1. `all-land` · flow · weight 2 · mandatory

```ts
{ kind: 'each-reaches', from: ['source-sftp', 'source-rest-api'], to: 'lake-storage' }
```

| | English | Español |
|---|---|---|
| label | Every source reaches storage | Todos los orígenes llegan al almacenamiento |
| feedback | At least one source never reaches storage, so its data is lost for both shops. | Al menos un origen nunca llega al almacenamiento, así que sus datos se pierden para los dos locales. |
| hint 1 | Four sources, four routes into storage. Count them. | Cuatro orígenes, cuatro caminos al almacenamiento. Contalos. |
| hint 2 | The tills and the stock export push their files; they can connect straight to storage. | Las cajas y el sistema de stock mandan sus archivos por su cuenta; pueden conectarse directo al almacenamiento. |
| hint 3 | Add a storage account and Data Factory. Connect each export to the storage account, and the online shop through Data Factory. | Agregá un almacenamiento y Data Factory. Conectá cada exportación al almacenamiento, y la tienda online a través de Data Factory. |

2. `fetch` · flow · weight 1 · mandatory

```ts
{ kind: 'each-linked', types: ['source-rest-api'], to: ['adf', 'serverless-compute'] }
```

| | English | Español |
|---|---|---|
| label | Fetch the online orders | Traé los pedidos de la web |
| feedback | Nothing on the diagram fetches the website's orders. The platform does not send them: something has to ask for them. If the arrow goes from Data Factory to the API, reverse it: arrows follow the data. | Nada en el diagrama va a buscar los pedidos de la web. La plataforma no los manda: algo los tiene que pedir. Si la flecha va de Data Factory a la API, dala vuelta: las flechas siguen a los datos. |
| hint 1 | Remember level 3: the API only answers when asked. | Acordate del nivel 3: la API solo responde cuando le preguntan. |
| hint 2 | Data Factory is the service that asks. | Data Factory es el servicio que pregunta. |
| hint 3 | Connect Online shop API → Data Factory → storage account. | Conectá API de la tienda online → Data Factory → almacenamiento. |

3. `table` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute'] }, { types: ['delta-lake'] }] }, { kind: 'each-reaches', from: ['source-sftp', 'source-rest-api'], to: 'table-format' }] }
```

| | English | Español |
|---|---|---|
| label | Build the daily sales table from all the originals | Armá la tabla de ventas diaria a partir de todos los originales |
| feedback | There is no typed table built from the stored files, or the data of at least one source never gets to it. Marta wants one table with everything. | No hay una tabla con tipos hecha a partir de los archivos guardados, o los datos de al menos un origen nunca llegan a ella. Marta quiere una tabla con todo. |
| hint 1 | Remember level 4: read the files, write a table. | Acordate del nivel 4: leer los archivos, escribir una tabla. |
| hint 2 | Serverless Compute reads from storage and writes to Delta Lake. | Serverless Compute lee del almacenamiento y escribe en Delta Lake. |
| hint 3 | Connect storage account → Serverless Compute → Delta Lake. Every source has to end up in that same storage account. | Conectá almacenamiento → Serverless Compute → Delta Lake. Todos los orígenes tienen que terminar en ese mismo almacenamiento. |

4. `direction` · flow · weight 1 · mandatory

```ts
{ kind: 'no-finding', ruleId: 'graph-hygiene', idPrefix: 'reversed:', atLeast: 'recommendation' }
```

| | English | Español |
|---|---|---|
| label | Every arrow points the way the data moves | Todas las flechas apuntan para donde van los datos |
| feedback | An arrow points against the data flow. Rulo will read the diagram backwards. | Hay una flecha en contra del flujo de datos. Rulo va a leer el diagrama al revés. |
| hint 1 | Select each connection and check which end is the source. | Seleccioná cada conexión y fijate qué punta es el origen. |
| hint 2 | Data moves from the sources, through storage, to the table. | Los datos van de los orígenes, pasando por el almacenamiento, hasta la tabla. |
| hint 3 | Select the backwards connection and use Reverse direction. | Seleccioná la conexión al revés y usá Invertir dirección. |

5. `methods` · practice · weight 1 · optional

```ts
{ kind: 'no-finding', ruleId: 'sources', atLeast: 'warning' }
```

| | English | Español |
|---|---|---|
| label | Each source says how it is ingested | Cada origen dice cómo se ingiere |
| feedback | A source's Ingestion method does not match the diagram. | El Método de ingesta de un origen no coincide con el diagrama. |
| hint 1 | Check each source's settings. | Revisá la configuración de cada origen. |
| hint 2 | The online shop is still set to custom code. | La tienda online todavía dice Código propio (REST API / JDBC). |
| hint 3 | Set Online shop API's Ingestion method to "Azure Data Factory copy". | Poné el Método de ingesta de API de la tienda online en "Copia con Azure Data Factory". |

6. `lean` · cost · weight 2 · optional

```ts
{ kind: 'all', checks: [
  { kind: 'count', types: ['adls'], max: 1 },
  { kind: 'any', checks: [
    { kind: 'absent', types: ['adf'] },
    { kind: 'setting', types: ['adf'], condition: { prop: 'runsPerDay', lte: 1 }, every: true },
  ] },
  { kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true },
] }
```

| | English | Español |
|---|---|---|
| label | One storage account, one daily copy, one short run | Un almacenamiento, una copia diaria, una corrida corta |
| feedback | The design should have one storage account, one daily copy and one short compute run. Something is missing, or set higher than two shops need. | El diseño tendría que tener un almacenamiento, una copia diaria y una corrida corta de cómputo. Falta algo, o está configurado por encima de lo que necesitan dos locales. |
| hint 1 | Look for duplicates and for settings left at their defaults. | Buscá duplicados y opciones que quedaron con el valor por defecto. |
| hint 2 | Both shops can share one storage account. Daily means once a day. | Los dos locales pueden compartir un almacenamiento. Diario es una vez por día. |
| hint 3 | Keep one storage account, set Data Factory to 1 run per day and Serverless Compute to 1 hour per day. | Dejá un solo almacenamiento, poné Data Factory en 1 corrida por día y Serverless Compute en 1 hora por día. |

**Bonus**

- `cheap-copy`: `{ kind: 'setting', types: ['adls'], condition: { prop: 'redundancy', eq: 'LRS' } }`
  - EN: Pick the cheapest redundancy (LRS): three copies in one datacenter are enough for two small shops.
  - ES: Elegí la redundancia más barata (LRS): tres copias en un mismo centro de datos alcanzan para dos locales chicos.
- `month-close`: `{ kind: 'setting', types: ['delta-lake'], condition: { prop: 'timeTravelDays', gte: 30 } }`
  - EN: Keep 30 days of table history for Marta's month-end close.
  - ES: Guardá 30 días de historial de la tabla para el cierre de mes de Marta.

**Reference (S):** The three exports → `adls`; Online shop API (`method: 'adf'`) → `adf` (`runsPerDay: 1`, `pipelines: 1`, `activitiesPerRun: 2`, `dataMovementGBPerDay: 1`) → `adls`; `adls` → `serverless-compute` (`hoursPerDay: 1`) → `delta-lake`; `databricks-workspace` → `serverless-compute` and `unity-catalog` → `delta-lake`. One storage account, nine connections.

**Failed fixture:** As the reference, but Online shop API connected straight to `adls` and no Data Factory. Fails `fetch` only: `all-land` passes because a direct arrow still counts as a data path.

---

## Chapter 2: Rookie

Concepts: bronze/silver/gold, transformations, orchestration, idempotent loads. Levels 6 to 9 introduce one idea each; level 10 combines them and adds one new source.

Shared settings for the chapter:
- Two story-only settings (`scope: 'story'`): `layer` on Delta Lake, shown from L06, and `writeMode` on Serverless Compute, shown from L09. Free Mode never shows or reads them. The chosen layer is written on the canvas node.
- Levels 6 to 9 start at storage. Their sources were solved in Chapter 1 and stay off the canvas, and Ada says so in L06.
- The only new component is `lakeflow-jobs`, unlocked at L08. Data Factory is accepted as the scheduler too.
- The canvas and the Inspector show only Free Mode errors in Story Mode. Milder findings can ask for things a level has not taught or that cost points.
- No new budget or environment checks.

---

### L06 · What the till really sent

| Field | Value |
|---|---|
| NPC | Marta |
| Unlocked | none |
| Story-only settings shown | `layer` |
| Accepted extras | none |

**Title:** What the till really sent · Lo que realmente mandó la caja

**Concept:** Bronze and silver: raw data and a clean copy · Bronze y Silver: datos crudos y una copia limpia

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Ada. The files arrive and the table gets built. Good. The problem is what people do to the table afterwards. | Ada. Los archivos llegan y la tabla se arma. Bien. El problema es lo que le hacen después a la tabla. |
| intro 2 | The Belgrano till sends test sales of one peso and, sometimes, the same sale twice. Someone has been fixing them by hand. In my table. | La caja de Belgrano manda ventas de prueba de un peso y, a veces, la misma venta dos veces. Alguien las viene corrigiendo a mano. En mi tabla. |
| intro 3 | Now I can’t tell what the till sent from what we corrected. I need to see both, side by side. | Ya no puedo distinguir lo que mandó la caja de lo que corregimos nosotros. Necesito ver las dos cosas, una al lado de la otra. |
| intro 4 (ada) | The files from both shops and the website already reach storage, so I left the sources off this canvas. | Los archivos de los dos locales y de la web ya llegan al almacenamiento, así que dejé los orígenes fuera de este lienzo. |
| success | Last week the till sent 312 sales. Nine were tests or repeats. I can see all 312 and I can use 303. That is how it should be. | La semana pasada la caja mandó 312 ventas. Nueve eran pruebas o repetidas. Puedo ver las 312 y puedo usar 303. Así tiene que ser. |
| failure | I still can’t compare what arrived with what we corrected. | Todavía no puedo comparar lo que llegó con lo que corregimos. |

**Goals**

1. `bronze` · flow · weight 1 · mandatory

```ts
{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }] }
```

| | English | Español |
|---|---|---|
| label | Keep one table exactly as the data arrived | Dejá una tabla tal como llegaron los datos |
| feedback | No table loaded straight from the files is marked Bronze. While people correct the only copy, nobody can say what the till sent. | Ninguna tabla cargada directo de los archivos está marcada como Bronze. Mientras se corrija la única copia, nadie puede decir qué mandó la caja. |
| hint 1 | You already have a table that is loaded straight from the files. | Ya tenés una tabla que se carga directo de los archivos. |
| hint 2 | Delta Lake has a “Layer” setting. The layer for raw data is Bronze. | Delta Lake tiene una opción “Capa”. La capa para los datos crudos es Bronze. |
| hint 3 | Select “Sales table” and set Layer to Bronze. | Seleccioná “Tabla de ventas” y poné Capa en Bronze. |

2. `silver` · flow · weight 2 · mandatory

```ts
{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }
```

| | English | Español |
|---|---|---|
| label | Build a clean table from the raw one | Armá una tabla limpia a partir de la cruda |
| feedback | No step reads the raw table and writes a clean one, or the new table is not marked Silver. Without that step, the corrections are made by hand, and they are lost the next time the table is rebuilt. | No hay un paso que lea la tabla cruda y escriba una limpia, o la tabla nueva no está marcada como Silver. Sin ese paso, las correcciones se hacen a mano y se pierden la próxima vez que se rearma la tabla. |
| hint 1 | Think of level 4: a step reads one place and writes to another. This time it reads a table. | Pensá en el nivel 4: un paso lee de un lugar y escribe en otro. Esta vez lee una tabla. |
| hint 2 | Add another Serverless Compute and another Delta Lake: each step has its own box. The clean layer is Silver. | Agregá otro Serverless Compute y otro Delta Lake: cada paso tiene su propia caja. La capa limpia es Silver. |
| hint 3 | Connect Sales table → the new Serverless Compute → the new Delta Lake, and set the new table’s Layer to Silver. | Conectá Tabla de ventas → el Serverless Compute nuevo → el Delta Lake nuevo, y poné la Capa de la tabla nueva en Silver. |

3. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }
```

| | English | Español |
|---|---|---|
| label | Every step is one short run a day | Cada paso es una corrida corta por día |
| feedback | At least one step is sized to run for hours. Serverless bills while it runs, and a day of sales takes minutes. | Al menos un paso está pensado para correr horas. Serverless cobra mientras corre, y un día de ventas tarda minutos. |
| hint 1 | A compute you have just added comes with its default settings. | Un cómputo recién agregado viene con la configuración por defecto. |
| hint 2 | Look at “Running hours per day” on every Serverless Compute. | Mirá “Horas de ejecución por día” en cada Serverless Compute. |
| hint 3 | Select each Serverless Compute and set Running hours per day to 1. | Seleccioná cada Serverless Compute y poné Horas de ejecución por día en 1. |

**Bonus**

- `clean-history`: `{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'silver' }, { prop: 'timeTravelDays', gte: 30 }] } }`
  - EN: Keep 30 days of history on the clean table, so a wrong correction can be undone.
  - ES: Guardá 30 días de historial en la tabla limpia, para poder deshacer una corrección equivocada.

**Start:** 5 components. Shop files → Load; Load → Sales table; `databricks-workspace` → Load; `unity-catalog` → Sales table.

**Reference (S):** Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data.

**Failed fixture:** fails `silver`. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Shop files → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data.

---

### L07 · Three lines, please

| Field | Value |
|---|---|
| NPC | Nico |
| Unlocked | none |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** Three lines, please · Tres renglones, por favor

**Concept:** Gold: a table that answers a question · Gold: una tabla que responde una pregunta

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Marta smiled. Marta! I took a photo so people would believe me. | Marta sonrió. ¡Marta! Le saqué una foto para que me crean. |
| intro 2 | So I opened the clean table to see which shop sold more yesterday. Four thousand rows. I closed it. | Entonces abrí la tabla limpia para ver qué local vendió más ayer. Cuatro mil filas. La cerré. |
| intro 3 | I want one line per shop per day, and one for the website: how many sales, how much money. And the same number Marta gets, or we’ll argue all week. | Quiero un renglón por local por día, y uno para la web: cuántas ventas, cuánta plata. Y que dé lo mismo que le da a Marta, o discutimos toda la semana. |
| success | Palermo 41, Belgrano 38, the website 97. Three lines! I read them with one hand, fixing a wheel with the other. | Palermo 41, Belgrano 38, la web 97. ¡Tres renglones! Los leí con una mano mientras arreglaba una rueda con la otra. |
| failure | I still have to add it up myself. I did it twice and got two different numbers. | Todavía lo tengo que sumar yo. Lo hice dos veces y me dieron dos números distintos. |

**Goals**

1. `gold` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] } }] }
```

| | English | Español |
|---|---|---|
| label | Build a daily totals table from the clean one | Armá una tabla de totales diarios a partir de la limpia |
| feedback | No totals table is built only from the clean one, or it is not marked Gold. Totals taken from the raw table would count the test sales and the repeats, and they would not match Marta’s. | No hay una tabla de totales hecha solo a partir de la limpia, o no está marcada como Gold. Unos totales sacados de la tabla cruda contarían las ventas de prueba y las repetidas, y no coincidirían con los de Marta. |
| hint 1 | Marta’s numbers come from the clean table. Start from there. | Los números de Marta salen de la tabla limpia. Empezá por ahí. |
| hint 2 | Add one more step and one more table. The layer that answers business questions is Gold. | Agregá un paso más y una tabla más. La capa que responde preguntas del negocio es Gold. |
| hint 3 | Connect Clean data → a new Serverless Compute → a new Delta Lake, and set that table’s Layer to Gold. | Conectá Datos limpios → un Serverless Compute nuevo → un Delta Lake nuevo, y poné la Capa de esa tabla en Gold. |

2. `clean-kept` · flow · weight 1 · mandatory

```ts
{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }
```

| | English | Español |
|---|---|---|
| label | Keep the raw and clean tables in place | Mantené la tabla cruda y la limpia en su lugar |
| feedback | The path from the files to the raw table, and from there to the clean one, is broken. Marta still needs both tables. | Se cortó el camino de los archivos a la tabla cruda, y de ahí a la limpia. Marta sigue necesitando las dos tablas. |
| hint 1 | Follow the arrows from the files. They should pass through the raw table and then the clean one. | Seguí las flechas desde los archivos. Tienen que pasar por la tabla cruda y después por la limpia. |
| hint 2 | The totals are a third table. They do not replace the other two. | Los totales son una tercera tabla. No reemplazan a las otras dos. |
| hint 3 | Check Shop files → Load → Raw data (Bronze) → Clean → Clean data (Silver). | Revisá Archivos del negocio → Cargar → Datos crudos (Bronze) → Limpiar → Datos limpios (Silver). |

3. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }
```

| | English | Español |
|---|---|---|
| label | Every step is one short run a day | Cada paso es una corrida corta por día |
| feedback | At least one step is sized to run for hours. Serverless bills while it runs, and a day of sales takes minutes. | Al menos un paso está pensado para correr horas. Serverless cobra mientras corre, y un día de ventas tarda minutos. |
| hint 1 | A compute you have just added comes with its default settings. | Un cómputo recién agregado viene con la configuración por defecto. |
| hint 2 | Look at “Running hours per day” on every Serverless Compute. | Mirá “Horas de ejecución por día” en cada Serverless Compute. |
| hint 3 | Select each Serverless Compute and set Running hours per day to 1. | Seleccioná cada Serverless Compute y poné Horas de ejecución por día en 1. |

**Bonus**

- `right-size`: `{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'dbuPerHour', lte: 4 }, every: true }`
  - EN: Size every step for two small shops (Estimated DBU per running hour: 4 at most) and watch the estimate drop.
  - ES: Ajustá cada paso a dos locales chicos (DBU estimadas por hora de ejecución: 4 como mucho) y mirá cómo baja la estimación.

**Start:** 7 components. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data.

**Reference (S):** Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals.

**Failed fixture:** fails `gold`. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Raw data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals.

---

### L08 · Six in the morning

| Field | Value |
|---|---|
| NPC | Rulo |
| Unlocked | `lakeflow-jobs` |
| Story-only settings shown | none new |
| Accepted extras | `adf` |

**Title:** Six in the morning · Las seis de la mañana

**Concept:** Orchestration: steps that run on their own, in order · Orquestación: pasos que corren solos y en orden

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Hi. Rulo, from the warehouse. I’m the one who presses the buttons. | Hola. Rulo, el del depósito. Soy el que aprieta los botones. |
| intro 2 | Every morning at six: load, clean, totals. On Thursday I pressed the third one before the second had finished. Nico got Tuesday’s numbers and ordered forty helmets. | Todas las mañanas a las seis: cargar, limpiar, totales. El jueves apreté el tercero antes de que terminara el segundo. Nico recibió los números del martes y pidió cuarenta cascos. |
| intro 3 | I don’t want to press anything. And no step should start until the one before it is done. | No quiero apretar nada. Y que ningún paso arranque hasta que termine el anterior. |
| success | I slept until seven. The numbers were there. I don’t know what to do with my hands. | Dormí hasta las siete. Los números estaban. No sé qué hacer con las manos. |
| failure | Somebody still has to press something. That somebody is me. | Alguien todavía tiene que apretar algo. Ese alguien soy yo. |

**Goals**

1. `scheduled` · flow · weight 2 · mandatory

```ts
{ kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }
```

| | English | Español |
|---|---|---|
| label | Something starts every step | Algo arranca todos los pasos |
| feedback | At least one step has nothing that starts it. The arrow goes from the job to the step. If Rulo forgets, or presses too early, Nico gets old numbers. | Al menos un paso no tiene nada que lo arranque. La flecha va del job al paso. Si Rulo se olvida, o aprieta antes de tiempo, Nico recibe números viejos. |
| hint 1 | Look in the Orchestration category for something that runs other things. | Buscá en la categoría Orquestación algo que haga correr otras cosas. |
| hint 2 | Lakeflow Jobs runs steps on a schedule, in order, and retries the ones that fail. Add it. | Lakeflow Jobs corre los pasos de forma programada, en orden, y reintenta los que fallan. Agregalo. |
| hint 3 | Draw a connection from Lakeflow Jobs to each step: Load, Clean and Summarise. | Dibujá una conexión desde Lakeflow Jobs hasta cada paso: Cargar, Limpiar y Resumir. |

2. `layers` · flow · weight 1 · mandatory

```ts
{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }
```

| | English | Español |
|---|---|---|
| label | Keep the three layers connected | Mantené las tres capas conectadas |
| feedback | The path from the files to the raw, clean and totals tables is broken, so there is nothing complete to run. | Se cortó el camino de los archivos a las tablas cruda, limpia y de totales, así que no hay nada completo para correr. |
| hint 1 | Follow the arrows from the files to the daily totals. | Seguí las flechas desde los archivos hasta los totales diarios. |
| hint 2 | Every table is written by a step that reads the layer before it. | Cada tabla la escribe un paso que lee la capa anterior. |
| hint 3 | Check Shop files → Load → Raw data → Clean → Clean data → Summarise → Daily totals. | Revisá Archivos del negocio → Cargar → Datos crudos → Limpiar → Datos limpios → Resumir → Totales diarios. |

3. `one-job` · practice · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'any', checks: [{ kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs'] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['adf'] }] }, { kind: 'count', types: ['lakeflow-jobs'], max: 1 }, { kind: 'count', types: ['adf'], max: 1 }, { kind: 'any', checks: [{ kind: 'absent', types: ['lakeflow-jobs'] }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'jobs', lte: 1 }, every: true }] }] }
```

| | English | Español |
|---|---|---|
| label | The three steps belong to one job | Los tres pasos son parte de un solo job |
| feedback | The steps are not all inside one job. When each step runs on its own schedule, the totals can start before the cleaning ends. Inside one job, each step waits for the one before. | Los pasos no están todos dentro de un solo job. Si cada paso corre con su propia programación, los totales pueden arrancar antes de que termine la limpieza. Dentro de un solo job, cada paso espera al anterior. |
| hint 1 | Look at how many jobs the design declares. | Mirá cuántos jobs declara el diseño. |
| hint 2 | Lakeflow Jobs has a “Jobs” setting. One job can hold many steps. | Lakeflow Jobs tiene una opción “Jobs”. Un solo job puede tener muchos pasos. |
| hint 3 | Keep one Lakeflow Jobs component and set Jobs to 1. | Dejá un solo componente Lakeflow Jobs y poné Jobs en 1. |

4. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'continuous' } } }] }
```

| | English | Español |
|---|---|---|
| label | Every step is one short run a day | Cada paso es una corrida corta por día |
| feedback | At least one step is sized to run for hours, or the job is set to Continuous, so it starts again every time it ends. In a continuous job, a step cannot wait for the one before either. Serverless bills while it runs, and a day of sales takes minutes. | Al menos un paso está pensado para correr horas, o el job está en Continuous y vuelve a arrancar cada vez que termina. Además, en un job continuo un paso no puede esperar al anterior. Serverless cobra mientras corre, y un día de ventas tarda minutos. |
| hint 1 | Look at how long each step runs, and at how often the job starts. | Mirá cuánto corre cada paso y cada cuánto arranca el job. |
| hint 2 | Look at “Running hours per day” on every Serverless Compute, and at “Primary trigger” on the job. | Mirá “Horas de ejecución por día” en cada Serverless Compute, y “Trigger principal” en el job. |
| hint 3 | Set Running hours per day to 1 on every Serverless Compute. On the job, set Primary trigger to Schedule (cron). | Poné Horas de ejecución por día en 1 en cada Serverless Compute. En el job, poné Trigger principal en Programación (cron). |

**Bonus**

- `file-arrival`: `{ kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'file-arrival' } }`
  - EN: Start the job when new files arrive, instead of at a fixed hour.
  - ES: Hacé que el job arranque cuando lleguen archivos nuevos, en vez de a una hora fija.

**Start:** 9 components. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals.

**Reference (S):** Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Clean; Daily job → Summarise.

**Failed fixture:** fails `scheduled`. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load.

---

### L09 · Tuesday, twice

| Field | Value |
|---|---|
| NPC | Marta |
| Unlocked | none |
| Story-only settings shown | `writeMode` |
| Accepted extras | `adf` |

**Title:** Tuesday, twice · Martes, dos veces

**Concept:** Idempotent loads: running twice gives the same result · Cargas idempotentes: correrlas dos veces da el mismo resultado

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | On Wednesday a step wrote Tuesday’s sales, failed right after, and ran again on its own. Good. Except that Tuesday is now in the tables twice. | El miércoles un paso escribió las ventas del martes, falló justo después y volvió a correr solo. Bien. Salvo que ahora el martes está dos veces en las tablas. |
| intro 2 | According to the totals we sold 84 bicycles that day. We don’t have 84 bicycles. I counted. | Según los totales, ese día vendimos 84 bicicletas. No tenemos 84 bicicletas. Las conté. |
| intro 3 | It will fail again some day. Things do. When it runs again, I want the same total, to the cent. | Algún día va a fallar de nuevo. Las cosas fallan. Cuando vuelva a correr, quiero el mismo total, al centavo. |
| success | I ran it three times on purpose. The same total three times. I’m going home early. | Lo corrí tres veces a propósito. El mismo total las tres veces. Hoy me voy temprano. |
| failure | I ran it twice and got two different totals. | Lo corrí dos veces y me dieron dos totales distintos. |

**Goals**

1. `rerun-safe` · flow · weight 2 · mandatory

```ts
{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'writeMode', in: ['overwrite', 'merge'] }, every: true }
```

| | English | Español |
|---|---|---|
| label | Running a step twice leaves the same data | Correr un paso dos veces deja los mismos datos |
| feedback | At least one step still appends: each time it runs, it adds the same rows again. That is how 42 bicycles became 84. | Al menos un paso todavía agrega filas: cada vez que corre, suma otra vez las mismas. Así es como 42 bicicletas se convirtieron en 84. |
| hint 1 | The job did what it was told. Look at how each step writes its table. | El job hizo lo que le pidieron. Mirá cómo escribe su tabla cada paso. |
| hint 2 | Serverless Compute has a “Write mode” setting. Append adds the rows again on every run; the other two do not. | Serverless Compute tiene una opción “Modo de escritura”. Append agrega las filas otra vez en cada corrida; las otras dos, no. |
| hint 3 | Select Load, Clean and Summarise, and set Write mode to Overwrite (or Merge) on each. | Seleccioná Cargar, Limpiar y Resumir, y poné Modo de escritura en Overwrite (o Merge) en cada uno. |

2. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }] }
```

| | English | Español |
|---|---|---|
| label | Keep the job running the three layers | Hacé que el job siga corriendo las tres capas |
| feedback | A layer or a step is no longer connected, so the job cannot get from the files to the totals. | Una capa o un paso quedó desconectado, así que el job no puede llegar de los archivos a los totales. |
| hint 1 | Nothing has to be added or removed in this level. | En este nivel no hace falta agregar ni sacar nada. |
| hint 2 | Every step needs a table to read, a table to write and the job that starts it. Load reads the files. | Cada paso necesita una tabla para leer, una para escribir y el job que lo arranca. Cargar lee los archivos. |
| hint 3 | Undo your changes to the connections, or use Restart level. | Deshacé los cambios en las conexiones, o usá Reiniciar nivel. |

3. `retries` · practice · weight 1 · optional

```ts
{ kind: 'any', checks: [{ kind: 'absent', types: ['lakeflow-jobs'] }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'retries', gte: 1 }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | The job still retries when a step fails | El job sigue reintentando cuando falla un paso |
| feedback | Retries are off. That may avoid the duplicates, but now a short network failure leaves everyone without numbers until someone notices. | Los reintentos están desactivados. Eso puede evitar los duplicados, pero ahora un corte breve de red deja a todos sin números hasta que alguien se dé cuenta. |
| hint 1 | The retry was not the mistake. Writing the rows twice was. | El error no fue reintentar. Fue escribir las filas dos veces. |
| hint 2 | Lakeflow Jobs has a “Retries per task” setting. | Lakeflow Jobs tiene una opción “Reintentos por tarea”. |
| hint 3 | Select Daily job and set Retries per task to 1 or more. | Seleccioná Job diario y poné Reintentos por tarea en 1 o más. |

4. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'continuous' } } }] }
```

| | English | Español |
|---|---|---|
| label | Every step is one short run a day | Cada paso es una corrida corta por día |
| feedback | At least one step is sized to run for hours, or the job is set to Continuous, so it starts again every time it ends. In a continuous job, a step cannot wait for the one before either. Serverless bills while it runs, and a day of sales takes minutes. | Al menos un paso está pensado para correr horas, o el job está en Continuous y vuelve a arrancar cada vez que termina. Además, en un job continuo un paso no puede esperar al anterior. Serverless cobra mientras corre, y un día de ventas tarda minutos. |
| hint 1 | Look at how long each step runs, and at how often the job starts. | Mirá cuánto corre cada paso y cada cuánto arranca el job. |
| hint 2 | Look at “Running hours per day” on every Serverless Compute, and at “Primary trigger” on the job. | Mirá “Horas de ejecución por día” en cada Serverless Compute, y “Trigger principal” en el job. |
| hint 3 | Set Running hours per day to 1 on every Serverless Compute. On the job, set Primary trigger to Schedule (cron). | Poné Horas de ejecución por día en 1 en cada Serverless Compute. En el job, poné Trigger principal en Programación (cron). |

**Bonus**

- `merge-clean`: `{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], where: { prop: 'writeMode', eq: 'merge' } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }`
  - EN: Use Merge for the clean table, so a corrected sale updates its row.
  - ES: Usá Merge para la tabla limpia, así una venta corregida actualiza su fila.

**Start:** 10 components. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Clean; Daily job → Summarise.

**Reference (S):** Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Clean; Daily job → Summarise.

**Failed fixture:** fails `rerun-safe`. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Clean; Daily job → Summarise.

---

### L10 · The long weekend (boss)

| Field | Value |
|---|---|
| NPC | Nico |
| Unlocked | none |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** The long weekend · El fin de semana largo

**Concept:** Everything from Chapter 2, together · Todo el capítulo 2, junto

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Four days off, Ada! I’m cycling to the coast. Nobody will be near a computer. | ¡Cuatro días libres, Ada! Me voy en bici a la costa. Nadie va a estar cerca de una computadora. |
| intro 2 | Oh, and we do repairs now. People book them on a website that isn’t ours. Same story as the online shop: it only answers when you ask. | Ah, y ahora hacemos reparaciones. La gente saca turno en una web que no es nuestra. La misma historia que la tienda: solo responde cuando le preguntan. |
| intro 3 (marta) | When I’m back on Tuesday I want one line per shop per day, repairs included. And the raw data, untouched, to check it against. | Cuando vuelva el martes quiero un renglón por local por día, con las reparaciones incluidas. Y los datos crudos, sin tocar, para poder comparar. |
| intro 4 (rulo) | Connections drop at night. Something will fail and run again. I won’t be there. | De noche se cortan las conexiones. Algo va a fallar y va a correr de nuevo. Yo no voy a estar. |
| success 1 | Four days, zero calls. I saw the numbers every morning from the beach. | Cuatro días, cero llamadas. Vi los números todas las mañanas desde la playa. |
| success 2 (marta) | They add up. All four days. | Cierran. Los cuatro días. |
| success 3 (rulo) | I pressed nothing. | No apreté nada. |
| failure | Marta just called me at the beach. It wasn’t to say hi. | Me acaba de llamar Marta a la playa. No era para saludar. |

**Goals**

1. `all-land` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'each-reaches', from: ['source-sftp', 'source-rest-api'], to: 'lake-storage' }, { kind: 'each-linked', types: ['source-rest-api'], to: ['adf', 'serverless-compute'] }] }
```

| | English | Español |
|---|---|---|
| label | Every source reaches storage, repairs included | Todos los orígenes llegan al almacenamiento, también las reparaciones |
| feedback | At least one source does not reach storage, or an API is drawn as if it sent its data. Something has to go and fetch it. If the arrow goes from Data Factory to the API, reverse it: arrows follow the data. | Al menos un origen no llega al almacenamiento, o hay una API dibujada como si mandara sus datos. Algo tiene que ir a buscarlos. Si la flecha va de Data Factory a la API, dala vuelta: las flechas siguen a los datos. |
| hint 1 | One source is new, and nothing reads it yet. | Hay un origen nuevo y todavía nada lo lee. |
| hint 2 | Remember level 3: Data Factory asks the online shop. It can ask another API too. | Acordate del nivel 3: Data Factory le pregunta a la tienda online. También le puede preguntar a otra API. |
| hint 3 | Connect Repair bookings API → Data Factory. | Conectá API de reparaciones → Data Factory. |

2. `layers` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-reaches', from: ['source-sftp', 'source-rest-api'], to: 'table-format' }] }
```

| | English | Español |
|---|---|---|
| label | Build the raw, clean and daily totals tables | Armá las tablas cruda, limpia y de totales diarios |
| feedback | One of the three layers is missing, is not marked with its Layer, or is not built from the layer before it, or a source never gets to the tables. Marta needs the raw data to check, and Nico needs the totals. | Falta una de las tres capas, no tiene puesta su Capa o no está hecha a partir de la anterior, o hay un origen que nunca llega a las tablas. Marta necesita los datos crudos para comparar y Nico necesita los totales. |
| hint 1 | Remember levels 6 and 7: raw, then clean, then totals. | Acordate de los niveles 6 y 7: cruda, después limpia, después totales. |
| hint 2 | You need three Delta Lake tables (Bronze, Silver, Gold) and a Serverless Compute step before each one. | Necesitás tres tablas Delta Lake (Bronze, Silver, Gold) y un paso de Serverless Compute antes de cada una. |
| hint 3 | Connect Shop files → compute → Bronze → compute → Silver → compute → Gold, and set the Layer of each table. | Conectá Archivos del negocio → cómputo → Bronze → cómputo → Silver → cómputo → Gold, y poné la Capa de cada tabla. |

3. `scheduled` · flow · weight 1 · mandatory

```ts
{ kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }
```

| | English | Español |
|---|---|---|
| label | Every step starts without anyone pressing a button | Todos los pasos arrancan sin que nadie apriete un botón |
| feedback | At least one step has nothing that starts it, and this weekend nobody will be there to do it. | Al menos un paso no tiene nada que lo arranque, y este fin de semana no va a haber nadie para hacerlo. |
| hint 1 | Remember level 8: Rulo stopped pressing buttons. | Acordate del nivel 8: Rulo dejó de apretar botones. |
| hint 2 | Lakeflow Jobs starts the steps. It needs a connection to every one of them. | Lakeflow Jobs arranca los pasos. Necesita una conexión con cada uno. |
| hint 3 | Add Lakeflow Jobs and draw a connection from it to every Serverless Compute. | Agregá Lakeflow Jobs y dibujá una conexión desde ahí hasta cada Serverless Compute. |

4. `rerun-safe` · flow · weight 1 · mandatory

```ts
{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'writeMode', in: ['overwrite', 'merge'] }, every: true }
```

| | English | Español |
|---|---|---|
| label | Running a step twice leaves the same data | Correr un paso dos veces deja los mismos datos |
| feedback | At least one step appends. When a step fails and runs again, those sales are counted twice. | Al menos un paso agrega filas. Cuando un paso falle y corra de nuevo, esas ventas se van a contar dos veces. |
| hint 1 | Remember level 9: 42 bicycles, not 84. | Acordate del nivel 9: 42 bicicletas, no 84. |
| hint 2 | Check the “Write mode” of every step. New steps append by default. | Revisá el “Modo de escritura” de cada paso. Los pasos nuevos usan Append por defecto. |
| hint 3 | Set Write mode to Overwrite (or Merge) on every Serverless Compute. | Poné Modo de escritura en Overwrite (o Merge) en cada Serverless Compute. |

5. `one-job` · practice · weight 2 · optional

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'any', checks: [{ kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs'] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['adf'] }] }, { kind: 'count', types: ['lakeflow-jobs'], max: 1 }, { kind: 'count', types: ['adf'], max: 1 }, { kind: 'any', checks: [{ kind: 'absent', types: ['lakeflow-jobs'] }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'jobs', lte: 1 }, every: true }] }] }, { kind: 'any', checks: [{ kind: 'absent', types: ['lakeflow-jobs'] }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'retries', gte: 1 }, every: true }] }] }
```

| | English | Español |
|---|---|---|
| label | One job runs the steps in order and retries failures | Un solo job corre los pasos en orden y reintenta si algo falla |
| feedback | The steps are not all inside one job, or the job does not retry. Either way, one failure at night can leave everyone without numbers in the morning. | Los pasos no están todos dentro de un solo job, o el job no reintenta. En cualquiera de los dos casos, una falla a la noche puede dejar a todos sin números a la mañana. |
| hint 1 | Look at the settings of Lakeflow Jobs. | Mirá la configuración de Lakeflow Jobs. |
| hint 2 | One job can hold every step. Retries repeat a step that failed. | Un solo job puede tener todos los pasos. Los reintentos repiten un paso que falló. |
| hint 3 | On Lakeflow Jobs, set Jobs to 1 and Retries per task to 1 or more. | En Lakeflow Jobs, poné Jobs en 1 y Reintentos por tarea en 1 o más. |

6. `methods` · practice · weight 1 · optional

```ts
{ kind: 'no-finding', ruleId: 'sources', atLeast: 'warning' }
```

| | English | Español |
|---|---|---|
| label | Each source says how it is ingested | Cada origen dice cómo se ingiere |
| feedback | A source’s Ingestion method does not match the diagram. | El Método de ingesta de un origen no coincide con el diagrama. |
| hint 1 | Check the settings of the new source. | Revisá la configuración del origen nuevo. |
| hint 2 | Repair bookings API is still set to custom code. | API de reparaciones todavía dice Código propio (REST API / JDBC). |
| hint 3 | Set Repair bookings API’s Ingestion method to “Azure Data Factory copy”. | Poné el Método de ingesta de API de reparaciones en “Copia con Azure Data Factory”. |

7. `lean` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'count', types: ['adls'], max: 1 }, { kind: 'any', checks: [{ kind: 'absent', types: ['adf'] }, { kind: 'setting', types: ['adf'], condition: { prop: 'runsPerDay', lte: 1 }, every: true }] }, { kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'continuous' } } }] }
```

| | English | Español |
|---|---|---|
| label | One storage account, one daily copy, short runs | Un almacenamiento, una copia diaria, corridas cortas |
| feedback | The design should have one storage account, one daily copy, short compute runs and a job that is not set to Continuous. Something is missing, or set higher than two shops need. | El diseño tendría que tener un almacenamiento, una copia diaria, corridas cortas de cómputo y un job que no esté en Continuous. Falta algo, o está configurado por encima de lo que necesitan dos locales. |
| hint 1 | Look for settings left at their defaults on the steps you added. | Buscá opciones que quedaron por defecto en los pasos que agregaste. |
| hint 2 | A day of sales takes minutes, not hours. Once a day is enough for the copy. | Un día de ventas tarda minutos, no horas. Con una copia por día alcanza. |
| hint 3 | Keep one storage account, leave Data Factory at 1 run per day and set Running hours per day to 1 on every Serverless Compute. On the job, keep Primary trigger on Schedule (cron). | Dejá un solo almacenamiento, Data Factory en 1 corrida por día y Horas de ejecución por día en 1 en cada Serverless Compute. En el job, dejá Trigger principal en Programación (cron). |

**Bonus**

- `clean-history`: `{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'silver' }, { prop: 'timeTravelDays', gte: 30 }] } }`
  - EN: Keep 30 days of history on the clean table, so Marta can go back to any day of the weekend.
  - ES: Guardá 30 días de historial en la tabla limpia, para que Marta pueda volver a cualquier día del fin de semana.
- `after-the-copy`: `{ kind: 'any', checks: [{ kind: 'lesson', check: { kind: 'edge', from: ['adf'], to: ['lakeflow-jobs'] } }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'file-arrival' } }] }`
  - EN: Start the job once the day’s data is there: connect Data Factory to the job, or use the File arrival trigger.
  - ES: Arrancá el job recién cuando estén los datos del día: conectá Data Factory con el job, o usá el trigger Llegada de archivos.

**Start:** 9 components. Till export · Palermo → Shop files; Till export · Belgrano → Shop files; Stock export → Shop files; Online shop API → `adf`; `adf` → Shop files.

**Reference (S):** Till export · Palermo → Shop files; Till export · Belgrano → Shop files; Stock export → Shop files; Online shop API → `adf`; `adf` → Shop files; Repair bookings API → `adf`; Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Clean; Daily job → Summarise.

**Failed fixture:** fails `scheduled`. Till export · Palermo → Shop files; Till export · Belgrano → Shop files; Stock export → Shop files; Online shop API → `adf`; `adf` → Shop files; Repair bookings API → `adf`; Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Clean.

---

## Chapter 3: Trainee

Concepts: quality rules, quarantine, merge, incremental processing. Levels 11 to 14 introduce one idea each and build on the same design; level 15 combines them on a new source.

Shared settings for the chapter:
- Story-only settings: `expectationAction` on Lakeflow Declarative Pipelines, shown from L11; `writeMode` on the same component (shown since L09 on Serverless Compute); and the `quarantine` value of `layer`.
- New components: `lakeflow-pipelines` at L11 and `auto-loader` at L14. Data Factory is accepted as the scheduler and as the fetch.
- Extra steps and working tables between two layers are accepted. A route that avoids the rules, or avoids Auto Loader, is not.
- A new character: Vale, who runs the online shop.

---

### L11 · Minus three hundred thousand

| Field | Value |
|---|---|
| NPC | Marta |
| Unlocked | `lakeflow-pipelines` |
| Story-only settings shown | `expectationAction` |
| Accepted extras | `adf` |

**Title:** Minus three hundred thousand · Menos trescientos mil

**Concept:** Quality rules: every row is checked before it reaches the totals · Reglas de calidad: cada fila se revisa antes de llegar a los totales

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Yesterday we sold a bicycle for minus 300,000 pesos. According to the totals. | Ayer vendimos una bicicleta a menos 300.000 pesos. Según los totales. |
| intro 2 | The till had a bad night. The row was loaded, cleaned and added up, and nothing stopped it. | La caja tuvo una mala noche. La fila se cargó, se limpió y se sumó, y nada la frenó. |
| intro 3 | A price is never below zero. A sale is never dated next year. I want those rules checked on every row, before the totals, every day. Not by me. | Un precio nunca es menor que cero. Una venta nunca tiene fecha del año que viene. Quiero que esas reglas se revisen en cada fila, antes de los totales, todos los días. Y que no las revise yo. |
| success | Two rows broke a rule last night. Neither reached the totals. I didn’t have to look for them. | Anoche dos filas no cumplieron una regla. Ninguna llegó a los totales. No tuve que buscarlas. |
| failure | There is still a negative bicycle in my totals. | Todavía hay una bicicleta negativa en mis totales. |

**Goals**

1. `gate` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['drop', 'quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }, { kind: 'no-path', from: { types: ['source-sftp', 'source-rest-api', 'adls'] }, to: { types: ['delta-lake'], where: { prop: 'layer', in: ['silver', 'gold'] } }, except: { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['drop', 'quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, to: { types: ['delta-lake'], where: { prop: 'layer', in: ['silver', 'gold'] } }, except: { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['drop', 'quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } } }] }
```

| | English | Español |
|---|---|---|
| label | Bad rows are left out, and the good ones reach the clean table | Las filas malas quedan afuera, y las buenas llegan a la tabla limpia |
| feedback | Bad rows are not handled the way Marta needs: there is no pipeline between the raw and the clean table, its rules are off, only warn or stop the whole run, or some data reaches the clean table or the totals without going through it. | Las filas malas no se tratan como Marta necesita: falta un pipeline entre la tabla cruda y la limpia, sus reglas están desactivadas, solo avisan o frenan toda la corrida, o hay datos que llegan a la tabla limpia o a los totales sin pasar por él. |
| hint 1 | Look in Processing for a component that checks data against rules. | Buscá en Procesamiento un componente que revise los datos contra reglas. |
| hint 2 | Lakeflow Declarative Pipelines can check every row against rules, called expectations. By default they only warn. | Lakeflow Declarative Pipelines puede revisar cada fila contra reglas, llamadas expectations. Por defecto solo avisan. |
| hint 3 | Remove Clean: the pipeline cleans and checks in one step. Add Lakeflow Declarative Pipelines, connect Raw data → the pipeline → Clean data, and set “When a row breaks a rule” to Drop the row. | Sacá Limpiar: el pipeline limpia y revisa en un solo paso. Agregá Lakeflow Declarative Pipelines, conectá Datos crudos → el pipeline → Datos limpios, y poné “Cuando una fila no cumple una regla” en Drop: descartar la fila. |

2. `runs-alone` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }
```

| | English | Español |
|---|---|---|
| label | The job still runs the three layers, and running it twice leaves the same data | El job sigue corriendo las tres capas, y correrlo dos veces deja los mismos datos |
| feedback | The path from the files to the totals is broken, a step has nothing that starts it, or a step would add the same rows twice. | Se cortó el camino de los archivos a los totales, un paso no tiene nada que lo arranque, o un paso sumaría dos veces las mismas filas. |
| hint 1 | Follow the arrows from the files to the totals. Then check that the job reaches every step. | Seguí las flechas desde los archivos hasta los totales. Después fijate que el job llegue a cada paso. |
| hint 2 | A step you add needs a table to read, a table to write and an arrow from the job. | Un paso que agregás necesita una tabla para leer, una para escribir y una flecha desde el job. |
| hint 3 | Connect Daily job → the new step, and check Shop files → Load → Raw data → the new step → Clean data → Summarise → Daily totals. Keep Write mode on Overwrite in Load and Summarise. | Conectá Job diario → el paso nuevo, y revisá Archivos del negocio → Cargar → Datos crudos → el paso nuevo → Datos limpios → Resumir → Totales diarios. Dejá Modo de escritura en Overwrite en Cargar y Resumir. |

3. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-pipelines'], condition: { prop: 'mode', eq: 'continuous' } } }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'continuous' } } }] }
```

| | English | Español |
|---|---|---|
| label | No step runs for more than an hour a day | Ningún paso corre más de una hora por día |
| feedback | There are no steps yet, at least one is set to run for more than an hour a day, or the job or a pipeline is in continuous mode and never stops. Both serverless compute and serverless pipelines bill while they run. | Todavía no hay pasos, al menos uno está configurado para correr más de una hora por día, o el job o un pipeline está en modo continuo y no para nunca. Tanto el cómputo serverless como los pipelines serverless cobran mientras corren. |
| hint 1 | Look at how long each step is expected to run each day. | Mirá cuánto se espera que corra cada paso por día. |
| hint 2 | Look at “Running hours per day” on every compute and every pipeline. | Mirá “Horas de ejecución por día” en cada cómputo y en cada pipeline. |
| hint 3 | Set Running hours per day to 1 on every Serverless Compute and every Declarative Pipelines. If Pipeline mode or the job’s Primary trigger is Continuous, change it. | Poné Horas de ejecución por día en 1 en cada Serverless Compute y en cada Declarative Pipelines. Si Modo del pipeline o el Trigger principal del job está en Continuous, cambialo. |

**Bonus**

- `right-size`: `{ kind: 'setting', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], condition: { prop: 'dbuPerHour', lte: 4 }, every: true }`
  - EN: Size every step for two small shops (Estimated DBU per running hour: 4 at most).
  - ES: Ajustá cada paso a dos locales chicos (DBU estimadas por hora de ejecución: 4 como mucho).

**Start:** 10 components. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Clean; Daily job → Summarise.

**Reference (S):** Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise.

**Failed fixture:** fails `gate`. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise.

---

### L12 · The tandem

| Field | Value |
|---|---|
| NPC | Nico |
| Unlocked | none |
| Story-only settings shown | none new |
| Accepted extras | `adf` |

**Title:** The tandem · El tándem

**Concept:** Quarantine: rejected rows are kept apart, not lost · Cuarentena: las filas rechazadas se apartan, no se pierden

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | I sold a tandem! Two seats, three million pesos. I rang the bell and everything. | ¡Vendí un tándem! Dos asientos, tres millones de pesos. Hasta toqué la bocina. |
| intro 2 | And it’s not in the totals. Marta added a rule that says no bike costs more than two million, so the tandem got thrown out. My tandem! | Y no está en los totales. Marta agregó una regla que dice que ninguna bici cuesta más de dos millones, así que el tándem quedó afuera. ¡Mi tándem! |
| intro 3 (marta) | The rule is reasonable. Losing the row is not. I want to see what was rejected and decide myself. | La regla es razonable. Perder la fila, no. Quiero ver qué se rechazó y decidir yo. |
| success 1 | Marta found the tandem in the rejected rows and approved it. Then she asked if it comes in grey. | Marta encontró el tándem en las filas rechazadas y lo aprobó. Después preguntó si viene en gris. |
| success 2 (marta) | It was a question. | Era una pregunta. |
| failure | The tandem still doesn’t show up anywhere Marta can see it. | El tándem todavía no aparece en ningún lugar donde Marta lo pueda ver. |

**Goals**

1. `quarantine` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }, { kind: 'no-path', from: { types: ['source-sftp', 'source-rest-api', 'adls'] }, to: { types: ['delta-lake'], where: { prop: 'layer', in: ['silver', 'gold'] } }, except: { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, to: { types: ['delta-lake'], where: { prop: 'layer', in: ['silver', 'gold'] } }, except: { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } } }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }] }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }, to: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } } }] }
```

| | English | Español |
|---|---|---|
| label | Rejected rows go to a table of their own | Las filas rechazadas van a una tabla propia |
| feedback | Rejected rows need two things: rules that send them to quarantine, and a table marked Quarantine that the pipeline writes. That table must not feed the totals directly, and all the data has to go through the rules to reach the clean table. | Las filas rechazadas necesitan dos cosas: reglas que las manden a cuarentena y una tabla marcada como Quarantine que escriba el pipeline. Esa tabla no puede alimentar los totales directamente, y todos los datos tienen que pasar por las reglas para llegar a la tabla limpia. |
| hint 1 | Look at what the pipeline does when a row breaks a rule. | Mirá qué hace el pipeline cuando una fila no cumple una regla. |
| hint 2 | The pipeline can write two tables: one for good rows and one for rejected rows. | El pipeline puede escribir dos tablas: una para las filas buenas y otra para las rechazadas. |
| hint 3 | On Check and clean, set “When a row breaks a rule” to Quarantine. Add a Delta Lake, set its Layer to Quarantine and connect Check and clean → the new table. | En Revisar y limpiar, poné “Cuando una fila no cumple una regla” en Quarantine. Agregá un Delta Lake, poné su Capa en Quarantine y conectá Revisar y limpiar → la tabla nueva. |

2. `runs-alone` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }
```

| | English | Español |
|---|---|---|
| label | The job still runs the three layers, and running it twice leaves the same data | El job sigue corriendo las tres capas, y correrlo dos veces deja los mismos datos |
| feedback | The path from the files to the totals is broken, a step has nothing that starts it, or a step would add the same rows twice. | Se cortó el camino de los archivos a los totales, un paso no tiene nada que lo arranque, o un paso sumaría dos veces las mismas filas. |
| hint 1 | Follow the arrows from the files to the totals. Then check that the job reaches every step. | Seguí las flechas desde los archivos hasta los totales. Después fijate que el job llegue a cada paso. |
| hint 2 | Every step needs data to read, a table to write and an arrow from the job. | Cada paso necesita datos para leer, una tabla para escribir y una flecha desde el job. |
| hint 3 | Check Load → Raw data → Check and clean → Clean data → Summarise → Daily totals, with an arrow from Daily job to each step. Keep Write mode on Overwrite or Merge in Load and Summarise. | Revisá Cargar → Datos crudos → Revisar y limpiar → Datos limpios → Resumir → Totales diarios, con una flecha desde Job diario hasta cada paso. Dejá Modo de escritura en Overwrite o Merge en Cargar y Resumir. |

3. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-pipelines'], condition: { prop: 'mode', eq: 'continuous' } } }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'continuous' } } }] }
```

| | English | Español |
|---|---|---|
| label | No step runs for more than an hour a day | Ningún paso corre más de una hora por día |
| feedback | There are no steps yet, at least one is set to run for more than an hour a day, or the job or a pipeline is in continuous mode and never stops. Both serverless compute and serverless pipelines bill while they run. | Todavía no hay pasos, al menos uno está configurado para correr más de una hora por día, o el job o un pipeline está en modo continuo y no para nunca. Tanto el cómputo serverless como los pipelines serverless cobran mientras corren. |
| hint 1 | Look at how long each step is expected to run each day. | Mirá cuánto se espera que corra cada paso por día. |
| hint 2 | Look at “Running hours per day” on every compute and every pipeline. | Mirá “Horas de ejecución por día” en cada cómputo y en cada pipeline. |
| hint 3 | Set Running hours per day to 1 on every Serverless Compute and every Declarative Pipelines. If Pipeline mode or the job’s Primary trigger is Continuous, change it. | Poné Horas de ejecución por día en 1 en cada Serverless Compute y en cada Declarative Pipelines. Si Modo del pipeline o el Trigger principal del job está en Continuous, cambialo. |

**Bonus**

- `rejected-history`: `{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'quarantine' }, { prop: 'timeTravelDays', gte: 30 }] } }`
  - EN: Keep 30 days of history on the rejected rows, so Marta can see what was there before each decision.
  - ES: Guardá 30 días de historial de las filas rechazadas, para que Marta pueda ver qué había antes de cada decisión.

**Start:** 10 components. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise.

**Reference (S):** Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows.

**Failed fixture:** fails `quarantine`. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows.

---

### L13 · One order, three times

| Field | Value |
|---|---|
| NPC | Vale |
| Unlocked | none |
| Story-only settings shown | none new |
| Accepted extras | `adf` |

**Title:** One order, three times · Un pedido, tres veces

**Concept:** Merge: update what exists, add what is new · Merge: actualizar lo que existe, agregar lo nuevo

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Hi! I’m Vale, I run the online shop for Nico. Super quick question. | ¡Hola! Soy Vale, le manejo la tienda online a Nico. Una preguntita súper rápida. |
| intro 2 | When an order changes, it shows up in our API again with the new status: paid, shipped, returned. Always the same order number. Super standard! | Cuando un pedido cambia, vuelve a aparecer en nuestra API con el estado nuevo: pagado, enviado, devuelto. Siempre con el mismo número de pedido. ¡Súper estándar! |
| intro 3 | But your clean table has order 5501 three times. It’s one helmet. And it was returned! | Pero en la tabla limpia de ustedes el pedido 5501 está tres veces. Es un casco. ¡Y encima lo devolvieron! |
| success | Order 5501, once, returned. Super clear! I’m telling everyone at the office. | Pedido 5501, una vez, devuelto. ¡Súper claro! Se lo voy a contar a toda la oficina. |
| failure | Hmm, I still see order 5501 three times. Maybe refresh? | Mmm, sigo viendo el pedido 5501 tres veces. ¿Y si actualizás la página? |

**Goals**

1. `merge` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], where: { prop: 'writeMode', eq: 'merge' } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], where: { prop: 'writeMode', in: ['append', 'overwrite'] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] } }] }
```

| | English | Español |
|---|---|---|
| label | Each order appears once, with its latest status | Cada pedido aparece una vez, con su último estado |
| feedback | No step takes the raw data and updates the clean table with it, or another step adds rows to that table or overwrites it. If every change of an order is one more row, one helmet counts three times. | Ningún paso toma los datos crudos y actualiza con ellos la tabla limpia, o hay otro paso que le agrega filas o la sobrescribe. Si cada cambio de un pedido es una fila más, un casco cuenta tres veces. |
| hint 1 | The raw table is right to keep all three versions. Look at the step after it. | Está bien que la tabla cruda guarde las tres versiones. Mirá el paso que sigue. |
| hint 2 | The “Write mode” setting can update rows that match a key, such as the order number. On a pipeline that is called AUTO CDC. It uses a date or a number in the data to know which version is the latest. You don’t have to set that here. | La opción “Modo de escritura” puede actualizar las filas que coinciden en una clave, como el número de pedido. En un pipeline eso se llama AUTO CDC. Usa una fecha o un número de los datos para saber cuál es la última versión. Eso no hace falta configurarlo acá. |
| hint 3 | Select Check and clean and set Write mode to Merge (AUTO CDC). | Seleccioná Revisar y limpiar y poné Modo de escritura en Merge (AUTO CDC). |

2. `quarantine-kept` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }, { kind: 'no-path', from: { types: ['source-sftp', 'source-rest-api', 'adls'] }, to: { types: ['delta-lake'], where: { prop: 'layer', in: ['silver', 'gold'] } }, except: { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, to: { types: ['delta-lake'], where: { prop: 'layer', in: ['silver', 'gold'] } }, except: { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } } }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }] }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }, to: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } } }] }
```

| | English | Español |
|---|---|---|
| label | Bad rows still go to the rejected table | Las filas malas siguen yendo a la tabla de rechazadas |
| feedback | The raw data no longer goes through the rules to the clean table, bad rows are not sent to a table marked Quarantine, some data skips the rules, or the rejected rows go straight to the totals. | Los datos crudos ya no pasan por las reglas para llegar a la tabla limpia, las filas malas no van a una tabla marcada como Quarantine, hay datos que se saltean las reglas, o las filas rechazadas van directo a los totales. |
| hint 1 | This level started with the rules already working. | Este nivel empezó con las reglas funcionando. |
| hint 2 | Check and clean writes two tables: the clean one and the rejected one. | Revisar y limpiar escribe dos tablas: la limpia y la de rechazadas. |
| hint 3 | Connect Raw data → Check and clean → Clean data and Check and clean → Rejected rows, with “When a row breaks a rule” set to Quarantine. | Conectá Datos crudos → Revisar y limpiar → Datos limpios y Revisar y limpiar → Filas rechazadas, con “Cuando una fila no cumple una regla” en Quarantine. |

3. `runs-alone` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }
```

| | English | Español |
|---|---|---|
| label | The job still runs the three layers, and running it twice leaves the same data | El job sigue corriendo las tres capas, y correrlo dos veces deja los mismos datos |
| feedback | The path from the files to the totals is broken, a step has nothing that starts it, or a step would add the same rows twice. | Se cortó el camino de los archivos a los totales, un paso no tiene nada que lo arranque, o un paso sumaría dos veces las mismas filas. |
| hint 1 | Follow the arrows from the files to the totals. Then check that the job reaches every step. | Seguí las flechas desde los archivos hasta los totales. Después fijate que el job llegue a cada paso. |
| hint 2 | Every step needs data to read, a table to write and an arrow from the job. | Cada paso necesita datos para leer, una tabla para escribir y una flecha desde el job. |
| hint 3 | Check Load → Raw data → Check and clean → Clean data → Summarise → Daily totals, with an arrow from Daily job to each step. Keep Write mode on Overwrite or Merge in Load and Summarise. | Revisá Cargar → Datos crudos → Revisar y limpiar → Datos limpios → Resumir → Totales diarios, con una flecha desde Job diario hasta cada paso. Dejá Modo de escritura en Overwrite o Merge en Cargar y Resumir. |

4. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-pipelines'], condition: { prop: 'mode', eq: 'continuous' } } }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'continuous' } } }] }
```

| | English | Español |
|---|---|---|
| label | No step runs for more than an hour a day | Ningún paso corre más de una hora por día |
| feedback | There are no steps yet, at least one is set to run for more than an hour a day, or the job or a pipeline is in continuous mode and never stops. Both serverless compute and serverless pipelines bill while they run. | Todavía no hay pasos, al menos uno está configurado para correr más de una hora por día, o el job o un pipeline está en modo continuo y no para nunca. Tanto el cómputo serverless como los pipelines serverless cobran mientras corren. |
| hint 1 | Look at how long each step is expected to run each day. | Mirá cuánto se espera que corra cada paso por día. |
| hint 2 | Look at “Running hours per day” on every compute and every pipeline. | Mirá “Horas de ejecución por día” en cada cómputo y en cada pipeline. |
| hint 3 | Set Running hours per day to 1 on every Serverless Compute and every Declarative Pipelines. If Pipeline mode or the job’s Primary trigger is Continuous, change it. | Poné Horas de ejecución por día en 1 en cada Serverless Compute y en cada Declarative Pipelines. Si Modo del pipeline o el Trigger principal del job está en Continuous, cambialo. |

**Bonus**

- `clean-history`: `{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'silver' }, { prop: 'timeTravelDays', gte: 30 }] } }`
  - EN: Keep 30 days of history on the clean table, so you can look up the status an order had last week.
  - ES: Guardá 30 días de historial en la tabla limpia, para poder ver qué estado tenía un pedido la semana pasada.

**Start:** 11 components. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows.

**Reference (S):** Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows.

**Failed fixture:** fails `merge`. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows.

---

### L14 · Ten in the morning

| Field | Value |
|---|---|
| NPC | Rulo |
| Unlocked | `auto-loader` |
| Story-only settings shown | none new |
| Accepted extras | `adf` |

**Title:** Ten in the morning · Las diez de la mañana

**Concept:** Incremental processing: work only on what is new · Procesamiento incremental: trabajar solo con lo nuevo

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | The job starts at six. It ends at ten. I open at eight. | El job arranca a las seis. Termina a las diez. Yo abro a las ocho. |
| intro 2 | It reads every file since the first day. Then it adds up every sale since the first day. Every day. | Lee todos los archivos desde el primer día. Después suma todas las ventas desde el primer día. Todos los días. |
| intro 3 | My cousin wrote a program that compares every row with yesterday’s. It takes longer than the job. I only want the work of one day. | Mi primo hizo un programa que compara cada fila con las de ayer. Tarda más que el job. Yo quiero el trabajo de un día. Nada más. |
| success | Ten past six. Finished. I had breakfast sitting down. | Seis y diez. Terminó. Desayuné sentado. |
| failure | It’s nine. It’s still reading March. | Son las nueve. Sigue leyendo marzo. |

**Goals**

1. `new-files` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['auto-loader'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }] }, { kind: 'no-path', from: { types: ['source-sftp', 'source-rest-api', 'adls'] }, to: { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, except: { types: ['auto-loader'] } }] }
```

| | English | Español |
|---|---|---|
| label | Read only the files that are new | Leé solo los archivos nuevos |
| feedback | The raw table has to be loaded only from new files. Something has to remember which files were already read, every file has to go through it, and a step has to write the raw table from there. | La tabla cruda se tiene que cargar solo con los archivos nuevos. Algo tiene que recordar qué archivos ya se leyeron, todos los archivos tienen que pasar por ahí, y un paso tiene que escribir la tabla cruda a partir de eso. |
| hint 1 | Look in Ingestion for something that keeps track of files. | Buscá en Ingesta algo que lleve un registro de los archivos ya leídos. |
| hint 2 | Auto Loader remembers which files it has read, and hands over each one once. It goes between storage and the first step. | Auto Loader recuerda qué archivos ya leyó y entrega cada uno una sola vez. Va entre el almacenamiento y el primer paso. |
| hint 3 | Delete the connection Shop files → Load. Add Auto Loader and connect Shop files → Auto Loader → Load. | Borrá la conexión Archivos del negocio → Cargar. Agregá Auto Loader y conectá Archivos del negocio → Auto Loader → Cargar. |

2. `changed-rows` · flow · weight 2 · mandatory

```ts
{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { all: [{ prop: 'layer', eq: 'silver' }, { prop: 'changeDataFeed', eq: true }] } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['lakeflow-pipelines'], where: { prop: 'serverless', eq: true } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }] }
```

| | English | Español |
|---|---|---|
| label | Recalculate only what changed | Recalculá solo lo que cambió |
| feedback | No step reads the clean table to write the Gold table, or that step has no way to know which rows changed, so it recalculates the results from the first day on every run. A compute step needs the clean table to record its changes. A serverless pipeline can work without that record. | Ningún paso lee la tabla limpia para escribir la tabla Gold, o ese paso no tiene cómo saber qué filas cambiaron y recalcula los resultados desde el primer día en cada corrida. Un paso de cómputo necesita que la tabla limpia registre sus cambios. Un pipeline serverless puede trabajar sin ese registro. |
| hint 1 | The last step reads the clean table. How could it know which rows are different today? | El último paso lee la tabla limpia. ¿Cómo podría saber qué filas son distintas hoy? |
| hint 2 | Delta Lake can record which rows were inserted, updated or deleted. The setting is “Change data feed”. | Delta Lake puede registrar qué filas se insertaron, se actualizaron o se borraron. La opción es “Change data feed”. |
| hint 3 | Select Clean data and turn on Change data feed. | Seleccioná Datos limpios y activá Change data feed. |

3. `runs-alone` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }
```

| | English | Español |
|---|---|---|
| label | The job still runs the three layers, and running it twice leaves the same data | El job sigue corriendo las tres capas, y correrlo dos veces deja los mismos datos |
| feedback | The path from the files to the totals is broken, a step has nothing that starts it, or a step would add the same rows twice. | Se cortó el camino de los archivos a los totales, un paso no tiene nada que lo arranque, o un paso sumaría dos veces las mismas filas. |
| hint 1 | Follow the arrows from the files to the totals. Then check that the job reaches every step. | Seguí las flechas desde los archivos hasta los totales. Después fijate que el job llegue a cada paso. |
| hint 2 | Every step needs data to read, a table to write and an arrow from the job. | Cada paso necesita datos para leer, una tabla para escribir y una flecha desde el job. |
| hint 3 | Check Load → Raw data → Check and clean → Clean data → Summarise → Daily totals, with an arrow from Daily job to each step. Append on Load is only safe behind Auto Loader. Summarise needs Merge. | Revisá Cargar → Datos crudos → Revisar y limpiar → Datos limpios → Resumir → Totales diarios, con una flecha desde Job diario hasta cada paso. Append en Cargar solo es seguro detrás de Auto Loader. Resumir necesita Merge. |

4. `quarantine-kept` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }, { kind: 'no-path', from: { types: ['source-sftp', 'source-rest-api', 'adls'] }, to: { types: ['delta-lake'], where: { prop: 'layer', in: ['silver', 'gold'] } }, except: { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, to: { types: ['delta-lake'], where: { prop: 'layer', in: ['silver', 'gold'] } }, except: { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } } }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }] }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }, to: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } } }] }
```

| | English | Español |
|---|---|---|
| label | Bad rows still go to the rejected table | Las filas malas siguen yendo a la tabla de rechazadas |
| feedback | The raw data no longer goes through the rules to the clean table, bad rows are not sent to a table marked Quarantine, some data skips the rules, or the rejected rows go straight to the totals. | Los datos crudos ya no pasan por las reglas para llegar a la tabla limpia, las filas malas no van a una tabla marcada como Quarantine, hay datos que se saltean las reglas, o las filas rechazadas van directo a los totales. |
| hint 1 | This level started with the rules already working. | Este nivel empezó con las reglas funcionando. |
| hint 2 | Check and clean writes two tables: the clean one and the rejected one. | Revisar y limpiar escribe dos tablas: la limpia y la de rechazadas. |
| hint 3 | Connect Raw data → Check and clean → Clean data and Check and clean → Rejected rows, with “When a row breaks a rule” set to Quarantine. | Conectá Datos crudos → Revisar y limpiar → Datos limpios y Revisar y limpiar → Filas rechazadas, con “Cuando una fila no cumple una regla” en Quarantine. |

5. `keeps-rows` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['auto-loader'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }] }, { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['auto-loader'] }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'writeMode', eq: 'overwrite' } }] } }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'writeMode', eq: 'overwrite' } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] } }] }
```

| | English | Español |
|---|---|---|
| label | New data does not erase what was already there | Los datos nuevos no borran lo que ya estaba |
| feedback | The step after Auto Loader or the step that writes the Gold table is missing, or one of them overwrites its table. When a step receives only new data, overwriting can erase the rows from earlier runs. | Falta el paso que sigue a Auto Loader o el que escribe la tabla Gold, o uno de los dos sobrescribe su tabla. Cuando un paso recibe solo datos nuevos, sobrescribir puede borrar las filas de las corridas anteriores. |
| hint 1 | In level 9 Overwrite was safe because each run read everything again. Is that still the case? | En el nivel 9 Overwrite era seguro porque cada corrida volvía a leer todo. ¿Sigue siendo así? |
| hint 2 | Behind Auto Loader each file arrives once, so Append no longer duplicates rows. The Gold table keeps the results of earlier runs, so its step has to update them. | Detrás de Auto Loader cada archivo llega una sola vez, así que Append ya no duplica filas. La tabla Gold guarda los resultados de las corridas anteriores, así que su paso tiene que actualizarlos. |
| hint 3 | Set Write mode to Append on Load and to Merge on Summarise. | Poné Modo de escritura en Append en Cargar y en Merge en Resumir. |

6. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-pipelines'], condition: { prop: 'mode', eq: 'continuous' } } }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'continuous' } } }] }
```

| | English | Español |
|---|---|---|
| label | No step runs for more than an hour a day | Ningún paso corre más de una hora por día |
| feedback | There are no steps yet, at least one is set to run for more than an hour a day, or the job or a pipeline is in continuous mode and never stops. Both serverless compute and serverless pipelines bill while they run. | Todavía no hay pasos, al menos uno está configurado para correr más de una hora por día, o el job o un pipeline está en modo continuo y no para nunca. Tanto el cómputo serverless como los pipelines serverless cobran mientras corren. |
| hint 1 | Look at how long each step is expected to run each day. | Mirá cuánto se espera que corra cada paso por día. |
| hint 2 | Look at “Running hours per day” on every compute and every pipeline. | Mirá “Horas de ejecución por día” en cada cómputo y en cada pipeline. |
| hint 3 | Set Running hours per day to 1 on every Serverless Compute and every Declarative Pipelines. If Pipeline mode or the job’s Primary trigger is Continuous, change it. | Poné Horas de ejecución por día en 1 en cada Serverless Compute y en cada Declarative Pipelines. Si Modo del pipeline o el Trigger principal del job está en Continuous, cambialo. |

**Bonus**

- `raw-history`: `{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'bronze' }, { prop: 'timeTravelDays', gte: 30 }] } }`
  - EN: Keep 30 days of history on the raw table, so you can go back if a file with errors is loaded.
  - ES: Guardá 30 días de historial en la tabla cruda, para poder volver atrás si se carga un archivo con errores.

**Start:** 11 components. Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows.

**Reference (S):** Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load.

**Failed fixture:** fails `changed-rows`. Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load.

---

### L15 · The price list (boss)

| Field | Value |
|---|---|
| NPC | Nico |
| Unlocked | none |
| Story-only settings shown | none new |
| Accepted extras | `adf` |

**Title:** The price list · La lista de precios

**Concept:** Everything from Chapter 3, together · Todo el capítulo 3, junto

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | New supplier, Ada! Great prices. They left the whole price list on a server, and several times a day they add a file with the prices that changed. Those prices never sit still. | ¡Proveedor nuevo, Ada! Precios buenísimos. Dejaron la lista completa en un servidor, y varias veces por día agregan un archivo con los precios que cambiaron. ¡Esos precios no se quedan quietos! |
| intro 2 (marta) | On Monday the list had a helmet at minus 4,500 pesos. I don’t want impossible prices in my margins. And I want to see every row that was rejected. | El lunes la lista tenía un casco a menos 4.500 pesos. No quiero precios imposibles en mis márgenes. Y quiero ver cada fila que se rechazó. |
| intro 3 (vale) | The website reads those prices too! One product, one price, the latest one. If a helmet shows up with two prices, people screenshot it. | ¡La web también usa esos precios! Un producto, un precio, el último. Si un casco aparece con dos precios, la gente saca captura. |
| intro 4 (rulo) | Ninety thousand products on the list. Ten in each new file. I’m not waiting for ninety thousand. And I’m not pressing buttons. | Noventa mil productos en la lista. Diez en cada archivo nuevo. No voy a esperar a los noventa mil. Y no aprieto botones. |
| success 1 | We changed prices four times today and nobody noticed. That’s the best compliment! | Hoy cambiamos los precios cuatro veces y nadie se dio cuenta. ¡No hay mejor elogio! |
| success 2 (marta) | Eleven rows rejected. I read all eleven. They deserved it. | Once filas rechazadas. Leí las once. Se lo merecían. |
| success 3 (vale) | Super fast! | ¡Súper rápido! |
| success 4 (rulo) | Four minutes. Fine. | Cuatro minutos. Está bien. |
| failure | Vale sent me a screenshot. A helmet with two prices. She added a sad face. | Vale me mandó una captura. Un casco con dos precios. Le puso una carita triste. |

**Goals**

1. `land` · flow · weight 1 · mandatory

```ts
{ kind: 'each-reaches', from: ['source-sftp'], to: 'lake-storage' }
```

| | English | Español |
|---|---|---|
| label | The price list reaches storage | La lista de precios llega al almacenamiento |
| feedback | The supplier’s files do not reach storage, so there is nothing to work with. | Los archivos del proveedor no llegan al almacenamiento, así que no hay nada con qué trabajar. |
| hint 1 | Start where Chapter 1 started. | Empezá por donde empezó el capítulo 1. |
| hint 2 | The supplier leaves files, so they can go straight into storage. | El proveedor deja archivos, así que pueden ir directo al almacenamiento. |
| hint 3 | Connect Supplier price list → Shop files. | Conectá Lista de precios del proveedor → Archivos del negocio. |

2. `new-files` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['auto-loader'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }] }, { kind: 'no-path', from: { types: ['source-sftp', 'source-rest-api', 'adls'] }, to: { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, except: { types: ['auto-loader'] } }] }
```

| | English | Español |
|---|---|---|
| label | Read only the files that are new | Leé solo los archivos nuevos |
| feedback | The raw table has to be loaded only from new files. Something has to remember which files were already read, every file has to go through it, and a step has to write the raw table from there. | La tabla cruda se tiene que cargar solo con los archivos nuevos. Algo tiene que recordar qué archivos ya se leyeron, todos los archivos tienen que pasar por ahí, y un paso tiene que escribir la tabla cruda a partir de eso. |
| hint 1 | Look in Ingestion for something that keeps track of files. | Buscá en Ingesta algo que lleve un registro de los archivos ya leídos. |
| hint 2 | Auto Loader remembers which files it has read, and hands over each one once. It goes between storage and the first step. | Auto Loader recuerda qué archivos ya leyó y entrega cada uno una sola vez. Va entre el almacenamiento y el primer paso. |
| hint 3 | Add Auto Loader, a Serverless Compute and a Delta Lake with Layer set to Bronze. Connect Shop files → Auto Loader → Serverless Compute → the Bronze table. | Agregá Auto Loader, un Serverless Compute y un Delta Lake con Capa en Bronze. Conectá Archivos del negocio → Auto Loader → Serverless Compute → la tabla Bronze. |

3. `quarantine` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }, { kind: 'no-path', from: { types: ['source-sftp', 'source-rest-api', 'adls'] }, to: { types: ['delta-lake'], where: { prop: 'layer', in: ['silver', 'gold'] } }, except: { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, to: { types: ['delta-lake'], where: { prop: 'layer', in: ['silver', 'gold'] } }, except: { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } } }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }] }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }, to: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } } }] }
```

| | English | Español |
|---|---|---|
| label | Impossible prices are set apart, and Marta can see them | Los precios imposibles se apartan, y Marta los puede ver |
| feedback | A pipeline has to write the clean table, and its rules have to send bad rows to a table marked Quarantine. No data can reach the clean table or the margins without those rules, and the Quarantine table must not feed the margins directly. | Un pipeline tiene que escribir la tabla limpia, y sus reglas tienen que mandar las filas malas a una tabla marcada como Quarantine. Ningún dato puede llegar a la tabla limpia ni a los márgenes sin pasar por esas reglas, y la tabla Quarantine no puede alimentar los márgenes directamente. |
| hint 1 | Remember levels 11 and 12: first a rule, then a place for what breaks it. | Acordate de los niveles 11 y 12: primero una regla, después un lugar para lo que no la cumple. |
| hint 2 | Use Lakeflow Declarative Pipelines with two Delta Lake tables after it: Silver for good rows and Quarantine for rejected ones. | Usá Lakeflow Declarative Pipelines con dos tablas Delta Lake después: Silver para las filas buenas y Quarantine para las rechazadas. |
| hint 3 | Connect the Bronze table → the pipeline → a Silver table, and the pipeline → a Quarantine table. Set “When a row breaks a rule” to Quarantine. | Conectá la tabla Bronze → el pipeline → una tabla Silver, y el pipeline → una tabla Quarantine. Poné “Cuando una fila no cumple una regla” en Quarantine. |

4. `merge` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], where: { prop: 'writeMode', eq: 'merge' } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], where: { prop: 'writeMode', in: ['append', 'overwrite'] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] } }] }
```

| | English | Español |
|---|---|---|
| label | Each product has one price, the latest | Cada producto tiene un solo precio, el último |
| feedback | No step takes the raw data and updates the clean table with it, or another step adds rows to that table or overwrites it. If each new price is one more row, a helmet ends up with several prices. | Ningún paso toma los datos crudos y actualiza con ellos la tabla limpia, o hay otro paso que le agrega filas o la sobrescribe. Si cada precio nuevo es una fila más, un casco termina con varios precios. |
| hint 1 | Remember level 13: order 5501 was in the table three times. | Acordate del nivel 13: el pedido 5501 estaba tres veces en la tabla. |
| hint 2 | The step that writes the clean table has to update the products that are already in it. | El paso que escribe la tabla limpia tiene que actualizar los productos que ya están en ella. |
| hint 3 | On the pipeline, set Write mode to Merge (AUTO CDC). | En el pipeline, poné Modo de escritura en Merge (AUTO CDC). |

5. `changed-rows` · flow · weight 2 · mandatory

```ts
{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { all: [{ prop: 'layer', eq: 'silver' }, { prop: 'changeDataFeed', eq: true }] } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['lakeflow-pipelines'], where: { prop: 'serverless', eq: true } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }] }
```

| | English | Español |
|---|---|---|
| label | Recalculate only what changed | Recalculá solo lo que cambió |
| feedback | No step reads the clean table to write the Gold table, or that step has no way to know which rows changed, so it recalculates the results from the first day on every run. A compute step needs the clean table to record its changes. A serverless pipeline can work without that record. | Ningún paso lee la tabla limpia para escribir la tabla Gold, o ese paso no tiene cómo saber qué filas cambiaron y recalcula los resultados desde el primer día en cada corrida. Un paso de cómputo necesita que la tabla limpia registre sus cambios. Un pipeline serverless puede trabajar sin ese registro. |
| hint 1 | The last step reads the clean table. How could it know which rows are different today? | El último paso lee la tabla limpia. ¿Cómo podría saber qué filas son distintas hoy? |
| hint 2 | Delta Lake can record which rows were inserted, updated or deleted. The setting is “Change data feed”. | Delta Lake puede registrar qué filas se insertaron, se actualizaron o se borraron. La opción es “Change data feed”. |
| hint 3 | Add a Serverless Compute and a Delta Lake with Layer set to Gold. Connect the Silver table → Serverless Compute → the Gold table, and turn on Change data feed on the Silver table. | Agregá un Serverless Compute y un Delta Lake con Capa en Gold. Conectá la tabla Silver → Serverless Compute → la tabla Gold, y activá Change data feed en la tabla Silver. |

6. `runs-alone` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'each-reaches', from: ['source-sftp'], to: 'table-format' }] }
```

| | English | Español |
|---|---|---|
| label | Everything runs on its own, and running it twice leaves the same data | Todo corre solo, y correrlo dos veces deja los mismos datos |
| feedback | The price list and the layers do not form one path, a step has nothing that starts it, or a step would add the same rows twice. | La lista de precios y las capas no forman un solo camino, un paso no tiene nada que lo arranque, o un paso sumaría dos veces las mismas filas. |
| hint 1 | Remember levels 8 and 9: who starts each step, and what happens when it runs again? | Acordate de los niveles 8 y 9: ¿quién arranca cada paso y qué pasa cuando vuelve a correr? |
| hint 2 | Lakeflow Jobs starts the steps, including the pipeline. On a Serverless Compute, Append is only safe right after Auto Loader. | Lakeflow Jobs arranca los pasos, incluido el pipeline. En un Serverless Compute, Append solo es seguro justo después de Auto Loader. |
| hint 3 | Add Lakeflow Jobs and connect it to every compute and to the pipeline. Set Write mode to Merge on the step that writes the Gold table. | Agregá Lakeflow Jobs y conectalo con cada cómputo y con el pipeline. Poné Modo de escritura en Merge en el paso que escribe la tabla Gold. |

7. `keeps-rows` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['auto-loader'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }] }, { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['auto-loader'] }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'writeMode', eq: 'overwrite' } }] } }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'writeMode', eq: 'overwrite' } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] } }] }
```

| | English | Español |
|---|---|---|
| label | New data does not erase what was already there | Los datos nuevos no borran lo que ya estaba |
| feedback | The step after Auto Loader or the step that writes the Gold table is missing, or one of them overwrites its table. When a step receives only new data, overwriting can erase the rows from earlier runs. | Falta el paso que sigue a Auto Loader o el que escribe la tabla Gold, o uno de los dos sobrescribe su tabla. Cuando un paso recibe solo datos nuevos, sobrescribir puede borrar las filas de las corridas anteriores. |
| hint 1 | In level 9 Overwrite was safe because each run read everything again. Is that still the case? | En el nivel 9 Overwrite era seguro porque cada corrida volvía a leer todo. ¿Sigue siendo así? |
| hint 2 | Behind Auto Loader each file arrives once, so Append no longer duplicates rows. The Gold table keeps the results of earlier runs, so its step has to update them. | Detrás de Auto Loader cada archivo llega una sola vez, así que Append ya no duplica filas. La tabla Gold guarda los resultados de las corridas anteriores, así que su paso tiene que actualizarlos. |
| hint 3 | Set Write mode to Append on the step after Auto Loader, and to Merge on the step that writes the Gold table. | Poné Modo de escritura en Append en el paso que sigue a Auto Loader, y en Merge en el paso que escribe la tabla Gold. |

8. `one-job` · practice · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'any', checks: [{ kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs'] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['adf'] }] }, { kind: 'count', types: ['lakeflow-jobs'], max: 1 }, { kind: 'count', types: ['adf'], max: 1 }, { kind: 'any', checks: [{ kind: 'absent', types: ['lakeflow-jobs'] }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'jobs', lte: 1 }, every: true }] }] }, { kind: 'any', checks: [{ kind: 'absent', types: ['lakeflow-jobs'] }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'retries', gte: 1 }, every: true }] }] }
```

| | English | Español |
|---|---|---|
| label | One job runs the steps in order and retries failures | Un solo job corre los pasos en orden y reintenta si algo falla |
| feedback | The steps are not all inside one job, or the job does not retry. | Los pasos no están todos dentro de un solo job, o el job no reintenta. |
| hint 1 | Look at the settings of Lakeflow Jobs. | Mirá la configuración de Lakeflow Jobs. |
| hint 2 | One job can hold every step, and the pipeline is one of them. | Un solo job puede tener todos los pasos, y el pipeline es uno de ellos. |
| hint 3 | On Lakeflow Jobs, set Jobs to 1 and Retries per task to 1 or more. | En Lakeflow Jobs, poné Jobs en 1 y Reintentos por tarea en 1 o más. |

9. `on-arrival` · practice · weight 1 · optional

```ts
{ kind: 'any', checks: [{ kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'file-arrival' }, every: true }, { kind: 'all', checks: [{ kind: 'absent', types: ['lakeflow-jobs'] }, { kind: 'setting', types: ['adf'], condition: { prop: 'runsPerDay', gte: 4 }, every: true }] }] }
```

| | English | Español |
|---|---|---|
| label | New prices are loaded when their file arrives | Los precios nuevos se cargan cuando llega su archivo |
| feedback | Nothing starts the steps when a file arrives. The supplier adds files several times a day, and with one start a day the website shows old prices until the next morning. | Nada arranca los pasos cuando llega un archivo. El proveedor agrega archivos varias veces por día, y con un solo arranque diario la web muestra precios viejos hasta la mañana siguiente. |
| hint 1 | Vale wants the latest price. When does the job find out that there is one? | Vale quiere el último precio. ¿Cuándo se entera el job de que hay uno nuevo? |
| hint 2 | A job can start at a fixed hour, or when something happens. The setting is “Primary trigger”. | Un job puede arrancar a una hora fija, o cuando pasa algo. La opción es “Trigger principal”. |
| hint 3 | On Lakeflow Jobs, set Primary trigger to File arrival. | En Lakeflow Jobs, poné Trigger principal en Llegada de archivos. |

10. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-pipelines'], condition: { prop: 'mode', eq: 'continuous' } } }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'continuous' } } }] }
```

| | English | Español |
|---|---|---|
| label | No step runs for more than an hour a day | Ningún paso corre más de una hora por día |
| feedback | There are no steps yet, at least one is set to run for more than an hour a day, or the job or a pipeline is in continuous mode and never stops. Both serverless compute and serverless pipelines bill while they run. | Todavía no hay pasos, al menos uno está configurado para correr más de una hora por día, o el job o un pipeline está en modo continuo y no para nunca. Tanto el cómputo serverless como los pipelines serverless cobran mientras corren. |
| hint 1 | Look at how long each step is expected to run each day. | Mirá cuánto se espera que corra cada paso por día. |
| hint 2 | Look at “Running hours per day” on every compute and every pipeline. | Mirá “Horas de ejecución por día” en cada cómputo y en cada pipeline. |
| hint 3 | Set Running hours per day to 1 on every Serverless Compute and every Declarative Pipelines. If Pipeline mode or the job’s Primary trigger is Continuous, change it. | Poné Horas de ejecución por día en 1 en cada Serverless Compute y en cada Declarative Pipelines. Si Modo del pipeline o el Trigger principal del job está en Continuous, cambialo. |

**Bonus**

- `clean-history`: `{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'silver' }, { prop: 'timeTravelDays', gte: 30 }] } }`
  - EN: Keep 30 days of history on the clean table, so Marta can see last week’s prices.
  - ES: Guardá 30 días de historial en la tabla limpia, para que Marta pueda ver los precios de la semana pasada.

**Start:** 4 components. .

**Reference (S):** Supplier price list → Shop files; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Prices and margins; `databricks-workspace` → Summarise; `unity-catalog` → Prices and margins; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load.

**Failed fixture:** fails `quarantine`. Supplier price list → Shop files; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Prices and margins; `databricks-workspace` → Summarise; `unity-catalog` → Prices and margins; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load.

---

## Chapter 4: Apprentice

Concepts: serving, table layout and maintenance, streaming, compute and cost. Levels 16 to 19 introduce one idea each; level 20 combines them.

Shared settings for the chapter:
- Story-only settings: `dataLayout` on Delta Lake, shown from L17, and `writeMode` on Classic Compute.
- New components: `dbsql-warehouse` and `aibi-dashboards` at L16, `event-hubs` at L18, `databricks-compute` at L19.
- L19 and L20 have a budget. The goals panel then shows the current estimated cost next to it.
- "Live" means that every pipeline between Event Hubs and the dashboard never stops: its own Continuous mode, or a continuous job with 24 running hours. Classic Compute with a streaming workload counts too, when a continuous job keeps it running 24 hours a day. A scheduled job that starts it does not count. Daily steps may read the same tables on the side.

---

### L16 · Monday’s spreadsheet

| Field | Value |
|---|---|
| NPC | Marta |
| Unlocked | `dbsql-warehouse`, `aibi-dashboards` |
| Story-only settings shown | none new |
| Accepted extras | `adf` |

**Title:** Monday’s spreadsheet · La planilla del lunes

**Concept:** Serving: everyone reads the same table · Servir los datos: todos leen la misma tabla

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Every morning someone copies the totals into a spreadsheet and emails it to me. To me, to Nico and to Rulo. | Todas las mañanas alguien copia los totales en una planilla y me la manda por mail. A mí, a Nico y a Rulo. |
| intro 2 | Yesterday Nico and I argued for twenty minutes about two numbers. Both were right. His was from Monday. | Ayer discutí veinte minutos con Nico por dos números. Los dos estaban bien. El de él era del lunes. |
| intro 3 | I want one place to look, with today’s number, for the three of us. And no attachments. | Quiero un solo lugar donde mirar, con el número de hoy, para los tres. Y sin adjuntos. |
| success | We opened it at the same time. We saw the same number. Nico looked disappointed. | Lo abrimos al mismo tiempo. Vimos el mismo número. Nico parecía decepcionado. |
| failure | I have received another attachment. It is called “final_final_2”. | Me llegó otro adjunto. Se llama “final_final_2”. |

**Goals**

1. `serve` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'no-path', from: { types: ['source-sftp', 'source-rest-api', 'adls'] }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }] }
```

| | English | Español |
|---|---|---|
| label | Everyone sees the daily totals on one dashboard | Todos ven los totales diarios en un mismo dashboard |
| feedback | The totals do not reach a dashboard through a SQL Warehouse, or the dashboard also shows data that is not finished yet. | Los totales no llegan a un dashboard a través de un SQL Warehouse, o el dashboard también muestra datos que todavía no están terminados. |
| hint 1 | Look in Analytics for something people can open and read. | Buscá en Analítica algo que la gente pueda abrir y leer. |
| hint 2 | A dashboard does not read tables by itself. A SQL Warehouse runs its queries. | Un dashboard no lee las tablas por su cuenta. Un SQL Warehouse ejecuta sus consultas. |
| hint 3 | Add a SQL Warehouse and AI/BI. Connect Daily totals → SQL Warehouse → AI/BI. | Agregá un SQL Warehouse y AI/BI. Conectá Totales diarios → SQL Warehouse → AI/BI. |

2. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'all', checks: [{ kind: 'not', check: { kind: 'setting', types: ['serverless-compute', 'databricks-compute'], condition: { prop: 'daysPerMonth', lte: 27 } } }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], where: { all: [{ prop: 'mode', neq: 'continuous' }, { prop: 'hoursPerDay', lte: 23.75 }] }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } } }] } }] }] }
```

| | English | Español |
|---|---|---|
| label | The job still builds the three layers | El job sigue armando las tres capas |
| feedback | The path from the files to the Gold table is broken, or there is a step that nothing starts, that does not run every day, that belongs to a job that never stops, or that would add the same rows twice. | Se cortó el camino de los archivos a la tabla Gold, o hay un paso que no tiene nada que lo arranque, que no corre todos los días, que es parte de un job que no para nunca, o que sumaría dos veces las mismas filas. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | Every step needs data to read, a table to write and an arrow from the job. | Cada paso necesita datos para leer, una tabla para escribir y una flecha desde el job. |
| hint 3 | Check Shop files → Auto Loader → Load → Raw data → Check and clean → Clean data → Summarise → Daily totals, with an arrow from Daily job to each step. Keep Write mode on Append on Load and on Merge on Summarise. Keep Days per month on 30 on Load and Summarise, and Primary trigger on Schedule (cron) on the job. | Revisá Archivos del negocio → Auto Loader → Cargar → Datos crudos → Revisar y limpiar → Datos limpios → Resumir → Totales diarios, con una flecha desde Job diario hasta cada paso. Dejá Modo de escritura en Append en Cargar y en Merge en Resumir. Dejá Días por mes en 30 en Cargar y Resumir, y Trigger principal en Programación (cron) en el job. |

3. `small-warehouse` · cost · weight 1 · optional

```ts
{ kind: 'setting', types: ['dbsql-warehouse'], condition: { all: [{ prop: 'size', in: ['2XS', 'XS'] }, { prop: 'minClusters', lte: 1 }, { prop: 'maxClusters', lte: 1 }] }, every: true }
```

| | English | Español |
|---|---|---|
| label | The SQL Warehouse is sized for three people | El SQL Warehouse tiene el tamaño justo para tres personas |
| feedback | There is no SQL Warehouse yet, or it is larger than three people need. It bills by size for every hour it runs. | Todavía no hay un SQL Warehouse, o es más grande de lo que necesitan tres personas. Cobra según su tamaño por cada hora que corre. |
| hint 1 | Look at the settings of the SQL Warehouse. | Mirá la configuración del SQL Warehouse. |
| hint 2 | Cluster size is for heavy queries. Max clusters is for many people at the same time. | Tamaño del cluster sirve para consultas pesadas. Clusters máximos sirve para mucha gente al mismo tiempo. |
| hint 3 | Set Cluster size to 2X-Small, and Min clusters and Max clusters to 1. | Poné Tamaño del cluster en 2X-Small, y Clusters mínimos y Clusters máximos en 1. |

4. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-pipelines'], condition: { prop: 'mode', eq: 'continuous' } } }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'continuous' } } }] }
```

| | English | Español |
|---|---|---|
| label | No step runs for more than an hour a day | Ningún paso corre más de una hora por día |
| feedback | There are no steps yet, at least one is set to run for more than an hour a day, or the job or a pipeline is in continuous mode and never stops. Both serverless compute and serverless pipelines bill while they run. | Todavía no hay pasos, al menos uno está configurado para correr más de una hora por día, o el job o un pipeline está en modo continuo y no para nunca. Tanto el cómputo serverless como los pipelines serverless cobran mientras corren. |
| hint 1 | Look at how long each step is expected to run each day. | Mirá cuánto se espera que corra cada paso por día. |
| hint 2 | Look at “Running hours per day” on every compute and every pipeline. | Mirá “Horas de ejecución por día” en cada cómputo y en cada pipeline. |
| hint 3 | Set Running hours per day to 1 on every Serverless Compute and every Declarative Pipelines. If Pipeline mode or the job’s Primary trigger is Continuous, change it. | Poné Horas de ejecución por día en 1 en cada Serverless Compute y en cada Declarative Pipelines. Si Modo del pipeline o el Trigger principal del job está en Continuous, cambialo. |

**Bonus**

- `questions`: `{ kind: 'setting', types: ['aibi-dashboards'], condition: { prop: 'genie', eq: true } }`
  - EN: Let Nico ask the data questions in his own words (Genie).
  - ES: Dejá que Nico le haga preguntas a los datos con sus propias palabras (Genie).

**Start:** 12 components. Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load.

**Reference (S):** Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load; Daily totals → SQL Warehouse; SQL Warehouse → Shop dashboard; `databricks-workspace` → SQL Warehouse.

**Failed fixture:** fails `serve`. Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load; Clean data → SQL Warehouse; SQL Warehouse → Shop dashboard; `databricks-workspace` → SQL Warehouse.

---

### L17 · Forty seconds

| Field | Value |
|---|---|
| NPC | Vale |
| Unlocked | none |
| Story-only settings shown | `dataLayout` |
| Accepted extras | `adf` |

**Title:** Forty seconds · Cuarenta segundos

**Concept:** Table layout: rows that are searched together are stored together · Organización de la tabla: las filas que se buscan juntas se guardan juntas

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Hi again! We save every visit to the website. Every single one! Nine hundred million rows, super complete. | ¡Hola de nuevo! Guardamos cada visita a la web. ¡Todas! Novecientos millones de filas, súper completo. |
| intro 2 | But when I search one product, it takes forty seconds. The SQL Warehouse reads almost the whole table to find one helmet. | Pero cuando busco un producto, tarda cuarenta segundos. El SQL Warehouse lee casi toda la tabla para encontrar un casco. |
| intro 3 | Rulo’s cousin says: one folder per product! We have ninety thousand products. That’s… super many folders? | El primo de Rulo dice: ¡una carpeta por producto! Tenemos noventa mil productos. Son… ¿súper muchas carpetas? |
| success | One second! I searched every helmet we have, just because I could. Super fun! | ¡Un segundo! Busqué todos los cascos que tenemos, nada más porque podía. ¡Súper divertido! |
| failure | Still loading… still loading… oh, wait. No. Still loading. | Sigue cargando… sigue cargando… ¡ah, pará! No. Sigue cargando. |

**Goals**

1. `layout` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'dataLayout', in: ['clustering', 'zorder'] }] } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['delta-lake'], where: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'dataLayout', in: ['none', 'partitioned'] }] } }, { types: ['dbsql-warehouse'] }] } }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'no-path', from: { types: ['source-sftp', 'source-rest-api', 'adls'] }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }] }] }
```

| | English | Español |
|---|---|---|
| label | A search reads only a small part of the table | Una búsqueda lee solo una parte chica de la tabla |
| feedback | A table that the SQL Warehouse reads has no layout chosen or is split into one folder per value, no Gold table reaches the dashboard through the SQL Warehouse, or the dashboard also shows data that is not finished yet. | Una tabla que lee el SQL Warehouse no tiene una organización elegida o está dividida en una carpeta por valor, ninguna tabla Gold llega al dashboard a través del SQL Warehouse, o el dashboard también muestra datos que todavía no están terminados. |
| hint 1 | Look at the table that the warehouse reads. | Mirá la tabla que lee el warehouse. |
| hint 2 | The “Data layout” setting decides which rows are stored close together. Partitioning creates one folder per value: with ninety thousand products, that means a huge number of tiny files. It is only worth it for tables of 100 terabytes or more. | La opción “Organización de los datos” decide qué filas se guardan cerca unas de otras. Particionar crea una carpeta por valor: con noventa mil productos, eso da una cantidad enorme de archivos diminutos. Solo vale la pena en tablas de 100 terabytes o más. |
| hint 3 | Select Visits by product and set Data layout to Liquid clustering. | Seleccioná Visitas por producto y poné Organización de los datos en Liquid clustering. |

2. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'all', checks: [{ kind: 'not', check: { kind: 'setting', types: ['serverless-compute', 'databricks-compute'], condition: { prop: 'daysPerMonth', lte: 27 } } }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], where: { all: [{ prop: 'mode', neq: 'continuous' }, { prop: 'hoursPerDay', lte: 23.75 }] }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } } }] } }] }] }
```

| | English | Español |
|---|---|---|
| label | The job still builds the three layers | El job sigue armando las tres capas |
| feedback | The path from the files to the Gold table is broken, or there is a step that nothing starts, that does not run every day, that belongs to a job that never stops, or that would add the same rows twice. | Se cortó el camino de los archivos a la tabla Gold, o hay un paso que no tiene nada que lo arranque, que no corre todos los días, que es parte de un job que no para nunca, o que sumaría dos veces las mismas filas. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | Every step needs data to read, a table to write and an arrow from the job. | Cada paso necesita datos para leer, una tabla para escribir y una flecha desde el job. |
| hint 3 | Check Website files → Auto Loader → Load → Raw data → Check and clean → Clean data → Prepare → Visits by product, with an arrow from Daily job to each step. Keep Write mode on Append on Load and on Merge on Prepare. Keep Days per month on 30 on Load and Prepare, and Primary trigger on Schedule (cron) on the job. | Revisá Archivos de la web → Auto Loader → Cargar → Datos crudos → Revisar y limpiar → Datos limpios → Preparar → Visitas por producto, con una flecha desde Job diario hasta cada paso. Dejá Modo de escritura en Append en Cargar y en Merge en Preparar. Dejá Días por mes en 30 en Cargar y Preparar, y Trigger principal en Programación (cron) en el job. |

3. `upkeep` · practice · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'predictiveOptimization', eq: true }, { prop: 'tableType', eq: 'managed' }] }, every: true }, { kind: 'flow', steps: [{ types: ['delta-lake'], where: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'dataLayout', eq: 'clustering' }] } }, { types: ['dbsql-warehouse'] }] }] }
```

| | English | Español |
|---|---|---|
| label | The tables stay in order without anyone looking after them | Las tablas se mantienen en orden sin que nadie se ocupe |
| feedback | Every night new rows arrive out of order. Predictive optimization is off on some table, some table is not a managed table, or the table that the SQL Warehouse reads does not use Liquid clustering, the only layout that automatic maintenance keeps in order. | Todas las noches llegan filas nuevas desordenadas. Predictive optimization está desactivado en alguna tabla, alguna tabla no es administrada (Tablas managed), o la tabla que lee el SQL Warehouse no usa Liquid clustering, la única organización que el mantenimiento automático conserva. |
| hint 1 | New rows arrive every night. Who puts them in their place? | Todas las noches llegan filas nuevas. ¿Quién las pone en su lugar? |
| hint 2 | Predictive optimization runs the maintenance of managed tables by itself: it reorganizes the files and deletes the ones that are no longer used. | Predictive optimization hace solo el mantenimiento de las tablas administradas: reorganiza los archivos y borra los que ya no se usan. |
| hint 3 | On Visits by product, turn on Predictive optimization and use Liquid clustering. Keep Table type on Managed tables. | En Visitas por producto, activá Predictive optimization y usá Liquid clustering. Dejá Tipo de tabla en Tablas managed. |

4. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-pipelines'], condition: { prop: 'mode', eq: 'continuous' } } }, { kind: 'not', check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'continuous' } } }] }
```

| | English | Español |
|---|---|---|
| label | No step runs for more than an hour a day | Ningún paso corre más de una hora por día |
| feedback | There are no steps yet, at least one is set to run for more than an hour a day, or the job or a pipeline is in continuous mode and never stops. Both serverless compute and serverless pipelines bill while they run. | Todavía no hay pasos, al menos uno está configurado para correr más de una hora por día, o el job o un pipeline está en modo continuo y no para nunca. Tanto el cómputo serverless como los pipelines serverless cobran mientras corren. |
| hint 1 | Look at how long each step is expected to run each day. | Mirá cuánto se espera que corra cada paso por día. |
| hint 2 | Look at “Running hours per day” on every compute and every pipeline. | Mirá “Horas de ejecución por día” en cada cómputo y en cada pipeline. |
| hint 3 | Set Running hours per day to 1 on every Serverless Compute and every Declarative Pipelines. If Pipeline mode or the job’s Primary trigger is Continuous, change it. | Poné Horas de ejecución por día en 1 en cada Serverless Compute y en cada Declarative Pipelines. Si Modo del pipeline o el Trigger principal del job está en Continuous, cambialo. |

**Bonus**

- `short-history`: `{ kind: 'not', check: { kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'timeTravelDays', gte: 8 }] } } }`
  - EN: Keep 7 days of history or less on the visits. Old versions of a large table take up storage.
  - ES: Guardá 7 días de historial o menos en la tabla de visitas. Las versiones viejas de una tabla grande ocupan almacenamiento.

**Start:** 14 components. Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Prepare; Prepare → Visits by product; `databricks-workspace` → Prepare; `unity-catalog` → Visits by product; Daily job → Load; Daily job → Check and clean; Daily job → Prepare; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Website files → Auto Loader; Auto Loader → Load; Visits by product → SQL Warehouse; SQL Warehouse → Product search; `databricks-workspace` → SQL Warehouse.

**Reference (S):** Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Prepare; Prepare → Visits by product; `databricks-workspace` → Prepare; `unity-catalog` → Visits by product; Daily job → Load; Daily job → Check and clean; Daily job → Prepare; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Website files → Auto Loader; Auto Loader → Load; Visits by product → SQL Warehouse; SQL Warehouse → Product search; `databricks-workspace` → SQL Warehouse.

**Failed fixture:** fails `layout`. Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Prepare; Prepare → Visits by product; `databricks-workspace` → Prepare; `unity-catalog` → Visits by product; Daily job → Load; Daily job → Check and clean; Daily job → Prepare; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Website files → Auto Loader; Auto Loader → Load; Visits by product → SQL Warehouse; SQL Warehouse → Product search; `databricks-workspace` → SQL Warehouse.

---

### L18 · The nine o’clock order

| Field | Value |
|---|---|
| NPC | Rulo |
| Unlocked | `event-hubs` |
| Story-only settings shown | none new |
| Accepted extras | `lakeflow-jobs` |

**Title:** The nine o’clock order · El pedido de las nueve

**Concept:** Streaming: process each event when it happens · Streaming: procesar cada evento en el momento en que ocurre

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Someone bought a bell at nine. They came to pick it up at ten. My screen said: no orders. | Alguien compró un timbre a las nueve. Vino a buscarlo a las diez. Mi pantalla decía: sin pedidos. |
| intro 2 | My screen fills up at six in the morning. With yesterday. | Mi pantalla se llena a las seis de la mañana. Con lo de ayer. |
| intro 3 (vale) | News! Until now you had to ask my site for the orders. Now it can send each one by itself, the moment it comes in! Super easy! It just needs something on the other side to receive it. | ¡Novedades! Hasta ahora había que pedirle los pedidos a mi web. ¡Ahora puede mandar cada uno sola, apenas entra! ¡Súper fácil! Solo necesita algo del otro lado que lo reciba. |
| intro 4 (marta) | Only the orders. My totals can stay daily. I look at them once a day, and I am not paying for the other twenty-three hours. | Solo los pedidos. Mis totales pueden seguir siendo diarios. Los miro una vez por día, y no voy a pagar las otras veintitrés horas. |
| success 1 (ada) | I also set the screen to refresh by itself. Otherwise it would keep showing old orders. | También configuré la pantalla para que se actualice sola. Si no, seguiría mostrando pedidos viejos. |
| success 2 | They paid. I packed it. They arrived. I said: here. They jumped. | Pagó. Lo preparé. Llegó. Le dije: tomá. Se asustó. |
| failure | There’s a man at the door. The screen says he doesn’t exist. | Hay un señor en la puerta. La pantalla dice que no existe. |

**Goals**

1. `live` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['source-rest-api', 'source-sftp'] }, { types: ['event-hubs'] }, [{ types: ['lakeflow-pipelines'], where: { prop: 'mode', eq: 'continuous' }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['lakeflow-pipelines'], where: { prop: 'hoursPerDay', gte: 24 }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['databricks-compute'], where: { all: [{ prop: 'workloadType', in: ['streaming', 'mixed'] }, { prop: 'hoursPerDay', gte: 24 }] }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }]] }, { kind: 'flow', loose: true, through: [{ types: ['lakeflow-pipelines'], where: { prop: 'mode', eq: 'continuous' }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['lakeflow-pipelines'], where: { prop: 'hoursPerDay', gte: 24 }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['databricks-compute'], where: { all: [{ prop: 'workloadType', in: ['streaming', 'mixed'] }, { prop: 'hoursPerDay', gte: 24 }] }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['delta-lake'] }], steps: [{ types: ['event-hubs'] }, [{ types: ['lakeflow-pipelines'], where: { prop: 'mode', eq: 'continuous' }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['lakeflow-pipelines'], where: { prop: 'hoursPerDay', gte: 24 }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['databricks-compute'], where: { all: [{ prop: 'workloadType', in: ['streaming', 'mixed'] }, { prop: 'hoursPerDay', gte: 24 }] }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }], { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }] }
```

| | English | Español |
|---|---|---|
| label | An order reaches the screen a few minutes after it is placed | Un pedido llega a la pantalla pocos minutos después de la compra |
| feedback | The orders have to go from the shop straight to Event Hubs, and then through a pipeline, a Gold table and a SQL Warehouse to the screen. The pipeline has to run all day: in Continuous mode without a job, or started only by a job with a Continuous trigger. | Los pedidos tienen que ir de la tienda directo a Event Hubs, y después pasar por un pipeline, una tabla Gold y un SQL Warehouse hasta la pantalla. El pipeline tiene que correr todo el día: en modo Continuous sin un job, o arrancado solo por un job con trigger Continuous. |
| hint 1 | The shop knows about each order immediately. Look at everything that waits after that. | La tienda se entera de cada pedido en el momento. Mirá todo lo que espera después. |
| hint 2 | Event Hubs receives events the moment they happen. A pipeline can read them without stopping: set its Pipeline mode to Continuous, or start it from a job with Primary trigger set to Continuous and set Running hours per day to 24 on the pipeline. | Event Hubs recibe los eventos en el momento en que ocurren. Un pipeline puede leerlos sin parar: poné su Modo del pipeline en Continuous, o arrancalo desde un job con Trigger principal en Continuous y poné Horas de ejecución por día en 24 en el pipeline. |
| hint 3 | Remove Data Factory and the Daily job. Add Event Hubs and connect Online shop → Event Hubs → Receive orders. On Receive orders, set Pipeline mode to Continuous. | Sacá Data Factory y el Job diario. Agregá Event Hubs y conectá Tienda online → Event Hubs → Recibir pedidos. En Recibir pedidos, poné Modo del pipeline en Continuous. |

2. `raw-events` · practice · weight 1 · optional

```ts
{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['event-hubs'] }, [{ types: ['lakeflow-pipelines'] }, { types: ['databricks-compute'], where: { prop: 'workloadType', in: ['streaming', 'mixed'] } }], { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }] }, { kind: 'flow', steps: [{ types: ['event-hubs'], where: { prop: 'captureEnabled', eq: true } }, { types: ['adls'] }] }] }
```

| | English | Español |
|---|---|---|
| label | Every order event is kept as it arrived | Cada evento de pedido se guarda como llegó |
| feedback | No pipeline writes the events from Event Hubs straight to a Bronze table, and Capture to ADLS is not saving them in storage. Event Hubs deletes each event after its retention time (one day by default), and then it cannot be processed again. | Ningún pipeline escribe los eventos de Event Hubs directo en una tabla Bronze, y la opción Captura en ADLS tampoco los está guardando en el almacenamiento. Event Hubs borra cada evento después de su tiempo de retención (un día por defecto), y entonces no se puede volver a procesar. |
| hint 1 | Remember level 6: raw data and finished data are kept apart. | Acordate del nivel 6: los datos crudos y los terminados se guardan por separado. |
| hint 2 | One pipeline can write several tables. One of them can hold the events as they arrived. | Un pipeline puede escribir varias tablas. Una de ellas puede guardar los eventos como llegaron. |
| hint 3 | Add a Delta Lake, set its Layer to Bronze and connect the pipeline that reads Event Hubs → the new table. | Agregá un Delta Lake, poné su Capa en Bronze y conectá el pipeline que lee Event Hubs → la tabla nueva. |

3. `live-size` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['lakeflow-pipelines'], condition: { all: [{ prop: 'serverless', eq: true }, { prop: 'dbuPerHour', lte: 2 }] }, every: true }, { kind: 'setting', types: ['event-hubs'], condition: { all: [{ prop: 'tier', eq: 'standard' }, { prop: 'throughputUnits', lte: 1 }] }, every: true }, { kind: 'setting', types: ['dbsql-warehouse'], condition: { all: [{ prop: 'size', in: ['2XS', 'XS'] }, { prop: 'minClusters', lte: 1 }, { prop: 'maxClusters', lte: 1 }] }, every: true }, { kind: 'setting', types: ['dbsql-warehouse'], condition: { prop: 'hoursPerDay', lte: 12 }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | Everything has the right size for one online shop | Todo tiene el tamaño justo para una tienda online |
| feedback | Event Hubs, the pipeline or the SQL Warehouse is missing, the pipeline is not serverless, or one of the three is larger than the online shop needs or runs for more hours than it is used. What never stops is billed for every hour of the month. | Falta Event Hubs, el pipeline o el SQL Warehouse, el pipeline no es serverless, o alguno de los tres es más grande de lo que necesita la tienda online o corre más horas de las que se usa. Lo que no para nunca se paga por cada hora del mes. |
| hint 1 | Look at the size of each component, and at how many hours it runs. | Mirá el tamaño de cada componente y cuántas horas corre. |
| hint 2 | Event Hubs is paid by throughput units. A serverless pipeline adjusts its own size, and you enter an estimate of what it uses. Very little is enough for a few orders a minute. The SQL Warehouse is only needed while someone looks at the screen. | Event Hubs se paga por throughput units. Un pipeline serverless ajusta solo su tamaño, y vos cargás una estimación de lo que usa. Para unos pocos pedidos por minuto alcanza con muy poco. El SQL Warehouse hace falta solo mientras alguien mira la pantalla. |
| hint 3 | On Event Hubs, keep Tier on Standard and set Throughput / processing units to 1. On Receive orders, keep Serverless on and set Estimated DBU per running hour to 2. On SQL Warehouse, keep Cluster size on 2X-Small, Min clusters and Max clusters on 1, and Active hours per day on 12 or less. | En Event Hubs, dejá Nivel de servicio en Standard y poné Throughput / processing units en 1. En Recibir pedidos, dejá Serverless activado y poné DBU estimadas por hora de ejecución en 2. En SQL Warehouse, dejá Tamaño del cluster en 2X-Small, Clusters mínimos y Clusters máximos en 1, y Horas activas por día en 12 o menos. |

**Bonus**

- `one-row-each`: `{ kind: 'flow', loose: true, steps: [{ types: ['event-hubs'] }, { types: ['lakeflow-pipelines', 'databricks-compute'], where: { prop: 'writeMode', eq: 'merge' } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }`
  - EN: Show each order once, with its latest status (Write mode on the pipeline).
  - ES: Mostrá cada pedido una sola vez, con su último estado (Modo de escritura en el pipeline).

**Start:** 10 components. Online shop → `adf`; `adf` → Shop files; Shop files → Receive orders; Daily job → Receive orders; Receive orders → Orders to pack; Orders to pack → SQL Warehouse; SQL Warehouse → Warehouse screen; `databricks-workspace` → Receive orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Orders to pack.

**Reference (S):** Online shop → Order events; Order events → Receive orders; Receive orders → Raw orders; `unity-catalog` → Raw orders; Receive orders → Orders to pack; Orders to pack → SQL Warehouse; SQL Warehouse → Warehouse screen; `databricks-workspace` → Receive orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Orders to pack.

**Failed fixture:** fails `live`. Online shop → Order events; Order events → Receive orders; Receive orders → Raw orders; `unity-catalog` → Raw orders; Receive orders → Orders to pack; Orders to pack → SQL Warehouse; SQL Warehouse → Warehouse screen; `databricks-workspace` → Receive orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Orders to pack.

---

### L19 · Eleven thousand dollars

| Field | Value |
|---|---|
| NPC | Nico |
| Unlocked | `databricks-compute` |
| Story-only settings shown | none new |
| Accepted extras | `adf`, `serverless-compute` |

**Title:** Eleven thousand dollars · Once mil dólares

**Concept:** Compute and cost: pay for what you use · Cómputo y costo: pagar solo por lo que se usa

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Ada. The cloud bill came. I sat down to read it and then I had to sit down again. | Ada. Llegó la cuenta de la nube. Me senté a leerla y después me tuve que volver a sentar. |
| intro 2 | I tried to help! One night the job was slow, so I moved it to a shared cluster and left it on. And the SQL Warehouse too. So they’d be ready! | ¡Quise ayudar! Una noche el job andaba lento, así que lo pasé a un cluster compartido y lo dejé prendido. Y el SQL Warehouse también. ¡Para que estuvieran listos! |
| intro 3 (marta) | Eleven thousand dollars a month. The job works one hour a day. We look at the dashboard in the morning. The rest of the day we pay to heat an empty room. | Once mil dólares por mes. El job trabaja una hora por día. El dashboard lo miramos a la mañana. El resto del día pagamos la calefacción de un cuarto vacío. |
| intro 4 (marta) | One thousand. That is the budget. Everything must keep working. | Mil. Ese es el presupuesto. Y todo tiene que seguir funcionando. |
| success 1 | Same dashboard, same numbers, less than a tenth of the bill. I’m not touching anything ever again! | El mismo dashboard, los mismos números, menos de la décima parte de la cuenta. ¡No toco nada nunca más! |
| success 2 (marta) | I have that in writing. | Lo tengo por escrito. |
| failure | Marta printed the bill and stuck it on my bicycle. | Marta imprimió la cuenta y me la pegó en la bicicleta. |

**Goals**

1. `budget` · cost · weight 1 · mandatory

```ts
{ kind: 'requirement', check: { type: 'budget' } }
```

| | English | Español |
|---|---|---|
| label | The platform costs US$1,000 a month or less | La plataforma cuesta US$1.000 por mes o menos |
| feedback | The estimated cost is still over the budget. Something runs for more hours than it is used, or is larger than it needs to be. | El costo estimado todavía supera el presupuesto. Algo corre más horas de las necesarias, o es más grande de lo que hace falta. |
| hint 1 | Select a component: the Inspect tab shows its monthly cost. Start with the most expensive one. | Seleccioná un componente: la pestaña Inspector muestra su costo mensual. Empezá por el más caro. |
| hint 2 | This level starts with three components running 24 hours a day: Load, Summarise and the SQL Warehouse. The steps need one hour a day, and the dashboard is read for a few hours in the morning. | Este nivel empieza con tres componentes que corren las 24 horas: Cargar, Resumir y el SQL Warehouse. Los pasos necesitan una hora por día, y el dashboard se lee unas pocas horas a la mañana. |
| hint 3 | On Load and Summarise, set Compute type to Jobs compute and Running hours per day to 1. On SQL Warehouse, set Cluster size to 2X-Small, Active hours per day to 4 and Auto stop after to 10. | En Cargar y Resumir, poné Tipo de cómputo en Jobs compute y Horas de ejecución por día en 1. En SQL Warehouse, poné Tamaño del cluster en 2X-Small, Horas activas por día en 4 y Apagado automático después de en 10. |

2. `serve` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'no-path', from: { types: ['source-sftp', 'source-rest-api', 'adls'] }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }] }, { kind: 'not', check: { kind: 'setting', types: ['dbsql-warehouse'], condition: { prop: 'daysPerMonth', lte: 19 } } }] }
```

| | English | Español |
|---|---|---|
| label | Everyone still sees the daily totals | Todos siguen viendo los totales diarios |
| feedback | The totals no longer reach the dashboard through the SQL Warehouse, the dashboard also shows data that is not finished yet, or the SQL Warehouse is active fewer than 20 days a month. | Los totales ya no llegan al dashboard a través del SQL Warehouse, el dashboard también muestra datos que todavía no están terminados, o el SQL Warehouse está activo menos de 20 días por mes. |
| hint 1 | The budget has to be met with the dashboard still working. | Hay que cumplir con el presupuesto y que el dashboard siga funcionando. |
| hint 2 | The dashboard needs a warehouse, and the warehouse needs the Gold table. | El dashboard necesita un warehouse, y el warehouse necesita la tabla Gold. |
| hint 3 | Connect Daily totals → SQL Warehouse → Shop dashboard, and keep Active days per month on 20 or more. | Conectá Totales diarios → SQL Warehouse → Dashboard del negocio, y dejá Días activos por mes en 20 o más. |

3. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'all', checks: [{ kind: 'not', check: { kind: 'setting', types: ['serverless-compute', 'databricks-compute'], condition: { prop: 'daysPerMonth', lte: 27 } } }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], where: { all: [{ prop: 'mode', neq: 'continuous' }, { prop: 'hoursPerDay', lte: 23.75 }] }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } } }] } }] }] }
```

| | English | Español |
|---|---|---|
| label | The job still builds the three layers | El job sigue armando las tres capas |
| feedback | The path from the files to the Gold table is broken, or there is a step that nothing starts, that does not run every day, that belongs to a job that never stops, or that would add the same rows twice. | Se cortó el camino de los archivos a la tabla Gold, o hay un paso que no tiene nada que lo arranque, que no corre todos los días, que es parte de un job que no para nunca, o que sumaría dos veces las mismas filas. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | Every step needs data to read, a table to write and an arrow from the job. | Cada paso necesita datos para leer, una tabla para escribir y una flecha desde el job. |
| hint 3 | Check Shop files → Auto Loader → Load → Raw data → Check and clean → Clean data → Summarise → Daily totals, with an arrow from Daily job to each step. Keep Write mode on Append on Load and on Merge on Summarise. Keep Days per month on 30 on Load and Summarise, and Primary trigger on Schedule (cron) on the job. | Revisá Archivos del negocio → Auto Loader → Cargar → Datos crudos → Revisar y limpiar → Datos limpios → Resumir → Totales diarios, con una flecha desde Job diario hasta cada paso. Dejá Modo de escritura en Append en Cargar y en Merge en Resumir. Dejá Días por mes en 30 en Cargar y Resumir, y Trigger principal en Programación (cron) en el job. |

4. `job-compute` · practice · weight 1 · optional

```ts
{ kind: 'not', check: { kind: 'setting', types: ['databricks-compute'], condition: { prop: 'computeType', eq: 'all-purpose' } } }
```

| | English | Español |
|---|---|---|
| label | Scheduled work runs on compute made for jobs | El trabajo programado corre en cómputo hecho para jobs |
| feedback | At least one step runs on an all-purpose cluster. Those are for people who write code interactively, and each hour costs more than the same hour of jobs compute. | Al menos un paso corre en un cluster all-purpose. Esos son para gente que escribe código de forma interactiva, y cada hora cuesta más que la misma hora de jobs compute. |
| hint 1 | Look at what kind of compute each step uses. | Mirá qué tipo de cómputo usa cada paso. |
| hint 2 | Jobs compute starts for a run and stops at the end. Serverless Compute does the same, with no cluster to size. | Jobs compute arranca para una corrida y se apaga al final. Serverless Compute hace lo mismo, sin que haya que elegir el tamaño de un cluster. |
| hint 3 | On Load and Summarise, set Compute type to Jobs compute. | En Cargar y Resumir, poné Tipo de cómputo en Jobs compute. |

5. `auto-stop` · practice · weight 1 · optional

```ts
{ kind: 'setting', types: ['dbsql-warehouse'], condition: { all: [{ prop: 'autoStopMinutes', gte: 1 }, { prop: 'autoStopMinutes', lte: 15 }] }, every: true }
```

| | English | Español |
|---|---|---|
| label | The SQL Warehouse stops when nobody is using it | El SQL Warehouse se apaga cuando nadie lo usa |
| feedback | There is no SQL Warehouse, or it keeps running for a long time, or forever, after the last question. | No hay un SQL Warehouse, o queda prendido mucho tiempo, o para siempre, después de la última consulta. |
| hint 1 | Think about what the warehouse does after the last person closes the dashboard. | Pensá qué hace el warehouse cuando la última persona cierra el dashboard. |
| hint 2 | A SQL Warehouse can stop by itself after some idle minutes. A value of 0 means never. | Un SQL Warehouse puede apagarse solo después de unos minutos sin uso. El valor 0 significa nunca. |
| hint 3 | Select the SQL Warehouse and set Auto stop after to 10. | Seleccioná el SQL Warehouse y poné Apagado automático después de en 10. |

**Bonus**

- `serverless`: `{ kind: 'all', checks: [{ kind: 'absent', types: ['databricks-compute'] }, { kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }] }`
  - EN: Run every step on serverless, so nobody can leave a cluster on.
  - ES: Corré todos los pasos en serverless, para que nadie pueda dejar un cluster prendido.

**Start:** 14 components. Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load; Daily totals → SQL Warehouse; SQL Warehouse → Shop dashboard; `databricks-workspace` → SQL Warehouse.

**Reference (S):** Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load; Daily totals → SQL Warehouse; SQL Warehouse → Shop dashboard; `databricks-workspace` → SQL Warehouse.

**Failed fixture:** fails `budget`. Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load; Daily totals → SQL Warehouse; SQL Warehouse → Shop dashboard; `databricks-workspace` → SQL Warehouse.

---

### L20 · Hot Sale (boss)

| Field | Value |
|---|---|
| NPC | Vale |
| Unlocked | none |
| Story-only settings shown | none new |
| Accepted extras | `databricks-compute`, `adf` |

**Title:** Hot Sale · Hot Sale

**Concept:** Everything from Chapter 4, together · Todo el capítulo 4, junto

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | It’s Hot Sale week! Three days of discounts, super intense! Rulo’s screen was a small test. Now my site sends every order to the big platform, and nothing there receives them yet! | ¡Es la semana del Hot Sale! Tres días de descuentos, ¡súper intenso! Lo de la pantalla de Rulo fue una prueba chiquita. Ahora mi web manda cada pedido a la plataforma grande, ¡y ahí todavía no los recibe nadie! |
| intro 2 (rulo) | The test worked. For the sale I need all the orders on the screen. Right away. Not at six in the morning. | La prueba anduvo. Para el Hot Sale necesito todos los pedidos en la pantalla. En el momento. No a las seis de la mañana. |
| intro 3 | And people write “where is my order?” all day. I search one order number at a time, in all the orders since we opened. It can’t take forty seconds! | Y la gente escribe “¿dónde está mi pedido?” todo el día. Busco un número de pedido por vez, en todos los pedidos desde que abrimos. ¡No puede tardar cuarenta segundos! |
| intro 4 (marta) | I want my daily totals on the same dashboard. Three thousand dollars a month, everything included. Somebody left a cluster on again. | Quiero mis totales diarios en el mismo dashboard. Tres mil dólares por mes, todo incluido. Alguien volvió a dejar un cluster prendido. |
| intro 5 (nico) | It wasn’t me! …It was me. | ¡Yo no fui! …Fui yo. |
| success 1 | Four thousand orders in three days, and I answered every “where is my order?” in one second. Super proud! | Cuatro mil pedidos en tres días, y contesté cada “¿dónde está mi pedido?” en un segundo. ¡Súper orgullosa! |
| success 2 (rulo) | I packed them all. My back knows the number. | Los preparé todos. Mi espalda sabe el número. |
| success 3 (marta) | Under budget. I checked it three times, because I didn’t believe it. | Por debajo del presupuesto. Lo revisé tres veces, porque no lo creía. |
| success 4 (nico) | Ada, we sold the second tandem! | ¡Ada, vendimos el segundo tándem! |
| failure | There are two hundred people asking where their order is. I’m answering “super soon”. | Hay doscientas personas preguntando dónde está su pedido. Les contesto “súper pronto”. |

**Goals**

1. `live` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['source-rest-api', 'source-sftp'] }, { types: ['event-hubs'] }, [{ types: ['lakeflow-pipelines'], where: { prop: 'mode', eq: 'continuous' }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['lakeflow-pipelines'], where: { prop: 'hoursPerDay', gte: 24 }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['databricks-compute'], where: { all: [{ prop: 'workloadType', in: ['streaming', 'mixed'] }, { prop: 'hoursPerDay', gte: 24 }] }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }]] }, { kind: 'flow', loose: true, through: [{ types: ['lakeflow-pipelines'], where: { prop: 'mode', eq: 'continuous' }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['lakeflow-pipelines'], where: { prop: 'hoursPerDay', gte: 24 }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['databricks-compute'], where: { all: [{ prop: 'workloadType', in: ['streaming', 'mixed'] }, { prop: 'hoursPerDay', gte: 24 }] }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['delta-lake'] }], steps: [{ types: ['event-hubs'] }, [{ types: ['lakeflow-pipelines'], where: { prop: 'mode', eq: 'continuous' }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['lakeflow-pipelines'], where: { prop: 'hoursPerDay', gte: 24 }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['databricks-compute'], where: { all: [{ prop: 'workloadType', in: ['streaming', 'mixed'] }, { prop: 'hoursPerDay', gte: 24 }] }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }], { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }] }
```

| | English | Español |
|---|---|---|
| label | An order reaches the dashboard a few minutes after it is placed | Un pedido llega al dashboard pocos minutos después de la compra |
| feedback | The orders have to go from the shop straight to Event Hubs, and then through a pipeline, a Gold table and a SQL Warehouse to a dashboard. The pipeline has to run all day: in Continuous mode without a job, or started only by a job with a Continuous trigger. Classic Compute with a streaming workload also works, if a job like that keeps it running 24 hours a day. | Los pedidos tienen que ir de la tienda directo a Event Hubs, y después pasar por un pipeline, una tabla Gold y un SQL Warehouse hasta un dashboard. El pipeline tiene que correr todo el día: en modo Continuous sin un job, o arrancado solo por un job con trigger Continuous. También sirve Classic Compute con una carga de streaming, si un job así lo mantiene corriendo las 24 horas. |
| hint 1 | Remember level 18: the shop sends each order, and something has to receive it. | Acordate del nivel 18: la tienda manda cada pedido, y algo lo tiene que recibir. |
| hint 2 | Event Hubs receives events the moment they happen. A pipeline can read them without stopping: set its Pipeline mode to Continuous, or start it from a job with Primary trigger set to Continuous and set Running hours per day to 24 on the pipeline. | Event Hubs recibe los eventos en el momento en que ocurren. Un pipeline puede leerlos sin parar: poné su Modo del pipeline en Continuous, o arrancalo desde un job con Trigger principal en Continuous y poné Horas de ejecución por día en 24 en el pipeline. |
| hint 3 | Connect Online shop → Event Hubs → a new Declarative Pipelines → a new Delta Lake with Layer set to Gold → SQL Warehouse → AI/BI. On the new pipeline, set Pipeline mode to Continuous, and do not connect Daily job to it. | Conectá Tienda online → Event Hubs → un Declarative Pipelines nuevo → un Delta Lake nuevo con Capa en Gold → SQL Warehouse → AI/BI. En el pipeline nuevo, poné Modo del pipeline en Continuous, y no lo conectes con Job diario. |

2. `find-order` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, through: [{ types: ['lakeflow-pipelines'], where: { prop: 'mode', eq: 'continuous' }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['lakeflow-pipelines'], where: { prop: 'hoursPerDay', gte: 24 }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['databricks-compute'], where: { all: [{ prop: 'workloadType', in: ['streaming', 'mixed'] }, { prop: 'hoursPerDay', gte: 24 }] }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['delta-lake'] }], steps: [{ types: ['event-hubs'] }, { types: ['delta-lake'], where: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'dataLayout', in: ['clustering', 'zorder'] }] } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'not', check: { kind: 'flow', loose: true, through: [{ types: ['lakeflow-pipelines'], where: { prop: 'mode', eq: 'continuous' }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['lakeflow-pipelines'], where: { prop: 'hoursPerDay', gte: 24 }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['databricks-compute'], where: { all: [{ prop: 'workloadType', in: ['streaming', 'mixed'] }, { prop: 'hoursPerDay', gte: 24 }] }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } }, notLinkedFrom: { types: ['lakeflow-jobs', 'adf'], where: { prop: 'trigger', neq: 'continuous' } } }, { types: ['delta-lake'] }], steps: [{ types: ['event-hubs'] }, { types: ['delta-lake'], where: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'dataLayout', in: ['none', 'partitioned'] }] } }, { types: ['dbsql-warehouse'] }] } }] }
```

| | English | Español |
|---|---|---|
| label | One order is found without reading all of them | Un pedido se encuentra sin leer todos los demás |
| feedback | The orders have to go from Event Hubs to a Gold table through pipelines that never stop, and from there to a dashboard through a SQL Warehouse. Every table with live orders that the SQL Warehouse reads needs a layout that helps to find one order. | Los pedidos tienen que ir de Event Hubs a una tabla Gold por pipelines que no paren nunca, y de ahí a un dashboard a través de un SQL Warehouse. Cada tabla con pedidos en vivo que lee el SQL Warehouse necesita una organización que ayude a encontrar un pedido. |
| hint 1 | Remember level 17: the search was slow because of how the table was stored. | Acordate del nivel 17: la búsqueda era lenta por cómo estaba guardada la tabla. |
| hint 2 | Only the table with every order needs it. The daily totals are small. | Solo lo necesita la tabla que tiene todos los pedidos. Los totales diarios ocupan poco. |
| hint 3 | On the Gold table with the live orders, set Data layout to Liquid clustering. | En la tabla Gold con los pedidos en vivo, poné Organización de los datos en Liquid clustering. |

3. `totals` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'idempotent' }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], where: { prop: 'mode', neq: 'continuous' }, from: ['lakeflow-jobs', 'adf'] }, { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'no-path', from: { types: ['source-sftp', 'source-rest-api', 'adls'] }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }, to: { types: ['aibi-dashboards'] }, except: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } } }] }, { kind: 'all', checks: [{ kind: 'not', check: { kind: 'setting', types: ['serverless-compute', 'databricks-compute'], condition: { prop: 'daysPerMonth', lte: 27 } } }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], where: { all: [{ prop: 'mode', neq: 'continuous' }, { prop: 'hoursPerDay', lte: 23.75 }] }, linkedFrom: { types: ['lakeflow-jobs'], where: { prop: 'trigger', eq: 'continuous' } } }] } }] }, { kind: 'not', check: { kind: 'setting', types: ['dbsql-warehouse'], condition: { prop: 'daysPerMonth', lte: 19 } } }] }
```

| | English | Español |
|---|---|---|
| label | Marta sees her daily totals on the dashboard | Marta ve sus totales diarios en el dashboard |
| feedback | The data has to go from the files through the three layers to a dashboard, through a SQL Warehouse that is active at least 20 days a month. The dashboard must not show unfinished data. Every step except a Continuous pipeline needs a job that starts it every day and stops when the work ends. No step can add the same rows twice. | Los datos tienen que ir de los archivos, por las tres capas, hasta un dashboard, a través de un SQL Warehouse que esté activo al menos 20 días por mes. El dashboard no tiene que mostrar datos sin terminar. Todos los pasos, salvo un pipeline Continuous, necesitan un job que los arranque todos los días y que pare cuando termina el trabajo. Ningún paso puede sumar dos veces las mismas filas. |
| hint 1 | Remember level 16: the totals are ready, but nobody can open them. | Acordate del nivel 16: los totales están listos, pero nadie los puede abrir. |
| hint 2 | The same SQL Warehouse can read both Gold tables. | El mismo SQL Warehouse puede leer las dos tablas Gold. |
| hint 3 | Connect Daily totals → SQL Warehouse → AI/BI, and Daily job → Load, Check and clean and Summarise. On Daily job, set Primary trigger to Schedule (cron). Set Write mode to Append on Load and to Merge on Summarise, and Days per month to 30 on both. On SQL Warehouse, keep Active days per month on 20 or more. On the new pipeline, set Pipeline mode to Continuous. | Conectá Totales diarios → SQL Warehouse → AI/BI, y Job diario → Cargar, Revisar y limpiar y Resumir. En Job diario, poné Trigger principal en Programación (cron). Poné Modo de escritura en Append en Cargar y en Merge en Resumir, y Días por mes en 30 en los dos. En SQL Warehouse, dejá Días activos por mes en 20 o más. En el pipeline nuevo, poné Modo del pipeline en Continuous. |

4. `budget` · cost · weight 1 · mandatory

```ts
{ kind: 'requirement', check: { type: 'budget' } }
```

| | English | Español |
|---|---|---|
| label | The platform costs US$3,000 a month or less | La plataforma cuesta US$3.000 por mes o menos |
| feedback | The estimated cost is over the budget. Something runs for more hours than it is used, or is larger than it needs to be. | El costo estimado supera el presupuesto. Algo corre más horas de las necesarias, o es más grande de lo que hace falta. |
| hint 1 | Select a component: the Inspect tab shows its monthly cost. Start with the most expensive one. | Seleccioná un componente: la pestaña Inspector muestra su costo mensual. Empezá por el más caro. |
| hint 2 | This level starts with Load on a cluster that never stops. The new pipeline has to run all day, so how much it uses matters most. Very little is enough for a few orders a minute. | Este nivel empieza con Cargar en un cluster que no para nunca. El pipeline nuevo tiene que correr todo el día, así que lo que más importa es cuánto usa. Para unos pocos pedidos por minuto alcanza con muy poco. |
| hint 3 | On Load, set Compute type to Jobs compute and Running hours per day to 1. On the new pipeline, set Estimated DBU per running hour to 2. On SQL Warehouse, set Cluster size to 2X-Small and Max clusters to 1. | En Cargar, poné Tipo de cómputo en Jobs compute y Horas de ejecución por día en 1. En el pipeline nuevo, poné DBU estimadas por hora de ejecución en 2. En SQL Warehouse, poné Tamaño del cluster en 2X-Small y Clusters máximos en 1. |

5. `raw-events` · practice · weight 1 · optional

```ts
{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['event-hubs'] }, [{ types: ['lakeflow-pipelines'] }, { types: ['databricks-compute'], where: { prop: 'workloadType', in: ['streaming', 'mixed'] } }], { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }] }, { kind: 'flow', steps: [{ types: ['event-hubs'], where: { prop: 'captureEnabled', eq: true } }, { types: ['adls'] }] }] }
```

| | English | Español |
|---|---|---|
| label | Every order event is kept as it arrived | Cada evento de pedido se guarda como llegó |
| feedback | No pipeline writes the events from Event Hubs straight to a Bronze table, and Capture to ADLS is not saving them in storage. Event Hubs deletes each event after its retention time (one day by default), and then it cannot be processed again. | Ningún pipeline escribe los eventos de Event Hubs directo en una tabla Bronze, y la opción Captura en ADLS tampoco los está guardando en el almacenamiento. Event Hubs borra cada evento después de su tiempo de retención (un día por defecto), y entonces no se puede volver a procesar. |
| hint 1 | Remember level 6: raw data and finished data are kept apart. | Acordate del nivel 6: los datos crudos y los terminados se guardan por separado. |
| hint 2 | One pipeline can write several tables. One of them can hold the events as they arrived. | Un pipeline puede escribir varias tablas. Una de ellas puede guardar los eventos como llegaron. |
| hint 3 | Add a Delta Lake, set its Layer to Bronze and connect the pipeline that reads Event Hubs → the new table. | Agregá un Delta Lake, poné su Capa en Bronze y conectá el pipeline que lee Event Hubs → la tabla nueva. |

6. `nothing-idle` · practice · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'not', check: { kind: 'setting', types: ['databricks-compute'], condition: { prop: 'computeType', eq: 'all-purpose' } } }, { kind: 'setting', types: ['dbsql-warehouse'], condition: { all: [{ prop: 'autoStopMinutes', gte: 1 }, { prop: 'autoStopMinutes', lte: 15 }] }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | Nothing stays on without being used | Nada queda prendido sin que se use |
| feedback | A daily step still runs on an all-purpose cluster, there is no SQL Warehouse, or the SQL Warehouse takes more than 15 idle minutes to stop, or never stops. | Un paso diario todavía corre en un cluster all-purpose, no hay un SQL Warehouse, o el SQL Warehouse tarda más de 15 minutos sin uso en apagarse, o no se apaga nunca. |
| hint 1 | Remember level 19: Nico left the clusters and the SQL Warehouse on. | Acordate del nivel 19: Nico dejó prendidos los clusters y el SQL Warehouse. |
| hint 2 | Use jobs compute or serverless for the daily steps, and let the warehouse stop by itself. | Usá jobs compute o serverless para los pasos diarios, y dejá que el warehouse se apague solo. |
| hint 3 | On Load, set Compute type to Jobs compute. On SQL Warehouse, set Auto stop after to 10. | En Cargar, poné Tipo de cómputo en Jobs compute. En SQL Warehouse, poné Apagado automático después de en 10. |

**Bonus**

- `one-row-each`: `{ kind: 'flow', loose: true, steps: [{ types: ['event-hubs'] }, { types: ['lakeflow-pipelines', 'databricks-compute'], where: { prop: 'writeMode', eq: 'merge' } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }`
  - EN: Show each order once, with its latest status (Write mode on the pipeline).
  - ES: Mostrá cada pedido una sola vez, con su último estado (Modo de escritura en el pipeline).
- `upkeep`: `{ kind: 'all', checks: [{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'predictiveOptimization', eq: true }, { prop: 'tableType', eq: 'managed' }] }, every: true }, { kind: 'flow', loose: true, steps: [{ types: ['event-hubs'] }, { types: ['delta-lake'], where: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'dataLayout', eq: 'clustering' }] } }] }] }`
  - EN: Let the orders table keep itself in order (Liquid clustering and Predictive optimization).
  - ES: Dejá que la tabla de pedidos se mantenga sola en orden (Liquid clustering y Predictive optimization).

**Start:** 13 components. Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load.

**Reference (S):** Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load; Daily totals → SQL Warehouse; SQL Warehouse → Sale dashboard; `databricks-workspace` → SQL Warehouse; Online shop → Order events; Order events → Receive orders; Receive orders → Raw orders; Receive orders → All orders; All orders → SQL Warehouse; `databricks-workspace` → Receive orders; `unity-catalog` → Raw orders; `unity-catalog` → All orders.

**Failed fixture:** fails `find-order`. Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Check and clean; Check and clean → Clean data; `databricks-workspace` → Check and clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Check and clean; Daily job → Summarise; Check and clean → Rejected rows; `unity-catalog` → Rejected rows; Shop files → Auto Loader; Auto Loader → Load; Daily totals → SQL Warehouse; SQL Warehouse → Sale dashboard; `databricks-workspace` → SQL Warehouse; Online shop → Order events; Order events → Receive orders; Receive orders → Raw orders; Receive orders → All orders; All orders → SQL Warehouse; `databricks-workspace` → Receive orders; `unity-catalog` → Raw orders; `unity-catalog` → All orders.

---

## Chapter 5: Engineer

Concepts: Git, pull requests, automated tests, deployment and bundles. Levels 21 to 24 introduce one idea each; level 25 combines them.

Shared settings for the chapter:
- No new story-only settings. New components: `devops-repos` at L21, `devops-pipelines` at L22, `asset-bundles` at L24.
- The daily work is drawn as one pipeline (Shop files → Daily pipeline → Daily totals and Rejected rows) so that the code side fits on the canvas.
- Arrows on the code side are checked in the direction they are drawn: repository → DevOps Pipelines → bundle → workspace. The workspace has to host a job or a step.
- One DevOps Pipelines may run the tests and another may deploy. The approval is needed on every one that deploys, not on one that only runs tests.
- From L23 on, the workspace runs a separate copy of the code, so the repository has no arrow to it.

---

### L21 · Two in the morning

| Field | Value |
|---|---|
| NPC | Nico |
| Unlocked | `devops-repos` |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** Two in the morning · Las dos de la mañana

**Concept:** Git: every version of the code is kept · Git: se guarda cada versión del código

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Last night at two I had an idea for the totals. So I opened the pipeline and improved it. A little. | Anoche a las dos se me ocurrió una idea para los totales. Así que abrí el pipeline y lo mejoré. Un poquito. |
| intro 2 | Now the totals are wrong and I don’t remember what I changed. I tried to put it back, and now it’s wrong in a different way! | Ahora los totales están mal y no me acuerdo de qué cambié. Traté de dejarlo como estaba, ¡y ahora está mal de otra manera! |
| intro 3 (marta) | I want to know what changed, when, and who did it. Although I have a theory about who. | Quiero saber qué cambió, cuándo y quién fue. Aunque sobre quién fue tengo una teoría. |
| intro 4 (ada) | To leave room for the code, I drew all the daily steps as one pipeline. It does the same work as before. | Para dejarle lugar al código, dibujé todos los pasos diarios como un solo pipeline. Hace el mismo trabajo que antes. |
| success 1 | I did it again last night! And it’s all there: two seventeen in the morning, one line, my name. I put it back with one click! | ¡Anoche lo hice de nuevo! Y está todo: dos y diecisiete de la mañana, una línea, mi nombre. ¡Lo volví atrás con un clic! |
| success 2 (marta) | The theory was correct. | La teoría era correcta. |
| failure | I found a file called “pipeline_good_THIS_ONE”. There are three of them. | Encontré un archivo que se llama “pipeline_bueno_ESTE”. Hay tres. |

**Goals**

1. `in-git` · flow · weight 2 · mandatory

```ts
{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['devops-repos'] } }] }, { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['devops-repos'] } } }] }] }
```

| | English | Español |
|---|---|---|
| label | The code that runs comes from a repository | El código que corre sale de un repositorio |
| feedback | The code needs a repository that keeps every version, and an arrow from that repository to the workspace that runs Daily pipeline. | El código necesita un repositorio que guarde cada versión, y una flecha desde ese repositorio hasta el workspace que corre Pipeline diario. |
| hint 1 | Look in DevOps for a place to keep code. | Buscá en DevOps un lugar para guardar código. |
| hint 2 | A Git repository keeps every version of the code, with its date and its author. Databricks can read the code from there. | Un repositorio de Git guarda cada versión del código, con su fecha y su autor. Databricks puede leer el código desde ahí. |
| hint 3 | Add DevOps Repos and connect DevOps Repos → Databricks Workspace. | Agregá DevOps Repos y conectá DevOps Repos → Databricks Workspace. |

2. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }
```

| | English | Español |
|---|---|---|
| label | The daily totals are still built every day | Los totales diarios se siguen armando todos los días |
| feedback | The data has to go from Shop files through Daily pipeline to Daily totals, the Gold table, and every step needs a job that starts it. No step may add the same rows twice. | Los datos tienen que ir de Archivos del negocio a Totales diarios, la tabla Gold, pasando por Pipeline diario, y cada paso necesita un job que lo arranque. Ningún paso puede sumar dos veces las mismas filas. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | The code components do not replace the data path. They sit beside it. | Los componentes de código no reemplazan el camino de los datos. Van al lado. |
| hint 3 | Connect Shop files → Daily pipeline → Daily totals, and Daily job → Daily pipeline. | Conectá Archivos del negocio → Pipeline diario → Totales diarios, y Job diario → Pipeline diario. |

3. `free-plan` · cost · weight 1 · optional

```ts
{ kind: 'setting', types: ['devops-repos'], condition: { prop: 'users', lte: 5 }, every: true }
```

| | English | Español |
|---|---|---|
| label | The code tools stay in the free plan | Las herramientas de código quedan dentro del plan gratis |
| feedback | The design needs a repository with five Basic users or fewer. Every user after the fifth is paid. | El diseño necesita un repositorio con cinco usuarios Basic o menos. Cada usuario después del quinto se paga. |
| hint 1 | Compare the settings of the code tools with what the free plan includes. | Compará la configuración de las herramientas de código con lo que incluye el plan gratis. |
| hint 2 | Azure DevOps includes five Basic users for free. | Azure DevOps incluye gratis cinco usuarios Basic. |
| hint 3 | On DevOps Repos, set Basic users to 5. | En DevOps Repos, poné Usuarios Basic en 5. |

**Bonus**

- `data-history`: `{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'timeTravelDays', gte: 30 }] } }`
  - EN: Git can undo a change in the code, but not in the data. Keep 30 days of history on Daily totals.
  - ES: Git puede deshacer un cambio en el código, pero no en los datos. Guardá 30 días de historial en Totales diarios.

**Start:** 7 components. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows.

**Reference (S):** Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → `databricks-workspace`.

**Failed fixture:** fails `in-git`. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows.

---

### L22 · Forty-one million in bells

| Field | Value |
|---|---|
| NPC | Marta |
| Unlocked | `devops-pipelines` |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** Forty-one million in bells · Cuarenta y un millones en timbres

**Concept:** Pull requests: a change is reviewed and tested before it reaches the main version · Pull requests: un cambio se revisa y se prueba antes de llegar a la versión principal

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Yesterday we sold forty-one million pesos in bells. We sold nine bells. | Ayer vendimos cuarenta y un millones de pesos en timbres. Vendimos nueve timbres. |
| intro 2 (vale) | It was one line! I moved a decimal point! It looked super fine on my screen, so I saved it straight to the main version. | ¡Fue una línea! ¡Corrí una coma! En mi pantalla se veía súper bien, así que la guardé directo en la versión principal. |
| intro 3 | Nobody saw that line before it reached my totals. I want a second person to read every change. And I want something to check that nine bells do not cost forty-one million. | Nadie vio esa línea antes de que llegara a mis totales. Quiero que otra persona lea cada cambio. Y quiero que algo revise que nueve timbres no cuesten cuarenta y un millones. |
| success 1 | Vale moved another decimal point. The test stopped it in two minutes. I didn’t find out until today. | Vale corrió otra coma. La prueba la frenó en dos minutos. Yo me enteré recién hoy. |
| success 2 (vale) | And Rulo reviewed my change! He wrote “ok”. Super detailed! | ¡Y Rulo revisó mi cambio! Escribió “ok”. ¡Súper detallado! |
| failure | Today the bells are free. I would like to know since when. | Hoy los timbres son gratis. Me gustaría saber desde cuándo. |

**Goals**

1. `review` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'any', checks: [{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['devops-repos'] } }] }, { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['devops-repos'] } } }] }] }, { kind: 'any', checks: [{ kind: 'any', checks: [{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } }] }, { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] }] }, { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] }, { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }] }] }, { kind: 'any', checks: [{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] }, { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }] }, { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }, { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } } }] }] }] }] }] }, { kind: 'setting', types: ['devops-repos'], condition: { prop: 'branchPolicies', eq: true }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | Another person approves each change | Otra persona aprueba cada cambio |
| feedback | The repository has to require a review before a change reaches the main version. Its code has to reach the workspace that runs Daily pipeline, directly or through DevOps Pipelines. | El repositorio tiene que exigir una revisión antes de que un cambio llegue a la versión principal. Su código tiene que llegar al workspace que corre Pipeline diario, directamente o a través de DevOps Pipelines. |
| hint 1 | Look at the settings of the repository. | Mirá la configuración del repositorio. |
| hint 2 | In a pull request, someone proposes a change and another person reviews it. Branch policies make that mandatory. | En un pull request, alguien propone un cambio y otra persona lo revisa. Las branch policies hacen que eso sea obligatorio. |
| hint 3 | On Shop code, turn on Branch policies (PR review required). Keep Shop code → Databricks Workspace → Daily pipeline. | En Código del negocio, activá Branch policies (revisión de PR obligatoria). Dejá Código del negocio → Databricks Workspace → Pipeline diario. |

2. `tests` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['devops-pipelines'], where: { prop: 'automatedTests', eq: true }, linkedFrom: { types: ['devops-repos'] } }] }, { kind: 'each-linked', types: ['devops-repos'], to: ['devops-pipelines'] }] }
```

| | English | Español |
|---|---|---|
| label | Tests run on each change without anyone starting them | Las pruebas corren en cada cambio sin que nadie las arranque |
| feedback | DevOps Pipelines has to receive the code from the repository and have its automated tests turned on. | DevOps Pipelines tiene que recibir el código del repositorio y tener activadas las pruebas automáticas. |
| hint 1 | Look in DevOps for something that acts when the code changes. | Buscá en DevOps algo que actúe cuando cambia el código. |
| hint 2 | DevOps Pipelines is not a data pipeline like Daily pipeline: it does not move data. It runs tasks on the code, such as tests, each time someone proposes a change. The branch policies can block the change until the tests pass. | DevOps Pipelines no es un pipeline de datos como Pipeline diario: no mueve datos. Corre tareas sobre el código, como las pruebas, cada vez que alguien propone un cambio. Las branch policies pueden frenar el cambio hasta que las pruebas den bien. |
| hint 3 | Add DevOps Pipelines, connect Shop code → DevOps Pipelines and keep Automated tests in CI turned on. | Agregá DevOps Pipelines, conectá Código del negocio → DevOps Pipelines y dejá activado Pruebas automáticas en CI. |

3. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }
```

| | English | Español |
|---|---|---|
| label | The daily totals are still built every day | Los totales diarios se siguen armando todos los días |
| feedback | The data has to go from Shop files through Daily pipeline to Daily totals, the Gold table, and every step needs a job that starts it. No step may add the same rows twice. | Los datos tienen que ir de Archivos del negocio a Totales diarios, la tabla Gold, pasando por Pipeline diario, y cada paso necesita un job que lo arranque. Ningún paso puede sumar dos veces las mismas filas. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | The code components do not replace the data path. They sit beside it. | Los componentes de código no reemplazan el camino de los datos. Van al lado. |
| hint 3 | Connect Shop files → Daily pipeline → Daily totals, and Daily job → Daily pipeline. | Conectá Archivos del negocio → Pipeline diario → Totales diarios, y Job diario → Pipeline diario. |

4. `free-plan` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['devops-repos'], condition: { prop: 'users', lte: 5 }, every: true }, { kind: 'setting', types: ['devops-pipelines'], condition: { all: [{ prop: 'hostedParallelJobs', lte: 1 }, { prop: 'selfHostedParallelJobs', lte: 1 }] }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | The code tools stay in the free plan | Las herramientas de código quedan dentro del plan gratis |
| feedback | The design needs DevOps Repos with five Basic users or fewer, and DevOps Pipelines with no more than one parallel job of each kind. Anything above that is paid. | El diseño necesita DevOps Repos con cinco usuarios Basic o menos, y DevOps Pipelines con un parallel job de cada tipo como máximo. Todo lo que pasa de ahí se paga. |
| hint 1 | Compare the settings of the code tools with what the free plan includes. | Compará la configuración de las herramientas de código con lo que incluye el plan gratis. |
| hint 2 | Azure DevOps includes five Basic users and one parallel job of each kind for free. One parallel job runs one set of tasks at a time. | Azure DevOps incluye gratis cinco usuarios Basic y un parallel job de cada tipo. Un parallel job corre un grupo de tareas por vez. |
| hint 3 | On the repository, set Basic users to 5. On DevOps Pipelines, keep Microsoft-hosted parallel jobs on 1 and Self-hosted parallel jobs on 0. | En el repositorio, poné Usuarios Basic en 5. En DevOps Pipelines, dejá Parallel jobs alojados por Microsoft en 1 y Parallel jobs self-hosted en 0. |

**Bonus**

- `data-history`: `{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'timeTravelDays', gte: 30 }] } }`
  - EN: Git can undo a change in the code, but not in the data. Keep 30 days of history on Daily totals.
  - ES: Git puede deshacer un cambio en el código, pero no en los datos. Guardá 30 días de historial en Totales diarios.

**Start:** 8 components. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → `databricks-workspace`.

**Reference (S):** Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → `databricks-workspace`; Shop code → Test and deploy.

**Failed fixture:** fails `tests`. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → `databricks-workspace`; Shop code → Test and deploy.

---

### L23 · Three files out of four

| Field | Value |
|---|---|
| NPC | Rulo |
| Unlocked | none |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** Three files out of four · Tres archivos de cuatro

**Concept:** Automatic deployment: what was tested is what runs · Despliegue automático: lo que se probó es lo que corre

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Friday, seven in the evening. Vale copied the new version to the workspace by hand. Three files. | Viernes, siete de la tarde. Vale copió a mano la versión nueva al workspace. Tres archivos. |
| intro 2 | There were four. | Eran cuatro. |
| intro 3 (vale) | The tests passed! Everything was super green! I just… didn’t copy everything. | ¡Las pruebas habían pasado! ¡Estaba todo súper verde! Es que… no copié todo. |
| intro 4 | Saturday, no totals. I want nobody to copy anything. And someone to say yes first. And never on a Friday. | Sábado, sin totales. Quiero que nadie copie nada. Y que alguien diga que sí antes. Y nunca un viernes. |
| intro 5 (ada) | The workspace now runs a separate copy of the code, so nothing changes in the shops while we work. Until now we made that copy by hand. That is why the repository has no arrow to the workspace. | Ahora el workspace corre una copia aparte del código, así nada cambia en los locales mientras trabajamos. Hasta ahora esa copia la hacíamos a mano. Por eso el repositorio no tiene una flecha hacia el workspace. |
| success | Four files. They went in by themselves. Marta said yes. It was Tuesday. | Cuatro archivos. Entraron solos. Marta dijo que sí. Era martes. |
| failure | Vale is copying files. It’s Friday. | Vale está copiando archivos. Es viernes. |

**Goals**

1. `deploy` · flow · weight 2 · mandatory

```ts
{ kind: 'any', checks: [{ kind: 'any', checks: [{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } }] }, { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] }] }, { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] }, { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }] }] }, { kind: 'any', checks: [{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] }, { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }] }, { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }, { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } } }] }] }] }] }
```

| | English | Español |
|---|---|---|
| label | Tested code reaches the workspace without anyone copying it | El código probado llega al workspace sin que nadie lo copie |
| feedback | The code has to go from the repository to DevOps Pipelines, and from there to the workspace that runs Daily pipeline. The arrows have to point in that direction. | El código tiene que ir del repositorio a DevOps Pipelines, y de ahí al workspace que corre Pipeline diario. Las flechas tienen que apuntar en ese sentido. |
| hint 1 | The tests already run by themselves. Look at what happens after they pass. | Las pruebas ya corren solas. Mirá qué pasa después de que dan bien. |
| hint 2 | The same DevOps Pipelines that runs the tests can put each new version in the workspace, with all its files. This is called deploying. | El mismo DevOps Pipelines que corre las pruebas puede poner cada versión nueva en el workspace, con todos sus archivos. A eso se le dice desplegar. |
| hint 3 | Connect Tests → Databricks Workspace. | Conectá Pruebas → Databricks Workspace. |

2. `checked-changes` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['devops-repos'], condition: { prop: 'branchPolicies', eq: true }, every: true }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['devops-pipelines'], where: { prop: 'automatedTests', eq: true }, linkedFrom: { types: ['devops-repos'] } }] }, { kind: 'each-linked', types: ['devops-repos'], to: ['devops-pipelines'] }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['databricks-workspace', 'asset-bundles', 'serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['devops-pipelines'], where: { prop: 'automatedTests', eq: false }, notLinkedFrom: { types: ['devops-pipelines'], where: { prop: 'automatedTests', eq: true }, linkedFrom: { types: ['devops-repos'] } } } }] } }] }
```

| | English | Español |
|---|---|---|
| label | Every change is reviewed and tested first | Cada cambio se revisa y se prueba antes |
| feedback | The repository has to require a review through branch policies, and DevOps Pipelines has to run automated tests on the code of that repository. If another DevOps Pipelines deploys, it has to run the tests too, or come after the one that runs them. | El repositorio tiene que exigir una revisión con branch policies, y DevOps Pipelines tiene que correr pruebas automáticas sobre el código de ese repositorio. Si despliega otro DevOps Pipelines, también tiene que correr las pruebas, o ir después del que las corre. |
| hint 1 | This level started with the review and the tests working. | Este nivel empezó con la revisión y las pruebas funcionando. |
| hint 2 | The review is a setting of the repository. The tests are a setting of DevOps Pipelines, which needs an arrow from the repository. | La revisión es una opción del repositorio. Las pruebas son una opción de DevOps Pipelines, que necesita una flecha desde el repositorio. |
| hint 3 | Connect Shop code → Tests. Turn on Branch policies (PR review required) on Shop code and Automated tests in CI on Tests. | Conectá Código del negocio → Pruebas. Activá Branch policies (revisión de PR obligatoria) en Código del negocio y Pruebas automáticas en CI en Pruebas. |

3. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }
```

| | English | Español |
|---|---|---|
| label | The daily totals are still built every day | Los totales diarios se siguen armando todos los días |
| feedback | The data has to go from Shop files through Daily pipeline to Daily totals, the Gold table, and every step needs a job that starts it. No step may add the same rows twice. | Los datos tienen que ir de Archivos del negocio a Totales diarios, la tabla Gold, pasando por Pipeline diario, y cada paso necesita un job que lo arranque. Ningún paso puede sumar dos veces las mismas filas. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | The code components do not replace the data path. They sit beside it. | Los componentes de código no reemplazan el camino de los datos. Van al lado. |
| hint 3 | Connect Shop files → Daily pipeline → Daily totals, and Daily job → Daily pipeline. | Conectá Archivos del negocio → Pipeline diario → Totales diarios, y Job diario → Pipeline diario. |

4. `approval` · practice · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['devops-pipelines'], condition: { prop: 'approvalGates', eq: true } }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['databricks-workspace', 'asset-bundles', 'serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['devops-pipelines'], where: { prop: 'approvalGates', eq: false } } }] } }] }
```

| | English | Español |
|---|---|---|
| label | Someone approves each new version before it goes in | Alguien aprueba cada versión nueva antes de que entre |
| feedback | DevOps Pipelines has to be on the canvas. The one that deploys has to have its approval gates turned on, so that a person approves each new version before it goes in. | DevOps Pipelines tiene que estar en el lienzo. El que despliega tiene que tener activados los approval gates, para que una persona apruebe cada versión nueva antes de que entre. |
| hint 1 | Rulo wants someone to say yes first. | Rulo quiere que alguien diga que sí antes. |
| hint 2 | The review approves a change in the code. With an approval gate, a person decides when that change goes to production, which is what the shops really use. | La revisión aprueba un cambio en el código. Con un approval gate, una persona decide cuándo ese cambio pasa a producción, que es lo que los locales usan de verdad. |
| hint 3 | On the DevOps Pipelines that deploys (Tests, unless you added another one), turn on Production approval gates. | En el DevOps Pipelines que despliega (Pruebas, salvo que hayas agregado otro), activá Approval gates para producción. |

5. `free-plan` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['devops-repos'], condition: { prop: 'users', lte: 5 }, every: true }, { kind: 'setting', types: ['devops-pipelines'], condition: { all: [{ prop: 'hostedParallelJobs', lte: 1 }, { prop: 'selfHostedParallelJobs', lte: 1 }] }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | The code tools stay in the free plan | Las herramientas de código quedan dentro del plan gratis |
| feedback | The design needs DevOps Repos with five Basic users or fewer, and DevOps Pipelines with no more than one parallel job of each kind. Anything above that is paid. | El diseño necesita DevOps Repos con cinco usuarios Basic o menos, y DevOps Pipelines con un parallel job de cada tipo como máximo. Todo lo que pasa de ahí se paga. |
| hint 1 | Compare the settings of the code tools with what the free plan includes. | Compará la configuración de las herramientas de código con lo que incluye el plan gratis. |
| hint 2 | Azure DevOps includes five Basic users and one parallel job of each kind for free. One parallel job runs one set of tasks at a time. | Azure DevOps incluye gratis cinco usuarios Basic y un parallel job de cada tipo. Un parallel job corre un grupo de tareas por vez. |
| hint 3 | On the repository, set Basic users to 5. On DevOps Pipelines, keep Microsoft-hosted parallel jobs on 1 and Self-hosted parallel jobs on 0. | En el repositorio, poné Usuarios Basic en 5. En DevOps Pipelines, dejá Parallel jobs alojados por Microsoft en 1 y Parallel jobs self-hosted en 0. |

**Bonus**

- `alerts`: `{ kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'notifications', eq: true }, every: true }`
  - EN: Send a message when the daily job fails (Failure notifications).
  - ES: Mandá un aviso cuando falle el job diario (Avisos de fallas).

**Start:** 9 components. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Tests.

**Reference (S):** Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → `databricks-workspace`.

**Failed fixture:** fails `deploy`. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy.

---

### L24 · The cousin’s job

| Field | Value |
|---|---|
| NPC | Marta |
| Unlocked | `asset-bundles` |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** The cousin’s job · El job del primo

**Concept:** Bundles: jobs and pipelines are defined in code too · Bundles: los jobs y los pipelines también se definen en código

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | The daily job used to start at six. Now it starts at nine. I asked who changed it. Nobody. I asked again, slowly. Nobody. | El job diario arrancaba a las seis. Ahora arranca a las nueve. Pregunté quién lo cambió. Nadie. Volví a preguntar, despacio. Nadie. |
| intro 2 | The code is in the repository. The start time, the retries and everything else about the job are not. Someone sets them by clicking on a screen. | El código está en el repositorio. La hora de arranque, los reintentos y todo lo demás del job, no. Alguien lo configura haciendo clic en una pantalla. |
| intro 3 (rulo) | The job is in my cousin’s name. He said he would improve it. He doesn’t work here anymore. | El job está a nombre de mi primo. Dijo que lo iba a mejorar. Ya no trabaja acá. |
| intro 4 | So on the day we close his account, there will be no totals. I would like to fix that before that day. | O sea que el día que cerremos su cuenta, no va a haber totales. Me gustaría arreglarlo antes de ese día. |
| success 1 | Someone wanted to move the job to nine. They had to ask for it in writing. I said no. | Alguien quiso pasar el job a las nueve. Lo tuvo que pedir por escrito. Dije que no. |
| success 2 (nico) | It was me. I like to sleep. | Fui yo. Me gusta dormir. |
| failure | Now it starts at eleven. Nobody did it. Again. | Ahora arranca a las once. No fue nadie. Otra vez. |

**Goals**

1. `bundle` · flow · weight 2 · mandatory

```ts
{ kind: 'any', checks: [{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], notLinkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] } }] }] }, { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } } }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], notLinkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] } }] }] }] }
```

| | English | Español |
|---|---|---|
| label | The job and the pipeline are deployed from code | El job y el pipeline se despliegan desde el código |
| feedback | The settings of the job and the pipeline have to be in a bundle. DevOps Pipelines has to receive the code from the repository and deploy that bundle to the workspace that runs Daily pipeline. The arrows have to point in that direction. | La configuración del job y del pipeline tiene que estar en un bundle. DevOps Pipelines tiene que recibir el código del repositorio y desplegar ese bundle en el workspace que corre Pipeline diario. Las flechas tienen que apuntar en ese sentido. |
| hint 1 | Look in DevOps for something that packs jobs and pipelines together with their code. | Buscá en DevOps algo que empaquete los jobs y los pipelines junto con su código. |
| hint 2 | A bundle describes the job, its schedule and its pipeline in a file. That file is kept in the repository, so it is reviewed like any other change. | Un bundle describe en un archivo el job, su horario y su pipeline. Ese archivo se guarda en el repositorio, así que se revisa como cualquier otro cambio. |
| hint 3 | Add Automation Bundles and connect Test and deploy → Automation Bundles → Databricks Workspace. You can delete Test and deploy → Databricks Workspace. | Agregá Automation Bundles y conectá Probar y desplegar → Automation Bundles → Databricks Workspace. Podés borrar Probar y desplegar → Databricks Workspace. |

2. `checked-changes` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['devops-repos'], condition: { prop: 'branchPolicies', eq: true }, every: true }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['devops-pipelines'], where: { prop: 'automatedTests', eq: true }, linkedFrom: { types: ['devops-repos'] } }] }, { kind: 'each-linked', types: ['devops-repos'], to: ['devops-pipelines'] }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['databricks-workspace', 'asset-bundles', 'serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['devops-pipelines'], where: { prop: 'automatedTests', eq: false }, notLinkedFrom: { types: ['devops-pipelines'], where: { prop: 'automatedTests', eq: true }, linkedFrom: { types: ['devops-repos'] } } } }] } }] }
```

| | English | Español |
|---|---|---|
| label | Every change is reviewed and tested first | Cada cambio se revisa y se prueba antes |
| feedback | The repository has to require a review through branch policies, and DevOps Pipelines has to run automated tests on the code of that repository. If another DevOps Pipelines deploys, it has to run the tests too, or come after the one that runs them. | El repositorio tiene que exigir una revisión con branch policies, y DevOps Pipelines tiene que correr pruebas automáticas sobre el código de ese repositorio. Si despliega otro DevOps Pipelines, también tiene que correr las pruebas, o ir después del que las corre. |
| hint 1 | This level started with the review and the tests working. | Este nivel empezó con la revisión y las pruebas funcionando. |
| hint 2 | The review is a setting of the repository. The tests are a setting of DevOps Pipelines, which needs an arrow from the repository. | La revisión es una opción del repositorio. Las pruebas son una opción de DevOps Pipelines, que necesita una flecha desde el repositorio. |
| hint 3 | Connect Shop code → Test and deploy. Turn on Branch policies (PR review required) on Shop code and Automated tests in CI on Test and deploy. | Conectá Código del negocio → Probar y desplegar. Activá Branch policies (revisión de PR obligatoria) en Código del negocio y Pruebas automáticas en CI en Probar y desplegar. |

3. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }
```

| | English | Español |
|---|---|---|
| label | The daily totals are still built every day | Los totales diarios se siguen armando todos los días |
| feedback | The data has to go from Shop files through Daily pipeline to Daily totals, the Gold table, and every step needs a job that starts it. No step may add the same rows twice. | Los datos tienen que ir de Archivos del negocio a Totales diarios, la tabla Gold, pasando por Pipeline diario, y cada paso necesita un job que lo arranque. Ningún paso puede sumar dos veces las mismas filas. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | The code components do not replace the data path. They sit beside it. | Los componentes de código no reemplazan el camino de los datos. Van al lado. |
| hint 3 | Connect Shop files → Daily pipeline → Daily totals, and Daily job → Daily pipeline. | Conectá Archivos del negocio → Pipeline diario → Totales diarios, y Job diario → Pipeline diario. |

4. `no-person` · practice · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'any', checks: [{ kind: 'absent', types: ['lakeflow-jobs'] }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'runAsServicePrincipal', eq: true }, every: true }] }, { kind: 'setting', types: ['asset-bundles'], condition: { prop: 'runAsServicePrincipal', eq: true }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | The job does not depend on anyone’s account | El job no depende de la cuenta de ninguna persona |
| feedback | Both the job and the bundle have to use a service principal, an account that does not belong to a person. The bundle’s setting covers the pipeline too. A job that runs as a person can fail when that person’s account is closed. | Tanto el job como el bundle tienen que usar un service principal, una cuenta que no es de ninguna persona. La opción del bundle también vale para el pipeline. Un job que corre a nombre de una persona puede fallar cuando se cierra la cuenta de esa persona. |
| hint 1 | Look at whose name the daily job runs under. | Mirá a nombre de quién corre el job diario. |
| hint 2 | A service principal is an account for a program, not for a person. It does not go on holiday or leave. | Un service principal es una cuenta para un programa, no para una persona. No se toma vacaciones ni renuncia. |
| hint 3 | Turn on Run as service principal on Daily job, and Production run-as service principal on Automation Bundles. | Activá Ejecutar como service principal en Job diario, y Service principal para ejecutar en producción en Automation Bundles. |

5. `free-plan` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['devops-repos'], condition: { prop: 'users', lte: 5 }, every: true }, { kind: 'setting', types: ['devops-pipelines'], condition: { all: [{ prop: 'hostedParallelJobs', lte: 1 }, { prop: 'selfHostedParallelJobs', lte: 1 }] }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | The code tools stay in the free plan | Las herramientas de código quedan dentro del plan gratis |
| feedback | The design needs DevOps Repos with five Basic users or fewer, and DevOps Pipelines with no more than one parallel job of each kind. Anything above that is paid. | El diseño necesita DevOps Repos con cinco usuarios Basic o menos, y DevOps Pipelines con un parallel job de cada tipo como máximo. Todo lo que pasa de ahí se paga. |
| hint 1 | Compare the settings of the code tools with what the free plan includes. | Compará la configuración de las herramientas de código con lo que incluye el plan gratis. |
| hint 2 | Azure DevOps includes five Basic users and one parallel job of each kind for free. One parallel job runs one set of tasks at a time. | Azure DevOps incluye gratis cinco usuarios Basic y un parallel job de cada tipo. Un parallel job corre un grupo de tareas por vez. |
| hint 3 | On the repository, set Basic users to 5. On DevOps Pipelines, keep Microsoft-hosted parallel jobs on 1 and Self-hosted parallel jobs on 0. | En el repositorio, poné Usuarios Basic en 5. En DevOps Pipelines, dejá Parallel jobs alojados por Microsoft en 1 y Parallel jobs self-hosted en 0. |

**Bonus**

- `alerts`: `{ kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'notifications', eq: true }, every: true }`
  - EN: Send a message when the daily job fails (Failure notifications).
  - ES: Mandá un aviso cuando falle el job diario (Avisos de fallas).

**Start:** 9 components. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → `databricks-workspace`.

**Reference (S):** Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`.

**Failed fixture:** fails `bundle`. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Shop bundle → `databricks-workspace`.

---

### L25 · Tomi’s first day (boss)

| Field | Value |
|---|---|
| NPC | Nico |
| Unlocked | none |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** Tomi’s first day · El primer día de Tomi

**Concept:** Everything from Chapter 5, together · Todo el capítulo 5, junto

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | We’re opening in Córdoba, Ada! Third shop! And we moved all three shops to a new platform. I also hired a developer. His name is Tomi. He’s nineteen and he types very fast. I gave up my place in the code tools for him. Marta was very happy about that. | ¡Abrimos en Córdoba, Ada! ¡Tercer local! Y pasamos los tres locales a una plataforma nueva. También contraté a un programador. Se llama Tomi. Tiene diecinueve años y escribe rapidísimo. Le dejé mi lugar en las herramientas de código. Marta se puso muy contenta. |
| intro 2 (marta) | On his first day he saw a lot of rejected rows. He set the quality rules to “Warn”. Now nothing is rejected. Not even a lock for minus eight hundred pesos. | En su primer día vio muchas filas rechazadas. Puso las reglas de calidad en “Warn”. Ahora no se rechaza nada. Ni siquiera un candado a menos ochocientos pesos. |
| intro 3 (vale) | He’s super nice! But he changes things straight in production. Nobody reviews, nothing is tested, and I can’t see what he did. | ¡Es súper buena onda! Pero cambia todo directo en producción. Nadie revisa, no se prueba nada, y no puedo ver qué hizo. |
| intro 4 (rulo) | Córdoba’s till isn’t connected. And nothing should go in without a yes. | La caja de Córdoba no está conectada. Y que no entre nada sin que alguien diga que sí. |
| success 1 | Tomi proposed eleven changes this week, and nothing broke! He says he feels calmer. Me too! | ¡Tomi propuso once cambios esta semana y no se rompió nada! Dice que está más tranquilo. ¡Yo también! |
| success 2 (marta) | I rejected four. He thanked me. I didn’t know what to say. | Rechacé cuatro. Me dio las gracias. No supe qué decir. |
| success 3 (rulo) | I reviewed six. Ok, ok, ok, ok, no, ok. | Revisé seis. Ok, ok, ok, ok, no, ok. |
| failure | Tomi says he fixed it. He said it very fast. | Tomi dice que ya lo arregló. Lo dijo muy rápido. |

**Goals**

1. `all-shops` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'count', types: ['source-sftp'], min: 3 }, { kind: 'each-reaches', from: ['source-sftp'], to: 'lake-storage' }, { kind: 'each-reaches', from: ['source-sftp'], to: 'table-format' }, { kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }] }
```

| | English | Español |
|---|---|---|
| label | The daily totals include the three shops | Los totales diarios incluyen los tres locales |
| feedback | The files of the three tills have to reach storage. From there, Daily pipeline has to build Daily totals, the Gold table, and a job has to start it. No step may add the same rows twice. | Los archivos de las tres cajas tienen que llegar al almacenamiento. Desde ahí, Pipeline diario tiene que armar Totales diarios, la tabla Gold, y un job lo tiene que arrancar. Ningún paso puede sumar dos veces las mismas filas. |
| hint 1 | Look for a till that is not connected to anything. | Buscá una caja que no esté conectada con nada. |
| hint 2 | Each till leaves files, so they can go straight into storage. | Cada caja deja archivos, así que pueden ir directo al almacenamiento. |
| hint 3 | Connect Till export · Córdoba → Shop files. Keep Shop files → Daily pipeline → Daily totals, and Daily job → Daily pipeline. | Conectá Exportación de caja · Córdoba → Archivos del negocio. Dejá Archivos del negocio → Pipeline diario → Totales diarios, y Job diario → Pipeline diario. |

2. `rules-on` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }] }, { kind: 'no-path', from: { types: ['source-sftp', 'source-rest-api', 'adls'] }, to: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, except: { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } } }, { kind: 'no-path', from: { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }, to: { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, except: { types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } } }] }
```

| | English | Español |
|---|---|---|
| label | Bad rows go to the rejected table again | Las filas malas vuelven a ir a la tabla de rechazadas |
| feedback | The pipeline has to check all the data before it reaches the totals, and send the bad rows to Rejected rows, the table whose Layer is Quarantine. Rejected rows must not feed the totals unless its rows go through the rules again. | El pipeline tiene que revisar todos los datos antes de que lleguen a los totales, y mandar las filas malas a Filas rechazadas, la tabla que tiene Capa en Quarantine. Filas rechazadas no puede alimentar los totales, salvo que sus filas vuelvan a pasar por las reglas. |
| hint 1 | Remember levels 11 and 12. What does the pipeline do now when a row breaks a rule? | Acordate de los niveles 11 y 12. ¿Qué hace ahora el pipeline cuando una fila no cumple una regla? |
| hint 2 | A rule that only warns still lets the row into the totals. | Una regla que solo avisa igual deja pasar la fila a los totales. |
| hint 3 | On Daily pipeline, keep Data-quality expectations turned on and set “When a row breaks a rule” to Quarantine. Keep Daily pipeline → Rejected rows. | En Pipeline diario, dejá activado Expectations de calidad de datos y poné “Cuando una fila no cumple una regla” en Quarantine. Dejá Pipeline diario → Filas rechazadas. |

3. `checked-changes` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['devops-repos'], condition: { prop: 'branchPolicies', eq: true }, every: true }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['devops-pipelines'], where: { prop: 'automatedTests', eq: true }, linkedFrom: { types: ['devops-repos'] } }] }, { kind: 'each-linked', types: ['devops-repos'], to: ['devops-pipelines'] }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['databricks-workspace', 'asset-bundles', 'serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['devops-pipelines'], where: { prop: 'automatedTests', eq: false }, notLinkedFrom: { types: ['devops-pipelines'], where: { prop: 'automatedTests', eq: true }, linkedFrom: { types: ['devops-repos'] } } } }] } }] }
```

| | English | Español |
|---|---|---|
| label | Every change is reviewed and tested first | Cada cambio se revisa y se prueba antes |
| feedback | The repository has to require a review through branch policies, and DevOps Pipelines has to run automated tests on the code of that repository. If another DevOps Pipelines deploys, it has to run the tests too, or come after the one that runs them. | El repositorio tiene que exigir una revisión con branch policies, y DevOps Pipelines tiene que correr pruebas automáticas sobre el código de ese repositorio. Si despliega otro DevOps Pipelines, también tiene que correr las pruebas, o ir después del que las corre. |
| hint 1 | Remember levels 21 and 22: first a place for the code, then a review and tests. | Acordate de los niveles 21 y 22: primero un lugar para el código, después una revisión y pruebas. |
| hint 2 | The review is a setting of the repository. The tests are a setting of DevOps Pipelines, which needs an arrow from the repository. | La revisión es una opción del repositorio. Las pruebas son una opción de DevOps Pipelines, que necesita una flecha desde el repositorio. |
| hint 3 | Add DevOps Repos and DevOps Pipelines, and connect DevOps Repos → DevOps Pipelines. Keep Branch policies (PR review required) turned on in the first and Automated tests in CI in the second. | Agregá DevOps Repos y DevOps Pipelines, y conectá DevOps Repos → DevOps Pipelines. Dejá activado Branch policies (revisión de PR obligatoria) en el primero y Pruebas automáticas en CI en el segundo. |

4. `bundle` · flow · weight 2 · mandatory

```ts
{ kind: 'any', checks: [{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], notLinkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] } }] }] }, { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } } }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], notLinkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] } }] }] }] }
```

| | English | Español |
|---|---|---|
| label | Everything that runs is deployed from code | Todo lo que corre se despliega desde el código |
| feedback | The code has to go from the repository to DevOps Pipelines, from there to a bundle, and from the bundle to the workspace that runs Daily pipeline. The arrows have to point in that direction. | El código tiene que ir del repositorio a DevOps Pipelines, de ahí a un bundle, y del bundle al workspace que corre Pipeline diario. Las flechas tienen que apuntar en ese sentido. |
| hint 1 | Remember levels 23 and 24: nobody copies files, and nobody sets up jobs by clicking. | Acordate de los niveles 23 y 24: nadie copia archivos y nadie configura los jobs haciendo clic. |
| hint 2 | You need three components from DevOps, one after the other: the repository, the one that tests and deploys, and the bundle. | Necesitás tres componentes de DevOps, uno después del otro: el repositorio, el que prueba y despliega, y el bundle. |
| hint 3 | Add the three and connect DevOps Repos → DevOps Pipelines → Automation Bundles → Databricks Workspace. | Agregá los tres y conectá DevOps Repos → DevOps Pipelines → Automation Bundles → Databricks Workspace. |

5. `approval` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['devops-pipelines'], condition: { prop: 'approvalGates', eq: true } }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['databricks-workspace', 'asset-bundles', 'serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['devops-pipelines'], where: { prop: 'approvalGates', eq: false } } }] } }] }
```

| | English | Español |
|---|---|---|
| label | Nothing goes to production without an approval | Nada pasa a producción sin una aprobación |
| feedback | DevOps Pipelines has to be on the canvas. The one that deploys has to have its approval gates turned on, so that a person approves each new version before it goes in. | DevOps Pipelines tiene que estar en el lienzo. El que despliega tiene que tener activados los approval gates, para que una persona apruebe cada versión nueva antes de que entre. |
| hint 1 | Remember what Rulo asked for in level 23. | Acordate de lo que pidió Rulo en el nivel 23. |
| hint 2 | It is a setting of the component that deploys. | Es una opción del componente que despliega. |
| hint 3 | On the DevOps Pipelines that deploys, turn on Production approval gates. | En el DevOps Pipelines que despliega, activá Approval gates para producción. |

6. `no-person` · practice · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'any', checks: [{ kind: 'absent', types: ['lakeflow-jobs'] }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'runAsServicePrincipal', eq: true }, every: true }] }, { kind: 'setting', types: ['asset-bundles'], condition: { prop: 'runAsServicePrincipal', eq: true }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | The job does not depend on anyone’s account | El job no depende de la cuenta de ninguna persona |
| feedback | Both the job and the bundle have to use a service principal, an account that does not belong to a person. The bundle’s setting covers the pipeline too. A job that runs as a person can fail when that person’s account is closed. | Tanto el job como el bundle tienen que usar un service principal, una cuenta que no es de ninguna persona. La opción del bundle también vale para el pipeline. Un job que corre a nombre de una persona puede fallar cuando se cierra la cuenta de esa persona. |
| hint 1 | Look at whose name the daily job runs under. | Mirá a nombre de quién corre el job diario. |
| hint 2 | A service principal is an account for a program, not for a person. It does not go on holiday or leave. | Un service principal es una cuenta para un programa, no para una persona. No se toma vacaciones ni renuncia. |
| hint 3 | Turn on Run as service principal on Daily job, and Production run-as service principal on Automation Bundles. | Activá Ejecutar como service principal en Job diario, y Service principal para ejecutar en producción en Automation Bundles. |

7. `free-plan` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['devops-repos'], condition: { prop: 'users', lte: 5 }, every: true }, { kind: 'setting', types: ['devops-pipelines'], condition: { all: [{ prop: 'hostedParallelJobs', lte: 1 }, { prop: 'selfHostedParallelJobs', lte: 1 }] }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | The code tools stay in the free plan | Las herramientas de código quedan dentro del plan gratis |
| feedback | The design needs DevOps Repos with five Basic users or fewer, and DevOps Pipelines with no more than one parallel job of each kind. Anything above that is paid. | El diseño necesita DevOps Repos con cinco usuarios Basic o menos, y DevOps Pipelines con un parallel job de cada tipo como máximo. Todo lo que pasa de ahí se paga. |
| hint 1 | Compare the settings of the code tools with what the free plan includes. | Compará la configuración de las herramientas de código con lo que incluye el plan gratis. |
| hint 2 | Azure DevOps includes five Basic users and one parallel job of each kind for free. One parallel job runs one set of tasks at a time. | Azure DevOps incluye gratis cinco usuarios Basic y un parallel job de cada tipo. Un parallel job corre un grupo de tareas por vez. |
| hint 3 | On the repository, set Basic users to 5. On DevOps Pipelines, keep Microsoft-hosted parallel jobs on 1 and Self-hosted parallel jobs on 0. | En el repositorio, poné Usuarios Basic en 5. En DevOps Pipelines, dejá Parallel jobs alojados por Microsoft en 1 y Parallel jobs self-hosted en 0. |

**Bonus**

- `data-history`: `{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'timeTravelDays', gte: 30 }] } }`
  - EN: Git can undo a change in the code, but not in the data. Keep 30 days of history on Daily totals.
  - ES: Git puede deshacer un cambio en el código, pero no en los datos. Guardá 30 días de historial en Totales diarios.
- `alerts`: `{ kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'notifications', eq: true }, every: true }`
  - EN: Send a message when the daily job fails (Failure notifications).
  - ES: Mandá un aviso cuando falle el job diario (Avisos de fallas).

**Start:** 10 components. Till export · Palermo → Shop files; Till export · Belgrano → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows.

**Reference (S):** Till export · Palermo → Shop files; Till export · Belgrano → Shop files; Till export · Córdoba → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`.

**Failed fixture:** fails `approval`. Till export · Palermo → Shop files; Till export · Belgrano → Shop files; Till export · Córdoba → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`.

## Chapter 6: Senior

Concepts: secrets, environments, infrastructure as code and monitoring. Levels 26 to 29 introduce one idea each; level 30 combines them.

Shared settings for the chapter:
- Story-only setting: `secretStore` ("Where the credential is kept") on Serverless Compute and Classic Compute, shown from L26 when "Calls other systems with a stored credential" is Yes.
- New components: `key-vault` at L26, `terraform` at L28, `azure-monitor` at L29.
- The platform is the one from Chapter 5 plus a parts supplier: Data Factory brings its prices and Send orders sends it orders. Both sign in with the same password.
- L27 and L30 let the player choose the environments in the goals panel (`choosesEnvironments`). Production cannot be turned off. L26 has only prod; L28 and L29 have the three.
- L27, L29 and L30 have a budget, with every environment included.
- Terraform arrows are checked in the direction they are drawn. Key Vault and Azure Monitor arrows count in both directions, because the canvas accepts both.

---

### L26 · Line twelve

| Field | Value |
|---|---|
| NPC | Vale |
| Unlocked | `key-vault` |
| Story-only settings shown | `secretStore` |
| Accepted extras | none |

**Title:** Line twelve · La línea doce

**Concept:** Secrets: passwords are kept apart from the code · Secretos: las contraseñas se guardan separadas del código

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Super weird morning! The parts supplier sent us six hundred tandem pedals. And we have one tandem! | ¡Qué mañana súper rara! El proveedor de repuestos nos mandó seiscientos pedales de tándem. ¡Y tenemos un solo tándem! |
| intro 2 (marta) | The order came in with our password. The password is in the code, on line twelve. And Tomi put the code on the internet, so that his mother could see it. | El pedido entró con nuestra contraseña. La contraseña está en el código, en la línea doce. Y Tomi subió el código a internet, para que lo viera la mamá. |
| intro 3 | I deleted the line! But the repository keeps every version. That was super useful until today. | ¡Borré la línea! Pero el repositorio guarda todas las versiones. Hasta hoy eso era súper útil. |
| intro 4 (ada) | Data Factory brings the supplier’s prices, and Send orders asks them for parts. Both sign in with that password. We will ask for a new one, and that one will not go in the code. To make room, I left the shops’ tills out of the drawing. | Data Factory trae los precios del proveedor, y Enviar pedidos le pide repuestos. Los dos entran con esa contraseña. Vamos a pedir una nueva, y esa no va a ir en el código. Para hacer lugar, no dibujé las cajas registradoras de los locales. |
| success 1 | We have a new password! I don’t know what it is. Nobody does! It’s super relaxing. | ¡Tenemos contraseña nueva! No sé cuál es. ¡No la sabe nadie! Es súper relajante. |
| success 2 (rulo) | I have six hundred pedals. For one tandem. | Tengo seiscientos pedales. Para un tándem. |
| failure | Another order went out! Four hundred bells! It wasn’t me! | ¡Salió otro pedido! ¡Cuatrocientos timbres! ¡Yo no fui! |

**Goals**

1. `not-in-code` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'code' }] } }] } }, { kind: 'any', checks: [{ kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] } }] } }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] }, from: ['key-vault'], to: ['key-vault'] }] }] }
```

| | English | Español |
|---|---|---|
| label | The supplier’s password is not in the code | La contraseña del proveedor no está en el código |
| feedback | Send orders has to sign in to the supplier with a stored credential, and read it from a secret store, not from the code. If that store is Key Vault, the Key Vault has to be on the canvas and connected to Send orders. | Enviar pedidos tiene que entrar al sistema del proveedor con una credencial guardada, y leerla de un almacén de secretos, no del código. Si ese almacén es Key Vault, el Key Vault tiene que estar en el lienzo y conectado con Enviar pedidos. |
| hint 1 | Look at the settings of Send orders. | Mirá la configuración de Enviar pedidos. |
| hint 2 | A secret store keeps passwords apart from the code. The code asks for the password by its name each time it runs. In Databricks, a secret scope is a group of secrets that the code can read. | Un almacén de secretos guarda las contraseñas separadas del código. El código pide la contraseña por su nombre cada vez que corre. En Databricks, un secret scope es un grupo de secretos que el código puede leer. |
| hint 3 | Add Key Vault and connect Key Vault → Send orders. On Send orders, keep “Calls other systems with a stored credential” on “Yes: an API key, password or client secret”, and set “Where the credential is kept” to Key Vault-backed secret scope. | Agregá Key Vault y conectá Key Vault → Enviar pedidos. En Enviar pedidos, dejá “Llama a otros sistemas con una credencial guardada” en “Sí: una API key, una contraseña o un client secret”, y poné “Dónde se guarda la credencial” en Secret scope respaldado por Key Vault. |

2. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['source-rest-api'] }, { types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }] }
```

| | English | Español |
|---|---|---|
| label | The supplier’s prices still arrive, and the totals and the orders still run, every day | Los precios del proveedor siguen llegando, y los totales y los pedidos siguen corriendo, todos los días |
| feedback | The supplier’s prices have to get to Shop files. From there, the data has to go through Daily pipeline to Daily totals, the Gold table, and then to Send orders, which signs in to the supplier with a stored credential. Every step needs a job that starts it, and no step may add the same rows twice. | Los precios del proveedor tienen que llegar a Archivos del negocio. Desde ahí, los datos tienen que pasar por Pipeline diario, llegar a Totales diarios, la tabla Gold, y después a Enviar pedidos, que entra al sistema del proveedor con una credencial guardada. Cada paso necesita un job que lo arranque, y ningún paso puede sumar dos veces las mismas filas. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | The components of this chapter do not replace the data path. They sit beside it. | Los componentes de este capítulo no reemplazan el camino de los datos. Van al lado. |
| hint 3 | Connect Supplier API → Data Factory → Shop files → Daily pipeline → Daily totals → Send orders, and connect Daily job to Daily pipeline and to Send orders. On Send orders, keep “Calls other systems with a stored credential” on “Yes: an API key, password or client secret”. | Conectá API del proveedor → Data Factory → Archivos del negocio → Pipeline diario → Totales diarios → Enviar pedidos, y conectá Job diario con Pipeline diario y con Enviar pedidos. En Enviar pedidos, dejá “Llama a otros sistemas con una credencial guardada” en “Sí: una API key, una contraseña o un client secret”. |

3. `one-place` · practice · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'count', types: ['key-vault'], min: 1, max: 1 }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', in: ['code', 'databricks'] }] } }] } }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' }, from: ['key-vault'], to: ['key-vault'] }, { kind: 'any', checks: [{ kind: 'absent', types: ['adf'] }, { kind: 'each-linked', types: ['adf'], from: ['key-vault'], to: ['key-vault'] }] }] }
```

| | English | Español |
|---|---|---|
| label | The password is kept in one place | La contraseña se guarda en un solo lugar |
| feedback | Data Factory and Send orders sign in to the same supplier, so both have to read the password from the same Key Vault. With two copies, someone has to change both. | Data Factory y Enviar pedidos entran al sistema del mismo proveedor, así que los dos tienen que leer la contraseña del mismo Key Vault. Con dos copias, alguien tiene que cambiar las dos. |
| hint 1 | Two components sign in to the supplier. Look for the second one. | Dos componentes entran al sistema del proveedor. Buscá el segundo. |
| hint 2 | Data Factory has no built-in way to read a secret that is kept inside Databricks. Key Vault is an Azure service, so both can read it. | Data Factory no trae una forma de leer un secreto que está guardado dentro de Databricks. Key Vault es un servicio de Azure, así que lo pueden leer los dos. |
| hint 3 | Connect one Key Vault to Data Factory and to Send orders, and keep Send orders on Key Vault-backed secret scope. | Conectá un solo Key Vault con Data Factory y con Enviar pedidos, y dejá Enviar pedidos en Secret scope respaldado por Key Vault. |

**Bonus**

- `alerts`: `{ kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'notifications', eq: true }, every: true }`
  - EN: Send a message when the daily job fails (Failure notifications).
  - ES: Mandá un aviso cuando falle el job diario (Avisos de fallas).

**Start:** 13 components. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders.

**Reference (S):** Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders.

**Failed fixture:** fails `not-in-code`. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders.

---

### L27 · Eleven minutes

| Field | Value |
|---|---|
| NPC | Nico |
| Unlocked | none |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** Eleven minutes · Once minutos

**Concept:** Environments: a change is tried away from the real data · Entornos: un cambio se prueba lejos de los datos reales

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Marta called me yesterday at ten. She said we had never sold a bike. Never, in our whole life! | Ayer a las diez me llamó Marta. Me dijo que nunca habíamos vendido una bici. ¡Nunca, en toda la vida! |
| intro 2 (marta) | The totals said zero. Eleven minutes later they came back. By then I had already called the bank. | Los totales decían cero. A los once minutos volvieron. Para entonces yo ya había llamado al banco. |
| intro 3 (vale) | Tomi was trying a change! He did it super right, with a review and with tests. But the only totals we have are the real ones. | ¡Tomi estaba probando un cambio! Lo hizo súper bien, con revisión y con pruebas. Pero los únicos totales que tenemos son los reales. |
| intro 4 (marta) | I want a place where he can break things. And another one where I can look at a change before it is real. And the whole platform for US$300 a month, at most. | Quiero un lugar donde él pueda romper cosas. Y otro donde yo pueda mirar un cambio antes de que sea real. Y toda la plataforma por US$300 por mes, como mucho. |
| intro 5 (ada) | I’ll choose the environments in the goals panel. After that, a component such as Daily pipeline stands for one copy in each environment. | Los entornos los elijo en el panel de objetivos. Después de eso, un componente como Pipeline diario representa una copia en cada entorno. |
| success 1 | Tomi deleted everything again! In dev! Nobody noticed! | ¡Tomi borró todo otra vez! ¡En dev! ¡Nadie se dio cuenta! |
| success 2 (marta) | I looked at his next change in test. It was wrong. It stayed there. | Miré su siguiente cambio en test. Estaba mal. Se quedó ahí. |
| failure | Marta called me again. We have still never sold a bike. | Me volvió a llamar Marta. Seguimos sin haber vendido nunca una bici. |

**Goals**

1. `three-places` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'requirement', check: { type: 'environments', min: 3 } }, { kind: 'setting', types: ['unity-catalog'], condition: { prop: 'catalogStrategy', eq: 'per-environment' }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | There is a place to try things and a place to check them, each with its own data | Hay un lugar para probar cosas y otro para revisarlas, cada uno con sus propios datos |
| feedback | The design needs three environments: dev, to try things; test, to check a change; and prod, which the shops use. Unity Catalog has to keep a separate catalog for each one, so that a change in dev has its own tables to work on. | El diseño necesita tres entornos: dev, para probar cosas; test, para revisar un cambio; y prod, que es el que usan los locales. Unity Catalog tiene que tener un catálogo separado para cada uno, para que un cambio en dev trabaje con sus propias tablas. |
| hint 1 | Look at the environments in the goals panel, and at how Unity Catalog separates the data. | Mirá los entornos en el panel de objetivos, y cómo separa los datos Unity Catalog. |
| hint 2 | In dev, people try things. In test, they check a change before it is real. Prod is what the shops use. Each one needs its own tables. | En dev se prueban cosas. En test se revisa un cambio antes de que sea real. Prod es lo que usan los locales. Cada uno necesita sus propias tablas. |
| hint 3 | In the goals panel, turn on dev and test. On Unity Catalog, set Catalog strategy to “Catalog per environment (dev / test / prod)”. | En el panel de objetivos, activá dev y test. En Unity Catalog, poné Estrategia de catálogos en “Un catálogo por entorno (dev / test / prod)”. |

2. `same-code` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'any', checks: [{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], notLinkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] } }] }] }, { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } } }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], notLinkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] } }] }] }] }, { kind: 'setting', types: ['asset-bundles'], condition: { prop: 'targets', gte: 3 }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | The same code goes through the three environments | El mismo código pasa por los tres entornos |
| feedback | The bundle needs a target, a place to deploy to, for each of the three environments. The code has to go from the repository to DevOps Pipelines, from there to the bundle, and from the bundle to the workspace that runs Daily pipeline. | El bundle necesita un target, es decir, un destino donde desplegar, para cada uno de los tres entornos. El código tiene que ir del repositorio a DevOps Pipelines, de ahí al bundle, y del bundle al workspace que corre Pipeline diario. |
| hint 1 | Look at the settings of the bundle. | Mirá la configuración del bundle. |
| hint 2 | A target tells the bundle where to deploy. The bundle needs one for each environment. | Un target le dice al bundle dónde desplegar. El bundle necesita uno para cada entorno. |
| hint 3 | On Shop bundle, set Targets to 3. Keep Shop code → Test and deploy → Shop bundle → Databricks Workspace. | En Bundle del negocio, poné Targets en 3. Dejá Código del negocio → Probar y desplegar → Bundle del negocio → Databricks Workspace. |

3. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['source-rest-api'] }, { types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'code' }] } }] } }, { kind: 'any', checks: [{ kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] } }] } }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] }, from: ['key-vault'], to: ['key-vault'] }] }] }] }
```

| | English | Español |
|---|---|---|
| label | The supplier’s prices still arrive, and the totals and the orders still run, every day | Los precios del proveedor siguen llegando, y los totales y los pedidos siguen corriendo, todos los días |
| feedback | The supplier’s prices have to get to Shop files. From there, the data has to go through Daily pipeline to Daily totals, the Gold table, and then to Send orders, which signs in to the supplier with a stored credential. Every step needs a job that starts it, and no step may add the same rows twice. The password has to stay in a secret store that Send orders can read, as in level 26. | Los precios del proveedor tienen que llegar a Archivos del negocio. Desde ahí, los datos tienen que pasar por Pipeline diario, llegar a Totales diarios, la tabla Gold, y después a Enviar pedidos, que entra al sistema del proveedor con una credencial guardada. Cada paso necesita un job que lo arranque, y ningún paso puede sumar dos veces las mismas filas. La contraseña tiene que seguir en un almacén de secretos que Enviar pedidos pueda leer, como en el nivel 26. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | The components of this chapter do not replace the data path. They sit beside it. | Los componentes de este capítulo no reemplazan el camino de los datos. Van al lado. |
| hint 3 | Connect Supplier API → Data Factory → Shop files → Daily pipeline → Daily totals → Send orders, and connect Daily job to Daily pipeline and to Send orders. On Send orders, keep “Calls other systems with a stored credential” on “Yes: an API key, password or client secret”. Set “Where the credential is kept” to Key Vault-backed secret scope, and keep Key Vault → Send orders. | Conectá API del proveedor → Data Factory → Archivos del negocio → Pipeline diario → Totales diarios → Enviar pedidos, y conectá Job diario con Pipeline diario y con Enviar pedidos. En Enviar pedidos, dejá “Llama a otros sistemas con una credencial guardada” en “Sí: una API key, una contraseña o un client secret”. Poné “Dónde se guarda la credencial” en Secret scope respaldado por Key Vault, y dejá Key Vault → Enviar pedidos. |

4. `own-workspaces` · practice · weight 1 · optional

```ts
{ kind: 'setting', types: ['databricks-workspace'], condition: { prop: 'workspaceStrategy', eq: 'per-environment' }, every: true }
```

| | English | Español |
|---|---|---|
| label | Each environment has its own workspace | Cada entorno tiene su propio workspace |
| feedback | Every environment has to have its own Databricks Workspace. In a shared one, the jobs and the permissions of dev sit next to those of prod. With separate workspaces, the catalog of prod can be limited to the workspace of prod. | Cada entorno tiene que tener su propio Databricks Workspace. En uno compartido, los jobs y los permisos de dev están al lado de los de prod. Con workspaces separados, el catálogo de prod se puede limitar al workspace de prod. |
| hint 1 | Look at the settings of Databricks Workspace. | Mirá la configuración de Databricks Workspace. |
| hint 2 | One component on the canvas can stand for several workspaces. A setting says how many there are. | Un componente del lienzo puede representar varios workspaces. Una opción dice cuántos hay. |
| hint 3 | On Databricks Workspace, set Environment isolation to One workspace per environment. | En Databricks Workspace, poné Separación de entornos en Un workspace por entorno. |

5. `budget` · cost · weight 1 · optional

```ts
{ kind: 'requirement', check: { type: 'budget' } }
```

| | English | Español |
|---|---|---|
| label | The platform costs US$300 a month or less | La plataforma cuesta US$300 por mes o menos |
| feedback | The estimated cost has to be US$300 a month or less, with every environment included. | El costo estimado tiene que ser de US$300 por mes o menos, con todos los entornos incluidos. |
| hint 1 | The goals panel shows the estimated cost. It changes while you edit. | El panel de objetivos muestra el costo estimado. Cambia mientras editás. |
| hint 2 | Each environment adds a smaller copy of the components that cost money. The one that costs the most is Daily pipeline, and its work fits in one hour a day. | Cada entorno suma una copia más chica de los componentes que cuestan plata. El que más cuesta es Pipeline diario, y su trabajo entra en una hora por día. |
| hint 3 | On Daily pipeline, set Running hours per day to 1. On Send orders, set it to 0.25. | En Pipeline diario, poné Horas de ejecución por día en 1. En Enviar pedidos, ponelo en 0,25. |

**Bonus**

- `alerts`: `{ kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'notifications', eq: true }, every: true }`
  - EN: Send a message when the daily job fails (Failure notifications).
  - ES: Mandá un aviso cuando falle el job diario (Avisos de fallas).

**Start:** 14 components. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders.

**Reference (S):** Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders.

**Failed fixture:** fails `three-places`. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders.

---

### L28 · Sand in the keyboard

| Field | Value |
|---|---|
| NPC | Rulo |
| Unlocked | `terraform` |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** Sand in the keyboard · Arena en el teclado

**Concept:** Infrastructure as code: every environment is built the same way · Infraestructura como código: todos los entornos se arman igual

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Test works. Prod doesn’t. Same code. | Test anda. Prod no. El mismo código. |
| intro 2 (vale) | Someone changed a setting in test by hand, and nobody remembers which one! So Tomi started to write it all down in Terraform. That way the three come out super identical. | Alguien cambió algo en test a mano, ¡y nadie se acuerda de qué! Así que Tomi empezó a escribir todo en Terraform. Así los tres salen súper iguales. |
| intro 3 | Good idea. He runs it from his laptop. | Buena idea. Lo corre desde su notebook. |
| intro 4 | The laptop is at the beach. Tomi too. | La notebook está en la playa. Tomi también. |
| success 1 | Tomi came back. The laptop didn’t. Nothing happened. | Volvió Tomi. La notebook no. No pasó nada. |
| success 2 (nico) | And I created a fourth environment by accident! And deleted it! It took six minutes! | ¡Y yo creé un cuarto entorno sin querer! ¡Y lo borré! ¡Tardé seis minutos! |
| failure | I called Tomi. I heard waves. | Llamé a Tomi. Se escuchaban olas. |

**Goals**

1. `not-a-laptop` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['terraform'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } }] }, { kind: 'flow', steps: [{ types: ['terraform'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['terraform'], notLinkedFrom: { types: ['devops-pipelines'] } }] } }] }, { kind: 'setting', types: ['terraform'], condition: { prop: 'remoteState', eq: true }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | Terraform does not depend on anyone’s laptop | Terraform no depende de la notebook de nadie |
| feedback | DevOps Pipelines has to run Terraform with the code from the repository. Terraform also has to keep its state, the list of what it created, in Azure Storage and not on a laptop. | DevOps Pipelines tiene que correr Terraform con el código del repositorio. Además, Terraform tiene que guardar su estado, la lista de lo que creó, en Azure Storage y no en una notebook. |
| hint 1 | Look at where Tomi’s Terraform runs, and at its settings. | Mirá dónde corre el Terraform de Tomi, y su configuración. |
| hint 2 | Terraform compares its code with its state to know what to change. Without the state, it does not know what already exists. | Terraform compara su código con su estado para saber qué cambiar. Sin el estado, no sabe qué existe. |
| hint 3 | Connect Test and deploy → Terraform. On Terraform, turn on Remote state in Azure Storage (locked). | Conectá Probar y desplegar → Terraform. En Terraform, activá Estado remoto en Azure Storage (con bloqueo). |

2. `rebuilt` · flow · weight 1 · mandatory

```ts
{ kind: 'each-linked', types: ['databricks-workspace', 'adls', 'key-vault', 'adf'], from: ['terraform'] }
```

| | English | Español |
|---|---|---|
| label | Everything in Azure is created from code | Todo lo que hay en Azure se crea desde el código |
| feedback | Terraform has to create every Azure service on the canvas: the workspace, the storage, Data Factory and Key Vault. Each one needs an arrow that comes from Terraform. | Terraform tiene que crear todos los servicios de Azure que hay en el lienzo: el workspace, el almacenamiento, Data Factory y Key Vault. Cada uno necesita una flecha que venga de Terraform. |
| hint 1 | Look for the Azure services that no code creates. | Buscá los servicios de Azure que ningún código crea. |
| hint 2 | The bundle deploys what is inside Databricks: jobs and pipelines. Terraform creates the Azure services around it. It can also take over the ones that already exist, which is called an import. | El bundle despliega lo que está adentro de Databricks: jobs y pipelines. Terraform crea los servicios de Azure que están alrededor. También puede hacerse cargo de los que ya existen, y a eso se le dice importar. |
| hint 3 | Connect Terraform → Databricks Workspace, Terraform → Shop files, Terraform → Data Factory and Terraform → Key Vault. | Conectá Terraform → Databricks Workspace, Terraform → Archivos del negocio, Terraform → Data Factory y Terraform → Key Vault. |

3. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['source-rest-api'] }, { types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'code' }] } }] } }, { kind: 'any', checks: [{ kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] } }] } }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] }, from: ['key-vault'], to: ['key-vault'] }] }] }] }
```

| | English | Español |
|---|---|---|
| label | The supplier’s prices still arrive, and the totals and the orders still run, every day | Los precios del proveedor siguen llegando, y los totales y los pedidos siguen corriendo, todos los días |
| feedback | The supplier’s prices have to get to Shop files. From there, the data has to go through Daily pipeline to Daily totals, the Gold table, and then to Send orders, which signs in to the supplier with a stored credential. Every step needs a job that starts it, and no step may add the same rows twice. The password has to stay in a secret store that Send orders can read, as in level 26. | Los precios del proveedor tienen que llegar a Archivos del negocio. Desde ahí, los datos tienen que pasar por Pipeline diario, llegar a Totales diarios, la tabla Gold, y después a Enviar pedidos, que entra al sistema del proveedor con una credencial guardada. Cada paso necesita un job que lo arranque, y ningún paso puede sumar dos veces las mismas filas. La contraseña tiene que seguir en un almacén de secretos que Enviar pedidos pueda leer, como en el nivel 26. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | The components of this chapter do not replace the data path. They sit beside it. | Los componentes de este capítulo no reemplazan el camino de los datos. Van al lado. |
| hint 3 | Connect Supplier API → Data Factory → Shop files → Daily pipeline → Daily totals → Send orders, and connect Daily job to Daily pipeline and to Send orders. On Send orders, keep “Calls other systems with a stored credential” on “Yes: an API key, password or client secret”. Set “Where the credential is kept” to Key Vault-backed secret scope, and keep Key Vault → Send orders. | Conectá API del proveedor → Data Factory → Archivos del negocio → Pipeline diario → Totales diarios → Enviar pedidos, y conectá Job diario con Pipeline diario y con Enviar pedidos. En Enviar pedidos, dejá “Llama a otros sistemas con una credencial guardada” en “Sí: una API key, una contraseña o un client secret”. Poné “Dónde se guarda la credencial” en Secret scope respaldado por Key Vault, y dejá Key Vault → Enviar pedidos. |

4. `plan-read` · practice · weight 1 · optional

```ts
{ kind: 'setting', types: ['terraform'], condition: { prop: 'planApproval', eq: true }, every: true }
```

| | English | Español |
|---|---|---|
| label | Someone reads what Terraform will change before it does it | Alguien lee qué va a cambiar Terraform antes de que lo haga |
| feedback | A person has to review Terraform’s plan, the list of what it will create, change and delete, before it is applied. A small change in the code can delete a storage account. | Una persona tiene que revisar el plan de Terraform, la lista de lo que va a crear, cambiar y borrar, antes de que se aplique. Un cambio chico en el código puede borrar una cuenta de almacenamiento. |
| hint 1 | Look at the settings of Terraform. | Mirá la configuración de Terraform. |
| hint 2 | Before it changes anything, Terraform can write a plan: what it will create, change and delete. | Antes de cambiar algo, Terraform puede escribir un plan: qué va a crear, qué va a cambiar y qué va a borrar. |
| hint 3 | On Terraform, turn on Plan reviewed before apply. | En Terraform, activá Plan revisado antes de aplicar. |

**Bonus**

- `alerts`: `{ kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'notifications', eq: true }, every: true }`
  - EN: Send a message when the daily job fails (Failure notifications).
  - ES: Mandá un aviso cuando falle el job diario (Avisos de fallas).

**Start:** 15 components. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders; `terraform` → `databricks-workspace`.

**Reference (S):** Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders; Test and deploy → `terraform`; `terraform` → `databricks-workspace`; `terraform` → Shop files; `terraform` → `key-vault`; `terraform` → `adf`.

**Failed fixture:** fails `not-a-laptop`. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders; Test and deploy → `terraform`; `terraform` → `databricks-workspace`; `terraform` → Shop files; `terraform` → `key-vault`; `terraform` → `adf`.

---

### L29 · Three identical days

| Field | Value |
|---|---|
| NPC | Marta |
| Unlocked | `azure-monitor` |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** Three identical days · Tres días iguales

**Concept:** Monitoring: the system says when it fails · Monitoreo: el sistema avisa cuando falla

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | On Monday we sold 21,400,000 pesos. On Tuesday, 21,400,000 pesos. On Wednesday, 21,400,000 pesos. | El lunes vendimos 21.400.000 pesos. El martes, 21.400.000 pesos. El miércoles, 21.400.000 pesos. |
| intro 2 | The daily job stopped on Sunday, and so did Data Factory. The totals did not move for three days, and nobody noticed until I got suspicious. | El job diario dejó de correr el domingo, y Data Factory también. Los totales no se movieron en tres días, y nadie se dio cuenta hasta que yo sospeché. |
| intro 3 (rulo) | My cousin used to look at it every morning. That was his whole job. | Mi primo lo miraba todas las mañanas. Ese era todo su trabajo. |
| intro 4 | I want someone to get a message when the daily job or Data Factory fails. And I have seen what they charge for each gigabyte of logs. No more than US$400 a month for everything. | Quiero que a alguien le llegue un aviso cuando falle el job diario o Data Factory. Y ya vi lo que cobran por cada gigabyte de logs. No más de US$400 por mes por todo. |
| success 1 | The job failed on Thursday at ten past six. By half past six there was a message. At nine I had my totals. | El job falló el jueves a las seis y diez. A las seis y media ya había un aviso. A las nueve yo tenía mis totales. |
| success 2 (nico) | The message came to me! At half past six in the morning! Can it go to someone else? | ¡El aviso me llegó a mí! ¡A las seis y media de la mañana! ¿Le puede llegar a otro? |
| failure | Thursday: 21,400,000 pesos. | Jueves: 21.400.000 pesos. |

**Goals**

1. `watched` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'each-linked', types: ['adf'], from: ['azure-monitor'], to: ['azure-monitor'] }, { kind: 'any', checks: [{ kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'notifications', eq: true }, every: true }, { kind: 'all', checks: [{ kind: 'each-linked', types: ['databricks-workspace'], from: ['azure-monitor'], to: ['azure-monitor'] }, { kind: 'setting', types: ['azure-monitor'], condition: { prop: 'diagnosticSettings', eq: true }, every: true }] }] }, { kind: 'setting', types: ['azure-monitor'], condition: { all: [{ prop: 'alertRules', gte: 1 }, { prop: 'alertRoute', neq: 'none' }] }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | A failure in Databricks or in Data Factory sends a message to a person | Una falla en Databricks o en Data Factory le manda un aviso a una persona |
| feedback | Data Factory has to be connected to Azure Monitor, which needs at least one alert rule and an action group, the list of people who get the alert. For Databricks there are two ways: connect the workspace to Azure Monitor too, with diagnostic settings turned on to send its logs, or turn on Failure notifications on the job. | Data Factory tiene que estar conectado con Azure Monitor, que necesita al menos una regla de alerta y un action group, la lista de personas que reciben la alerta. Para Databricks hay dos formas: conectar también el workspace con Azure Monitor, con los diagnostic settings activados para que mande sus logs, o activar Avisos de fallas en el job. |
| hint 1 | Look in Governance for something that collects logs from the other services. | Buscá en Gobierno algo que junte los logs de los otros servicios. |
| hint 2 | An alert has three parts: the logs or metrics that arrive, a rule that reads them, and someone who gets the message. If one is missing, nobody finds out. The job can send its own messages, but not those of Data Factory. | Una alerta tiene tres partes: los logs o las métricas que llegan, una regla que los lee y alguien que recibe el aviso. Si falta una, no se entera nadie. El job puede mandar sus propios avisos, pero no los de Data Factory. |
| hint 3 | Add Azure Monitor. Connect Databricks Workspace → Azure Monitor and Data Factory → Azure Monitor. Keep Diagnostic settings on all resources turned on, Alert rules at 1 or more, and Alert notification route on Action group to an owning team. | Agregá Azure Monitor. Conectá Databricks Workspace → Azure Monitor y Data Factory → Azure Monitor. Dejá activado Diagnostic settings en todos los recursos, Reglas de alerta en 1 o más, y Destino de los avisos de alerta en Action group de un equipo responsable. |

2. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['source-rest-api'] }, { types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'code' }] } }] } }, { kind: 'any', checks: [{ kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] } }] } }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] }, from: ['key-vault'], to: ['key-vault'] }] }] }] }
```

| | English | Español |
|---|---|---|
| label | The supplier’s prices still arrive, and the totals and the orders still run, every day | Los precios del proveedor siguen llegando, y los totales y los pedidos siguen corriendo, todos los días |
| feedback | The supplier’s prices have to get to Shop files. From there, the data has to go through Daily pipeline to Daily totals, the Gold table, and then to Send orders, which signs in to the supplier with a stored credential. Every step needs a job that starts it, and no step may add the same rows twice. The password has to stay in a secret store that Send orders can read, as in level 26. | Los precios del proveedor tienen que llegar a Archivos del negocio. Desde ahí, los datos tienen que pasar por Pipeline diario, llegar a Totales diarios, la tabla Gold, y después a Enviar pedidos, que entra al sistema del proveedor con una credencial guardada. Cada paso necesita un job que lo arranque, y ningún paso puede sumar dos veces las mismas filas. La contraseña tiene que seguir en un almacén de secretos que Enviar pedidos pueda leer, como en el nivel 26. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | The components of this chapter do not replace the data path. They sit beside it. | Los componentes de este capítulo no reemplazan el camino de los datos. Van al lado. |
| hint 3 | Connect Supplier API → Data Factory → Shop files → Daily pipeline → Daily totals → Send orders, and connect Daily job to Daily pipeline and to Send orders. On Send orders, keep “Calls other systems with a stored credential” on “Yes: an API key, password or client secret”. Set “Where the credential is kept” to Key Vault-backed secret scope, and keep Key Vault → Send orders. | Conectá API del proveedor → Data Factory → Archivos del negocio → Pipeline diario → Totales diarios → Enviar pedidos, y conectá Job diario con Pipeline diario y con Enviar pedidos. En Enviar pedidos, dejá “Llama a otros sistemas con una credencial guardada” en “Sí: una API key, una contraseña o un client secret”. Poné “Dónde se guarda la credencial” en Secret scope respaldado por Key Vault, y dejá Key Vault → Enviar pedidos. |

3. `fresh` · practice · weight 1 · optional

```ts
{ kind: 'setting', types: ['unity-catalog'], condition: { prop: 'dataQualityMonitoring', eq: true }, every: true }
```

| | English | Español |
|---|---|---|
| label | The system notices when a table stops getting new data | El sistema se da cuenta cuando una tabla deja de recibir datos nuevos |
| feedback | Unity Catalog has to monitor the tables. A job can finish without errors and still add nothing new. | Unity Catalog tiene que monitorear las tablas. Un job puede terminar sin errores y no agregar nada nuevo. |
| hint 1 | Look at the component that holds the catalog of the tables. | Mirá el componente que tiene el catálogo de las tablas. |
| hint 2 | Logs say whether a job failed. Data quality monitoring learns how often a table is updated, and detects when an update is late. | Los logs dicen si un job falló. Monitoreo de calidad de datos aprende cada cuánto se actualiza una tabla, y detecta cuando una actualización se atrasa. |
| hint 3 | On Unity Catalog, turn on Data quality monitoring. | En Unity Catalog, activá Monitoreo de calidad de datos. |

4. `budget` · cost · weight 1 · optional

```ts
{ kind: 'requirement', check: { type: 'budget' } }
```

| | English | Español |
|---|---|---|
| label | The platform costs US$400 a month or less | La plataforma cuesta US$400 por mes o menos |
| feedback | The estimated cost has to be US$400 a month or less, with every environment included. | El costo estimado tiene que ser de US$400 por mes o menos, con todos los entornos incluidos. |
| hint 1 | The goals panel shows the estimated cost. It changes while you edit. | El panel de objetivos muestra el costo estimado. Cambia mientras editás. |
| hint 2 | Azure Monitor charges for each gigabyte of logs, and for keeping them longer than a month. | Azure Monitor cobra por cada gigabyte de logs, y por guardarlos más de un mes. |
| hint 3 | On Azure Monitor, set Log ingestion per day to 0.5 and Retention to 31. On Daily pipeline, keep Running hours per day on 1. | En Azure Monitor, poné Ingesta de logs por día en 0,5 y Retención en 31. En Pipeline diario, dejá Horas de ejecución por día en 1. |

**Bonus**

- `vault-logs`: `{ kind: 'each-linked', types: ['key-vault'], from: ['azure-monitor'], to: ['azure-monitor'] }`
  - EN: Keep a record of who reads the password (Key Vault → Azure Monitor).
  - ES: Guardá un registro de quién lee la contraseña (Key Vault → Azure Monitor).
- `alerts`: `{ kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'notifications', eq: true }, every: true }`
  - EN: Send a message when the daily job fails (Failure notifications).
  - ES: Mandá un aviso cuando falle el job diario (Avisos de fallas).

**Start:** 15 components. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders; Test and deploy → `terraform`; `terraform` → `databricks-workspace`; `terraform` → Shop files; `terraform` → `key-vault`; `terraform` → `adf`.

**Reference (S):** Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders; Test and deploy → `terraform`; `terraform` → `databricks-workspace`; `terraform` → Shop files; `terraform` → `key-vault`; `terraform` → `adf`; `databricks-workspace` → `azure-monitor`; `adf` → `azure-monitor`.

**Failed fixture:** fails `watched`. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders; Test and deploy → `terraform`; `terraform` → `databricks-workspace`; `terraform` → Shop files; `terraform` → `key-vault`; `terraform` → `adf`; `databricks-workspace` → `azure-monitor`; `adf` → `azure-monitor`.

---

### L30 · The man with the folder (boss)

| Field | Value |
|---|---|
| NPC | Nico |
| Unlocked | none |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** The man with the folder · El señor de la carpeta

**Concept:** Everything from Chapter 6, together · Todo el capítulo 6, junto

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | We bought a bike shop in Rosario, Ada! It comes with four mechanics, a dog and its own data platform! | ¡Compramos una bicicletería en Rosario, Ada! ¡Viene con cuatro mecánicos, un perro y su propia plataforma de datos! |
| intro 2 (vale) | I looked at the platform. The supplier’s password is in the code! There’s only prod! Everything in Azure was made by hand, and nobody is watching it. The dog is super nice, though. | Miré la plataforma. ¡La contraseña del proveedor está en el código! ¡Hay un solo entorno, prod! Todo lo de Azure está hecho a mano, y no lo vigila nadie. El perro es súper bueno, eso sí. |
| intro 3 (rulo) | A cousin made it. Not mine. | La hizo un primo. Mío no. |
| intro 4 (marta) | On Monday a Mr. Victor Ledger is coming to look at our systems. He sent one question: “What happens if someone deletes all this on a Sunday?” I like him. The limit is US$400 a month. | El lunes viene un tal Victor Ledger a mirar nuestros sistemas. Mandó una sola pregunta: “¿Qué pasa si alguien borra todo esto un domingo?”. Me cae bien. El límite es US$400 por mes. |
| success 1 | Victor opened his folder, asked eleven questions and closed it. He didn’t write anything down! Is that good? | Victor abrió la carpeta, hizo once preguntas y la cerró. ¡No anotó nada! ¿Eso es bueno? |
| success 2 (marta) | It is very good. The platform comes back from the code. He also asked where the copy of the data is. I told him that Ada would explain it. | Es muy bueno. La plataforma se vuelve a armar desde el código. También preguntó dónde está la copia de los datos. Le dije que se lo iba a explicar Ada. |
| success 3 | He left a card for you, Ada. It says “Principal Architect”. He wants to talk to you! | Te dejó una tarjeta, Ada. Dice “Principal Architect”. ¡Quiere hablar con vos! |
| failure (rulo) | The dog is fine. The platform isn’t. | El perro está bien. La plataforma no. |

**Goals**

1. `not-in-code` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'code' }] } }] } }, { kind: 'any', checks: [{ kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] } }] } }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] }, from: ['key-vault'], to: ['key-vault'] }] }] }
```

| | English | Español |
|---|---|---|
| label | The supplier’s password is not in the code | La contraseña del proveedor no está en el código |
| feedback | Send orders has to sign in to the supplier with a stored credential, and read it from a secret store, not from the code. If that store is Key Vault, the Key Vault has to be on the canvas and connected to Send orders. | Enviar pedidos tiene que entrar al sistema del proveedor con una credencial guardada, y leerla de un almacén de secretos, no del código. Si ese almacén es Key Vault, el Key Vault tiene que estar en el lienzo y conectado con Enviar pedidos. |
| hint 1 | Remember level 26. Look at where Send orders keeps the password. | Acordate del nivel 26. Mirá dónde guarda la contraseña Enviar pedidos. |
| hint 2 | A secret store keeps passwords apart from the code. The code asks for the password by its name each time it runs. In Databricks, a secret scope is a group of secrets that the code can read. | Un almacén de secretos guarda las contraseñas separadas del código. El código pide la contraseña por su nombre cada vez que corre. En Databricks, un secret scope es un grupo de secretos que el código puede leer. |
| hint 3 | Add Key Vault and connect Key Vault → Send orders. On Send orders, keep “Calls other systems with a stored credential” on “Yes: an API key, password or client secret”, and set “Where the credential is kept” to Key Vault-backed secret scope. | Agregá Key Vault y conectá Key Vault → Enviar pedidos. En Enviar pedidos, dejá “Llama a otros sistemas con una credencial guardada” en “Sí: una API key, una contraseña o un client secret”, y poné “Dónde se guarda la credencial” en Secret scope respaldado por Key Vault. |

2. `three-places` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'requirement', check: { type: 'environments', min: 3 } }, { kind: 'setting', types: ['unity-catalog'], condition: { prop: 'catalogStrategy', eq: 'per-environment' }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | There is a place to try things and a place to check them, each with its own data | Hay un lugar para probar cosas y otro para revisarlas, cada uno con sus propios datos |
| feedback | The design needs three environments: dev, to try things; test, to check a change; and prod, which the shops use. Unity Catalog has to keep a separate catalog for each one, so that a change in dev has its own tables to work on. | El diseño necesita tres entornos: dev, para probar cosas; test, para revisar un cambio; y prod, que es el que usan los locales. Unity Catalog tiene que tener un catálogo separado para cada uno, para que un cambio en dev trabaje con sus propias tablas. |
| hint 1 | Look at the environments in the goals panel, and at how Unity Catalog separates the data. | Mirá los entornos en el panel de objetivos, y cómo separa los datos Unity Catalog. |
| hint 2 | In dev, people try things. In test, they check a change before it is real. Prod is what the shops use. Each one needs its own tables. | En dev se prueban cosas. En test se revisa un cambio antes de que sea real. Prod es lo que usan los locales. Cada uno necesita sus propias tablas. |
| hint 3 | In the goals panel, turn on dev and test. On Unity Catalog, set Catalog strategy to “Catalog per environment (dev / test / prod)”. | En el panel de objetivos, activá dev y test. En Unity Catalog, poné Estrategia de catálogos en “Un catálogo por entorno (dev / test / prod)”. |

3. `same-code` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'any', checks: [{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], notLinkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] } }] }] }, { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines', 'lakeflow-jobs'], linkedFrom: { types: ['databricks-workspace'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } } }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], linkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['lakeflow-jobs', 'lakeflow-pipelines'], notLinkedFrom: { types: ['asset-bundles'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } } }] } }] }] }] }, { kind: 'setting', types: ['asset-bundles'], condition: { prop: 'targets', gte: 3 }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | The same code goes through the three environments | El mismo código pasa por los tres entornos |
| feedback | The bundle needs a target, a place to deploy to, for each of the three environments. The code has to go from the repository to DevOps Pipelines, from there to the bundle, and from the bundle to the workspace that runs Daily pipeline. | El bundle necesita un target, es decir, un destino donde desplegar, para cada uno de los tres entornos. El código tiene que ir del repositorio a DevOps Pipelines, de ahí al bundle, y del bundle al workspace que corre Pipeline diario. |
| hint 1 | Look at the settings of the bundle. | Mirá la configuración del bundle. |
| hint 2 | A target tells the bundle where to deploy. The bundle needs one for each environment. | Un target le dice al bundle dónde desplegar. El bundle necesita uno para cada entorno. |
| hint 3 | On Shop bundle, set Targets to 3. Keep Shop code → Test and deploy → Shop bundle → Databricks Workspace. | En Bundle del negocio, poné Targets en 3. Dejá Código del negocio → Probar y desplegar → Bundle del negocio → Databricks Workspace. |

4. `not-a-laptop` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['terraform'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } }] }, { kind: 'flow', steps: [{ types: ['terraform'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-pipelines'], linkedFrom: { types: ['devops-repos'] } } } }] }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['terraform'], notLinkedFrom: { types: ['devops-pipelines'] } }] } }] }, { kind: 'setting', types: ['terraform'], condition: { prop: 'remoteState', eq: true }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | Terraform does not depend on anyone’s laptop | Terraform no depende de la notebook de nadie |
| feedback | DevOps Pipelines has to run Terraform with the code from the repository. Terraform also has to keep its state, the list of what it created, in Azure Storage and not on a laptop. | DevOps Pipelines tiene que correr Terraform con el código del repositorio. Además, Terraform tiene que guardar su estado, la lista de lo que creó, en Azure Storage y no en una notebook. |
| hint 1 | Remember level 28: DevOps Pipelines runs Terraform, with the code from the repository. | Acordate del nivel 28: DevOps Pipelines corre Terraform, con el código del repositorio. |
| hint 2 | Terraform compares its code with its state to know what to change. Without the state, it does not know what already exists. | Terraform compara su código con su estado para saber qué cambiar. Sin el estado, no sabe qué existe. |
| hint 3 | Add Terraform and connect Test and deploy → Terraform. On Terraform, keep Remote state in Azure Storage (locked) turned on. | Agregá Terraform y conectá Probar y desplegar → Terraform. En Terraform, dejá activado Estado remoto en Azure Storage (con bloqueo). |

5. `rebuilt` · flow · weight 1 · mandatory

```ts
{ kind: 'each-linked', types: ['databricks-workspace', 'adls', 'key-vault', 'adf', 'azure-monitor'], from: ['terraform'] }
```

| | English | Español |
|---|---|---|
| label | Everything in Azure is created from code | Todo lo que hay en Azure se crea desde el código |
| feedback | Terraform has to create every Azure service on the canvas: the workspace, the storage, Data Factory, Key Vault and Azure Monitor. Each one needs an arrow that comes from Terraform. | Terraform tiene que crear todos los servicios de Azure que hay en el lienzo: el workspace, el almacenamiento, Data Factory, Key Vault y Azure Monitor. Cada uno necesita una flecha que venga de Terraform. |
| hint 1 | Look for the Azure services that no code creates. | Buscá los servicios de Azure que ningún código crea. |
| hint 2 | The bundle deploys what is inside Databricks: jobs and pipelines. Terraform creates the Azure services around it. It can also take over the ones that already exist, which is called an import. | El bundle despliega lo que está adentro de Databricks: jobs y pipelines. Terraform crea los servicios de Azure que están alrededor. También puede hacerse cargo de los que ya existen, y a eso se le dice importar. |
| hint 3 | Connect Terraform → Databricks Workspace, Terraform → Shop files and Terraform → Data Factory. Once you add them, connect Terraform → Key Vault and Terraform → Azure Monitor too. | Conectá Terraform → Databricks Workspace, Terraform → Archivos del negocio y Terraform → Data Factory. Cuando los agregues, conectá también Terraform → Key Vault y Terraform → Azure Monitor. |

6. `watched` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'each-linked', types: ['adf'], from: ['azure-monitor'], to: ['azure-monitor'] }, { kind: 'any', checks: [{ kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'notifications', eq: true }, every: true }, { kind: 'all', checks: [{ kind: 'each-linked', types: ['databricks-workspace'], from: ['azure-monitor'], to: ['azure-monitor'] }, { kind: 'setting', types: ['azure-monitor'], condition: { prop: 'diagnosticSettings', eq: true }, every: true }] }] }, { kind: 'setting', types: ['azure-monitor'], condition: { all: [{ prop: 'alertRules', gte: 1 }, { prop: 'alertRoute', neq: 'none' }] }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | A failure in Databricks or in Data Factory sends a message to a person | Una falla en Databricks o en Data Factory le manda un aviso a una persona |
| feedback | Data Factory has to be connected to Azure Monitor, which needs at least one alert rule and an action group, the list of people who get the alert. For Databricks there are two ways: connect the workspace to Azure Monitor too, with diagnostic settings turned on to send its logs, or turn on Failure notifications on the job. | Data Factory tiene que estar conectado con Azure Monitor, que necesita al menos una regla de alerta y un action group, la lista de personas que reciben la alerta. Para Databricks hay dos formas: conectar también el workspace con Azure Monitor, con los diagnostic settings activados para que mande sus logs, o activar Avisos de fallas en el job. |
| hint 1 | Look in Governance for something that collects logs from the other services. | Buscá en Gobierno algo que junte los logs de los otros servicios. |
| hint 2 | An alert has three parts: the logs or metrics that arrive, a rule that reads them, and someone who gets the message. If one is missing, nobody finds out. The job can send its own messages, but not those of Data Factory. | Una alerta tiene tres partes: los logs o las métricas que llegan, una regla que los lee y alguien que recibe el aviso. Si falta una, no se entera nadie. El job puede mandar sus propios avisos, pero no los de Data Factory. |
| hint 3 | Add Azure Monitor. Connect Databricks Workspace → Azure Monitor and Data Factory → Azure Monitor. Keep Diagnostic settings on all resources turned on, Alert rules at 1 or more, and Alert notification route on Action group to an owning team. | Agregá Azure Monitor. Conectá Databricks Workspace → Azure Monitor y Data Factory → Azure Monitor. Dejá activado Diagnostic settings en todos los recursos, Reglas de alerta en 1 o más, y Destino de los avisos de alerta en Action group de un equipo responsable. |

7. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['source-rest-api'] }, { types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }] }
```

| | English | Español |
|---|---|---|
| label | The supplier’s prices still arrive, and the totals and the orders still run, every day | Los precios del proveedor siguen llegando, y los totales y los pedidos siguen corriendo, todos los días |
| feedback | The supplier’s prices have to get to Shop files. From there, the data has to go through Daily pipeline to Daily totals, the Gold table, and then to Send orders, which signs in to the supplier with a stored credential. Every step needs a job that starts it, and no step may add the same rows twice. | Los precios del proveedor tienen que llegar a Archivos del negocio. Desde ahí, los datos tienen que pasar por Pipeline diario, llegar a Totales diarios, la tabla Gold, y después a Enviar pedidos, que entra al sistema del proveedor con una credencial guardada. Cada paso necesita un job que lo arranque, y ningún paso puede sumar dos veces las mismas filas. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | The components of this chapter do not replace the data path. They sit beside it. | Los componentes de este capítulo no reemplazan el camino de los datos. Van al lado. |
| hint 3 | Connect Supplier API → Data Factory → Shop files → Daily pipeline → Daily totals → Send orders, and connect Daily job to Daily pipeline and to Send orders. On Send orders, keep “Calls other systems with a stored credential” on “Yes: an API key, password or client secret”. | Conectá API del proveedor → Data Factory → Archivos del negocio → Pipeline diario → Totales diarios → Enviar pedidos, y conectá Job diario con Pipeline diario y con Enviar pedidos. En Enviar pedidos, dejá “Llama a otros sistemas con una credencial guardada” en “Sí: una API key, una contraseña o un client secret”. |

8. `one-place` · practice · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'count', types: ['key-vault'], min: 1, max: 1 }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', in: ['code', 'databricks'] }] } }] } }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' }, from: ['key-vault'], to: ['key-vault'] }, { kind: 'any', checks: [{ kind: 'absent', types: ['adf'] }, { kind: 'each-linked', types: ['adf'], from: ['key-vault'], to: ['key-vault'] }] }] }
```

| | English | Español |
|---|---|---|
| label | The password is kept in one place | La contraseña se guarda en un solo lugar |
| feedback | Data Factory and Send orders sign in to the same supplier, so both have to read the password from the same Key Vault. With two copies, someone has to change both. | Data Factory y Enviar pedidos entran al sistema del mismo proveedor, así que los dos tienen que leer la contraseña del mismo Key Vault. Con dos copias, alguien tiene que cambiar las dos. |
| hint 1 | Two components sign in to the supplier. Look for the second one. | Dos componentes entran al sistema del proveedor. Buscá el segundo. |
| hint 2 | Data Factory has no built-in way to read a secret that is kept inside Databricks. Key Vault is an Azure service, so both can read it. | Data Factory no trae una forma de leer un secreto que está guardado dentro de Databricks. Key Vault es un servicio de Azure, así que lo pueden leer los dos. |
| hint 3 | Connect one Key Vault to Data Factory and to Send orders, and keep Send orders on Key Vault-backed secret scope. | Conectá un solo Key Vault con Data Factory y con Enviar pedidos, y dejá Enviar pedidos en Secret scope respaldado por Key Vault. |

9. `fresh` · practice · weight 1 · optional

```ts
{ kind: 'setting', types: ['unity-catalog'], condition: { prop: 'dataQualityMonitoring', eq: true }, every: true }
```

| | English | Español |
|---|---|---|
| label | The system notices when a table stops getting new data | El sistema se da cuenta cuando una tabla deja de recibir datos nuevos |
| feedback | Unity Catalog has to monitor the tables. A job can finish without errors and still add nothing new. | Unity Catalog tiene que monitorear las tablas. Un job puede terminar sin errores y no agregar nada nuevo. |
| hint 1 | Look at the component that holds the catalog of the tables. | Mirá el componente que tiene el catálogo de las tablas. |
| hint 2 | Logs say whether a job failed. Data quality monitoring learns how often a table is updated, and detects when an update is late. | Los logs dicen si un job falló. Monitoreo de calidad de datos aprende cada cuánto se actualiza una tabla, y detecta cuando una actualización se atrasa. |
| hint 3 | On Unity Catalog, turn on Data quality monitoring. | En Unity Catalog, activá Monitoreo de calidad de datos. |

10. `budget` · cost · weight 1 · optional

```ts
{ kind: 'requirement', check: { type: 'budget' } }
```

| | English | Español |
|---|---|---|
| label | The platform costs US$400 a month or less | La plataforma cuesta US$400 por mes o menos |
| feedback | The estimated cost has to be US$400 a month or less, with every environment included. | El costo estimado tiene que ser de US$400 por mes o menos, con todos los entornos incluidos. |
| hint 1 | The goals panel shows the estimated cost. It changes while you edit. | El panel de objetivos muestra el costo estimado. Cambia mientras editás. |
| hint 2 | Azure Monitor charges for each gigabyte of logs, and for keeping them longer than a month. | Azure Monitor cobra por cada gigabyte de logs, y por guardarlos más de un mes. |
| hint 3 | On Azure Monitor, set Log ingestion per day to 0.5 and Retention to 31. On Daily pipeline, keep Running hours per day on 1. | En Azure Monitor, poné Ingesta de logs por día en 0,5 y Retención en 31. En Pipeline diario, dejá Horas de ejecución por día en 1. |

**Bonus**

- `vault-logs`: `{ kind: 'each-linked', types: ['key-vault'], from: ['azure-monitor'], to: ['azure-monitor'] }`
  - EN: Keep a record of who reads the password (Key Vault → Azure Monitor).
  - ES: Guardá un registro de quién lee la contraseña (Key Vault → Azure Monitor).
- `alerts`: `{ kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'notifications', eq: true }, every: true }`
  - EN: Send a message when the daily job fails (Failure notifications).
  - ES: Mandá un aviso cuando falle el job diario (Avisos de fallas).

**Start:** 13 components. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders.

**Reference (S):** Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders; Test and deploy → `terraform`; `terraform` → `databricks-workspace`; `terraform` → Shop files; `terraform` → `key-vault`; `terraform` → `adf`; `databricks-workspace` → `azure-monitor`; `adf` → `azure-monitor`; `terraform` → `azure-monitor`.

**Failed fixture:** fails `not-in-code`. Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Rejected rows; Daily job → Daily pipeline; `databricks-workspace` → Daily pipeline; `unity-catalog` → Daily totals; `unity-catalog` → Rejected rows; Shop code → Test and deploy; Test and deploy → Shop bundle; Shop bundle → `databricks-workspace`; Supplier API → `adf`; `adf` → Shop files; Daily totals → Send orders; Daily job → Send orders; `databricks-workspace` → Send orders; `key-vault` → `adf`; `key-vault` → Send orders; Test and deploy → `terraform`; `terraform` → `databricks-workspace`; `terraform` → Shop files; `terraform` → `key-vault`; `terraform` → `adf`; `databricks-workspace` → `azure-monitor`; `adf` → `azure-monitor`; `terraform` → `azure-monitor`.

## Chapter 7: Architect

Concepts: cost attribution, access to customer data, recovery and private networking. Levels 31 to 34 introduce one idea each; level 35 combines them and ends Story Mode.

Shared settings for the chapter:
- Story-only settings: `costAttribution` ("Cost attributed with") on Serverless Compute, Classic Compute, Lakeflow Declarative Pipelines and SQL Warehouse, shown from L31; `storagePublicAccess` ("Public network access") on ADLS Gen2, shown from L34.
- New components: `entra-id` at L32, `private-link` and `databricks-ncc` at L34.
- The platform is the one from Chapter 6 with a Customers table and a shop screen. The code and monitoring side is not drawn; Ada says so in L31.
- Every level has the three environments. L31, L34 and L35 have a budget, with every environment included.
- Finishing L35 gives the Principal Architect rank, and the level map shows a closing line with a link to Free Mode.

---

### L31 · A man called Compute

| Field | Value |
|---|---|
| NPC | Victor |
| Unlocked | none |
| Story-only settings shown | `costAttribution` |
| Accepted extras | none |

**Title:** A man called Compute · Un tal Compute

**Concept:** Cost attribution: every cost has an owner · Atribución de costos: cada gasto tiene dueño

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Good morning, Ada. On the first day I ask eleven questions. After that, one a day. Today’s question: who spent this? | Buen día, Ada. El primer día hago once preguntas. Después, una por día. La de hoy: ¿quién gastó esto? |
| intro 2 (marta) | The bill says “Compute”. I don’t know anyone called Compute. | La factura dice “Compute”. No conozco a ningún Compute. |
| intro 3 (nico) | Maybe he works in Rosario! I haven’t met everyone yet! | ¡Capaz que trabaja en Rosario! ¡Todavía no los conozco a todos! |
| intro 4 | There is also a cluster that reads every file, every day, and writes nothing. I would like to know what it is for. | También hay un cluster que lee todos los archivos, todos los días, y no escribe nada. Me gustaría saber para qué está. |
| intro 5 (ada) | To make room, I left the code and the monitoring out of the drawing. They are still there. The shop screen is used Monday to Friday. The limit is US$750 a month. | Para hacer lugar, no dibujé el código ni el monitoreo. Siguen estando. La pantalla del local se usa de lunes a viernes. El límite es US$750 por mes. |
| success 1 (rulo) | The cluster was my cousin’s. | El cluster era de mi primo. |
| success 2 (marta) | I have sent him the bill. By registered post. | Le mandé la factura. Por carta documento. |
| success 3 | Good. Until tomorrow. | Bien. Hasta mañana. |
| failure (marta) | The new bill is here. Mr. Compute has been busy. | Llegó la factura nueva. El señor Compute anduvo ocupado. |

**Goals**

1. `whose-cost` · flow · weight 2 · mandatory

```ts
{ kind: 'not', check: { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'dbsql-warehouse', 'lakeflow-pipelines'], where: { prop: 'costAttribution', eq: 'none' } }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'serverless', eq: true }, { prop: 'costAttribution', eq: 'tags' }] } }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'serverless', eq: false }, { prop: 'costAttribution', eq: 'usage-policy' }] } }] }] } }
```

| | English | Español |
|---|---|---|
| label | The bill says who each compute cost belongs to | La factura dice de quién es cada gasto de cómputo |
| feedback | Everything that runs code or queries has to carry a tag, a label with the name of its team. Daily pipeline and Send orders are serverless: they get their tags from a serverless usage policy, a rule that adds them. SQL Warehouse, and any compute that is not serverless, takes custom tags. | Todo lo que corre código o consultas tiene que llevar una etiqueta con el nombre de su equipo. Pipeline diario y Enviar pedidos son serverless: reciben sus etiquetas de una serverless usage policy, una regla que se las agrega. SQL Warehouse, y cualquier cómputo que no sea serverless, usa custom tags. |
| hint 1 | Look for every component that runs code or queries, and look at its settings. | Buscá todos los componentes que corren código o consultas, y mirá su configuración. |
| hint 2 | A tag is a label that appears on the bill next to a cost, such as “team: online shop”. It shows who spends. It does not limit how much. | Una etiqueta aparece en la factura al lado de un gasto, por ejemplo “equipo: tienda online”. Muestra quién gasta. No limita cuánto. |
| hint 3 | Set “Cost attributed with” to Serverless usage policy on Daily pipeline and Send orders, and to Custom tags on SQL Warehouse. Do the same on Cluster (2), or delete it. | Poné “Costo atribuido con” en Serverless usage policy en Pipeline diario y Enviar pedidos, y en Custom tags en SQL Warehouse. Hacé lo mismo en Cluster (2), o borralo. |

2. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['source-rest-api'] }, { types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'code' }] } }] } }, { kind: 'any', checks: [{ kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] } }] } }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] }, from: ['key-vault'], to: ['key-vault'] }] }] }, { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }] }, { kind: 'flow', steps: [{ types: ['databricks-workspace'] }] }, { kind: 'flow', steps: [{ types: ['unity-catalog'] }] }] }] }
```

| | English | Español |
|---|---|---|
| label | The totals, the supplier orders and the shop screen still work as before | Los totales, los pedidos al proveedor y la pantalla del local siguen funcionando como antes |
| feedback | Everything that worked at the start of the level has to keep working: the supplier’s prices, Daily totals, Customers, Rejected rows, Send orders with its password in Key Vault, and Shop screen through SQL Warehouse. Databricks Workspace and Unity Catalog have to stay on the canvas. Every step needs a job that starts it, and no step may add the same rows twice. | Todo lo que funcionaba al principio del nivel tiene que seguir funcionando: los precios del proveedor, Totales diarios, Clientes, Filas rechazadas, Enviar pedidos con su contraseña en Key Vault, y Pantalla del local a través de SQL Warehouse. Databricks Workspace y Unity Catalog tienen que quedar en el lienzo. Cada paso necesita un job que lo arranque, y ningún paso puede sumar dos veces las mismas filas. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | Compare the connections and the settings with the ones the level started with. Restart level brings them back. | Compará las conexiones y las opciones con las del principio del nivel. Reiniciar nivel las recupera. |
| hint 3 | Connect Supplier API → Data Factory → Shop files → Daily pipeline → Daily totals → Send orders. Connect Daily pipeline → Customers and Rejected rows, Daily totals and Customers → SQL Warehouse → Shop screen, Daily job to Daily pipeline and Send orders, and Key Vault to Send orders. On Daily pipeline, keep “When a row breaks a rule” on Quarantine. Keep Databricks Workspace, and Unity Catalog connected to the three tables. | Conectá API del proveedor → Data Factory → Archivos del negocio → Pipeline diario → Totales diarios → Enviar pedidos. Conectá Pipeline diario → Clientes y Filas rechazadas, Totales diarios y Clientes → SQL Warehouse → Pantalla del local, Job diario con Pipeline diario y con Enviar pedidos, y Key Vault con Enviar pedidos. En Pipeline diario, dejá “Cuando una fila no cumple una regla” en Quarantine. Dejá Databricks Workspace, y Unity Catalog conectado con las tres tablas. |

3. `budget` · cost · weight 1 · optional

```ts
{ kind: 'requirement', check: { type: 'budget' } }
```

| | English | Español |
|---|---|---|
| label | The platform costs US$750 a month or less | La plataforma cuesta US$750 por mes o menos |
| feedback | The estimated cost has to be US$750 a month or less, with every environment included. | El costo estimado tiene que ser de US$750 por mes o menos, con todos los entornos incluidos. |
| hint 1 | The goals panel shows the estimated cost. It changes while you edit. | El panel de objetivos muestra el costo estimado. Cambia mientras editás. |
| hint 2 | A component that reads data and writes nothing costs money and changes nothing. | Un componente que lee datos y no escribe nada cuesta plata y no cambia nada. |
| hint 3 | Delete Cluster (2). | Borrá Cluster (2). |

**Bonus**


**Start:** 15 components. Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders; Shop files → Cluster (2); `databricks-workspace` → Cluster (2); Daily job → Cluster (2).

**Reference (S):** Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders.

**Failed fixture:** fails `whose-cost`. Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders.

---

### L32 · Happy birthday

| Field | Value |
|---|---|
| NPC | Vale |
| Unlocked | `entra-id` |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** Happy birthday · Feliz cumpleaños

**Concept:** Access: each person sees only what their work needs · Acceso: cada persona ve solo lo que necesita para su trabajo

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | A customer called me, super confused. Rulo had phoned her to wish her a happy birthday. She doesn’t know Rulo! | Me llamó una clienta, súper confundida. Rulo la había llamado para desearle feliz cumpleaños. ¡Ella no conoce a Rulo! |
| intro 2 (rulo) | It was on the shop screen. The date and the phone number. We talked for twenty minutes. | Estaba en la pantalla del local. La fecha y el teléfono. Hablamos veinte minutos. |
| intro 3 (victor) | Today’s question: who else can see that screen? | La pregunta de hoy: ¿quién más puede ver esa pantalla? |
| intro 4 (nico) | Everyone! It’s next to the coffee machine! | ¡Todos! ¡Está al lado de la máquina de café! |
| success 1 (rulo) | Now I see little stars where the phone number was. | Ahora veo estrellitas donde estaba el teléfono. |
| success 2 (victor) | Good. Until tomorrow. | Bien. Hasta mañana. |
| success 3 (rulo) | She called me back. | Después me llamó ella. |
| failure (rulo) | Tomorrow is Victor’s birthday. I have his number. | Mañana cumple años Victor. Tengo su número. |

**Goals**

1. `masked` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['unity-catalog'], condition: { any: [{ prop: 'columnMasks', eq: true }, { prop: 'abacPolicies', eq: true }] }, every: true }, { kind: 'each-linked', types: ['delta-lake'], from: ['unity-catalog'], to: ['unity-catalog'] }] }
```

| | English | Español |
|---|---|---|
| label | Phone numbers and birthdays are hidden from people who do not need them | Los teléfonos y los cumpleaños están ocultos para quien no los necesita |
| feedback | Unity Catalog has to hide those columns with column masks, which change what a person sees in a column. ABAC policies, which apply masks by tag, also work. Unity Catalog has to be connected to every table. | Unity Catalog tiene que ocultar esas columnas con column masks, que cambian lo que una persona ve en una columna. También sirven las ABAC policies, que aplican máscaras según una etiqueta. Unity Catalog tiene que estar conectado con todas las tablas. |
| hint 1 | Look at the component that holds the permissions of the tables. | Mirá el componente que tiene los permisos de las tablas. |
| hint 2 | A column mask changes what a person sees in a column. The data in the table stays the same. | Una column mask cambia lo que una persona ve en una columna. Los datos de la tabla no cambian. |
| hint 3 | On Unity Catalog, turn on Column masks. Keep its arrows to Daily totals, Customers and Rejected rows. | En Unity Catalog, activá Máscaras de columnas. Dejá sus flechas hacia Totales diarios, Clientes y Filas rechazadas. |

2. `own-eyes` · flow · weight 1 · mandatory

```ts
{ kind: 'setting', types: ['aibi-dashboards'], condition: { prop: 'sharing', eq: 'viewer' }, every: true }
```

| | English | Español |
|---|---|---|
| label | The shop screen applies the permissions of the person who looks at it | La pantalla del local aplica los permisos de quien la mira |
| feedback | Shop screen has to query the data with each viewer’s own permissions. With the publisher’s permissions, everyone sees what the person who published the screen can see, even the columns that should be hidden from them. | Pantalla del local tiene que consultar los datos con los permisos de cada persona que mira. Con los permisos de quien la publicó, todos ven lo mismo que puede ver esa persona, incluso las columnas que deberían estar ocultas para ellos. |
| hint 1 | A mask depends on who asks for the data. Look at who asks when someone opens the screen. | Una máscara depende de quién pide los datos. Mirá quién los pide cuando alguien abre la pantalla. |
| hint 2 | A dashboard can ask for the data as the person who published it, or as the person who is looking. On a shared screen, the permissions are those of the account that is signed in. | Un dashboard puede pedir los datos como la persona que lo publicó, o como la persona que lo está mirando. En una pantalla compartida, valen los permisos de la cuenta que inició sesión. |
| hint 3 | On Shop screen, set “Viewers query data with” to Each viewer’s own permissions. | En Pantalla del local, poné “Quienes lo ven consultan los datos con” en Los permisos propios de cada persona. |

3. `side-door` · flow · weight 1 · mandatory

```ts
{ kind: 'setting', types: ['adls'], condition: { prop: 'directAccess', eq: 'uc-only' }, every: true }
```

| | English | Español |
|---|---|---|
| label | Nobody can read the files without going through Unity Catalog | Nadie puede leer los archivos sin pasar por Unity Catalog |
| feedback | Only Unity Catalog and Data Factory may have direct access to the storage. Data Factory needs it to write the supplier’s files. A person who has it can open the files and see the customers’ data without any mask. | Solo Unity Catalog y Data Factory pueden tener acceso directo al almacenamiento. Data Factory lo necesita para escribir los archivos del proveedor. Una persona que lo tenga puede abrir los archivos y ver los datos de los clientes sin ninguna máscara. |
| hint 1 | The tables are made of files. Look at who can open those files. | Las tablas están hechas de archivos. Mirá quién puede abrir esos archivos. |
| hint 2 | Unity Catalog’s rules work for whoever asks Databricks. They do not work for whoever opens the storage directly. | Las reglas de Unity Catalog valen para quien le pide los datos a Databricks. No valen para quien abre el almacenamiento directamente. |
| hint 3 | On Shop files, set Direct data access to the storage account to Only the Unity Catalog access connector. | En Archivos del negocio, poné Acceso directo a los datos de la cuenta de almacenamiento en Solo el access connector de Unity Catalog. |

4. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['source-rest-api'] }, { types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'code' }] } }] } }, { kind: 'any', checks: [{ kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] } }] } }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] }, from: ['key-vault'], to: ['key-vault'] }] }] }, { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }] }, { kind: 'flow', steps: [{ types: ['databricks-workspace'] }] }, { kind: 'flow', steps: [{ types: ['unity-catalog'] }] }] }, { kind: 'not', check: { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'dbsql-warehouse', 'lakeflow-pipelines'], where: { prop: 'costAttribution', eq: 'none' } }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'serverless', eq: true }, { prop: 'costAttribution', eq: 'tags' }] } }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'serverless', eq: false }, { prop: 'costAttribution', eq: 'usage-policy' }] } }] }] } }] }
```

| | English | Español |
|---|---|---|
| label | The totals, the supplier orders and the shop screen still work as before | Los totales, los pedidos al proveedor y la pantalla del local siguen funcionando como antes |
| feedback | Everything that worked at the start of the level has to keep working: the supplier’s prices, Daily totals, Customers, Rejected rows, Send orders with its password in Key Vault, and Shop screen through SQL Warehouse. Databricks Workspace and Unity Catalog have to stay on the canvas. Every step needs a job that starts it, and no step may add the same rows twice. Everything that runs code or queries has to keep its tag (level 31). | Todo lo que funcionaba al principio del nivel tiene que seguir funcionando: los precios del proveedor, Totales diarios, Clientes, Filas rechazadas, Enviar pedidos con su contraseña en Key Vault, y Pantalla del local a través de SQL Warehouse. Databricks Workspace y Unity Catalog tienen que quedar en el lienzo. Cada paso necesita un job que lo arranque, y ningún paso puede sumar dos veces las mismas filas. Todo lo que corre código o consultas tiene que conservar su etiqueta (nivel 31). |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | Compare the connections and the settings with the ones the level started with. Restart level brings them back. | Compará las conexiones y las opciones con las del principio del nivel. Reiniciar nivel las recupera. |
| hint 3 | Connect Supplier API → Data Factory → Shop files → Daily pipeline → Daily totals → Send orders. Connect Daily pipeline → Customers and Rejected rows, Daily totals and Customers → SQL Warehouse → Shop screen, Daily job to Daily pipeline and Send orders, and Key Vault to Send orders. On Daily pipeline, keep “When a row breaks a rule” on Quarantine. Keep Databricks Workspace, and Unity Catalog connected to the three tables. Keep “Cost attributed with” as in level 31. | Conectá API del proveedor → Data Factory → Archivos del negocio → Pipeline diario → Totales diarios → Enviar pedidos. Conectá Pipeline diario → Clientes y Filas rechazadas, Totales diarios y Clientes → SQL Warehouse → Pantalla del local, Job diario con Pipeline diario y con Enviar pedidos, y Key Vault con Enviar pedidos. En Pipeline diario, dejá “Cuando una fila no cumple una regla” en Quarantine. Dejá Databricks Workspace, y Unity Catalog conectado con las tres tablas. Dejá “Costo atribuido con” como en el nivel 31. |

5. `groups` · practice · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['unity-catalog'], condition: { prop: 'groupBasedGrants', eq: true }, every: true }, { kind: 'setting', types: ['entra-id'], condition: { prop: 'scimProvisioning', eq: true }, every: true }, { kind: 'each-linked', types: ['entra-id'], from: ['databricks-workspace', 'unity-catalog'], to: ['databricks-workspace', 'unity-catalog'] }] }
```

| | English | Español |
|---|---|---|
| label | Permissions go to groups, not to people | Los permisos se dan a grupos, no a personas |
| feedback | Unity Catalog has to give permissions only to groups. Microsoft Entra ID, the service that knows who works here, has to be connected to Databricks Workspace or to Unity Catalog and send it those groups. | Unity Catalog tiene que dar permisos solo a grupos. Microsoft Entra ID, el servicio que sabe quién trabaja acá, tiene que estar conectado con Databricks Workspace o con Unity Catalog y mandarle esos grupos. |
| hint 1 | Think about what happens to the permissions when someone leaves the shop. | Pensá qué pasa con los permisos cuando alguien deja de trabajar en el local. |
| hint 2 | With groups, a person who changes jobs changes group, and nobody has to edit the permissions of each table. Entra ID keeps the list of people and groups. | Con grupos, una persona que cambia de puesto cambia de grupo, y nadie tiene que cambiar los permisos de cada tabla. Entra ID guarda la lista de personas y grupos. |
| hint 3 | On Unity Catalog, turn on Grants to groups only. Add Entra ID, connect Entra ID → Databricks Workspace, and keep Automatic group provisioning into Databricks turned on. | En Unity Catalog, activá Permisos solo a grupos. Agregá Entra ID, conectá Entra ID → Databricks Workspace, y dejá activado Provisión automática de grupos en Databricks. |

**Bonus**

- `rows-by-shop`: `{ kind: 'setting', types: ['unity-catalog'], condition: { any: [{ prop: 'rowFilters', eq: true }, { prop: 'abacPolicies', eq: true }] } }`
  - EN: Each shop sees only its own customers (Row filters).
  - ES: Cada local ve solo sus propios clientes (Filtros de filas).

**Start:** 14 components. Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders.

**Reference (S):** Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders; `entra-id` → `databricks-workspace`.

**Failed fixture:** fails `own-eyes`. Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders; `entra-id` → `databricks-workspace`.

---

### L33 · The Sunday question

| Field | Value |
|---|---|
| NPC | Victor |
| Unlocked | none |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** The Sunday question · La pregunta del domingo

**Concept:** Recovery: after a mistake or an outage, the data comes back · Recuperación: después de un error o de una caída, los datos vuelven

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | Today’s question is an old one. Someone deletes everything on a Sunday. What happens on Monday? | La pregunta de hoy es vieja. Alguien borra todo un domingo. ¿Qué pasa el lunes? |
| intro 2 (nico) | The platform comes back from the code! We did that already! | ¡La plataforma se vuelve a armar desde el código! ¡Eso ya lo hicimos! |
| intro 3 | The platform, yes. And three years of sales? | La plataforma, sí. ¿Y los tres años de ventas? |
| intro 4 (nico) | … | … |
| intro 5 (marta) | I can do one day by hand, not two. That goes for a mistake, and also if the whole region goes down. But I am not paying for two platforms that run at the same time. | Puedo hacer un día a mano, dos no. Eso vale para un error, y también si se cae la región entera. Pero no voy a pagar dos plataformas funcionando al mismo tiempo. |
| success 1 | I deleted a table on Sunday. Just to see. | El domingo borré una tabla. Para ver. |
| success 2 (nico) | That was you?! | ¡¿Fuiste vos?! |
| success 3 | It was back in four minutes. I wrote it down. | En cuatro minutos estaba de vuelta. Lo anoté. |
| failure (nico) | It’s Monday. Marta has started counting by hand. Don’t talk to her. | Es lunes. Marta empezó a contar a mano. No le hables. |

**Goals**

1. `undo` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['adls'], condition: { prop: 'softDelete', eq: true }, every: true }, { kind: 'setting', types: ['delta-lake'], condition: { any: [{ prop: 'layer', eq: 'silver' }, { prop: 'timeTravelDays', gte: 7 }] }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | What someone deletes by mistake can be brought back | Lo que alguien borra por error se puede recuperar |
| feedback | Shop files has to keep deleted files for a while. Daily totals and Rejected rows have to keep at least seven days of history. Customers does not need it, because Daily pipeline can build it again from Shop files. | Archivos del negocio tiene que guardar los archivos borrados durante un tiempo. Totales diarios y Filas rechazadas tienen que guardar al menos siete días de historial. Clientes no lo necesita, porque Pipeline diario la puede armar de nuevo desde Archivos del negocio. |
| hint 1 | There are two things to bring back: the files and the tables. Each one has its own setting. | Hay dos cosas para recuperar: los archivos y las tablas. Cada una tiene su propia opción. |
| hint 2 | Soft delete keeps deleted files for some days. Time travel takes a table back to how it was on another day, but it does not work on tables with column masks, such as Customers. If someone deletes a whole table, Unity Catalog can bring it back for seven days. | Soft delete guarda los archivos borrados durante unos días. Time travel hace que una tabla vuelva a estar como estaba otro día, pero no funciona en tablas con column masks, como Clientes. Si alguien borra una tabla entera, Unity Catalog la puede recuperar durante siete días. |
| hint 3 | On Shop files, turn on Soft delete for blobs and containers. On Daily totals, set Time-travel window to 7, and keep it at 7 or more on Rejected rows. | En Archivos del negocio, activá Soft delete para blobs y contenedores. En Totales diarios, poné Ventana de time travel en 7, y dejalo en 7 o más en Filas rechazadas. |

2. `second-region` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['adls'], condition: { prop: 'redundancy', in: ['GRS', 'RA-GRS'] }, every: true }, { kind: 'setting', types: ['databricks-workspace'], condition: { prop: 'drPattern', neq: 'none' }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | The platform can start again in another region | La plataforma puede volver a arrancar en otra región |
| feedback | Shop files has to copy its files to another region. Databricks Workspace needs a second workspace there, with a copy of the tables or a way to build them again. A region is a group of data centers in one part of the world. | Archivos del negocio tiene que copiar sus archivos a otra región. Databricks Workspace necesita un segundo workspace ahí, con una copia de las tablas o una forma de armarlas de nuevo. Una región es un grupo de centros de datos en una parte del mundo. |
| hint 1 | Look at the settings of Shop files and of Databricks Workspace. | Mirá la configuración de Archivos del negocio y de Databricks Workspace. |
| hint 2 | Copies in the same region do not help when the whole region stops. GRS copies the files to another region. A job copies the tables too, but tables with masks, such as Customers, are built again from the files after the move. Mistakes are copied too, so soft delete is still needed. | Las copias en la misma región no sirven cuando se cae la región entera. GRS copia los archivos a otra región. Un job copia también las tablas, pero las que tienen máscaras, como Clientes, se arman de nuevo desde los archivos después del cambio de región. Los errores también se copian, así que soft delete sigue haciendo falta. |
| hint 3 | On Shop files, set Redundancy to “GRS — replicated to paired region”. On Databricks Workspace, set Disaster recovery to “Passive secondary region (customer-managed)”. | En Archivos del negocio, poné Redundancia en “GRS — replicado en la región emparejada”. En Databricks Workspace, poné Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)”. |

3. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['source-rest-api'] }, { types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'code' }] } }] } }, { kind: 'any', checks: [{ kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] } }] } }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] }, from: ['key-vault'], to: ['key-vault'] }] }] }, { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }] }, { kind: 'flow', steps: [{ types: ['databricks-workspace'] }] }, { kind: 'flow', steps: [{ types: ['unity-catalog'] }] }] }, { kind: 'not', check: { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'dbsql-warehouse', 'lakeflow-pipelines'], where: { prop: 'costAttribution', eq: 'none' } }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'serverless', eq: true }, { prop: 'costAttribution', eq: 'tags' }] } }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'serverless', eq: false }, { prop: 'costAttribution', eq: 'usage-policy' }] } }] }] } }, { kind: 'all', checks: [{ kind: 'setting', types: ['unity-catalog'], condition: { any: [{ prop: 'columnMasks', eq: true }, { prop: 'abacPolicies', eq: true }] }, every: true }, { kind: 'each-linked', types: ['delta-lake'], from: ['unity-catalog'], to: ['unity-catalog'] }] }, { kind: 'setting', types: ['aibi-dashboards'], condition: { prop: 'sharing', eq: 'viewer' }, every: true }, { kind: 'setting', types: ['adls'], condition: { prop: 'directAccess', eq: 'uc-only' }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | The totals, the supplier orders and the shop screen still work as before | Los totales, los pedidos al proveedor y la pantalla del local siguen funcionando como antes |
| feedback | Everything that worked at the start of the level has to keep working: the supplier’s prices, Daily totals, Customers, Rejected rows, Send orders with its password in Key Vault, and Shop screen through SQL Warehouse. Databricks Workspace and Unity Catalog have to stay on the canvas. Every step needs a job that starts it, and no step may add the same rows twice. Everything that runs code or queries has to keep its tag (level 31). Customer data has to stay protected (level 32): masks in Unity Catalog, which has to be connected to every table, each viewer’s own permissions on Shop screen, and no direct access to the files. | Todo lo que funcionaba al principio del nivel tiene que seguir funcionando: los precios del proveedor, Totales diarios, Clientes, Filas rechazadas, Enviar pedidos con su contraseña en Key Vault, y Pantalla del local a través de SQL Warehouse. Databricks Workspace y Unity Catalog tienen que quedar en el lienzo. Cada paso necesita un job que lo arranque, y ningún paso puede sumar dos veces las mismas filas. Todo lo que corre código o consultas tiene que conservar su etiqueta (nivel 31). Los datos de los clientes tienen que seguir protegidos (nivel 32): máscaras en Unity Catalog, que tiene que estar conectado con todas las tablas, los permisos de cada persona en Pantalla del local, y nada de acceso directo a los archivos. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | Compare the connections and the settings with the ones the level started with. Restart level brings them back. | Compará las conexiones y las opciones con las del principio del nivel. Reiniciar nivel las recupera. |
| hint 3 | Connect Supplier API → Data Factory → Shop files → Daily pipeline → Daily totals → Send orders. Connect Daily pipeline → Customers and Rejected rows, Daily totals and Customers → SQL Warehouse → Shop screen, Daily job to Daily pipeline and Send orders, and Key Vault to Send orders. On Daily pipeline, keep “When a row breaks a rule” on Quarantine. Keep Databricks Workspace, and Unity Catalog connected to the three tables. Keep “Cost attributed with” as in level 31. Keep Column masks turned on, “Viewers query data with” on Each viewer’s own permissions, and Direct data access to the storage account on Only the Unity Catalog access connector. | Conectá API del proveedor → Data Factory → Archivos del negocio → Pipeline diario → Totales diarios → Enviar pedidos. Conectá Pipeline diario → Clientes y Filas rechazadas, Totales diarios y Clientes → SQL Warehouse → Pantalla del local, Job diario con Pipeline diario y con Enviar pedidos, y Key Vault con Enviar pedidos. En Pipeline diario, dejá “Cuando una fila no cumple una regla” en Quarantine. Dejá Databricks Workspace, y Unity Catalog conectado con las tres tablas. Dejá “Costo atribuido con” como en el nivel 31. Dejá Máscaras de columnas activado, “Quienes lo ven consultan los datos con” en Los permisos propios de cada persona, y Acceso directo a los datos de la cuenta de almacenamiento en Solo el access connector de Unity Catalog. |

4. `rehearsed` · practice · weight 1 · optional

```ts
{ kind: 'setting', types: ['databricks-workspace'], condition: { all: [{ prop: 'drPattern', neq: 'none' }, { prop: 'failoverTested', eq: true }] }, every: true }
```

| | English | Español |
|---|---|---|
| label | Someone has already practised the move to the other region | Alguien ya practicó el paso a la otra región |
| feedback | The move to the second region has to exist and be tested. A plan that nobody has tried usually fails because of something small, such as a password that was not copied. | El paso a la segunda región tiene que existir y estar probado. Un plan que nadie probó suele fallar por algo chico, como una contraseña que no se copió. |
| hint 1 | Look at Databricks Workspace, after you choose how it recovers. | Mirá Databricks Workspace, después de elegir cómo se recupera. |
| hint 2 | Moving the work to the other region is called a failover. | Pasar el trabajo a la otra región se llama failover. |
| hint 3 | On Databricks Workspace, set Disaster recovery to “Passive secondary region (customer-managed)” and turn on Failover tested. | En Databricks Workspace, poné Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)” y activá Failover probado. |

5. `one-at-a-time` · cost · weight 1 · optional

```ts
{ kind: 'setting', types: ['databricks-workspace'], condition: { prop: 'drPattern', neq: 'active' }, every: true }
```

| | English | Español |
|---|---|---|
| label | Only one of the two platforms runs at a time | Solo una de las dos plataformas funciona a la vez |
| feedback | The second region has to wait until it is needed. Two active regions recover faster, but the shops can wait one day, and two platforms cost about twice as much. | La segunda región tiene que esperar hasta que haga falta. Dos regiones activas se recuperan más rápido, pero los locales pueden esperar un día, y dos plataformas cuestan más o menos el doble. |
| hint 1 | Read again how long Marta can work by hand. | Volvé a leer cuánto tiempo puede trabajar a mano Marta. |
| hint 2 | A passive region is ready but does not run. An active one runs all the time. | Una región pasiva está lista pero no funciona. Una activa funciona todo el tiempo. |
| hint 3 | On Databricks Workspace, set Disaster recovery to “Passive secondary region (customer-managed)”. | En Databricks Workspace, poné Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)”. |

**Bonus**

- `data-history`: `{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'timeTravelDays', gte: 30 }] } }`
  - EN: Git can undo a change in the code, but not in the data. Keep 30 days of history on Daily totals.
  - ES: Git puede deshacer un cambio en el código, pero no en los datos. Guardá 30 días de historial en Totales diarios.

**Start:** 15 components. Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders; `entra-id` → `databricks-workspace`.

**Reference (S):** Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders; `entra-id` → `databricks-workspace`.

**Failed fixture:** fails `second-region`. Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders; `entra-id` → `databricks-workspace`.

---

### L34 · The door to the street

| Field | Value |
|---|---|
| NPC | Victor |
| Unlocked | `private-link`, `databricks-ncc` |
| Story-only settings shown | `storagePublicAccess` |
| Accepted extras | none |

**Title:** The door to the street · La puerta de calle

**Concept:** Private networking: the data has no public address · Red privada: los datos no tienen dirección pública

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | I am in a café two streets away. From here I can reach your storage. It asks for a password, but it answers. Today’s question: who else does it answer? | Estoy en un café a dos cuadras. Desde acá llego a tu almacenamiento. Me pide una contraseña, pero me responde. La pregunta de hoy: ¿a quién más le responde? |
| intro 2 (nico) | Is the coffee good? | ¿Es rico el café? |
| intro 3 (rulo) | My warehouse has one door. It doesn’t face the street. | Mi depósito tiene una sola puerta. No da a la calle. |
| intro 4 (ada) | If I turn off the public address, our own serverless compute stays outside too. It doesn’t run in our network. In the drawing, Private Link also stands for the private connection of Data Factory. The limit is now US$800 a month. | Si apago la dirección pública, nuestro propio cómputo serverless también queda afuera. No corre en nuestra red. En el dibujo, Private Link también representa la conexión privada de Data Factory. Ahora el límite es US$800 por mes. |
| success 1 | I went back to the café. Nothing answered. I had a second coffee. | Volví al café. No me respondió nadie. Me tomé otro café. |
| success 2 (rulo) | Good door. | Buena puerta. |
| failure (nico) | I asked Victor how it’s going. He ordered another coffee. | Le pregunté a Victor cómo va. Pidió otro café. |

**Goals**

1. `closed` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['adls'], condition: { prop: 'storagePublicAccess', eq: 'disabled' }, every: true }, { kind: 'each-linked', types: ['adls'], from: ['private-link'], to: ['private-link'] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['adls'], linkedFrom: { types: ['private-link'], where: { any: [{ prop: 'status', neq: 'approved' }, { prop: 'privateDns', neq: true }, { prop: 'endpoints', lte: 1 }, { prop: 'storageSubresources', neq: 'dfs-blob' }] } } }] } }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['private-link'], where: { any: [{ prop: 'status', neq: 'approved' }, { prop: 'privateDns', neq: true }, { prop: 'endpoints', lte: 1 }, { prop: 'storageSubresources', neq: 'dfs-blob' }] }, linkedFrom: { types: ['adls'] } }] } }] }
```

| | English | Español |
|---|---|---|
| label | The storage does not answer from the internet | El almacenamiento no responde desde internet |
| feedback | Shop files has to have its public network access disabled and a Private Link connected to it. That Private Link has to be approved and have private DNS, which finds the private address. It also needs two private endpoints, one for each storage sub-resource (dfs and blob). | Archivos del negocio tiene que tener deshabilitado el acceso desde la red pública y un Private Link conectado. Ese Private Link tiene que estar aprobado y tener DNS privado, que encuentra la dirección privada. También necesita dos private endpoints, uno para cada subrecurso del almacenamiento (dfs y blob). |
| hint 1 | Look at how Shop files can be reached. Then look in Network for something that gives it a private address. | Mirá cómo se puede llegar a Archivos del negocio. Después buscá en Network algo que le dé una dirección privada. |
| hint 2 | A private endpoint gives a service an address inside your own network. Then its public address can be turned off. | Un private endpoint le da a un servicio una dirección adentro de tu propia red. Después se puede apagar su dirección pública. |
| hint 3 | Add Private Link and connect Private Link → Shop files. Set Private endpoints to 2. Keep Connection status on Approved, Private DNS zones configured turned on, and Storage sub-resources on dfs and blob. On Shop files, set Public network access to Disabled. | Agregá Private Link y conectá Private Link → Archivos del negocio. Poné Private endpoints en 2. Dejá Estado de la conexión en Aprobada, Zonas de DNS privado configuradas activado, y Sub-recursos de almacenamiento en dfs y blob. En Archivos del negocio, poné Acceso desde la red pública en Deshabilitado. |

2. `serverless-inside` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'each-linked', types: ['databricks-workspace'], from: ['databricks-ncc'], to: ['databricks-ncc'] }, { kind: 'setting', types: ['databricks-ncc'], condition: { prop: 'privateEndpoints', gte: 2 }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | Serverless compute can still reach the storage | El cómputo serverless puede seguir llegando al almacenamiento |
| feedback | Daily pipeline, Send orders and SQL Warehouse run on serverless compute, outside your network. Serverless NCC has to be connected to Databricks Workspace, with two private endpoints to the storage. | Pipeline diario, Enviar pedidos y SQL Warehouse corren en cómputo serverless, fuera de tu red. Serverless NCC tiene que estar conectado con Databricks Workspace, con dos private endpoints hacia el almacenamiento. |
| hint 1 | Think about which of our own components are left outside once the public address is off. | Pensá cuáles de nuestros propios componentes quedan afuera cuando se apaga la dirección pública. |
| hint 2 | Serverless compute runs in Databricks’ network, so the private endpoints of your network do not help it. It needs its own, and a Network Connectivity Configuration (NCC) creates them. | El cómputo serverless corre en la red de Databricks, así que los private endpoints de tu red no le sirven. Necesita los suyos, y los crea una Network Connectivity Configuration (NCC). |
| hint 3 | Add Serverless NCC and connect Serverless NCC → Databricks Workspace. Keep Private endpoints at 2. | Agregá Serverless NCC y conectá Serverless NCC → Databricks Workspace. Dejá Private endpoints en 2. |

3. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['source-rest-api'] }, { types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'code' }] } }] } }, { kind: 'any', checks: [{ kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] } }] } }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] }, from: ['key-vault'], to: ['key-vault'] }] }] }, { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }] }, { kind: 'flow', steps: [{ types: ['databricks-workspace'] }] }, { kind: 'flow', steps: [{ types: ['unity-catalog'] }] }] }, { kind: 'not', check: { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'dbsql-warehouse', 'lakeflow-pipelines'], where: { prop: 'costAttribution', eq: 'none' } }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'serverless', eq: true }, { prop: 'costAttribution', eq: 'tags' }] } }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'serverless', eq: false }, { prop: 'costAttribution', eq: 'usage-policy' }] } }] }] } }, { kind: 'all', checks: [{ kind: 'setting', types: ['unity-catalog'], condition: { any: [{ prop: 'columnMasks', eq: true }, { prop: 'abacPolicies', eq: true }] }, every: true }, { kind: 'each-linked', types: ['delta-lake'], from: ['unity-catalog'], to: ['unity-catalog'] }] }, { kind: 'setting', types: ['aibi-dashboards'], condition: { prop: 'sharing', eq: 'viewer' }, every: true }, { kind: 'setting', types: ['adls'], condition: { prop: 'directAccess', eq: 'uc-only' }, every: true }, { kind: 'all', checks: [{ kind: 'setting', types: ['adls'], condition: { prop: 'softDelete', eq: true }, every: true }, { kind: 'setting', types: ['delta-lake'], condition: { any: [{ prop: 'layer', eq: 'silver' }, { prop: 'timeTravelDays', gte: 7 }] }, every: true }] }, { kind: 'all', checks: [{ kind: 'setting', types: ['adls'], condition: { prop: 'redundancy', in: ['GRS', 'RA-GRS'] }, every: true }, { kind: 'setting', types: ['databricks-workspace'], condition: { prop: 'drPattern', neq: 'none' }, every: true }] }] }
```

| | English | Español |
|---|---|---|
| label | The totals, the supplier orders and the shop screen still work as before | Los totales, los pedidos al proveedor y la pantalla del local siguen funcionando como antes |
| feedback | Everything that worked at the start of the level has to keep working: the supplier’s prices, Daily totals, Customers, Rejected rows, Send orders with its password in Key Vault, and Shop screen through SQL Warehouse. Databricks Workspace and Unity Catalog have to stay on the canvas. Every step needs a job that starts it, and no step may add the same rows twice. Everything that runs code or queries has to keep its tag (level 31). Customer data has to stay protected (level 32): masks in Unity Catalog, which has to be connected to every table, each viewer’s own permissions on Shop screen, and no direct access to the files. Soft delete, the table history and the second region have to stay as they were (level 33). | Todo lo que funcionaba al principio del nivel tiene que seguir funcionando: los precios del proveedor, Totales diarios, Clientes, Filas rechazadas, Enviar pedidos con su contraseña en Key Vault, y Pantalla del local a través de SQL Warehouse. Databricks Workspace y Unity Catalog tienen que quedar en el lienzo. Cada paso necesita un job que lo arranque, y ningún paso puede sumar dos veces las mismas filas. Todo lo que corre código o consultas tiene que conservar su etiqueta (nivel 31). Los datos de los clientes tienen que seguir protegidos (nivel 32): máscaras en Unity Catalog, que tiene que estar conectado con todas las tablas, los permisos de cada persona en Pantalla del local, y nada de acceso directo a los archivos. Soft delete, el historial de las tablas y la segunda región tienen que quedar como estaban (nivel 33). |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | Compare the connections and the settings with the ones the level started with. Restart level brings them back. | Compará las conexiones y las opciones con las del principio del nivel. Reiniciar nivel las recupera. |
| hint 3 | Connect Supplier API → Data Factory → Shop files → Daily pipeline → Daily totals → Send orders. Connect Daily pipeline → Customers and Rejected rows, Daily totals and Customers → SQL Warehouse → Shop screen, Daily job to Daily pipeline and Send orders, and Key Vault to Send orders. On Daily pipeline, keep “When a row breaks a rule” on Quarantine. Keep Databricks Workspace, and Unity Catalog connected to the three tables. Keep “Cost attributed with” as in level 31. Keep Column masks turned on, “Viewers query data with” on Each viewer’s own permissions, and Direct data access to the storage account on Only the Unity Catalog access connector. Keep Soft delete for blobs and containers turned on, Time-travel window at 7 or more on Daily totals and Rejected rows, Redundancy on GRS, and Disaster recovery on “Passive secondary region (customer-managed)”. | Conectá API del proveedor → Data Factory → Archivos del negocio → Pipeline diario → Totales diarios → Enviar pedidos. Conectá Pipeline diario → Clientes y Filas rechazadas, Totales diarios y Clientes → SQL Warehouse → Pantalla del local, Job diario con Pipeline diario y con Enviar pedidos, y Key Vault con Enviar pedidos. En Pipeline diario, dejá “Cuando una fila no cumple una regla” en Quarantine. Dejá Databricks Workspace, y Unity Catalog conectado con las tres tablas. Dejá “Costo atribuido con” como en el nivel 31. Dejá Máscaras de columnas activado, “Quienes lo ven consultan los datos con” en Los permisos propios de cada persona, y Acceso directo a los datos de la cuenta de almacenamiento en Solo el access connector de Unity Catalog. Dejá Soft delete para blobs y contenedores activado, Ventana de time travel en 7 o más en Totales diarios y Filas rechazadas, Redundancia en GRS, y Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)”. |

4. `known-addresses` · practice · weight 1 · optional

```ts
{ kind: 'setting', types: ['databricks-ncc'], condition: { prop: 'egressPolicy', eq: 'restricted' }, every: true }
```

| | English | Español |
|---|---|---|
| label | The code can only connect to addresses that someone approved | El código solo se puede conectar con direcciones que alguien aprobó |
| feedback | Serverless NCC has to restrict where serverless compute can connect. Without that, code that should not be there can send the customers’ data anywhere on the internet. | Serverless NCC tiene que limitar con qué se puede conectar el cómputo serverless. Sin eso, código que no debería estar ahí puede mandar los datos de los clientes a cualquier lugar de internet. |
| hint 1 | Private endpoints control how the storage is reached. Now think about where the code can send data. Look at the settings of Serverless NCC. | Los private endpoints controlan cómo se llega al almacenamiento. Ahora pensá a dónde puede mandar datos el código. Mirá la configuración de Serverless NCC. |
| hint 2 | A network policy is a list of the destinations that serverless compute may use, such as the supplier’s address. | Una network policy es una lista de los destinos que puede usar el cómputo serverless, como la dirección del proveedor. |
| hint 3 | On Serverless NCC, set Serverless network policy to Restricted to approved destinations. | En Serverless NCC, poné Política de red serverless en Restringido a destinos aprobados. |

5. `budget` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'requirement', check: { type: 'budget' } }, { kind: 'any', checks: [{ kind: 'absent', types: ['databricks-workspace'] }, { kind: 'setting', types: ['databricks-workspace'], condition: { prop: 'drPattern', neq: 'active' }, every: true }] }, { kind: 'any', checks: [{ kind: 'absent', types: ['dbsql-warehouse'] }, { kind: 'setting', types: ['dbsql-warehouse'], condition: { prop: 'autoStopMinutes', gte: 1 }, every: true }] }] }
```

| | English | Español |
|---|---|---|
| label | The platform costs US$800 a month or less, and nothing runs when it is not needed | La plataforma cuesta US$800 por mes o menos, y nada queda prendido cuando no hace falta |
| feedback | The estimated cost has to be US$800 a month or less, with every environment included. SQL Warehouse has to stop by itself when nobody uses it. The second region must not run all the time: the estimate does not show it, but two active regions cost about twice as much. | El costo estimado tiene que ser de US$800 por mes o menos, con todos los entornos incluidos. SQL Warehouse tiene que apagarse solo cuando nadie lo usa. La segunda región no puede funcionar todo el tiempo: la estimación no lo muestra, pero dos regiones activas cuestan más o menos el doble. |
| hint 1 | The goals panel shows the estimated cost. It changes while you edit. | El panel de objetivos muestra el costo estimado. Cambia mientras editás. |
| hint 2 | Private endpoints are charged by the hour, and the data that goes through them by the gigabyte. | Los private endpoints se cobran por hora, y los datos que pasan por ellos, por gigabyte. |
| hint 3 | On Private Link, set Private endpoints to 2 and Data processed per month to 1. On Serverless NCC, set Data processed per month to 1 and keep Private endpoints at 2. Keep Auto stop after at 10 on SQL Warehouse, and Disaster recovery on “Passive secondary region (customer-managed)”. | En Private Link, poné Private endpoints en 2 y Datos procesados por mes en 1. En Serverless NCC, poné Datos procesados por mes en 1 y dejá Private endpoints en 2. Dejá Apagado automático después de en 10 en SQL Warehouse, y Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)”. |

**Bonus**


**Start:** 15 components. Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders; `entra-id` → `databricks-workspace`.

**Reference (S):** Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders; `entra-id` → `databricks-workspace`; `private-link` → Shop files; `databricks-ncc` → `databricks-workspace`.

**Failed fixture:** fails `serverless-inside`. Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders; `entra-id` → `databricks-workspace`; `private-link` → Shop files.

---

### L35 · The folder (boss)

| Field | Value |
|---|---|
| NPC | Victor |
| Unlocked | none |
| Story-only settings shown | none new |
| Accepted extras | none |

**Title:** The folder · La carpeta

**Concept:** Everything from Chapter 7, together · Todo el capítulo 7, junto

**Dialogue**

| | English | Español |
|---|---|---|
| intro 1 | I have no question today. I have decided. I am putting in the money: thirty shops, all on what you built. | Hoy no tengo pregunta. Ya decidí. Pongo la plata: treinta locales, todos sobre lo que armaste. |
| intro 2 (nico) | Thirty! We have four! | ¡Treinta! ¡Tenemos cuatro! |
| intro 3 (vale) | The next one is in Montevideo. I looked at its platform. Nobody knows who spends, everyone sees the customers, there are no copies, and it answers from the internet. It’s super complete! | El próximo está en Montevideo. Miré su plataforma. Nadie sabe quién gasta, todos ven los clientes, no hay copias y responde desde internet. ¡Es súper completa! |
| intro 4 (rulo) | A cousin? | ¿Un primo? |
| intro 5 (vale) | A consulting firm. | Una consultora. |
| intro 6 (marta) | US$800 a month. The shop screen is used four hours a day, Monday to Friday. I counted. | US$800 por mes. La pantalla del local la miran cuatro horas por día, de lunes a viernes. Las conté. |
| success 1 (marta) | I checked the numbers. It adds up. To the cent. | Revisé los números. Cierra. Al centavo. |
| success 2 | Then I can retire. The card I left you was not mine, Ada. Look at the back. | Entonces me puedo jubilar. La tarjeta que te dejé no era mía, Ada. Mirá el dorso. |
| success 3 (nico) | It has your name on it! Ada, Principal Architect! | ¡Tiene tu nombre! ¡Ada, Principal Architect! |
| success 4 | And in the folder there is one page. A file server, an arrow and a storage account. It is the first thing you drew. Nico sent it to me. | Y en la carpeta hay una sola hoja. Un servidor de archivos, una flecha y un almacenamiento. Es lo primero que dibujaste. Me la mandó Nico. |
| success 5 (nico) | I kept it! The first thing we never lost! | ¡La guardé! ¡Lo primero que no perdimos nunca! |
| success 6 (ada) | So. What do we build next? | Bueno. ¿Qué armamos ahora? |
| failure | Take your time. I have not closed the folder. | Tomate tu tiempo. Todavía no cerré la carpeta. |

**Goals**

1. `whose-cost` · flow · weight 2 · mandatory

```ts
{ kind: 'not', check: { kind: 'any', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute', 'dbsql-warehouse', 'lakeflow-pipelines'], where: { prop: 'costAttribution', eq: 'none' } }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'serverless', eq: true }, { prop: 'costAttribution', eq: 'tags' }] } }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'serverless', eq: false }, { prop: 'costAttribution', eq: 'usage-policy' }] } }] }] } }
```

| | English | Español |
|---|---|---|
| label | The bill says who each compute cost belongs to | La factura dice de quién es cada gasto de cómputo |
| feedback | Everything that runs code or queries has to carry a tag, a label with the name of its team. Daily pipeline and Send orders are serverless: they get their tags from a serverless usage policy, a rule that adds them. SQL Warehouse, and any compute that is not serverless, takes custom tags. | Todo lo que corre código o consultas tiene que llevar una etiqueta con el nombre de su equipo. Pipeline diario y Enviar pedidos son serverless: reciben sus etiquetas de una serverless usage policy, una regla que se las agrega. SQL Warehouse, y cualquier cómputo que no sea serverless, usa custom tags. |
| hint 1 | Remember level 31. Three components run code or queries. | Acordate del nivel 31. Hay tres componentes que corren código o consultas. |
| hint 2 | A tag is a label that appears on the bill next to a cost, such as “team: online shop”. It shows who spends. It does not limit how much. | Una etiqueta aparece en la factura al lado de un gasto, por ejemplo “equipo: tienda online”. Muestra quién gasta. No limita cuánto. |
| hint 3 | Set “Cost attributed with” to Serverless usage policy on Daily pipeline and Send orders, and to Custom tags on SQL Warehouse. | Poné “Costo atribuido con” en Serverless usage policy en Pipeline diario y Enviar pedidos, y en Custom tags en SQL Warehouse. |

2. `customers-hidden` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'setting', types: ['unity-catalog'], condition: { any: [{ prop: 'columnMasks', eq: true }, { prop: 'abacPolicies', eq: true }] }, every: true }, { kind: 'each-linked', types: ['delta-lake'], from: ['unity-catalog'], to: ['unity-catalog'] }] }, { kind: 'setting', types: ['aibi-dashboards'], condition: { prop: 'sharing', eq: 'viewer' }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | Each person sees only the customer data they need | Cada persona ve solo los datos de clientes que necesita |
| feedback | Unity Catalog has to hide the private columns with column masks, or with ABAC policies, which apply masks by tag, and be connected to every table. Shop screen has to query the data with each viewer’s own permissions. | Unity Catalog tiene que ocultar las columnas privadas con column masks, o con ABAC policies, que aplican máscaras según una etiqueta, y estar conectado con todas las tablas. Pantalla del local tiene que consultar los datos con los permisos de cada persona que mira. |
| hint 1 | Remember level 32. There are two settings, in two components. | Acordate del nivel 32. Son dos opciones, en dos componentes. |
| hint 2 | A mask depends on who asks for the data, so the screen has to ask as the person who is looking. | Una máscara depende de quién pide los datos, así que la pantalla los tiene que pedir como la persona que está mirando. |
| hint 3 | On Unity Catalog, turn on Column masks and keep its arrows to the three tables. On Shop screen, set “Viewers query data with” to Each viewer’s own permissions. | En Unity Catalog, activá Máscaras de columnas y dejá sus flechas hacia las tres tablas. En Pantalla del local, poné “Quienes lo ven consultan los datos con” en Los permisos propios de cada persona. |

3. `side-door` · flow · weight 1 · mandatory

```ts
{ kind: 'setting', types: ['adls'], condition: { prop: 'directAccess', eq: 'uc-only' }, every: true }
```

| | English | Español |
|---|---|---|
| label | Nobody can read the files without going through Unity Catalog | Nadie puede leer los archivos sin pasar por Unity Catalog |
| feedback | Only Unity Catalog and Data Factory may have direct access to the storage. Data Factory needs it to write the supplier’s files. A person who has it can open the files and see the customers’ data without any mask. | Solo Unity Catalog y Data Factory pueden tener acceso directo al almacenamiento. Data Factory lo necesita para escribir los archivos del proveedor. Una persona que lo tenga puede abrir los archivos y ver los datos de los clientes sin ninguna máscara. |
| hint 1 | The tables are made of files. Look at who can open those files. | Las tablas están hechas de archivos. Mirá quién puede abrir esos archivos. |
| hint 2 | Unity Catalog’s rules work for whoever asks Databricks. They do not work for whoever opens the storage directly. | Las reglas de Unity Catalog valen para quien le pide los datos a Databricks. No valen para quien abre el almacenamiento directamente. |
| hint 3 | On Shop files, set Direct data access to the storage account to Only the Unity Catalog access connector. | En Archivos del negocio, poné Acceso directo a los datos de la cuenta de almacenamiento en Solo el access connector de Unity Catalog. |

4. `undo` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['adls'], condition: { prop: 'softDelete', eq: true }, every: true }, { kind: 'setting', types: ['delta-lake'], condition: { any: [{ prop: 'layer', eq: 'silver' }, { prop: 'timeTravelDays', gte: 7 }] }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | What someone deletes by mistake can be brought back | Lo que alguien borra por error se puede recuperar |
| feedback | Shop files has to keep deleted files for a while. Daily totals and Rejected rows have to keep at least seven days of history. Customers does not need it, because Daily pipeline can build it again from Shop files. | Archivos del negocio tiene que guardar los archivos borrados durante un tiempo. Totales diarios y Filas rechazadas tienen que guardar al menos siete días de historial. Clientes no lo necesita, porque Pipeline diario la puede armar de nuevo desde Archivos del negocio. |
| hint 1 | There are two things to bring back: the files and the tables. Each one has its own setting. | Hay dos cosas para recuperar: los archivos y las tablas. Cada una tiene su propia opción. |
| hint 2 | Soft delete keeps deleted files for some days. Time travel takes a table back to how it was on another day, but it does not work on tables with column masks, such as Customers. If someone deletes a whole table, Unity Catalog can bring it back for seven days. | Soft delete guarda los archivos borrados durante unos días. Time travel hace que una tabla vuelva a estar como estaba otro día, pero no funciona en tablas con column masks, como Clientes. Si alguien borra una tabla entera, Unity Catalog la puede recuperar durante siete días. |
| hint 3 | On Shop files, turn on Soft delete for blobs and containers. On Daily totals, set Time-travel window to 7, and keep it at 7 or more on Rejected rows. | En Archivos del negocio, activá Soft delete para blobs y contenedores. En Totales diarios, poné Ventana de time travel en 7, y dejalo en 7 o más en Filas rechazadas. |

5. `second-region` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['adls'], condition: { prop: 'redundancy', in: ['GRS', 'RA-GRS'] }, every: true }, { kind: 'setting', types: ['databricks-workspace'], condition: { prop: 'drPattern', neq: 'none' }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | The platform can start again in another region | La plataforma puede volver a arrancar en otra región |
| feedback | Shop files has to copy its files to another region. Databricks Workspace needs a second workspace there, with a copy of the tables or a way to build them again. A region is a group of data centers in one part of the world. | Archivos del negocio tiene que copiar sus archivos a otra región. Databricks Workspace necesita un segundo workspace ahí, con una copia de las tablas o una forma de armarlas de nuevo. Una región es un grupo de centros de datos en una parte del mundo. |
| hint 1 | Look at the settings of Shop files and of Databricks Workspace. | Mirá la configuración de Archivos del negocio y de Databricks Workspace. |
| hint 2 | Copies in the same region do not help when the whole region stops. GRS copies the files to another region. A job copies the tables too, but tables with masks, such as Customers, are built again from the files after the move. Mistakes are copied too, so soft delete is still needed. | Las copias en la misma región no sirven cuando se cae la región entera. GRS copia los archivos a otra región. Un job copia también las tablas, pero las que tienen máscaras, como Clientes, se arman de nuevo desde los archivos después del cambio de región. Los errores también se copian, así que soft delete sigue haciendo falta. |
| hint 3 | On Shop files, set Redundancy to “GRS — replicated to paired region”. On Databricks Workspace, set Disaster recovery to “Passive secondary region (customer-managed)”. | En Archivos del negocio, poné Redundancia en “GRS — replicado en la región emparejada”. En Databricks Workspace, poné Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)”. |

6. `closed` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['adls'], condition: { prop: 'storagePublicAccess', eq: 'disabled' }, every: true }, { kind: 'each-linked', types: ['adls'], from: ['private-link'], to: ['private-link'] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['adls'], linkedFrom: { types: ['private-link'], where: { any: [{ prop: 'status', neq: 'approved' }, { prop: 'privateDns', neq: true }, { prop: 'endpoints', lte: 1 }, { prop: 'storageSubresources', neq: 'dfs-blob' }] } } }] } }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['private-link'], where: { any: [{ prop: 'status', neq: 'approved' }, { prop: 'privateDns', neq: true }, { prop: 'endpoints', lte: 1 }, { prop: 'storageSubresources', neq: 'dfs-blob' }] }, linkedFrom: { types: ['adls'] } }] } }] }
```

| | English | Español |
|---|---|---|
| label | The storage does not answer from the internet | El almacenamiento no responde desde internet |
| feedback | Shop files has to have its public network access disabled and a Private Link connected to it. That Private Link has to be approved and have private DNS, which finds the private address. It also needs two private endpoints, one for each storage sub-resource (dfs and blob). | Archivos del negocio tiene que tener deshabilitado el acceso desde la red pública y un Private Link conectado. Ese Private Link tiene que estar aprobado y tener DNS privado, que encuentra la dirección privada. También necesita dos private endpoints, uno para cada subrecurso del almacenamiento (dfs y blob). |
| hint 1 | Look at how Shop files can be reached. Then look in Network for something that gives it a private address. | Mirá cómo se puede llegar a Archivos del negocio. Después buscá en Network algo que le dé una dirección privada. |
| hint 2 | A private endpoint gives a service an address inside your own network. Then its public address can be turned off. | Un private endpoint le da a un servicio una dirección adentro de tu propia red. Después se puede apagar su dirección pública. |
| hint 3 | Add Private Link and connect Private Link → Shop files. Set Private endpoints to 2. Keep Connection status on Approved, Private DNS zones configured turned on, and Storage sub-resources on dfs and blob. On Shop files, set Public network access to Disabled. | Agregá Private Link y conectá Private Link → Archivos del negocio. Poné Private endpoints en 2. Dejá Estado de la conexión en Aprobada, Zonas de DNS privado configuradas activado, y Sub-recursos de almacenamiento en dfs y blob. En Archivos del negocio, poné Acceso desde la red pública en Deshabilitado. |

7. `serverless-inside` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'each-linked', types: ['databricks-workspace'], from: ['databricks-ncc'], to: ['databricks-ncc'] }, { kind: 'setting', types: ['databricks-ncc'], condition: { prop: 'privateEndpoints', gte: 2 }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | Serverless compute can still reach the storage | El cómputo serverless puede seguir llegando al almacenamiento |
| feedback | Daily pipeline, Send orders and SQL Warehouse run on serverless compute, outside your network. Serverless NCC has to be connected to Databricks Workspace, with two private endpoints to the storage. | Pipeline diario, Enviar pedidos y SQL Warehouse corren en cómputo serverless, fuera de tu red. Serverless NCC tiene que estar conectado con Databricks Workspace, con dos private endpoints hacia el almacenamiento. |
| hint 1 | Think about which of our own components are left outside once the public address is off. | Pensá cuáles de nuestros propios componentes quedan afuera cuando se apaga la dirección pública. |
| hint 2 | Serverless compute runs in Databricks’ network, so the private endpoints of your network do not help it. It needs its own, and a Network Connectivity Configuration (NCC) creates them. | El cómputo serverless corre en la red de Databricks, así que los private endpoints de tu red no le sirven. Necesita los suyos, y los crea una Network Connectivity Configuration (NCC). |
| hint 3 | Add Serverless NCC and connect Serverless NCC → Databricks Workspace. Keep Private endpoints at 2. | Agregá Serverless NCC y conectá Serverless NCC → Databricks Workspace. Dejá Private endpoints en 2. |

8. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['source-rest-api'] }, { types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'all', checks: [{ kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'], from: ['lakeflow-jobs', 'adf'] }, { kind: 'idempotent' }] }, { kind: 'flow', loose: true, steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }] }, { kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { prop: 'externalCredentials', eq: 'secret' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'code' }] } }] } }, { kind: 'any', checks: [{ kind: 'not', check: { kind: 'flow', steps: [{ types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] } }] } }, { kind: 'each-linked', types: ['serverless-compute', 'databricks-compute'], where: { all: [{ prop: 'externalCredentials', eq: 'secret' }, { prop: 'secretStore', eq: 'key-vault' }] }, from: ['key-vault'], to: ['key-vault'] }] }] }, { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'flow', loose: true, steps: [{ types: ['adls'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['dbsql-warehouse'] }, { types: ['aibi-dashboards'] }] }, { kind: 'flow', steps: [{ types: ['lakeflow-pipelines'], where: { all: [{ prop: 'expectations', eq: true }, { prop: 'expectationAction', in: ['quarantine'] }, { any: [{ prop: 'serverless', eq: true }, { prop: 'edition', eq: 'advanced' }] }] } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'quarantine' } }] }, { kind: 'flow', steps: [{ types: ['databricks-workspace'] }] }, { kind: 'flow', steps: [{ types: ['unity-catalog'] }] }] }] }
```

| | English | Español |
|---|---|---|
| label | The totals, the supplier orders and the shop screen still work as before | Los totales, los pedidos al proveedor y la pantalla del local siguen funcionando como antes |
| feedback | Everything that worked at the start of the level has to keep working: the supplier’s prices, Daily totals, Customers, Rejected rows, Send orders with its password in Key Vault, and Shop screen through SQL Warehouse. Databricks Workspace and Unity Catalog have to stay on the canvas. Every step needs a job that starts it, and no step may add the same rows twice. | Todo lo que funcionaba al principio del nivel tiene que seguir funcionando: los precios del proveedor, Totales diarios, Clientes, Filas rechazadas, Enviar pedidos con su contraseña en Key Vault, y Pantalla del local a través de SQL Warehouse. Databricks Workspace y Unity Catalog tienen que quedar en el lienzo. Cada paso necesita un job que lo arranque, y ningún paso puede sumar dos veces las mismas filas. |
| hint 1 | This level started with the daily work already running. | Este nivel empezó con el trabajo diario funcionando. |
| hint 2 | Compare the connections and the settings with the ones the level started with. Restart level brings them back. | Compará las conexiones y las opciones con las del principio del nivel. Reiniciar nivel las recupera. |
| hint 3 | Connect Supplier API → Data Factory → Shop files → Daily pipeline → Daily totals → Send orders. Connect Daily pipeline → Customers and Rejected rows, Daily totals and Customers → SQL Warehouse → Shop screen, Daily job to Daily pipeline and Send orders, and Key Vault to Send orders. On Daily pipeline, keep “When a row breaks a rule” on Quarantine. Keep Databricks Workspace, and Unity Catalog connected to the three tables. | Conectá API del proveedor → Data Factory → Archivos del negocio → Pipeline diario → Totales diarios → Enviar pedidos. Conectá Pipeline diario → Clientes y Filas rechazadas, Totales diarios y Clientes → SQL Warehouse → Pantalla del local, Job diario con Pipeline diario y con Enviar pedidos, y Key Vault con Enviar pedidos. En Pipeline diario, dejá “Cuando una fila no cumple una regla” en Quarantine. Dejá Databricks Workspace, y Unity Catalog conectado con las tres tablas. |

9. `groups` · practice · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'setting', types: ['unity-catalog'], condition: { prop: 'groupBasedGrants', eq: true }, every: true }, { kind: 'setting', types: ['entra-id'], condition: { prop: 'scimProvisioning', eq: true }, every: true }, { kind: 'each-linked', types: ['entra-id'], from: ['databricks-workspace', 'unity-catalog'], to: ['databricks-workspace', 'unity-catalog'] }] }
```

| | English | Español |
|---|---|---|
| label | Permissions go to groups, not to people | Los permisos se dan a grupos, no a personas |
| feedback | Unity Catalog has to give permissions only to groups. Microsoft Entra ID, the service that knows who works here, has to be connected to Databricks Workspace or to Unity Catalog and send it those groups. | Unity Catalog tiene que dar permisos solo a grupos. Microsoft Entra ID, el servicio que sabe quién trabaja acá, tiene que estar conectado con Databricks Workspace o con Unity Catalog y mandarle esos grupos. |
| hint 1 | Think about what happens to the permissions when someone leaves the shop. | Pensá qué pasa con los permisos cuando alguien deja de trabajar en el local. |
| hint 2 | With groups, a person who changes jobs changes group, and nobody has to edit the permissions of each table. Entra ID keeps the list of people and groups. | Con grupos, una persona que cambia de puesto cambia de grupo, y nadie tiene que cambiar los permisos de cada tabla. Entra ID guarda la lista de personas y grupos. |
| hint 3 | On Unity Catalog, turn on Grants to groups only. Add Entra ID, connect Entra ID → Databricks Workspace, and keep Automatic group provisioning into Databricks turned on. | En Unity Catalog, activá Permisos solo a grupos. Agregá Entra ID, conectá Entra ID → Databricks Workspace, y dejá activado Provisión automática de grupos en Databricks. |

10. `budget` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'requirement', check: { type: 'budget' } }, { kind: 'any', checks: [{ kind: 'absent', types: ['databricks-workspace'] }, { kind: 'setting', types: ['databricks-workspace'], condition: { prop: 'drPattern', neq: 'active' }, every: true }] }, { kind: 'any', checks: [{ kind: 'absent', types: ['dbsql-warehouse'] }, { kind: 'setting', types: ['dbsql-warehouse'], condition: { prop: 'autoStopMinutes', gte: 1 }, every: true }] }] }
```

| | English | Español |
|---|---|---|
| label | The platform costs US$800 a month or less, and nothing runs when it is not needed | La plataforma cuesta US$800 por mes o menos, y nada queda prendido cuando no hace falta |
| feedback | The estimated cost has to be US$800 a month or less, with every environment included. SQL Warehouse has to stop by itself when nobody uses it. The second region must not run all the time: the estimate does not show it, but two active regions cost about twice as much. | El costo estimado tiene que ser de US$800 por mes o menos, con todos los entornos incluidos. SQL Warehouse tiene que apagarse solo cuando nadie lo usa. La segunda región no puede funcionar todo el tiempo: la estimación no lo muestra, pero dos regiones activas cuestan más o menos el doble. |
| hint 1 | The goals panel shows the estimated cost. It changes while you edit. | El panel de objetivos muestra el costo estimado. Cambia mientras editás. |
| hint 2 | A SQL Warehouse that never stops costs money all night. Private endpoints also cost by the hour. | Un SQL Warehouse que no para nunca cuesta plata toda la noche. Los private endpoints también se cobran por hora. |
| hint 3 | On SQL Warehouse, set Auto stop after to 10, Active hours per day to 4 and Active days per month to 22. On Databricks Workspace, set Disaster recovery to “Passive secondary region (customer-managed)”. On Private Link, set Private endpoints to 2. On Private Link and Serverless NCC, set Data processed per month to 1. | En SQL Warehouse, poné Apagado automático después de en 10, Horas activas por día en 4 y Días activos por mes en 22. En Databricks Workspace, poné Recuperación ante desastres en “Región secundaria pasiva (administrada por el cliente)”. En Private Link, poné Private endpoints en 2. En Private Link y Serverless NCC, poné Datos procesados por mes en 1. |

**Bonus**

- `rows-by-shop`: `{ kind: 'setting', types: ['unity-catalog'], condition: { any: [{ prop: 'rowFilters', eq: true }, { prop: 'abacPolicies', eq: true }] } }`
  - EN: Each shop sees only its own customers (Row filters).
  - ES: Cada local ve solo sus propios clientes (Filtros de filas).
- `data-history`: `{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'gold' }, { prop: 'timeTravelDays', gte: 30 }] } }`
  - EN: Git can undo a change in the code, but not in the data. Keep 30 days of history on Daily totals.
  - ES: Git puede deshacer un cambio en el código, pero no en los datos. Guardá 30 días de historial en Totales diarios.
- `rehearsed`: `{ kind: 'setting', types: ['databricks-workspace'], condition: { all: [{ prop: 'drPattern', neq: 'none' }, { prop: 'failoverTested', eq: true }] }, every: true }`
  - EN: Practise the move to the other region before you need it (Failover tested).
  - ES: Practicá el paso a la otra región antes de necesitarlo (Failover probado).
- `known-addresses`: `{ kind: 'setting', types: ['databricks-ncc'], condition: { prop: 'egressPolicy', eq: 'restricted' }, every: true }`
  - EN: Let serverless code connect only to approved addresses (Serverless network policy).
  - ES: Dejá que el código serverless se conecte solo a direcciones aprobadas (Política de red serverless).

**Start:** 14 components. Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders.

**Reference (S):** Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders; `entra-id` → `databricks-workspace`; `private-link` → Shop files; `databricks-ncc` → `databricks-workspace`.

**Failed fixture:** fails `customers-hidden`. Supplier API → `adf`; `adf` → Shop files; Shop files → Daily pipeline; Daily pipeline → Daily totals; Daily pipeline → Customers; Daily pipeline → Rejected rows; Daily totals → Send orders; Daily totals → SQL Warehouse; Customers → SQL Warehouse; SQL Warehouse → Shop screen; Daily job → Daily pipeline; Daily job → Send orders; `databricks-workspace` → Daily pipeline; `databricks-workspace` → Send orders; `databricks-workspace` → SQL Warehouse; `unity-catalog` → Daily totals; `unity-catalog` → Customers; `unity-catalog` → Rejected rows; `key-vault` → `adf`; `key-vault` → Send orders; `entra-id` → `databricks-workspace`; `private-link` → Shop files; `databricks-ncc` → `databricks-workspace`.

## Notes for review

1. **No file-format setting exists.** L04 teaches formats as raw files in ADLS versus a typed Delta table, with no new setting. A story-only `fileFormat` setting on ADLS (CSV, JSON, Parquet) would let a level check the format directly. It would be an eighth catalogue addition, so it is not assumed here.
2. **Schema additions.** Chapter 1 needs `each-reaches`, `count` and `setting` checks and an `idPrefix` on `no-finding`. They are added to `PLAN.md` section 5a.
3. **Auto Loader is not unlocked yet.** It reads files incrementally, which belongs with incremental processing in Chapter 3. In Chapter 1, file sources push their files to storage.
4. **Currency in dialogue.** Marta's line uses pesos in both languages, matching the Buenos Aires setting (Palermo, Belgrano).
5. **Each step has its own compute box.** The canvas allows one connection between two components, so one compute cannot both read and write the same table on the diagram. L06 says so in a hint.
6. **Bronze with Overwrite or Merge.** In practice bronze is often append-only, with a checkpointed reader such as Auto Loader that never loads a file twice. That arrives in Chapter 3; until then a plain append is not safe to run twice.
7. **Overwrite before a streaming pipeline (L11 to L13).** Load still overwrites the raw table there, as Chapter 2 taught. A real streaming read of a Delta table fails when that table is overwritten. L14 fixes it with Auto Loader and Append; the earlier levels leave it as a known simplification.
8. **Change data feed.** The level turns on the table setting. Recent Databricks runtimes can record changes automatically for some Unity Catalog tables, so the setting is not always needed.
9. **Fail is not accepted in L11.** It keeps the bad row out, but it stops the run until a person fixes it, and Marta asks for the check to work every day without her.
10. **The shop and Event Hubs (L18, L20).** The REST API source has no "sends events" ingestion method in the catalogue, so its Inspector keeps showing the old method after it is connected to Event Hubs. Adding one changes Free Mode, so it is left for a separate decision.
11. **Pipeline mode.** Databricks recommends a continuous job over the pipeline's own Continuous mode for new pipelines. The hints use the pipeline setting first because the cost estimate follows it; both pass.
12. **Bucketing is not offered** as a data layout. The Delta documentation does not describe it as an option.
13. **Quality rules in Chapter 4.** The daily path keeps the rules from Chapter 3, but no goal checks them again.
14. **One pipeline for the daily work (Chapter 5).** Chapters 2 to 4 draw each step. Chapter 5 merges them into Daily pipeline to make room for the code side; Ada says so in L21.
15. **History on Daily totals (bonus in L21, L22 and L25).** Time travel works on the streaming tables of a declarative pipeline, not on its materialized views. The box is set to Merge, which implies a streaming table, but a real daily total is often a materialized view.
16. **Service principal (L24, L25).** In a real bundle, its run-as setting also applies to the jobs it deploys. The goal still asks for the setting on the job, because the bundle's default would otherwise meet the goal without the player doing anything.
17. **Azure DevOps free plan.** The free Microsoft-hosted job has a monthly limit of minutes, applies to private projects and needs a linked Azure subscription. The hints leave this out.
18. **Tests on a pull request.** In Azure Repos, a build validation policy on the branch is what runs the tests on a pull request and can block it. The canvas shows it as an arrow plus two settings.
19. **One box for several copies (Chapter 6).** With three environments, each box stands for its copies in all of them. The canvas does not draw three workspaces; Ada says so in L27.
20. **Changing the password.** L26 says that a password that was ever in Git has to be changed at the supplier too. The canvas has no way to show that step, so no goal checks it.
21. **Key Vault-backed scopes.** In real projects these scopes work with the vault's access policy model, not with Azure RBAC, which new vaults use by default. Anyone with access to the scope can read every secret in that vault.
22. **Terraform state (L28).** The state file is plain text and may contain secrets, so the storage account that keeps it needs restricted access. The level only asks for it to be shared.
23. **Taking over what exists (L28, L30).** Terraform needs an import for services that were made by hand. A hint says so; no goal checks it.
24. **Data quality monitoring.** It is billed as serverless usage that the estimate does not include, and it sends messages only when its alerts are turned on.
25. **Settings Chapter 6 changes at the start.** L26 begins with one shared workspace, one catalog and one bundle target, while Chapter 5 left those settings at their defaults. No Chapter 5 text or goal mentions them.
26. **Backups.** L30 shows that the platform can be rebuilt from code. The copy of the data is left for Chapter 7, and Marta says so at the end.
27. **Tags on serverless compute (L31).** Serverless jobs and pipelines get their tags only through a serverless usage policy, which is in Public Preview. Neither tags nor these policies limit spending; the hints say so.
28. **Cost of the second region (L33 to L35).** The estimate does not include the second workspace or the work that copies the tables to it. The goal about two active regions says it in words.
29. **Files and tables (L33).** GRS copies the files of the storage account. For Databricks tables, the recommended ways are managed disaster recovery or deep clones, because an asynchronous copy of the files can leave a table incomplete. The Disaster recovery setting stands for that copy. GZRS, which also keeps copies in three zones of the main region, is the better choice in a real project; the catalogue does not offer it.
30. **One box for the private connections (L34).** Private Link also stands for the managed private endpoint that Data Factory uses. Ada says so in the intro.
31. **What stays public (L34).** Key Vault and the workspace address are not part of the goal. In a real project they get private endpoints too.
32. **Tables, screen and people (L32).** The canvas does not say which columns are private or which groups can see them. The goals check that masks exist and that the screen asks as the person who is looking.
33. **Masks and recovery (L33, L35).** Time travel does not work on a table with column masks, and support with ABAC policies is in Beta. That is why Customers is not asked for history. Managed disaster recovery is accepted as an answer, but it does not copy pipelines or tables with masks, so the customer-managed option in the hints fits this platform better.
34. **Who may reach the files (L32).** The option "Only the Unity Catalog access connector" is about people and tools that read the data. Data Factory keeps its own permission to write.
35. **Publishing with a limited account (L32).** A dashboard published by a service principal that sees only masked data also hides the columns, for everyone. The canvas has no setting for that, so the level asks for each viewer's permissions.
36. **Costs that are not compute (L31).** Storage, Data Factory and Key Vault take Azure resource tags. The canvas has no setting for them, and the goal is only about compute.
37. **Gold from a serverless pipeline (L14, L15).** It passes without change data feed: Databricks can refresh a materialized view with only the changes, and does not need that setting on the source table. Some queries need row tracking, and others are always calculated in full. The canvas shows none of this.
38. **Loading on arrival (L15).** The goal asks for the File arrival trigger. When Data Factory starts the job or the steps instead, four runs a day or more are accepted, because the catalogue has no file trigger for it.
39. **Streaming on a cluster (L20).** Structured Streaming on jobs compute passes when a continuous job keeps it running. Databricks advises against autoscaling for these clusters and recommends pipelines for new streams; no goal checks either.
40. **Tests before a deployment (L23 to L25).** A DevOps Pipelines that deploys straight from the repository has to run the tests itself. In a real project, a branch policy could already have run them before the merge, but the diagram cannot show it.
41. **Alerts without logs (L29, L30).** Data Factory's metrics and the job's own messages do not need diagnostic settings. The bonus about Failure notifications is therefore also one of the two ways to meet the goal.
