import type { EdgeKind } from '../types';
import type { ClassifiedEdge } from './dependency-engine';

/**
 * Explains a connection in plain language: what moves along it, what keeps the data
 * afterwards, and what the diagram does not say. It reads only the edge kind (from the
 * catalogue) and the endpoints' categories. It never infers formats, credentials,
 * schedules or who starts a run from service names.
 */
export interface ConnectionExplanation {
  /** Human name of the relationship, e.g. "Data movement". */
  title: string;
  /** What moves, or that no business data moves. */
  moves: string;
  /** What keeps the data after the link has done its work. */
  persists: string;
  /** What a logical diagram leaves open. */
  unknown: string;
}

const KIND_TITLE: Record<EdgeKind, string> = {
  data: 'Data movement',
  control: 'Orchestration',
  secrets: 'Secret access',
  identity: 'Identity',
  governance: 'Governance',
  network: 'Network path',
  telemetry: 'Monitoring',
  deploy: 'Deployment',
  source: 'Source control',
};

const NO_DATA = 'No business data moves along this link.';

const NON_DATA: Record<Exclude<EdgeKind, 'data'>, (s: string, t: string) => string> = {
  control: (s, t) => `${s} starts or schedules work in ${t}. ${NO_DATA} ${t} reads and writes its own inputs and outputs.`,
  secrets: (s, t) => `A key, password or connection string is read from the secret store, between ${s} and ${t}. ${NO_DATA}`,
  identity: (s, t) => `${s} and ${t} are linked by an identity: who signs in, or which identity a service runs as. ${NO_DATA}`,
  governance: (s, t) => `Access rules, the catalogue or lineage apply between ${s} and ${t}. ${NO_DATA}`,
  network: (s, t) => `This describes how network traffic can reach a service, between ${s} and ${t}. It says where traffic may go, not what data flows.`,
  telemetry: (s, t) => `Logs and metrics are sent for monitoring, between ${s} and ${t}. The business data stays where it is.`,
  deploy: (s, t) => `${s} releases code or infrastructure definitions to ${t}. ${NO_DATA}`,
  source: (s, t) => `Code is versioned in a repository and used by ${s === t ? s : `${s} and ${t}`}. ${NO_DATA}`,
};

export function explainConnection(e: ClassifiedEdge): ConnectionExplanation {
  const s = e.source.label;
  const t = e.target.label;
  const title = KIND_TITLE[e.kind];

  if (!e.valid) {
    return {
      title: 'Not a supported connection',
      moves: e.note ?? `${e.source.def.shortName} and ${e.target.def.shortName} do not exchange data in this model.`,
      persists: 'Nothing: the engine ignores this link when it traces data paths.',
      unknown: 'Delete it, reverse it, or connect a component that can pass data between the two.',
    };
  }

  if (e.kind !== 'data') {
    return {
      title,
      moves: NON_DATA[e.kind](s, t),
      persists: 'Nothing is stored by this link itself.',
      unknown: 'The diagram does not say how often this happens or which credentials are used.',
    };
  }

  // Data: the arrow may be drawn against the flow (the engine marks it as reversed).
  const [from, to] = e.reversed ? [e.target, e.source] : [e.source, e.target];
  const persists = to.def.category === 'storage'
    ? `${to.label} keeps the data after the transfer finishes.`
    : from.def.category === 'storage'
      ? `${from.label} still holds the data; ${to.label} reads it and does not replace it.`
      : `The diagram does not say whether ${to.label} keeps a copy. Check where it writes its output.`;
  return {
    title,
    moves: `Data moves from ${from.label} to ${to.label}.${e.reversed ? ' The arrow is drawn the other way.' : ''}`,
    persists,
    unknown: 'Not shown: which side starts the transfer, its schedule, the file or table format, and the credentials. This is a logical design, not a record of a run.',
  };
}
