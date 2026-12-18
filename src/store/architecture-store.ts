import { create } from 'zustand';
import type { Architecture, ArchitectureMode, CostAssumptions, PropertyValue, WorkloadProfile } from '../types';
import { createArchitecture, createEdge, createNode } from '../engine/architecture';
import { createPersistence } from '../utils/persistence';

const persistence = createPersistence();
const HISTORY_LIMIT = 60;

interface State {
  arch: Architecture;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  past: Architecture[];
  future: Architecture[];
  /** Apply a change; `record` = push the previous state to undo history. */
  apply: (fn: (a: Architecture) => Architecture, record?: boolean) => void;
  undo: () => void;
  redo: () => void;
  select: (node: string | null, edge?: string | null) => void;
  newArchitecture: (mode: ArchitectureMode, scenarioId?: string | null) => void;
  loadArchitecture: (arch: Architecture) => void;
  addNode: (type: string, position?: { x: number; y: number }) => string;
  setNodeProp: (id: string, key: string, value: PropertyValue) => void;
  setNodeLabel: (id: string, label: string) => void;
  moveNodes: (moves: { id: string; position: { x: number; y: number } }[], record: boolean) => void;
  removeNodes: (ids: string[]) => void;
  connect: (source: string, target: string) => void;
  removeEdges: (ids: string[]) => void;
  reverseEdge: (id: string) => void;
  setName: (name: string) => void;
  setEnvironments: (envs: ('dev' | 'test' | 'prod')[]) => void;
  setAssumptions: (patch: Partial<CostAssumptions>) => void;
  setProfile: (patch: Partial<WorkloadProfile>) => void;
}

const touch = (a: Architecture): Architecture => ({ ...a, updatedAt: new Date().toISOString() });

export const useArchitectureStore = create<State>((set, get) => ({
  arch: persistence.loadDraft() ?? createArchitecture({ mode: 'free' }),
  selectedNodeId: null,
  selectedEdgeId: null,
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
    set({ arch: past[past.length - 1], past: past.slice(0, -1), future: [arch, ...future], selectedNodeId: null, selectedEdgeId: null });
  },
  redo() {
    const { past, arch, future } = get();
    if (!future.length) return;
    set({ arch: future[0], future: future.slice(1), past: [...past, arch], selectedNodeId: null, selectedEdgeId: null });
  },
  select(node, edge = null) {
    set({ selectedNodeId: node, selectedEdgeId: edge });
  },
  newArchitecture(mode, scenarioId = null) {
    const prev = get().arch;
    set((s) => ({ arch: createArchitecture({ mode, scenarioId }), past: [...s.past, prev].slice(-HISTORY_LIMIT), future: [], selectedNodeId: null, selectedEdgeId: null }));
  },
  loadArchitecture(arch) {
    const prev = get().arch;
    set((s) => ({ arch, past: [...s.past, prev].slice(-HISTORY_LIMIT), future: [], selectedNodeId: null, selectedEdgeId: null }));
  },
  addNode(type, position) {
    const count = get().arch.nodes.length;
    const pos = position ?? { x: 60 + (count % 4) * 230, y: 60 + Math.floor(count / 4) * 130 };
    const node = createNode(type, pos);
    get().apply((a) => ({ ...a, nodes: [...a.nodes, node] }));
    set({ selectedNodeId: node.id, selectedEdgeId: null });
    return node.id;
  },
  setNodeProp(id, key, value) {
    get().apply((a) => ({ ...a, nodes: a.nodes.map((n) => (n.id === id ? { ...n, props: { ...n.props, [key]: value } } : n)) }));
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
    const order = ['dev', 'test', 'prod'] as const;
    get().apply((a) => ({ ...a, settings: { environments: order.filter((e) => envs.includes(e)) } }));
  },
  setAssumptions(patch) {
    get().apply((a) => ({ ...a, assumptions: { ...a.assumptions, ...patch } }));
  },
  setProfile(patch) {
    get().apply((a) => ({ ...a, profile: { ...a.profile, ...patch } }));
  },
}));

// Autosave the working draft (debounced).
let timer: ReturnType<typeof setTimeout> | undefined;
useArchitectureStore.subscribe((s, prev) => {
  if (s.arch === prev.arch) return;
  clearTimeout(timer);
  timer = setTimeout(() => persistence.saveDraft(s.arch), 300);
});

export { persistence };
