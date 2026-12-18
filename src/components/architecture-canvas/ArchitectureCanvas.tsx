import { Fragment, memo, useCallback, useEffect, useMemo, useRef, type DragEvent } from 'react';
import {
  Background, BackgroundVariant, ConnectionMode, Controls, Handle, MarkerType, MiniMap, Panel, Position, ReactFlow,
  ReactFlowProvider, useReactFlow, type Connection, type Edge, type EdgeChangeset, type Node, type NodeChangeset, type NodeProps,
} from '@xyflow/react';
import type { Severity } from '../../types';
import { getComponent } from '../../data/components';
import { nodeLabel } from '../../engine/architecture';
import type { Evaluation } from '../../engine/evaluate';
import { useArchitectureStore } from '../../store/architecture-store';
import { ComponentIcon, SEVERITY_STYLE } from '../ui';

export const DRAG_MIME = 'application/x-architecture-component';
export const NODE_W = 196;
export const NODE_H = 58;

type ArchNodeData = { label: string; type: string; severity: Severity | null; issues: number };
type ArchFlowNode = Node<ArchNodeData, 'arch'>;

const ArchNode = memo(function ArchNode({ data, selected }: NodeProps<ArchFlowNode>) {
  const def = getComponent(data.type);
  if (!def) return null;
  const sev = data.severity && data.severity !== 'passed' ? SEVERITY_STYLE[data.severity] : null;
  return (
    <div
      data-testid="canvas-node"
      className={`relative flex items-center gap-2.5 rounded-lg border bg-panel px-3 py-2 shadow-lg shadow-black/30 transition-colors ${selected ? 'border-accent' : 'border-line hover:border-soft/60'}`}
      style={{ width: NODE_W, height: NODE_H, borderLeft: `3px solid ${def.vendor === 'databricks' ? 'var(--color-databricks)' : def.vendor === 'azure' ? 'var(--color-azure)' : 'var(--color-soft)'}` }}
    >
      {SIDES.map((side) => (
        <Fragment key={side}>
          <Handle id={`t-${side}`} type="target" position={side} className={side === Position.Left || side === Position.Right ? undefined : 'handle-aux'} />
          <Handle id={`s-${side}`} type="source" position={side} className={side === Position.Left || side === Position.Right ? undefined : 'handle-aux'} />
        </Fragment>
      ))}
      <ComponentIcon def={def} size={18} />
      <div className="min-w-0">
        <div className="truncate text-[13px] font-medium leading-tight text-fg">{data.label}</div>
        <div className="truncate font-sans tabular-nums text-[10px] text-muted">{def.category}</div>
      </div>
      {sev && <span title={`${data.issues} issue(s)`} className={`absolute -top-1.5 -right-1.5 h-3 w-3 rounded-full ring-2 ring-ink ${sev.dot}`} />}
    </div>
  );
});

const SIDES = [Position.Left, Position.Right, Position.Top, Position.Bottom] as const;
const nodeTypes = { arch: ArchNode };

/** Pick the facing sides of two nodes so edges take the short way instead of looping around. */
function facingSides(s: { x: number; y: number }, t: { x: number; y: number }): [string, string] {
  const dx = t.x - s.x;
  const dy = t.y - s.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? ['right', 'left'] : ['left', 'right'];
  return dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom'];
}

export const EDGE_LEGEND: [string, string, boolean][] = [
  ['Data flow', '#c5f04a', false], ['Orchestration', '#82a8ff', true], ['Deploy / source', '#b48cff', true], ['Security, governance, telemetry', '#5d6a7e', true], ['Invalid', '#f26d78', false],
];
const EDGE_COLORS: Record<string, string> = { data: '#c5f04a', control: '#82a8ff', deploy: '#b48cff', source: '#b48cff' };

function Canvas({ evaluation }: { evaluation: Evaluation }) {
  const arch = useArchitectureStore((s) => s.arch);
  const selectedNodeId = useArchitectureStore((s) => s.selectedNodeId);
  const selectedEdgeId = useArchitectureStore((s) => s.selectedEdgeId);
  const { screenToFlowPosition, fitView } = useReactFlow();
  const nodeCount = useArchitectureStore((s) => s.arch.nodes.length);
  const prevCount = useRef(nodeCount);
  // Keep newly added (or loaded) nodes in view; deletions don't move the camera.
  useEffect(() => {
    if (nodeCount > prevCount.current) setTimeout(() => fitView({ padding: '48px', maxZoom: 1.1, duration: 250 }), 60);
    prevCount.current = nodeCount;
  }, [nodeCount, fitView]);
  const measured = useRef(new Map<string, { width: number; height: number }>());

  const severityByNode = useMemo(() => {
    const map = new Map<string, { severity: Severity; issues: number }>();
    const rank: Severity[] = ['error', 'warning', 'recommendation'];
    for (const f of evaluation.validation.findings) {
      if (f.severity === 'passed') continue;
      for (const id of f.nodeIds ?? []) {
        const cur = map.get(id);
        const worse = !cur || rank.indexOf(f.severity) < rank.indexOf(cur.severity);
        map.set(id, { severity: worse ? f.severity : cur!.severity, issues: (cur?.issues ?? 0) + 1 });
      }
    }
    return map;
  }, [evaluation]);

  const nodes: ArchFlowNode[] = arch.nodes.map((n) => ({
    id: n.id,
    type: 'arch',
    position: n.position,
    selected: n.id === selectedNodeId,
    measured: measured.current.get(n.id),
    data: { label: nodeLabel(n), type: n.type, severity: severityByNode.get(n.id)?.severity ?? null, issues: severityByNode.get(n.id)?.issues ?? 0 },
    ariaLabel: `${nodeLabel(n)} component`,
  }));

  const positions = new Map(arch.nodes.map((n) => [n.id, n.position]));
  const edges: Edge[] = evaluation.graph.edges.map((e) => {
    const color = !e.valid ? '#f26d78' : EDGE_COLORS[e.kind] ?? '#5d6a7e';
    const selected = e.edge.id === selectedEdgeId;
    const related = selected || (selectedNodeId !== null && (e.edge.source === selectedNodeId || e.edge.target === selectedNodeId));
    const focus = selectedNodeId !== null || selectedEdgeId !== null;
    const primary = e.kind === 'data' || !e.valid;
    // Non-data links are secondary: dimmed, and labelled only when you focus on them.
    const opacity = related ? 1 : focus ? 0.18 : primary ? 0.95 : 0.45;
    const [sourceSide, targetSide] = facingSides(positions.get(e.edge.source)!, positions.get(e.edge.target)!);
    return {
      id: e.edge.id,
      source: e.edge.source,
      target: e.edge.target,
      sourceHandle: `s-${sourceSide}`,
      targetHandle: `t-${targetSide}`,
      type: 'smoothstep',
      pathOptions: { borderRadius: 12, offset: 16 },
      label: related ? e.label : undefined,
      selected,
      zIndex: related ? 10 : primary ? 1 : 0,
      animated: e.kind === 'data' && e.valid,
      className: e.kind === 'data' ? undefined : 'flow-dash',
      markerEnd: { type: MarkerType.ArrowClosed, color, width: 14, height: 14 },
      style: { stroke: color, strokeWidth: related ? 2.25 : primary ? 1.6 : 1.2, opacity },
      labelStyle: { fill: '#e6e9ef', fontSize: 10, fontFamily: 'var(--font-sans)' },
      labelBgStyle: { fill: '#11151c' },
      labelBgPadding: [5, 3] as [number, number],
      labelBgBorderRadius: 4,
    };
  });

  const onNodesChange = useCallback((changes: NodeChangeset<ArchFlowNode>) => {
    const store = useArchitectureStore.getState();
    for (const d of changes.getByType('dimensions')) if (d.dimensions) measured.current.set(d.id, d.dimensions);
    for (const s of changes.getByType('select')) if (s.selected) store.select(s.id);
    const moves = changes.getByType('position').filter((p) => p.position).map((p) => ({ id: p.id, position: p.position! }));
    // Undo snapshot is taken once at drag start (onNodeDragStart), not per pixel.
    if (moves.length) store.moveNodes(moves, false);
    const removed = changes.getByType('remove').map((r) => r.id);
    if (removed.length) store.removeNodes(removed);
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChangeset) => {
    const store = useArchitectureStore.getState();
    for (const s of changes.getByType('select')) if (s.selected) store.select(null, s.id);
    const removed = changes.getByType('remove').map((r) => r.id);
    if (removed.length) store.removeEdges(removed);
  }, []);

  const onConnect = useCallback((c: Connection) => useArchitectureStore.getState().connect(c.source, c.target), []);

  const onDrop = useCallback((e: DragEvent) => {
    const type = e.dataTransfer.getData(DRAG_MIME);
    if (!type || !getComponent(type)) return;
    e.preventDefault();
    const p = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    useArchitectureStore.getState().addNode(type, { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 });
  }, [screenToFlowPosition]);

  return (
    <div className="relative h-full w-full" onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG_MIME)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }} onDrop={onDrop}>
      <ReactFlow<ArchFlowNode, Edge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeDragStart={() => useArchitectureStore.getState().apply((a) => a, true)}
        onPaneClick={() => useArchitectureStore.getState().select(null)}
        connectionMode={ConnectionMode.Loose}
        deleteKeyCode={['Backspace', 'Delete']}
        forceColorMode="dark"
        fitView
        fitViewOptions={{ padding: '48px', maxZoom: 1.1 }}
        minZoom={0.2}
        proOptions={{ hideAttribution: true }}
        aria-label="Architecture canvas"
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} />
        <Controls showInteractive={false} position="bottom-left" />
        {arch.edges.length > 0 && (
          <Panel position="top-left" className="!m-3 hidden rounded-md border border-line bg-panel/90 px-2.5 py-2 font-sans tabular-nums text-[10px] text-muted backdrop-blur md:block" aria-label="Edge legend">
            {EDGE_LEGEND.map(([label, color, dashed]) => (
              <div key={label} className="flex items-center gap-2 leading-5">
                <svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke={color} strokeWidth="2" strokeDasharray={dashed ? '4 3' : undefined} /></svg>
                {label}
              </div>
            ))}
            <div className="mt-1 text-[9.5px]">Select a node to trace its links</div>
          </Panel>
        )}
        {arch.nodes.length > 0 && <MiniMap pannable zoomable className="!hidden md:!block" nodeColor={(n) => (getComponent((n.data as ArchNodeData).type)?.vendor === 'databricks' ? '#ff5f46' : '#4aa3ff')} />}
      </ReactFlow>
      {!arch.nodes.length && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center">
          <div className="max-w-sm text-sm text-muted">
            <p className="font-semibold tracking-tight text-xl text-soft">An empty canvas.</p>
            <p className="mt-2">Drag components from the library (or tap them on mobile), then drag from one node’s handle to another to connect them. Data flows left to right.</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function ArchitectureCanvas({ evaluation }: { evaluation: Evaluation }) {
  return (
    <ReactFlowProvider>
      <Canvas evaluation={evaluation} />
    </ReactFlowProvider>
  );
}
