import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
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
import { CATEGORY_GROUP, PALETTE, categoryColor, useTheme, type Palette } from '../../theme';
import { ChevronDown, ChevronUp, CircleHelp, LayoutGrid, Search, SquareDashed, Type } from 'lucide-react';
import { ANNOTATION_HEX, TextNode, ZoneNode, type TextFlowNode, type ZoneFlowNode } from './annotations';
import { GRID, alignLayout } from '../../utils/align';
import { useSessionFlag } from '../../utils/use-session-flag';

export const DRAG_MIME = 'application/x-architecture-component';
export const NODE_W = 196;
export const NODE_H = 58;

type ArchNodeData = { label: string; type: string; severity: Severity | null; issues: number };
type ArchFlowNode = Node<ArchNodeData, 'arch'>;

const ArchNode = memo(function ArchNode({ data, selected }: NodeProps<ArchFlowNode>) {
  const def = getComponent(data.type);
  if (!def) {
    // A type this version does not know (imported from a newer or older file): kept, not dropped.
    return (
      <div data-testid="canvas-node-unsupported" title={`Not supported by this version: ${data.type}. Its settings are kept.`}
        className={`relative flex items-center gap-2.5 rounded-lg border border-dashed bg-raised px-3 py-2 ${selected ? 'border-primary ring-2 ring-primary/25' : 'border-line-strong'}`}
        style={{ width: NODE_W, height: NODE_H }}>
        {SIDES.map((side) => (
          <Fragment key={side}>
            <Handle id={`t-${side}`} type="target" position={side} className={side === Position.Left || side === Position.Right ? undefined : 'handle-aux'} />
            <Handle id={`s-${side}`} type="source" position={side} className={side === Position.Left || side === Position.Right ? undefined : 'handle-aux'} />
          </Fragment>
        ))}
        <CircleHelp size={18} className="shrink-0 text-muted" aria-hidden />
        <div className="min-w-0">
          <div className="truncate text-[13px] font-medium leading-tight text-fg">{data.label}</div>
          <div className="truncate font-sans tabular-nums text-[10px] text-muted">unsupported · {data.type}</div>
        </div>
      </div>
    );
  }
  const sev = data.severity && data.severity !== 'passed' ? SEVERITY_STYLE[data.severity] : null;
  return (
    <div
      data-testid="canvas-node"
      className={`relative flex items-center gap-2.5 rounded-lg border bg-panel px-3 py-2 shadow-card transition-[border-color,box-shadow] duration-200 ${selected ? 'border-primary ring-2 ring-primary/25' : 'border-line hover:border-line-strong'}`}
      style={{ width: NODE_W, height: NODE_H, borderLeft: `3px solid ${categoryColor(def.category)}` }}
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
        <div className="flex items-center gap-1 truncate font-sans tabular-nums text-[10px] text-muted"><span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: categoryColor(def.category) }} aria-hidden />{def.category}</div>
      </div>
      {sev && <span title={`${data.issues} issue(s)`} className={`absolute -top-1.5 -right-1.5 h-3 w-3 rounded-full ring-2 ring-ink ${sev.dot}`} />}
    </div>
  );
});

const SIDES = [Position.Left, Position.Right, Position.Top, Position.Bottom] as const;
const nodeTypes = { arch: ArchNode, zone: ZoneNode, text: TextNode };
type FlowNode = ArchFlowNode | ZoneFlowNode | TextFlowNode;

/** Pick the facing sides of two nodes so edges take the short way instead of looping around. */
function facingSides(s: { x: number; y: number }, t: { x: number; y: number }): [string, string] {
  const dx = t.x - s.x;
  const dy = t.y - s.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? ['right', 'left'] : ['left', 'right'];
  return dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom'];
}

const edgeLegend = (p: Palette): [string, string, boolean][] => [
  ['Data flow', p.edge.data, false], ['Orchestration', p.edge.control, true], ['Deploy / source', p.edge.deploy, true], ['Security, network, governance, telemetry', p.edge.other, true], ['Invalid', p.edge.invalid, false],
];

/** Edge-colour key in the top-left corner; collapses to a small "Legend" button. */
function EdgeLegend({ palette }: { palette: Palette }) {
  const [collapsed, setCollapsed] = useSessionFlag('as.studio.legendCollapsed', false);
  if (collapsed) {
    return (
      <div className="pointer-events-auto hidden md:block">
        <button type="button" onClick={() => setCollapsed(false)} aria-expanded={false} aria-controls="edge-legend" title="Show the edge legend"
          className="animate-fade-in flex items-center gap-1 rounded-control border border-line bg-panel px-2 py-1 font-sans tabular-nums text-[10.5px] text-muted hover:border-line-strong hover:text-fg">
          Legend <ChevronDown size={12} aria-hidden />
        </button>
      </div>
    );
  }
  return (
    <div id="edge-legend" className="animate-fade-in pointer-events-auto relative hidden rounded-control border border-line bg-panel px-2.5 py-2 pr-7 font-sans tabular-nums text-[10px] text-muted md:block" aria-label="Edge legend">
      <button type="button" onClick={() => setCollapsed(true)} aria-expanded aria-controls="edge-legend" aria-label="Hide legend" title="Hide legend"
        className="absolute top-1.5 right-1.5 grid h-5 w-5 place-items-center rounded text-muted hover:bg-raised hover:text-fg">
        <ChevronUp size={12} aria-hidden />
      </button>
      {edgeLegend(palette).map(([label, color, dashed]) => (
        <div key={label} className="flex items-center gap-2 leading-5">
          <svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke={color} strokeWidth="2" strokeDasharray={dashed ? '4 3' : undefined} /></svg>
          {label}
        </div>
      ))}
      <div className="mt-1 text-[9.5px]">Select a node to trace its links</div>
    </div>
  );
}

function Canvas({ evaluation, status }: { evaluation: Evaluation; status?: ReactNode }) {
  const theme = useTheme();
  const palette = PALETTE[theme];
  const edgeColor = (kind: string) => ({ data: palette.edge.data, control: palette.edge.control, deploy: palette.edge.deploy, source: palette.edge.deploy })[kind] ?? palette.edge.other;
  const arch = useArchitectureStore((s) => s.arch);
  const selectedNodeId = useArchitectureStore((s) => s.selectedNodeId);
  const selectedEdgeId = useArchitectureStore((s) => s.selectedEdgeId);
  const selectedAnnotationId = useArchitectureStore((s) => s.selectedAnnotationId);
  const wrapper = useRef<HTMLDivElement>(null);
  /** Boxes and labels inside a zone at drag start, so they move with it. */
  const carried = useRef<{ zone: string; start: { x: number; y: number }; nodes: Map<string, { x: number; y: number }>; notes: Map<string, { x: number; y: number }> } | null>(null);
  const { screenToFlowPosition, fitView } = useReactFlow();
  const alignAll = useCallback(() => {
    const store = useArchitectureStore.getState();
    const moves = alignLayout(store.arch.nodes, { width: NODE_W, height: NODE_H });
    if (!moves.length) return;
    store.moveNodes(moves, true); // one undo step
    setTimeout(() => fitView({ padding: '48px', maxZoom: 1.1, duration: 250 }), 60);
  }, [fitView]);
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

  const annotations = arch.annotations ?? [];
  const annotationIds = useMemo(() => new Set(annotations.map((a) => a.id)), [annotations]);
  const annotationNodes: (ZoneFlowNode | TextFlowNode)[] = annotations.map((a) => ({
    id: a.id,
    type: a.kind,
    position: a.position,
    width: a.width,
    height: a.height,
    selected: a.id === selectedAnnotationId,
    zIndex: a.kind === 'zone' ? -1 : 5,
    data: { annotation: a },
    ariaLabel: a.kind === 'zone' ? `Zone ${a.text}` : `Label ${a.text}`,
  }));

  const addAnnotation = useCallback((kind: 'zone' | 'text') => {
    const r = wrapper.current?.getBoundingClientRect();
    const c = screenToFlowPosition({ x: (r?.left ?? 0) + (r?.width ?? 800) / 2, y: (r?.top ?? 0) + (r?.height ?? 600) / 2 });
    const [w, h] = kind === 'zone' ? [280, 360] : [200, 40];
    useArchitectureStore.getState().addAnnotation(kind, { x: Math.round((c.x - w / 2) / GRID) * GRID, y: Math.round((c.y - h / 2) / GRID) * GRID });
  }, [screenToFlowPosition]);

  const onNodeDragStart = useCallback((_: unknown, node: Node) => {
    const store = useArchitectureStore.getState();
    store.apply((a) => a, true); // one undo snapshot per drag
    const zone = (store.arch.annotations ?? []).find((a) => a.id === node.id && a.kind === 'zone');
    if (!zone) { carried.current = null; return; }
    const inside = (p: { x: number; y: number }, w: number, h: number) =>
      p.x >= zone.position.x && p.y >= zone.position.y && p.x + w <= zone.position.x + zone.width && p.y + h <= zone.position.y + zone.height;
    carried.current = {
      zone: zone.id,
      start: zone.position,
      nodes: new Map(store.arch.nodes.filter((n) => inside(n.position, NODE_W, NODE_H)).map((n) => [n.id, n.position])),
      notes: new Map((store.arch.annotations ?? []).filter((a) => a.kind === 'text' && inside(a.position, a.width, a.height)).map((a) => [a.id, a.position])),
    };
  }, []);

  const nodes: FlowNode[] = [...annotationNodes, ...arch.nodes.map((n): ArchFlowNode => ({
    id: n.id,
    type: 'arch',
    position: n.position,
    selected: n.id === selectedNodeId,
    measured: measured.current.get(n.id),
    data: { label: nodeLabel(n), type: n.type, severity: severityByNode.get(n.id)?.severity ?? null, issues: severityByNode.get(n.id)?.issues ?? 0 },
    ariaLabel: `${nodeLabel(n)} component`,
  }))];

  const positions = new Map(arch.nodes.map((n) => [n.id, n.position]));
  const edges: Edge[] = evaluation.graph.edges.map((e) => {
    const color = !e.valid ? palette.edge.invalid : edgeColor(e.kind);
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
      labelStyle: { fill: palette.edgeLabel.text, fontSize: 10, fontFamily: 'var(--font-sans)' },
      labelBgStyle: { fill: palette.edgeLabel.bg },
      labelBgPadding: [5, 3] as [number, number],
      labelBgBorderRadius: 4,
    };
  });

  const onNodesChange = useCallback((changes: NodeChangeset<FlowNode>) => {
    const store = useArchitectureStore.getState();
    const isNote = (id: string) => annotationIds.has(id);
    for (const d of changes.getByType('dimensions')) {
      if (!d.dimensions) continue;
      if (isNote(d.id)) {
        if (d.resizing || d.setAttributes) store.updateAnnotation(d.id, { width: Math.round(d.dimensions.width), height: Math.round(d.dimensions.height) }, false);
      } else measured.current.set(d.id, d.dimensions);
    }
    for (const s of changes.getByType('select')) if (s.selected) { if (isNote(s.id)) store.selectAnnotation(s.id); else store.select(s.id); }
    const all = changes.getByType('position').filter((p) => p.position).map((p) => ({ id: p.id, position: p.position! }));
    // Undo snapshot is taken once at drag start (onNodeDragStart), not per pixel.
    const noteMoves = all.filter((m) => isNote(m.id));
    const nodeMoves = all.filter((m) => !isNote(m.id));
    const c = carried.current;
    const zoneMove = c && noteMoves.find((m) => m.id === c.zone);
    if (c && zoneMove) {
      const dx = zoneMove.position.x - c.start.x;
      const dy = zoneMove.position.y - c.start.y;
      for (const [id, p] of c.nodes) if (!nodeMoves.some((m) => m.id === id)) nodeMoves.push({ id, position: { x: p.x + dx, y: p.y + dy } });
      for (const [id, p] of c.notes) if (!noteMoves.some((m) => m.id === id)) noteMoves.push({ id, position: { x: p.x + dx, y: p.y + dy } });
    }
    if (noteMoves.length) store.moveAnnotations(noteMoves);
    if (nodeMoves.length) store.moveNodes(nodeMoves, false);
    const removed = changes.getByType('remove').map((r) => r.id);
    if (removed.some(isNote)) store.removeAnnotations(removed.filter(isNote));
    if (removed.some((id) => !isNote(id))) store.removeNodes(removed.filter((id) => !isNote(id)));
  }, [annotationIds]);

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
    <div ref={wrapper} className="relative h-full w-full" onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG_MIME)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }} onDrop={onDrop}>
      <ReactFlow<FlowNode, Edge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeDragStart={onNodeDragStart}
        onNodeDragStop={() => { carried.current = null; }}
        elevateNodesOnSelect={false}
        snapToGrid
        snapGrid={[GRID, GRID]}
        onPaneClick={() => useArchitectureStore.getState().select(null)}
        connectionMode={ConnectionMode.Loose}
        deleteKeyCode={['Backspace', 'Delete']}
        forceColorMode={theme}
        fitView
        fitViewOptions={{ padding: '48px', maxZoom: 1.1 }}
        minZoom={0.2}
        proOptions={{ hideAttribution: true }}
        aria-label="Architecture canvas"
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} />
        <Controls showInteractive={false} position="bottom-left" />
        {arch.nodes.length > 1 && (
          <Panel position="bottom-left" className="!mb-3 !ml-14">
            <NodeFinder nodes={arch.nodes.map((n) => ({ id: n.id, label: nodeLabel(n), type: n.type, x: n.position.x, y: n.position.y }))} />
          </Panel>
        )}
        {/* One top bar for the legend, the design status and the canvas tools, so they never overlap.
            When the canvas is narrow (side panel open) the status moves to a second row. */}
        <Panel position="top-left" className="!pointer-events-none !m-0 !right-0 @container">
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 p-3">
            {/* Wide: legend · status · tools in one row. Medium: status under the tools. Narrow: one item per row. */}
            <div className="col-[1] row-[1] @max-[60rem]:row-[1/3] @max-[36rem]:col-[1/4] @max-[36rem]:row-[2] @max-[36rem]:justify-self-start">{arch.edges.length > 0 && <EdgeLegend palette={palette} />}</div>
            {status && (
              <div className="col-[2] row-[1] justify-self-center @max-[60rem]:col-[2/4] @max-[60rem]:row-[2] @max-[60rem]:justify-self-end @max-[36rem]:col-[1/4] @max-[36rem]:row-[3] @max-[36rem]:justify-self-start">
                {status}
              </div>
            )}
            <div className="pointer-events-auto col-[3] row-[1] flex gap-1.5 @max-[36rem]:col-[1/4] @max-[36rem]:justify-self-end">
          <button onClick={() => addAnnotation('zone')} title="Add a coloured zone to group components (drag it to move everything inside)"
            className="flex items-center gap-1.5 rounded-control border border-line bg-panel px-2.5 py-1.5 text-[12.5px] text-soft shadow-card hover:border-line-strong hover:text-fg">
            <SquareDashed size={14} /> Zone
          </button>
          <button onClick={() => addAnnotation('text')} title="Add a text label"
            className="flex items-center gap-1.5 rounded-control border border-line bg-panel px-2.5 py-1.5 text-[12.5px] text-soft shadow-card hover:border-line-strong hover:text-fg">
            <Type size={14} /> Text
          </button>
          {arch.nodes.length > 1 && (
            <button onClick={alignAll} title="Snap boxes into rows and columns and remove overlaps (undo with Ctrl+Z)"
              className="flex items-center gap-1.5 rounded-control border border-line bg-panel px-2.5 py-1.5 text-[12.5px] text-soft shadow-card hover:border-line-strong hover:text-fg">
              <LayoutGrid size={14} /> Align
            </button>
          )}
            </div>
          </div>
        </Panel>
        {(arch.nodes.length > 0 || annotations.length > 0) && <MiniMap pannable zoomable className="!hidden md:!block" nodeColor={(n) => { if (n.type === 'zone') return `${ANNOTATION_HEX[(n as ZoneFlowNode).data.annotation.color]}33`; if (n.type === 'text') return 'transparent'; const c = getComponent((n.data as ArchNodeData).type)?.category; return c ? palette.cat[CATEGORY_GROUP[c]] : palette.muted; }} />}
      </ReactFlow>
      {!arch.nodes.length && !annotations.length && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center">
          <div className="max-w-sm text-sm text-muted">
            <p className="font-semibold tracking-tight text-xl text-soft">No components yet</p>
            <p className="mt-2">Drag components from the library onto the canvas, or tap them on mobile. To connect two components, drag from a handle on one to the other. Data flows left to right.</p>
          </div>
        </div>
      )}
    </div>
  );
}

/** Finds a component by name or type, selects it and centres the view on it. */
function NodeFinder({ nodes }: { nodes: { id: string; label: string; type: string; x: number; y: number }[] }) {
  const { setCenter } = useReactFlow();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const matches = nodes.filter((n) => !query || n.label.toLowerCase().includes(query) || n.type.toLowerCase().includes(query) || (getComponent(n.type)?.name.toLowerCase().includes(query) ?? false)).slice(0, 12);
  const go = (n: (typeof nodes)[number]) => {
    useArchitectureStore.getState().select(n.id);
    setCenter(n.x + NODE_W / 2, n.y + NODE_H / 2, { zoom: 1.2, duration: 300 });
    setOpen(false);
    setQ('');
  };
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-expanded={open} title="Find a component on the canvas"
        className="flex items-center gap-1.5 rounded-control border border-line bg-panel px-2.5 py-1.5 text-[12.5px] text-soft shadow-card hover:border-line-strong hover:text-fg">
        <Search size={14} /> Find
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-50 mb-1 w-64 rounded-control border border-line bg-raised p-1.5 shadow-float">
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Component name or type" aria-label="Find a component"
            onKeyDown={(e) => { if (e.key === 'Enter' && matches[0]) go(matches[0]); if (e.key === 'Escape') setOpen(false); }}
            className="w-full rounded border border-line bg-ink px-2 py-1 text-[12.5px]" />
          <ul className="mt-1 max-h-64 overflow-y-auto" role="listbox" aria-label="Matching components">
            {matches.map((n) => (
              <li key={n.id}>
                <button role="option" aria-selected={false} onClick={() => go(n)} className="block w-full truncate rounded px-2 py-1 text-left text-[12.5px] hover:bg-line">
                  {n.label} <span className="text-[10.5px] text-muted">{getComponent(n.type)?.shortName ?? n.type}</span>
                </button>
              </li>
            ))}
            {!matches.length && <li className="px-2 py-1 text-[12px] text-muted">No match</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

/** `status` is shown in the canvas top bar, between the legend and the canvas tools. */
export function ArchitectureCanvas({ evaluation, status }: { evaluation: Evaluation; status?: ReactNode }) {
  return (
    <ReactFlowProvider>
      <Canvas evaluation={evaluation} status={status} />
    </ReactFlowProvider>
  );
}
