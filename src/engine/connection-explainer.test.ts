import { describe, expect, it } from 'vitest';
import { createEdge, createNode, freeSlot } from './architecture';
import { ArchitectureGraph } from './dependency-engine';
import { explainConnection } from './connection-explainer';

function explain(from: string, to: string) {
  const a = createNode(from, { x: 0, y: 0 });
  const b = createNode(to, { x: 300, y: 0 });
  const graph = new ArchitectureGraph({ nodes: [a, b], edges: [createEdge(a.id, b.id)] });
  return { edge: graph.edges[0], text: explainConnection(graph.edges[0]) };
}

describe('connection explanations', () => {
  it('says the storage destination keeps the copied data', () => {
    const { edge, text } = explain('adf', 'adls');
    expect(edge.kind).toBe('data');
    expect(text.title).toBe('Data movement');
    expect(text.persists).toMatch(/keeps the data after the transfer/);
    expect(text.unknown).toMatch(/not a record of a run/);
  });

  it('says reading from storage does not replace the stored data', () => {
    const { text } = explain('adls', 'databricks-compute');
    expect(text.persists).toMatch(/still holds the data/);
  });

  it('describes orchestration without claiming that data moves', () => {
    const { edge, text } = explain('adf', 'databricks-compute');
    expect(edge.kind).toBe('control');
    expect(text.title).toBe('Orchestration');
    expect(text.moves).toMatch(/No business data moves/);
  });

  it('follows the flow when the arrow is drawn against it', () => {
    const { edge, text } = explain('power-bi', 'dbsql-warehouse');
    expect(edge.reversed).toBe(true);
    expect(text.moves).toMatch(/^Data moves from .*Warehouse.* to .*Power BI/);
    expect(text.moves).toMatch(/drawn the other way/);
  });

  it('explains an unsupported link instead of inventing a meaning', () => {
    const { edge, text } = explain('source-sftp', 'source-sftp');
    expect(edge.valid).toBe(false);
    expect(text.title).toBe('Not a supported connection');
  });
});

describe('placing a component without a drop position', () => {
  it('skips slots that already hold a component', () => {
    expect(freeSlot([])).toEqual({ x: 60, y: 60 });
    // The lesson's source sits at (40, 160): the second row's first slot is taken.
    const taken = [{ position: { x: 60, y: 60 } }, { position: { x: 290, y: 60 } }, { position: { x: 40, y: 160 } }];
    expect(freeSlot(taken)).toEqual({ x: 520, y: 60 });
    const row = [0, 1, 2, 3].map((i) => ({ position: { x: 60 + i * 230, y: 60 } }));
    expect(freeSlot(row)).toEqual({ x: 60, y: 190 });
  });
});
