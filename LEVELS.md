# Story Mode levels

The level content for Story Mode, written to the schema in `PLAN.md` section 5a. Every player-facing line is given in English and in Rioplatense Spanish with voseo. Component types, capabilities and settings are the ids in `src/data/components/`. Product names stay in English in both languages.

Status: Chapter 1 drafted for review. Chapters 2 to 7 follow one at a time.

## Cast

| id | Name | Role | Personality and way of asking | Sprite notes |
|---|---|---|---|---|
| `ada` | Ada Delta | The player: a new data professional | Speaks rarely; her lines are short confirmations. The player's name replaces "Ada" if they change it. | Short dark hair, teal jacket, laptop under one arm |
| `nico` | Nico | Ada's friend; runs Nico's Bikes, a bike shop with a website | Warm, informal, a little chaotic. Describes what hurts, never how to fix it. Starts many lines with a story about his day. | Curly hair, cycling cap, grease on one cheek, orange apron |
| `marta` | Marta Ríos | Nico's accountant | Dry, precise, patient. Asks in numbers ("Does it add up to the cent?"). Distrusts anything she cannot check against the original. | Glasses on a chain, grey bob, cardigan, calculator |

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
| success | That's it? They just go there now and stay? Ada, you're a genius. | ¿Eso es todo? ¿Ahora van ahí y se quedan? Ada, sos una genia. |
| failure | Hmm, I still don't see where the files end up. | Mmm, todavía no veo dónde terminan los archivos. |

**Goals**

1. `connect` · flow · weight 1 · mandatory

```ts
{ kind: 'lesson', check: { kind: 'path', from: ['source-sftp'], to: ['adls'] } }
```

| | English | Español |
|---|---|---|
| label | Get the till files into storage | Llevá los archivos de la caja a un almacenamiento |
| feedback | The files still have nowhere to go. Until they reach storage, the server keeps deleting Nico's history. | Los archivos todavía no tienen adónde ir. Hasta que lleguen a un almacenamiento, el servidor sigue borrando la historia de Nico. |
| hint 1 | Nico needs a place where files stay. Look in the Storage category. | Nico necesita un lugar donde los archivos queden guardados. Mirá en la categoría Storage. |
| hint 2 | Azure Data Lake Storage Gen2 keeps files for as long as you want. Add it to the canvas. | Azure Data Lake Storage Gen2 guarda archivos todo el tiempo que quieras. Agregalo al lienzo. |
| hint 3 | Drag from the handle on the right of "Till export" to the handle on the left of the storage account. | Arrastrá desde el punto a la derecha de "Till export" hasta el punto a la izquierda del almacenamiento. |

**Bonus**

- `cheap-copy`: `{ kind: 'setting', types: ['adls'], condition: { prop: 'redundancy', eq: 'LRS' } }`
  - EN: Use the cheapest redundancy: the till can export any day again.
  - ES: Usá la redundancia más barata: la caja puede volver a exportar cualquier día.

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
| feedback | One of the exports does not reach storage yet, so its history is still being deleted every week. | Una de las exportaciones todavía no llega al almacenamiento, así que su historia se sigue borrando cada semana. |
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

**Concept:** Batch ingestion on a schedule · Ingesta batch con un horario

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
| feedback | The orders are not reaching storage through something that fetches them. The platform never sends data by itself, so a direct arrow means nothing arrives. | Los pedidos no llegan al almacenamiento a través de algo que los vaya a buscar. La plataforma nunca manda datos sola, así que una flecha directa significa que no llega nada. |
| hint 1 | The API only answers when asked. Look in Ingestion for a service that asks. | La API solo responde cuando le preguntan. Buscá en Ingestion un servicio que pregunte. |
| hint 2 | Azure Data Factory copies data from APIs and other systems into storage on a schedule. | Azure Data Factory copia datos de APIs y otros sistemas al almacenamiento con un horario. |
| hint 3 | Connect Online shop API → Data Factory → storage account. | Conectá Online shop API → Data Factory → almacenamiento. |

2. `method` · practice · weight 1 · optional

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

3. `daily` · cost · weight 1 · optional

```ts
{ kind: 'setting', types: ['adf'], condition: { prop: 'runsPerDay', lte: 1 }, every: true }
```

| | English | Español |
|---|---|---|
| label | Run the copy once a day | Hacé la copia una vez por día |
| feedback | The copy runs more often than Nico needs. Every extra run is billed, and yesterday's orders do not change during the day. | La copia corre más seguido de lo que Nico necesita. Cada corrida extra se cobra, y los pedidos de ayer no cambian durante el día. |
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
| intro 2 | Someone sold a "Bike, red, 26 inch". That comma moved every column one place to the right. March is off by 41,000 pesos. | Alguien vendió una "Bici, roja, rodado 26". Esa coma corrió todas las columnas un lugar. Marzo está desfasado 41.000 pesos. |
| intro 3 | I want a table where a price is a number and a date is a date. And I want to keep the originals, in case I need to prove anything. | Quiero una tabla donde un precio sea un número y una fecha sea una fecha. Y quiero conservar los originales, por si tengo que demostrar algo. |
| intro 4 | The Databricks workspace and Unity Catalog are already set up on your canvas. Leave them be: what I need is the table. | El workspace de Databricks y Unity Catalog ya están armados en tu lienzo. Dejalos como están: lo que necesito es la tabla. |
| success | March matches to the cent. I checked twice. Fine. Good work. | Marzo da al centavo. Lo revisé dos veces. Bien. Buen trabajo. |
| failure | There's still no table I can trust, or the originals are gone. | Todavía no hay una tabla en la que pueda confiar, o los originales desaparecieron. |

**Goals**

1. `table` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [
  { kind: 'lesson', check: { kind: 'edge', from: ['adls'], to: ['serverless-compute'] } },
  { kind: 'lesson', check: { kind: 'edge', from: ['serverless-compute'], to: ['delta-lake'] } },
] }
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
| feedback | Some data goes straight into the table without landing in storage first. If the table is ever wrong, Marta has no original to rebuild it from. | Algunos datos van directo a la tabla sin pasar primero por el almacenamiento. Si alguna vez la tabla está mal, Marta no tiene un original para reconstruirla. |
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
| feedback | The compute is sized to run for hours, and a few small files take minutes. Serverless bills while it runs. | El cómputo está pensado para correr horas, y unos pocos archivos chicos tardan minutos. Serverless cobra mientras corre. |
| hint 1 | Look at how long the compute is expected to run each day. | Mirá cuánto se espera que corra el cómputo cada día. |
| hint 2 | Serverless Compute has a "Running hours per day" setting. | Serverless Compute tiene una opción "Running hours per day". |
| hint 3 | Select Serverless Compute and set Running hours per day to 1. | Seleccioná Serverless Compute y poné Running hours per day en 1. |

**Bonus**

- `month-close`: `{ kind: 'setting', types: ['delta-lake'], condition: { prop: 'timeTravelDays', gte: 30 } }`
  - EN: Keep 30 days of table history, so Marta can see the table as it was at the last month close.
  - ES: Guardá 30 días de historia de la tabla, para que Marta pueda verla como estaba en el último cierre de mes.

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
| intro 1 | Ada. ADA. We opened a second shop in Belgrano! There's cake. | Ada. ADA. ¡Abrimos otro local en Belgrano! Hay torta. |
| intro 2 | So now there are two tills, the stock export and the website. Marta wants one table with all of it by Monday. | Así que ahora hay dos cajas, el stock y la web. Marta quiere una tabla con todo para el lunes. |
| intro 3 (Marta) | And the originals kept. All of them. I will check. | Y los originales guardados. Todos. Lo voy a revisar. |
| success (Nico) | Two shops, one table, zero lost files. Ada, you're officially on the team. | Dos locales, una tabla, cero archivos perdidos. Ada, ya sos oficialmente del equipo. |
| success (Marta) | It adds up. | Da. |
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
| hint 2 | The tills and the stock export push their files; they can connect straight to storage. | Las cajas y el stock empujan sus archivos; pueden conectarse directo al almacenamiento. |
| hint 3 | Connect each export to the storage account, and the online shop through Data Factory. | Conectá cada exportación al almacenamiento, y la tienda online a través de Data Factory. |

2. `fetch` · flow · weight 1 · mandatory

```ts
{ kind: 'all', checks: [
  { kind: 'lesson', check: { kind: 'edge', from: ['source-rest-api'], to: ['adf'] } },
  { kind: 'lesson', check: { kind: 'path', from: ['adf'], to: ['adls'] } },
] }
```

| | English | Español |
|---|---|---|
| label | Fetch the online orders | Traé los pedidos de la web |
| feedback | The website's orders are drawn as if the platform sent them. It doesn't: something has to fetch them. | Los pedidos de la web están dibujados como si la plataforma los mandara. No lo hace: algo tiene que ir a buscarlos. |
| hint 1 | Remember level 3: the API only answers when asked. | Acordate del nivel 3: la API solo responde cuando le preguntan. |
| hint 2 | Data Factory is the service that asks. | Data Factory es el servicio que pregunta. |
| hint 3 | Connect Online shop API → Data Factory → storage account. | Conectá Online shop API → Data Factory → almacenamiento. |

3. `table` · flow · weight 2 · mandatory

```ts
{ kind: 'all', checks: [
  { kind: 'lesson', check: { kind: 'edge', from: ['adls'], to: ['serverless-compute'] } },
  { kind: 'lesson', check: { kind: 'edge', from: ['serverless-compute'], to: ['delta-lake'] } },
] }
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
  { kind: 'setting', types: ['adf'], condition: { prop: 'runsPerDay', lte: 1 }, every: true },
  { kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true },
] }
```

| | English | Español |
|---|---|---|
| label | One storage account, one daily copy, one short run | Un almacenamiento, una copia diaria, una corrida corta |
| feedback | The design pays for more than a two-shop business needs: an extra storage account, extra copies, or long-running compute. | El diseño paga más de lo que necesita un negocio de dos locales: un almacenamiento de más, copias de más o cómputo corriendo mucho tiempo. |
| hint 1 | Look for duplicates and for settings left at their defaults. | Buscá duplicados y opciones que quedaron con el valor por defecto. |
| hint 2 | Both shops can share one storage account. Daily means once a day. | Los dos locales pueden compartir un almacenamiento. Diario es una vez por día. |
| hint 3 | Keep one storage account, set Data Factory to 1 run per day and Serverless Compute to 1 hour per day. | Dejá un solo almacenamiento, poné Data Factory en 1 corrida por día y Serverless Compute en 1 hora por día. |

**Bonus**

- `cheap-copy`: `{ kind: 'setting', types: ['adls'], condition: { prop: 'redundancy', eq: 'LRS' } }`
  - EN: Pick the cheapest redundancy: every source can export again.
  - ES: Elegí la redundancia más barata: todos los orígenes pueden volver a exportar.
- `month-close`: `{ kind: 'setting', types: ['delta-lake'], condition: { prop: 'timeTravelDays', gte: 30 } }`
  - EN: Keep 30 days of table history for Marta's month close.
  - ES: Guardá 30 días de historia de la tabla para el cierre de mes de Marta.

**Reference (S):** The three exports → `adls`; Online shop API (`method: 'adf'`) → `adf` (`runsPerDay: 1`, `pipelines: 1`, `activitiesPerRun: 2`, `dataMovementGBPerDay: 1`) → `adls`; `adls` → `serverless-compute` (`hoursPerDay: 1`) → `delta-lake`; `databricks-workspace` → `serverless-compute` and `unity-catalog` → `delta-lake`. One storage account, nine connections.

**Failed fixture:** As the reference, but Online shop API connected straight to `adls` and no Data Factory. Fails `fetch` only: `all-land` passes because a direct arrow still counts as a data path.

---

## Notes for review

1. **No file-format setting exists.** L04 teaches formats as raw files in ADLS versus a typed Delta table, with no new setting. A story-only `fileFormat` setting on ADLS (CSV, JSON, Parquet) would let a level check the format directly. It would be an eighth catalogue addition, so it is not assumed here.
2. **Schema additions.** Chapter 1 needs `each-reaches`, `count` and `setting` checks and an `idPrefix` on `no-finding`. They are added to `PLAN.md` section 5a.
3. **Auto Loader is not unlocked yet.** It reads files incrementally, which belongs with incremental processing in Chapter 3. In Chapter 1, file sources push their files to storage.
4. **Currency in dialogue.** Marta's line uses pesos in both languages, matching the Buenos Aires setting (Palermo, Belgrano).
