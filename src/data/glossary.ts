/**
 * Short definitions for the terms the Studio uses, in plain words first. Shown on request
 * in the Inspect panel so a definition is always one action away, by keyboard or touch.
 */
export const GLOSSARY: { term: string; definition: string }[] = [
  { term: 'Batch', definition: 'Data processed in groups on a schedule, for example every night, rather than as it arrives.' },
  { term: 'Streaming', definition: 'Data processed continuously as events arrive, usually within seconds.' },
  { term: 'Ingestion', definition: 'Getting data from where it is produced into the platform.' },
  { term: 'Orchestration', definition: 'Deciding what runs, in which order, and what happens when a step fails.' },
  { term: 'Compute', definition: 'The service that runs the work: reading, cleaning, joining or querying data.' },
  { term: 'Storage', definition: 'Where the data sits between steps, so it survives after the compute stops.' },
  { term: 'Serving', definition: 'The layer reports, dashboards and applications read from.' },
];
