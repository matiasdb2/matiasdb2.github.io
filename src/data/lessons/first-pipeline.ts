import type { Architecture } from '../../types';
import type { Lesson } from '../../types/lesson';
import { createArchitecture, createNode } from '../../engine/architecture';
import { tr } from '../../i18n/site';

/**
 * The first guided exercise: a retailer receives sales files every day and the reporting
 * team needs clean daily totals. One design, not the only correct answer.
 *
 * The lesson opens on its own example (a single source system), never on the learner's
 * canvas, and every step is checked against the real design.
 */
function start(): Architecture {
  const arch = createArchitecture({ mode: 'free', name: tr('First pipeline — daily sales') });
  const source = createNode('source-sftp', { x: 40, y: 160 });
  arch.nodes = [{ ...source, label: tr('Daily sales files') }];
  return arch;
}

const PROCESSING = ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'];

export const firstPipelineLesson: Lesson = {
  id: 'first-pipeline',
  title: 'Build your first batch data pipeline',
  problem: 'A retailer receives sales files each day. The reporting team needs clean daily totals and a way to check them against the original files.',
  outcome: 'Follow one day of sales from the file drop to a report, and explain what stores, moves, processes and serves the data.',
  start,
  steps: [
    {
      id: 'source',
      title: 'Find the source',
      objective: 'See where the data starts.',
      action: 'Select the sales files component on the canvas.',
      reason: 'The data originates outside the analytical platform. Everything downstream depends on how it arrives.',
      hint: 'It is the only component on the canvas, on the left.',
      check: { kind: 'selected', types: ['source-sftp'] },
      done: 'That is the source: files land on an SFTP server every day.',
      todo: 'Select the Daily sales files component to see what it is.',
    },
    {
      id: 'raw',
      title: 'Keep the original',
      objective: 'Store the files as they arrived.',
      action: 'Add Azure Data Lake Storage Gen2 from the library.',
      reason: 'Keeping the original files lets you reprocess them when a transformation is wrong or a rule changes.',
      hint: 'Search the library for "store files", or open Storage and pick Azure Data Lake Storage Gen2.',
      check: { kind: 'node', types: ['adls'] },
      done: 'The lake keeps the raw files, separate from anything derived from them.',
      todo: 'Add a storage service for the original files: Azure Data Lake Storage Gen2.',
    },
    {
      id: 'ingest',
      title: 'Ingest',
      objective: 'Move the files into the lake.',
      action: 'Add Azure Data Factory, connect the source to it, then connect it to the lake.',
      reason: 'The copy activity moves the data. The destination keeps it after the copy finishes, so the pipeline is not the storage.',
      hint: 'Drag from the handle on the right of one component to the handle on the left of the next, or select a component and use Connect to.',
      check: { kind: 'path', from: ['source-sftp'], to: ['adls'] },
      done: 'Data now reaches the lake through an ingestion step.',
      todo: 'The lake is not reachable from the source yet. Add Azure Data Factory and connect source → Data Factory → lake.',
    },
    {
      id: 'transform',
      title: 'Transform',
      objective: 'Read the raw files and prepare them.',
      action: 'Add Databricks Serverless Compute and connect the lake to it.',
      reason: 'Processing and persistence are separate responsibilities: compute reads, cleans and joins, then writes a result somewhere else.',
      hint: 'Search the library for "clean and combine data", or open Processing.',
      check: { kind: 'edge', from: ['adls'], to: PROCESSING },
      done: 'Compute reads the raw files. Nothing is written back yet.',
      todo: 'Connect the lake to a processing service such as Databricks Serverless Compute.',
    },
    {
      id: 'prepared',
      title: 'Store the prepared result',
      objective: 'Write the cleaned tables somewhere durable.',
      action: 'Add Delta Lake and connect the compute to it.',
      reason: 'The prepared tables are what reports read. They are a second, derived copy, not a replacement for the raw files.',
      hint: 'Delta Lake is under Storage. Connect compute → Delta Lake.',
      check: { kind: 'edge', from: PROCESSING, to: ['delta-lake'] },
      done: 'Prepared tables now persist independently of the compute that built them.',
      todo: 'Add Delta Lake and connect the processing service to it.',
    },
    {
      id: 'serve',
      title: 'Serve',
      objective: 'Give the report something to query.',
      action: 'Add a Databricks SQL Warehouse and connect Delta Lake to it.',
      reason: 'Reports need a query interface over the prepared tables. It reads them; it is not another copy of the data.',
      hint: 'The SQL warehouse is under Analytics.',
      check: { kind: 'edge', from: ['delta-lake'], to: ['dbsql-warehouse'] },
      done: 'The warehouse queries the prepared tables.',
      todo: 'Add a Databricks SQL Warehouse and connect Delta Lake to it.',
    },
    {
      id: 'report',
      title: 'Report',
      objective: 'Turn the prepared data into daily totals.',
      action: 'Add Power BI and connect the SQL warehouse to it.',
      reason: 'The report reads through the query interface, so it shows the same numbers everyone else queries.',
      hint: 'Power BI is under Analytics.',
      check: { kind: 'edge', from: ['dbsql-warehouse'], to: ['power-bi'] },
      done: 'The report reads the prepared tables through the warehouse.',
      todo: 'Add Power BI and connect the SQL warehouse to it.',
    },
    {
      id: 'review',
      title: 'Review the path',
      objective: 'Tell data movement from control and from storage.',
      action: 'Trace the full path, then continue.',
      reason: 'If processing fails, the original files are still in the lake, so the day can be reprocessed without asking the retailer for the files again.',
      hint: 'Select a component to highlight its connections. Data links are solid; orchestration and governance links are dashed.',
      check: { kind: 'manual' },
      done: '',
      todo: '',
    },
  ],
  summary: {
    stores: 'Azure Data Lake Storage Gen2 keeps the original files; Delta Lake keeps the prepared tables.',
    moves: 'Azure Data Factory copies the daily files into the lake.',
    processes: 'Databricks Serverless Compute cleans and joins the raw files into prepared tables.',
    serves: 'A Databricks SQL Warehouse queries the prepared tables and Power BI reports on them.',
  },
  nextQuestion: 'What would change if sales arrived every minute instead of once a day?',
};
