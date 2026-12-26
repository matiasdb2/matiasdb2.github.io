# Story Mode levels

The level content for Story Mode, written to the schema in `PLAN.md` section 5a. Every player-facing line is given in English and in Rioplatense Spanish with voseo. Component types, capabilities and settings are the ids in `src/data/components/`. Product names stay in English in both languages.

Status: Chapters 1 and 2 written. Chapters 3 to 7 follow one at a time.

## Cast

| id | Name | Role | Personality and way of asking | Sprite notes |
|---|---|---|---|---|
| `ada` | Ada Delta | The player: a new data professional | Speaks rarely; her lines are short confirmations. The player's name replaces "Ada" if they change it. | Short dark hair, teal jacket, laptop under one arm |
| `nico` | Nico | Ada's friend; runs Nico's Bikes, a bike shop with a website | Warm, informal, a little chaotic. Describes what hurts, never how to fix it. Starts many lines with a story about his day. | Curly hair, cycling cap, grease on one cheek, orange apron |
| `marta` | Marta Ríos | Nico's accountant | Dry, precise, patient. Asks in numbers ("Does it add up to the cent?"). Distrusts anything she cannot check against the original. | Glasses on a chain, grey bob, cardigan, calculator |
| `rulo` | Rulo | Runs the warehouse | Few words, practical, deadpan. Reads diagrams like comics. The nickname means "curl"; he is bald. | Shaved head, full beard, hi-vis vest, clipboard |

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
| hint 1 | Nico needs a place where files stay. Look in the Storage category. | Nico necesita un lugar donde los archivos queden guardados. Mirá en la categoría Storage. |
| hint 2 | Azure Data Lake Storage Gen2 keeps files for as long as you want. Add it to the canvas. | Azure Data Lake Storage Gen2 guarda archivos todo el tiempo que quieras. Agregalo al lienzo. |
| hint 3 | Drag from the handle on the right of "Till export" to the handle on the left of the storage account. | Arrastrá desde el punto a la derecha de "Till export" hasta el punto a la izquierda del almacenamiento. |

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
| hint 3 | Drag from the right handle of "Stock export" to the left handle of the storage account. | Arrastrá desde el punto derecho de "Stock export" hasta el punto izquierdo del almacenamiento. |

2. `direction` · flow · weight 1 · mandatory

```ts
{ kind: 'no-finding', ruleId: 'graph-hygiene', idPrefix: 'reversed:', atLeast: 'recommendation' }
// passes when no reversed connection exists
```

| | English | Español |
|---|---|---|
| label | Every arrow points the way the data moves | Todas las flechas apuntan para donde van los datos |
| feedback | An arrow points from storage back to an export. The files move the other way, so anyone reading the diagram gets the story backwards. | Hay una flecha que va del almacenamiento hacia una exportación. Los archivos van para el otro lado, así que quien lea el diagrama entiende la historia al revés. |
| hint 1 | Select each connection: the Inspect tab shows it as source → destination. | Seleccioná cada conexión: la pestaña Inspect la muestra como origen → destino. |
| hint 2 | Data starts at the exports and ends in storage. The arrow should start at an export. | Los datos arrancan en las exportaciones y terminan en el almacenamiento. La flecha tiene que salir de una exportación. |
| hint 3 | Select the backwards connection and use Reverse direction in the Inspect tab. | Seleccioná la conexión al revés y usá Reverse direction en la pestaña Inspect. |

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
| hint 1 | The API only answers when asked. Look in Ingestion for a service that asks. | La API solo responde cuando le preguntan. Buscá en Ingestion un servicio que pregunte. |
| hint 2 | Azure Data Factory copies data from APIs and other systems into storage on a schedule. | Azure Data Factory copia datos de APIs y otros sistemas al almacenamiento de forma programada. |
| hint 3 | Connect Online shop API → Data Factory → storage account. | Conectá Online shop API → Data Factory → almacenamiento. |

2. `exports` · flow · weight 1 · mandatory

```ts
{ kind: 'each-reaches', from: ['source-sftp'], to: 'lake-storage' }
```

| | English | Español |
|---|---|---|
| label | The till and stock exports still reach storage | Las exportaciones de la caja y del stock siguen llegando al almacenamiento |
| feedback | An export from the till or the warehouse no longer reaches storage. The online orders are an addition; they do not replace the files. | Una exportación de la caja o del depósito dejó de llegar al almacenamiento. Los pedidos de la web se suman a los archivos, no los reemplazan. |
| hint 1 | This level started with two exports already connected. | Este nivel empezó con dos exportaciones ya conectadas. |
| hint 2 | Till export and Stock export each need their own arrow into storage. | Till export y Stock export necesitan cada una su propia flecha hacia el almacenamiento. |
| hint 3 | Connect Till export and Stock export to the storage account. | Conectá Till export y Stock export con el almacenamiento. |

3. `method` · practice · weight 1 · optional

```ts
{ kind: 'no-finding', ruleId: 'sources', atLeast: 'warning' }
```

| | English | Español |
|---|---|---|
| label | Each source says how it is ingested | Cada origen dice cómo se ingiere |
| feedback | A source's "Ingestion method" does not match what the diagram shows. Whoever builds this will follow the setting, not the picture. | El "Ingestion method" de un origen no coincide con lo que muestra el diagrama. Quien lo construya va a seguir la configuración, no el dibujo. |
| hint 1 | Select each source and look at its settings in the Inspect tab. | Seleccioná cada origen y mirá su configuración en la pestaña Inspect. |
| hint 2 | The online shop is fetched by Data Factory, but its method still says custom code. | A la tienda online la busca Data Factory, pero su método todavía dice custom code. |
| hint 3 | Select Online shop API and set Ingestion method to "Azure Data Factory copy". | Seleccioná Online shop API y poné Ingestion method en "Azure Data Factory copy". |

4. `daily` · cost · weight 1 · optional

```ts
{ kind: 'setting', types: ['adf'], condition: { prop: 'runsPerDay', lte: 1 }, every: true }
```

| | English | Español |
|---|---|---|
| label | Run the copy once a day | Hacé la copia una vez por día |
| feedback | There is no copy set to run once a day. Every extra run is billed, and yesterday's orders do not change during the day. | No hay una copia configurada para correr una vez por día. Cada corrida extra se cobra, y los pedidos de ayer no cambian durante el día. |
| hint 1 | Nico said once a day is plenty. Check how often the copy runs. | Nico dijo que con una vez por día le sobra. Fijate cada cuánto corre la copia. |
| hint 2 | Data Factory has a "Runs per pipeline per day" setting. | Data Factory tiene una opción "Runs per pipeline per day". |
| hint 3 | Select Data Factory and set Runs per pipeline per day to 1. | Seleccioná Data Factory y poné Runs per pipeline per day en 1. |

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
| hint 1 | Something has to read the files and write them again in a better format. Look in Processing and Storage. | Algo tiene que leer los archivos y escribirlos de nuevo en un formato mejor. Mirá en Processing y Storage. |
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
| hint 2 | Serverless Compute has a "Running hours per day" setting. | Serverless Compute tiene una opción "Running hours per day". |
| hint 3 | Select Serverless Compute and set Running hours per day to 1. | Seleccioná Serverless Compute y poné Running hours per day en 1. |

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
| hint 3 | Connect Online shop API → Data Factory → storage account. | Conectá Online shop API → Data Factory → almacenamiento. |

3. `table` · flow · weight 2 · mandatory

```ts
{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute'] }, { types: ['delta-lake'] }] }
```

| | English | Español |
|---|---|---|
| label | Build the daily sales table from the originals | Armá la tabla de ventas diaria a partir de los originales |
| feedback | There is no typed table built from the stored files. Marta would be back to adding up text. | No hay una tabla con tipos hecha a partir de los archivos guardados. Marta volvería a sumar texto. |
| hint 1 | Remember level 4: read the files, write a table. | Acordate del nivel 4: leer los archivos, escribir una tabla. |
| hint 2 | Serverless Compute reads from storage and writes to Delta Lake. | Serverless Compute lee del almacenamiento y escribe en Delta Lake. |
| hint 3 | Connect storage account → Serverless Compute → Delta Lake. | Conectá almacenamiento → Serverless Compute → Delta Lake. |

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
| hint 3 | Select the backwards connection and use Reverse direction. | Seleccioná la conexión al revés y usá Reverse direction. |

5. `methods` · practice · weight 1 · optional

```ts
{ kind: 'no-finding', ruleId: 'sources', atLeast: 'warning' }
```

| | English | Español |
|---|---|---|
| label | Each source says how it is ingested | Cada origen dice cómo se ingiere |
| feedback | A source's Ingestion method does not match the diagram. | El Ingestion method de un origen no coincide con el diagrama. |
| hint 1 | Check each source's settings. | Revisá la configuración de cada origen. |
| hint 2 | The online shop is still set to custom code. | La tienda online todavía dice custom code. |
| hint 3 | Set Online shop API's Ingestion method to "Azure Data Factory copy". | Poné el Ingestion method de Online shop API en "Azure Data Factory copy". |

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
{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }] }
```

| | English | Español |
|---|---|---|
| label | Keep one table exactly as the data arrived | Dejá una tabla tal como llegaron los datos |
| feedback | No table loaded straight from the files is marked Bronze. While people correct the only copy, nobody can say what the till sent. | Ninguna tabla cargada directo de los archivos está marcada como Bronze. Mientras se corrija la única copia, nadie puede decir qué mandó la caja. |
| hint 1 | You already have a table that is loaded straight from the files. | Ya tenés una tabla que se carga directo de los archivos. |
| hint 2 | Delta Lake has a “Layer” setting. The layer for raw data is Bronze. | Delta Lake tiene una opción “Layer”. La capa para los datos crudos es Bronze. |
| hint 3 | Select “Sales table” and set Layer to Bronze. | Seleccioná “Sales table” y poné Layer en Bronze. |

2. `silver` · flow · weight 2 · mandatory

```ts
{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }
```

| | English | Español |
|---|---|---|
| label | Build a clean table from the raw one | Armá una tabla limpia a partir de la cruda |
| feedback | No step reads the raw table and writes a clean one, or the new table is not marked Silver. Without that step, the corrections are made by hand, and they are lost the next time the table is rebuilt. | No hay un paso que lea la tabla cruda y escriba una limpia, o la tabla nueva no está marcada como Silver. Sin ese paso, las correcciones se hacen a mano y se pierden la próxima vez que se rearma la tabla. |
| hint 1 | Think of level 4: a step reads one place and writes to another. This time it reads a table. | Pensá en el nivel 4: un paso lee de un lugar y escribe en otro. Esta vez lee una tabla. |
| hint 2 | Add another Serverless Compute and another Delta Lake: each step has its own box. The clean layer is Silver. | Agregá otro Serverless Compute y otro Delta Lake: cada paso tiene su propia caja. La capa limpia es Silver. |
| hint 3 | Connect Sales table → the new Serverless Compute → the new Delta Lake, and set the new table’s Layer to Silver. | Conectá Sales table → el Serverless Compute nuevo → el Delta Lake nuevo, y poné el Layer de la tabla nueva en Silver. |

3. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }
```

| | English | Español |
|---|---|---|
| label | Every step is one short run a day | Cada paso es una corrida corta por día |
| feedback | At least one step is sized to run for hours. Serverless bills while it runs, and a day of sales takes minutes. | Al menos un paso está pensado para correr horas. Serverless cobra mientras corre, y un día de ventas tarda minutos. |
| hint 1 | A compute you have just added comes with its default settings. | Un cómputo recién agregado viene con la configuración por defecto. |
| hint 2 | Look at “Running hours per day” on every Serverless Compute. | Mirá “Running hours per day” en cada Serverless Compute. |
| hint 3 | Select each Serverless Compute and set Running hours per day to 1. | Seleccioná cada Serverless Compute y poné Running hours per day en 1. |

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
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'not', check: { kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] } }] }
```

| | English | Español |
|---|---|---|
| label | Build a daily totals table from the clean one | Armá una tabla de totales diarios a partir de la limpia |
| feedback | No totals table is built only from the clean one, or it is not marked Gold. Totals taken from the raw table would count the test sales and the repeats, and they would not match Marta’s. | No hay una tabla de totales hecha solo a partir de la limpia, o no está marcada como Gold. Unos totales sacados de la tabla cruda contarían las ventas de prueba y las repetidas, y no coincidirían con los de Marta. |
| hint 1 | Marta’s numbers come from the clean table. Start from there. | Los números de Marta salen de la tabla limpia. Empezá por ahí. |
| hint 2 | Add one more step and one more table. The layer that answers business questions is Gold. | Agregá un paso más y una tabla más. La capa que responde preguntas del negocio es Gold. |
| hint 3 | Connect Clean data → a new Serverless Compute → a new Delta Lake, and set that table’s Layer to Gold. | Conectá Clean data → un Serverless Compute nuevo → un Delta Lake nuevo, y poné el Layer de esa tabla en Gold. |

2. `clean-kept` · flow · weight 1 · mandatory

```ts
{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }
```

| | English | Español |
|---|---|---|
| label | Keep the raw and clean tables in place | Mantené la tabla cruda y la limpia en su lugar |
| feedback | The path from the files to the raw table, and from there to the clean one, is broken. Marta still needs both tables. | Se cortó el camino de los archivos a la tabla cruda, y de ahí a la limpia. Marta sigue necesitando las dos tablas. |
| hint 1 | Follow the arrows from the files. They should pass through the raw table and then the clean one. | Seguí las flechas desde los archivos. Tienen que pasar por la tabla cruda y después por la limpia. |
| hint 2 | The totals are a third table. They do not replace the other two. | Los totales son una tercera tabla. No reemplazan a las otras dos. |
| hint 3 | Check Shop files → Load → Raw data (Bronze) → Clean → Clean data (Silver). | Revisá Shop files → Load → Raw data (Bronze) → Clean → Clean data (Silver). |

3. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }
```

| | English | Español |
|---|---|---|
| label | Every step is one short run a day | Cada paso es una corrida corta por día |
| feedback | At least one step is sized to run for hours. Serverless bills while it runs, and a day of sales takes minutes. | Al menos un paso está pensado para correr horas. Serverless cobra mientras corre, y un día de ventas tarda minutos. |
| hint 1 | A compute you have just added comes with its default settings. | Un cómputo recién agregado viene con la configuración por defecto. |
| hint 2 | Look at “Running hours per day” on every Serverless Compute. | Mirá “Running hours per day” en cada Serverless Compute. |
| hint 3 | Select each Serverless Compute and set Running hours per day to 1. | Seleccioná cada Serverless Compute y poné Running hours per day en 1. |

**Bonus**

- `right-size`: `{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'dbuPerHour', lte: 4 }, every: true }`
  - EN: Size every step for two small shops (Estimated DBU per running hour: 4 at most) and watch the estimate drop.
  - ES: Ajustá cada paso a dos locales chicos (Estimated DBU per running hour: 4 como mucho) y mirá cómo baja la estimación.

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
{ kind: 'each-linked', types: ['serverless-compute'], from: ['lakeflow-jobs', 'adf'] }
```

| | English | Español |
|---|---|---|
| label | Something starts every step | Algo arranca todos los pasos |
| feedback | At least one step has nothing that starts it. The arrow goes from the job to the step. If Rulo forgets, or presses too early, Nico gets old numbers. | Al menos un paso no tiene nada que lo arranque. La flecha va del job al paso. Si Rulo se olvida, o aprieta antes de tiempo, Nico recibe números viejos. |
| hint 1 | Look in the Orchestration category for something that runs other things. | Buscá en la categoría Orchestration algo que haga correr otras cosas. |
| hint 2 | Lakeflow Jobs runs steps on a schedule, in order, and retries the ones that fail. Add it. | Lakeflow Jobs corre los pasos de forma programada, en orden, y reintenta los que fallan. Agregalo. |
| hint 3 | Draw a connection from Lakeflow Jobs to each step: Load, Clean and Summarise. | Dibujá una conexión desde Lakeflow Jobs hasta cada paso: Load, Clean y Summarise. |

2. `layers` · flow · weight 1 · mandatory

```ts
{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }
```

| | English | Español |
|---|---|---|
| label | Keep the three layers connected | Mantené las tres capas conectadas |
| feedback | The path from the files to the raw, clean and totals tables is broken, so there is nothing complete to run. | Se cortó el camino de los archivos a las tablas cruda, limpia y de totales, así que no hay nada completo para correr. |
| hint 1 | Follow the arrows from the files to the daily totals. | Seguí las flechas desde los archivos hasta los totales diarios. |
| hint 2 | Every table is written by a step that reads the layer before it. | Cada tabla la escribe un paso que lee la capa anterior. |
| hint 3 | Check Shop files → Load → Raw data → Clean → Clean data → Summarise → Daily totals. | Revisá Shop files → Load → Raw data → Clean → Clean data → Summarise → Daily totals. |

3. `one-job` · practice · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'any', checks: [{ kind: 'each-linked', types: ['serverless-compute'], from: ['lakeflow-jobs'] }, { kind: 'each-linked', types: ['serverless-compute'], from: ['adf'] }] }, { kind: 'count', types: ['lakeflow-jobs'], max: 1 }, { kind: 'count', types: ['adf'], max: 1 }, { kind: 'any', checks: [{ kind: 'absent', types: ['lakeflow-jobs'] }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'jobs', lte: 1 }, every: true }] }] }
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
{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }
```

| | English | Español |
|---|---|---|
| label | Every step is one short run a day | Cada paso es una corrida corta por día |
| feedback | At least one step is sized to run for hours. Serverless bills while it runs, and a day of sales takes minutes. | Al menos un paso está pensado para correr horas. Serverless cobra mientras corre, y un día de ventas tarda minutos. |
| hint 1 | A compute you have just added comes with its default settings. | Un cómputo recién agregado viene con la configuración por defecto. |
| hint 2 | Look at “Running hours per day” on every Serverless Compute. | Mirá “Running hours per day” en cada Serverless Compute. |
| hint 3 | Select each Serverless Compute and set Running hours per day to 1. | Seleccioná cada Serverless Compute y poné Running hours per day en 1. |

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
| hint 2 | Serverless Compute has a “Write mode” setting. Append adds the rows again on every run; the other two do not. | Serverless Compute tiene una opción “Write mode”. Append agrega las filas otra vez en cada corrida; las otras dos, no. |
| hint 3 | Select Load, Clean and Summarise, and set Write mode to Overwrite (or Merge) on each. | Seleccioná Load, Clean y Summarise, y poné Write mode en Overwrite (o Merge) en cada uno. |

2. `still-runs` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }, { kind: 'each-linked', types: ['serverless-compute'], from: ['lakeflow-jobs', 'adf'] }] }
```

| | English | Español |
|---|---|---|
| label | Keep the job running the three layers | Hacé que el job siga corriendo las tres capas |
| feedback | A layer or a step is no longer connected, so the job cannot get from the files to the totals. | Una capa o un paso quedó desconectado, así que el job no puede llegar de los archivos a los totales. |
| hint 1 | Nothing has to be added or removed in this level. | En este nivel no hace falta agregar ni sacar nada. |
| hint 2 | Every step needs a table to read, a table to write and the job that starts it. Load reads the files. | Cada paso necesita una tabla para leer, una para escribir y el job que lo arranca. Load lee los archivos. |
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
| hint 2 | Lakeflow Jobs has a “Retries per task” setting. | Lakeflow Jobs tiene una opción “Retries per task”. |
| hint 3 | Select Daily job and set Retries per task to 1 or more. | Seleccioná Daily job y poné Retries per task en 1 o más. |

4. `short-runs` · cost · weight 1 · optional

```ts
{ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }
```

| | English | Español |
|---|---|---|
| label | Every step is one short run a day | Cada paso es una corrida corta por día |
| feedback | At least one step is sized to run for hours. Serverless bills while it runs, and a day of sales takes minutes. | Al menos un paso está pensado para correr horas. Serverless cobra mientras corre, y un día de ventas tarda minutos. |
| hint 1 | A compute you have just added comes with its default settings. | Un cómputo recién agregado viene con la configuración por defecto. |
| hint 2 | Look at “Running hours per day” on every Serverless Compute. | Mirá “Running hours per day” en cada Serverless Compute. |
| hint 3 | Select each Serverless Compute and set Running hours per day to 1. | Seleccioná cada Serverless Compute y poné Running hours per day en 1. |

**Bonus**

- `merge-clean`: `{ kind: 'flow', steps: [{ types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute'], where: { prop: 'writeMode', eq: 'merge' } }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }] }`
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
| hint 3 | Connect Repair bookings API → Data Factory. | Conectá Repair bookings API → Data Factory. |

2. `layers` · flow · weight 2 · mandatory

```ts
{ kind: 'flow', steps: [{ types: ['adls'] }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'bronze' } }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'silver' } }, { types: ['serverless-compute'] }, { types: ['delta-lake'], where: { prop: 'layer', eq: 'gold' } }] }
```

| | English | Español |
|---|---|---|
| label | Build the raw, clean and daily totals tables | Armá las tablas cruda, limpia y de totales diarios |
| feedback | One of the three layers is missing, is not marked with its Layer, or is not built from the layer before it. Marta needs the raw data to check, and Nico needs the totals. | Falta una de las tres capas, no tiene puesto su Layer o no está hecha a partir de la anterior. Marta necesita los datos crudos para comparar y Nico necesita los totales. |
| hint 1 | Remember levels 6 and 7: raw, then clean, then totals. | Acordate de los niveles 6 y 7: cruda, después limpia, después totales. |
| hint 2 | You need three Delta Lake tables (Bronze, Silver, Gold) and a Serverless Compute step before each one. | Necesitás tres tablas Delta Lake (Bronze, Silver, Gold) y un paso de Serverless Compute antes de cada una. |
| hint 3 | Connect Shop files → compute → Bronze → compute → Silver → compute → Gold, and set the Layer of each table. | Conectá Shop files → cómputo → Bronze → cómputo → Silver → cómputo → Gold, y poné el Layer de cada tabla. |

3. `scheduled` · flow · weight 1 · mandatory

```ts
{ kind: 'each-linked', types: ['serverless-compute'], from: ['lakeflow-jobs', 'adf'] }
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
| hint 2 | Check the “Write mode” of every step. New steps append by default. | Revisá el “Write mode” de cada paso. Los pasos nuevos usan Append por defecto. |
| hint 3 | Set Write mode to Overwrite (or Merge) on every Serverless Compute. | Poné Write mode en Overwrite (o Merge) en cada Serverless Compute. |

5. `one-job` · practice · weight 2 · optional

```ts
{ kind: 'all', checks: [{ kind: 'all', checks: [{ kind: 'any', checks: [{ kind: 'each-linked', types: ['serverless-compute'], from: ['lakeflow-jobs'] }, { kind: 'each-linked', types: ['serverless-compute'], from: ['adf'] }] }, { kind: 'count', types: ['lakeflow-jobs'], max: 1 }, { kind: 'count', types: ['adf'], max: 1 }, { kind: 'any', checks: [{ kind: 'absent', types: ['lakeflow-jobs'] }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'jobs', lte: 1 }, every: true }] }] }, { kind: 'any', checks: [{ kind: 'absent', types: ['lakeflow-jobs'] }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'retries', gte: 1 }, every: true }] }] }
```

| | English | Español |
|---|---|---|
| label | One job runs the steps in order and retries failures | Un solo job corre los pasos en orden y reintenta si algo falla |
| feedback | The steps are not all inside one job, or the job does not retry. Either way, one failure at night can leave everyone without numbers in the morning. | Los pasos no están todos dentro de un solo job, o el job no reintenta. En cualquiera de los dos casos, una falla a la noche puede dejar a todos sin números a la mañana. |
| hint 1 | Look at the settings of Lakeflow Jobs. | Mirá la configuración de Lakeflow Jobs. |
| hint 2 | One job can hold every step. Retries repeat a step that failed. | Un solo job puede tener todos los pasos. Los reintentos repiten un paso que falló. |
| hint 3 | On Lakeflow Jobs, set Jobs to 1 and Retries per task to 1 or more. | En Lakeflow Jobs, poné Jobs en 1 y Retries per task en 1 o más. |

6. `methods` · practice · weight 1 · optional

```ts
{ kind: 'no-finding', ruleId: 'sources', atLeast: 'warning' }
```

| | English | Español |
|---|---|---|
| label | Each source says how it is ingested | Cada origen dice cómo se ingiere |
| feedback | A source’s Ingestion method does not match the diagram. | El Ingestion method de un origen no coincide con el diagrama. |
| hint 1 | Check the settings of the new source. | Revisá la configuración del origen nuevo. |
| hint 2 | Repair bookings API is still set to custom code. | Repair bookings API todavía dice custom code. |
| hint 3 | Set Repair bookings API’s Ingestion method to “Azure Data Factory copy”. | Poné el Ingestion method de Repair bookings API en “Azure Data Factory copy”. |

7. `lean` · cost · weight 1 · optional

```ts
{ kind: 'all', checks: [{ kind: 'count', types: ['adls'], max: 1 }, { kind: 'any', checks: [{ kind: 'absent', types: ['adf'] }, { kind: 'setting', types: ['adf'], condition: { prop: 'runsPerDay', lte: 1 }, every: true }] }, { kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true }] }
```

| | English | Español |
|---|---|---|
| label | One storage account, one daily copy, short runs | Un almacenamiento, una copia diaria, corridas cortas |
| feedback | The design should have one storage account, one daily copy and short compute runs. Something is missing, or set higher than two shops need. | El diseño tendría que tener un almacenamiento, una copia diaria y corridas cortas de cómputo. Falta algo, o está configurado por encima de lo que necesitan dos locales. |
| hint 1 | Look for settings left at their defaults on the steps you added. | Buscá opciones que quedaron por defecto en los pasos que agregaste. |
| hint 2 | A day of sales takes minutes, not hours. Once a day is enough for the copy. | Un día de ventas tarda minutos, no horas. Con una copia por día alcanza. |
| hint 3 | Keep one storage account, leave Data Factory at 1 run per day and set Running hours per day to 1 on every Serverless Compute. | Dejá un solo almacenamiento, Data Factory en 1 corrida por día y Running hours per day en 1 en cada Serverless Compute. |

**Bonus**

- `clean-history`: `{ kind: 'setting', types: ['delta-lake'], condition: { all: [{ prop: 'layer', eq: 'silver' }, { prop: 'timeTravelDays', gte: 30 }] } }`
  - EN: Keep 30 days of history on the clean table, so Marta can go back to any day of the weekend.
  - ES: Guardá 30 días de historial en la tabla limpia, para que Marta pueda volver a cualquier día del fin de semana.
- `after-the-copy`: `{ kind: 'any', checks: [{ kind: 'lesson', check: { kind: 'edge', from: ['adf'], to: ['lakeflow-jobs'] } }, { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'file-arrival' } }] }`
  - EN: Start the job once the day’s data is there: connect Data Factory to the job, or use the File arrival trigger.
  - ES: Arrancá el job recién cuando estén los datos del día: conectá Data Factory con el job, o usá el trigger File arrival.

**Start:** 9 components. Till export · Palermo → Shop files; Till export · Belgrano → Shop files; Stock export → Shop files; Online shop API → `adf`; `adf` → Shop files.

**Reference (S):** Till export · Palermo → Shop files; Till export · Belgrano → Shop files; Stock export → Shop files; Online shop API → `adf`; `adf` → Shop files; Repair bookings API → `adf`; Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Clean; Daily job → Summarise.

**Failed fixture:** fails `scheduled`. Till export · Palermo → Shop files; Till export · Belgrano → Shop files; Stock export → Shop files; Online shop API → `adf`; `adf` → Shop files; Repair bookings API → `adf`; Shop files → Load; Load → Raw data; `databricks-workspace` → Load; `unity-catalog` → Raw data; Raw data → Clean; Clean → Clean data; `databricks-workspace` → Clean; `unity-catalog` → Clean data; Clean data → Summarise; Summarise → Daily totals; `databricks-workspace` → Summarise; `unity-catalog` → Daily totals; Daily job → Load; Daily job → Clean.

---

## Notes for review

1. **No file-format setting exists.** L04 teaches formats as raw files in ADLS versus a typed Delta table, with no new setting. A story-only `fileFormat` setting on ADLS (CSV, JSON, Parquet) would let a level check the format directly. It would be an eighth catalogue addition, so it is not assumed here.
2. **Schema additions.** Chapter 1 needs `each-reaches`, `count` and `setting` checks and an `idPrefix` on `no-finding`. They are added to `PLAN.md` section 5a.
3. **Auto Loader is not unlocked yet.** It reads files incrementally, which belongs with incremental processing in Chapter 3. In Chapter 1, file sources push their files to storage.
4. **Currency in dialogue.** Marta's line uses pesos in both languages, matching the Buenos Aires setting (Palermo, Belgrano).
5. **Each step has its own compute box.** The canvas allows one connection between two components, so one compute cannot both read and write the same table on the diagram. L06 says so in a hint.
6. **Bronze with Overwrite or Merge.** In practice bronze is often append-only, with a checkpointed reader such as Auto Loader that never loads a file twice. That arrives in Chapter 3; until then a plain append is not safe to run twice.
