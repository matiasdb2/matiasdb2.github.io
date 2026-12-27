/**
 * Short definitions for the terms the Studio uses, in plain words first. Shown on request
 * in the Inspect panel so a definition is always one action away, by keyboard or touch.
 */
import { tr } from '../i18n/site';
export const GLOSSARY: { term: string; definition: string }[] = [
  { term: tr('Batch'), definition: tr('Data processed in groups on a schedule, for example every night, rather than as it arrives.') },
  { term: tr('Streaming'), definition: tr('Data processed continuously as events arrive, usually within seconds.') },
  { term: tr('Ingestion'), definition: tr('Getting data from where it is produced into the platform.') },
  { term: tr('Orchestration'), definition: tr('Deciding what runs, in which order, and what happens when a step fails.') },
  { term: tr('Compute'), definition: tr('The service that runs the work: reading, cleaning, joining or querying data.') },
  { term: tr('Storage'), definition: tr('Where the data sits between steps, so it survives after the compute stops.') },
  { term: tr('Serving'), definition: tr('The layer reports, dashboards and applications read from.') },
];
