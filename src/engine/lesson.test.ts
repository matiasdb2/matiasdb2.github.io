import { describe, expect, it } from 'vitest';
import type { Architecture } from '../types';
import { createEdge, createNode } from './architecture';
import { evaluateLesson } from './lesson';
import { firstPipelineLesson } from '../data/lessons/first-pipeline';

/** Builds the lesson's design step by step, so each assertion reads like the exercise. */
function design() {
  const arch: Architecture = firstPipelineLesson.start();
  const source = arch.nodes[0].id;
  const add = (type: string) => {
    const node = createNode(type, { x: 0, y: 0 });
    arch.nodes = [...arch.nodes, node];
    return node.id;
  };
  const link = (a: string, b: string) => { arch.edges = [...arch.edges, createEdge(a, b)]; };
  return { arch, source, add, link };
}

const step = (arch: Architecture, id: string, selected: string | null = null) =>
  evaluateLesson(firstPipelineLesson, arch, selected).steps.find((s) => s.id === id)!;

describe('guided lesson checks', () => {
  it('opens on its own example with a single source and nothing selected', () => {
    const { arch } = design();
    expect(arch.nodes).toHaveLength(1);
    expect(arch.nodes[0].type).toBe('source-sftp');
    expect(arch.edges).toHaveLength(0);
    expect(arch.scenarioId).toBeNull();
  });

  it('marks the first step done only when the source is selected', () => {
    const { arch, source } = design();
    expect(step(arch, 'source').done).toBe(false);
    expect(step(arch, 'source', source).done).toBe(true);
  });

  it('accepts any ingestion component between the source and the lake', () => {
    const { arch, source, add, link } = design();
    const lake = add('adls');
    expect(step(arch, 'ingest').done).toBe(false);
    const loader = add('auto-loader');
    link(source, loader);
    link(loader, lake);
    expect(step(arch, 'ingest').done).toBe(true);
  });

  it('does not accept a lake that is not reachable from the source', () => {
    const { arch, add } = design();
    add('adls');
    add('adf');
    expect(step(arch, 'ingest').done).toBe(false);
  });

  it('walks the whole path and completes', () => {
    const { arch, source, add, link } = design();
    const lake = add('adls');
    const adf = add('adf');
    link(source, adf);
    link(adf, lake);
    const compute = add('serverless-compute');
    link(lake, compute);
    const delta = add('delta-lake');
    link(compute, delta);
    const warehouse = add('dbsql-warehouse');
    link(delta, warehouse);
    const report = add('power-bi');
    link(warehouse, report);

    const progress = evaluateLesson(firstPipelineLesson, arch, source);
    expect(progress.steps.filter((s) => s.done)).toHaveLength(7);
    // The last step is explanatory: it never blocks completion.
    expect(progress.complete).toBe(true);
    expect(progress.nextIndex).toBe(firstPipelineLesson.steps.length);
  });

  it('recalculates after a component is deleted', () => {
    const { arch, source, add, link } = design();
    const lake = add('adls');
    const adf = add('adf');
    link(source, adf);
    link(adf, lake);
    expect(step(arch, 'ingest').done).toBe(true);
    arch.nodes = arch.nodes.filter((n) => n.id !== adf);
    arch.edges = arch.edges.filter((e) => e.source !== adf && e.target !== adf);
    expect(step(arch, 'ingest').done).toBe(false);
  });

  it('points at the first unfinished step that can be validated', () => {
    const { arch } = design();
    expect(evaluateLesson(firstPipelineLesson, arch, null).nextIndex).toBe(0);
  });
});
