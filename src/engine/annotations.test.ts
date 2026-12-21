import { describe, expect, it } from 'vitest';
import { createAnnotation, createArchitecture, createNode, parseAnnotations } from './architecture';
import { evaluateArchitecture } from './evaluate';
import { parseArchitectureJSON, toJSON } from '../utils/exporters';
import { useArchitectureStore } from '../store/architecture-store';

describe('canvas annotations', () => {
  it('round-trip through export and import', () => {
    const a = createArchitecture({ mode: 'free' });
    a.nodes = [createNode('adf', { x: 40, y: 40 }, 'adf')];
    a.annotations = [createAnnotation('zone', { x: 0, y: 0 }, 'orange', 'z1'), { ...createAnnotation('text', { x: 0, y: 400 }, 'slate', 't1'), text: 'Ingestion', size: 'lg' }];
    const r = parseArchitectureJSON(toJSON(a, evaluateArchitecture(a)));
    expect(r.ok && r.architecture.annotations).toEqual(a.annotations);
  });

  it('sanitises malformed input and accepts exports without annotations', () => {
    expect(parseAnnotations(undefined)).toEqual([]);
    const warnings: string[] = [];
    const out = parseAnnotations([
      { id: 'z', kind: 'zone', position: { x: 'a' }, width: 5, color: 'neon', text: 'x'.repeat(5000) },
      { id: 'bad', kind: 'circle' },
      null,
    ], warnings);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ position: { x: 0, y: 0 }, width: 40, height: 360, color: 'slate' });
    // Long notes are kept up to the limit, and shortening is reported rather than silent.
    expect(out[0].text).toHaveLength(4000);
    expect(warnings).toHaveLength(1);
    const legacy = parseArchitectureJSON(JSON.stringify({ architecture: { nodes: [], edges: [] } }));
    expect(legacy.ok && legacy.architecture.annotations).toEqual([]);
  });

  it('does not affect validation or cost', () => {
    const a = createArchitecture({ mode: 'free' });
    a.nodes = [createNode('adls', { x: 0, y: 0 }, 'adls'), createNode('adf', { x: 300, y: 0 }, 'adf')];
    const before = evaluateArchitecture(a);
    a.annotations = [createAnnotation('zone', { x: -20, y: -20 }, 'blue', 'z')];
    const after = evaluateArchitecture(a);
    expect(after.validation.findings.map((f) => f.id)).toEqual(before.validation.findings.map((f) => f.id));
    expect(after.cost.total).toBe(before.cost.total);
  });

  it('store adds, edits, selects and removes annotations with undo', () => {
    const s = useArchitectureStore.getState();
    s.newArchitecture('free');
    const id = s.addAnnotation('zone', { x: 0, y: 0 });
    expect(useArchitectureStore.getState().selectedAnnotationId).toBe(id);
    s.updateAnnotation(id, { text: 'Ingestion', color: 'green' });
    expect(useArchitectureStore.getState().arch.annotations?.[0]).toMatchObject({ text: 'Ingestion', color: 'green' });
    s.undo();
    expect(useArchitectureStore.getState().arch.annotations?.[0].text).toBe('New zone');
    s.removeAnnotations([id]);
    expect(useArchitectureStore.getState().arch.annotations).toEqual([]);
    expect(useArchitectureStore.getState().selectedAnnotationId).toBeNull();
  });
});
