import { describe, expect, it } from 'vitest';
import { createArchitecture } from '../engine/architecture';
import { createArchitectureStore, globalArchitectureStore, useArchitectureStore } from './architecture-store';

describe('architecture stores', () => {
  it('a created store starts from its own design and keeps its own undo history', () => {
    const a = createArchitectureStore(createArchitecture({ mode: 'free', name: 'Level 1' }));
    const id = a.getState().addNode('adls');
    expect(a.getState().arch.name).toBe('Level 1');
    expect(a.getState().arch.nodes.map((n) => n.id)).toEqual([id]);
    expect(a.getState().selectedNodeId).toBe(id);
    a.getState().undo();
    expect(a.getState().arch.nodes).toHaveLength(0);
    a.getState().redo();
    expect(a.getState().arch.nodes).toHaveLength(1);
  });

  it('two stores never share a design, and neither touches the global Free Mode store', () => {
    const before = globalArchitectureStore.getState().arch;
    const a = createArchitectureStore(createArchitecture({ mode: 'free' }));
    const b = createArchitectureStore(createArchitecture({ mode: 'free' }));
    a.getState().addNode('adls');
    a.getState().addNode('delta-lake');
    b.getState().addNode('power-bi');
    expect(a.getState().arch.nodes.map((n) => n.type)).toEqual(['adls', 'delta-lake']);
    expect(b.getState().arch.nodes.map((n) => n.type)).toEqual(['power-bi']);
    expect(globalArchitectureStore.getState().arch).toBe(before);
  });

  it('the Free Mode hook is the global store', () => {
    expect(useArchitectureStore.getState()).toBe(globalArchitectureStore.getState());
    expect(useArchitectureStore.subscribe).toBe(globalArchitectureStore.subscribe);
  });
});
