import { createContext, useContext } from 'react';
import { createStore, useStore, type StoreApi, type UseBoundStore } from 'zustand';
import type { Annotation, Architecture, ArchitectureMode, CostAssumptions, PropertyValue, WorkloadProfile } from '../types';
import { createAnnotation, createArchitecture, createEdge, createNode, freeSlot } from '../engine/architecture';
import { createPersistence } from '../utils/persistence';
import { normalizeEnvironments } from '../engine/environments';

const persistence = createPersistence();
const HISTORY_LIMIT = 60;

export interface ArchitectureState {
  arch: Architecture;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  selectedAnnotationId: string | null;
  past: Architecture[];
  future: Architecture[];
  /** Apply a change; `record` = push the previous state to undo history. */
  apply: (fn: (a: Architecture) => Architecture, record?: boolean) => void;
  undo: () => void;
  redo: () => void;
  select: (node: string | null, edge?: string | null) => void;
  selectAnnotation: (id: string | null) => void;
  addAnnotation: (kind: Annotation['kind'], position: { x: number; y: number }) => string;
  updateAnnotation: (id: string, patch: Partial<Omit<Annotation, 'id' | 'kind'>>, record?: boolean) => void;
  moveAnnotations: (moves: { id: string; position: { x: number; y: number } }[]) => void;
  removeAnnotations: (ids: string[]) => void;
  newArchitecture: (mode: ArchitectureMode, scenarioId?: string | null) => void;
  loadArchitecture: (arch: Architecture) => void;
  addNode: (type: string, position?: { x: number; y: number }) => string;
  /** `undefined` clears an optional property back to "not set". */
  setNodeProp: (id: string, key: string, value: PropertyValue | undefined) => void;
  setNodeLabel: (id: string, label: string) => void;
  moveNodes: (moves: { id: string; position: { x: number; y: number } }[], record: boolean) => void;
  removeNodes: (ids: string[]) => void;
  connect: (source: string, target: string) => void;
  removeEdges: (ids: string[]) => void;
  reverseEdge: (id: string) => void;
  setName: (name: string) => void;
  setEnvironments: (envs: string[]) => void;
  setAssumptions: (patch: Partial<CostAssumptions>) => void;
  setProfile: (patch: Partial<WorkloadProfile>) => void;
}

const touch = (a: Architecture): Architecture => ({ ...a, updatedAt: new Date().toISOString() });

export type ArchitectureStore = StoreApi<ArchitectureState>;

/**
 * A store holding one design, its selection and its undo history. Free Mode uses the global
 * store below; Story Mode creates one per level, so the two never share a design.
 */
export function createArchitectureStore(initial: Architecture): ArchitectureStore {
  return createStore<ArchitectureState>((set, get) => ({
    arch: initial,
    selectedNodeId: null,
    selectedEdgeId: null,
    selectedAnnotationId: null,
    past: [],
    future: [],

    apply(fn, record = true) {
      const prev = get().arch;
      const next = touch(fn(prev));
      set((s) => ({ arch: next, past: record ? [...s.past, prev].slice(-HISTORY_LIMIT) : s.past, future: record ? [] : s.future }));
    },
    undo() {
      const { past, arch, future } = get();
      if (!past.length) return;
      set({ arch: past[past.length - 1], past: past.slice(0, -1), future: [arch, ...future], selectedNodeId: null, selectedEdgeId: null, selectedAnnotationId: null });
    },
    redo() {
      const { past, arch, future } = get();
      if (!future.length) return;
      set({ arch: future[0], future: future.slice(1), past: [...past, arch], selectedNodeId: null, selectedEdgeId: null, selectedAnnotationId: null });
    },
    select(node, edge = null) {
      set({ selectedNodeId: node, selectedEdgeId: edge, selectedAnnotationId: null });
    },
    selectAnnotation(id) {
      set({ selectedAnnotationId: id, selectedNodeId: null, selectedEdgeId: null });
    },
    addAnnotation(kind, position) {
      const existing = get().arch.annotations ?? [];
      const palette = ['blue', 'orange', 'green', 'purple', 'yellow', 'pink'] as const;
      const zones = existing.filter((a) => a.kind === 'zone').length;
      const a = createAnnotation(kind, position, palette[zones % palette.length]);
      get().apply((arch) => ({ ...arch, annotations: [...(arch.annotations ?? []), a] }));
      set({ selectedAnnotationId: a.id, selectedNodeId: null, selectedEdgeId: null });
      return a.id;
    },
    updateAnnotation(id, patch, record = true) {
      get().apply((arch) => ({ ...arch, annotations: (arch.annotations ?? []).map((a) => (a.id === id ? { ...a, ...patch } : a)) }), record);
    },
    moveAnnotations(moves) {
      const map = new Map(moves.map((m) => [m.id, m.position]));
      get().apply((arch) => ({ ...arch, annotations: (arch.annotations ?? []).map((a) => (map.has(a.id) ? { ...a, position: map.get(a.id)! } : a)) }), false);
    },
    removeAnnotations(ids) {
      const del = new Set(ids);
      get().apply((arch) => ({ ...arch, annotations: (arch.annotations ?? []).filter((a) => !del.has(a.id)) }));
      if (del.has(get().selectedAnnotationId ?? '')) set({ selectedAnnotationId: null });
    },
    newArchitecture(mode, scenarioId = null) {
      const prev = get().arch;
      set((s) => ({ arch: createArchitecture({ mode, scenarioId }), past: [...s.past, prev].slice(-HISTORY_LIMIT), future: [], selectedNodeId: null, selectedEdgeId: null, selectedAnnotationId: null }));
    },
    loadArchitecture(arch) {
      const prev = get().arch;
      set((s) => ({ arch, past: [...s.past, prev].slice(-HISTORY_LIMIT), future: [], selectedNodeId: null, selectedEdgeId: null, selectedAnnotationId: null }));
    },
    addNode(type, position) {
      const pos = position ?? freeSlot(get().arch.nodes);
      const node = createNode(type, pos);
      get().apply((a) => ({ ...a, nodes: [...a.nodes, node] }));
      set({ selectedNodeId: node.id, selectedEdgeId: null });
      return node.id;
    },
    setNodeProp(id, key, value) {
      get().apply((a) => ({
        ...a,
        nodes: a.nodes.map((n) => {
          if (n.id !== id) return n;
          const props = { ...n.props };
          if (value === undefined) delete props[key];
          else props[key] = value;
          return { ...n, props };
        }),
      }));
    },
    setNodeLabel(id, label) {
      get().apply((a) => ({ ...a, nodes: a.nodes.map((n) => (n.id === id ? { ...n, label: label || undefined } : n)) }));
    },
    moveNodes(moves, record) {
      const map = new Map(moves.map((m) => [m.id, m.position]));
      get().apply((a) => ({ ...a, nodes: a.nodes.map((n) => (map.has(n.id) ? { ...n, position: map.get(n.id)! } : n)) }), record);
    },
    removeNodes(ids) {
      const del = new Set(ids);
      get().apply((a) => ({ ...a, nodes: a.nodes.filter((n) => !del.has(n.id)), edges: a.edges.filter((e) => !del.has(e.source) && !del.has(e.target)) }));
      if (del.has(get().selectedNodeId ?? '')) set({ selectedNodeId: null });
    },
    connect(source, target) {
      if (source === target) return;
      const exists = get().arch.edges.some((e) => (e.source === source && e.target === target) || (e.source === target && e.target === source));
      if (exists) return;
      get().apply((a) => ({ ...a, edges: [...a.edges, createEdge(source, target)] }));
    },
    removeEdges(ids) {
      const del = new Set(ids);
      get().apply((a) => ({ ...a, edges: a.edges.filter((e) => !del.has(e.id)) }));
      if (del.has(get().selectedEdgeId ?? '')) set({ selectedEdgeId: null });
    },
    reverseEdge(id) {
      get().apply((a) => ({ ...a, edges: a.edges.map((e) => (e.id === id ? { ...e, source: e.target, target: e.source } : e)) }));
    },
    setName(name) {
      get().apply((a) => ({ ...a, name }));
    },
    setEnvironments(envs) {
      get().apply((a) => ({ ...a, settings: { environments: normalizeEnvironments(envs) } }));
    },
    setAssumptions(patch) {
      get().apply((a) => ({ ...a, assumptions: { ...a.assumptions, ...patch } }));
    },
    setProfile(patch) {
      get().apply((a) => ({ ...a, profile: { ...a.profile, ...patch } }));
    },
  }));
}

/** Free Mode's store: the autosaved draft from this browser, or a blank free design. */
export const globalArchitectureStore = createArchitectureStore(persistence.loadDraft() ?? createArchitecture({ mode: 'free' }));

/** The global store as a hook (`useArchitectureStore(selector)`, plus `getState`, `subscribe`…), used by Free Mode screens. */
export const useArchitectureStore = Object.assign(
  <T>(selector: (s: ArchitectureState) => T) => useStore(globalArchitectureStore, selector),
  globalArchitectureStore,
) as UseBoundStore<ArchitectureStore>;

/**
 * The store that shared components (canvas, annotations, library, Inspector) read. Without a
 * provider it is the global store, so Free Mode behaves exactly as before.
 */
export const ArchitectureStoreContext = createContext<ArchitectureStore>(globalArchitectureStore);

/** The store API from context, for actions and `getState()`. */
export function useArchitectureApi(): ArchitectureStore {
  return useContext(ArchitectureStoreContext);
}

/** Subscribe to part of the store from context. */
export function useArch<T>(selector: (s: ArchitectureState) => T): T {
  return useStore(useContext(ArchitectureStoreContext), selector);
}

/** Saves the design shortly after each change. Returns a function that saves a pending change now. */
export function autosave(store: ArchitectureStore, save: (arch: Architecture) => void, delay = 300): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    save(store.getState().arch);
  };
  store.subscribe((s, prev) => {
    if (s.arch === prev.arch) return;
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  });
  return flush;
}

const flushDraft = autosave(globalArchitectureStore, (arch) => persistence.saveDraft(arch));
// A reload or a closed tab must not lose the last change.
if (typeof window !== 'undefined') window.addEventListener('pagehide', flushDraft);

export { persistence };
