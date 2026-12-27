import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react';
import {
  Background, BackgroundVariant, ConnectionMode, Controls, Handle, MarkerType, MiniMap, Panel, Position, ReactFlow,
  ReactFlowProvider, useReactFlow, useViewportStore, type Connection, type Edge, type EdgeChangeset, type Node, type NodeChangeset, type NodeProps,
} from '@xyflow/react';
import type { Severity } from '../../types';
import { reducedMotion } from '../../motion';
import { getComponent } from '../../data/components';
import { nodeLabel } from '../../engine/architecture';
import type { Evaluation } from '../../engine/evaluate';
import { useArch, useArchitectureApi } from '../../store/architecture-store';
import { ComponentIcon, SEVERITY_STYLE } from '../ui';
import { CATEGORY_GROUP, PALETTE, categoryColor, useTheme, type Palette } from '../../theme';
import { ChevronDown, ChevronUp, CircleHelp, LayoutGrid, Search, SquareDashed, Type } from 'lucide-react';
import { ANNOTATION_HEX, TextNode, ZoneNode, type TextFlowNode, type ZoneFlowNode } from './annotations';
import { GRID, alignLayout } from '../../utils/align';
import { useSessionFlag } from '../../utils/use-session-flag';
import { tr, tx } from '../../i18n/site';

export const DRAG_MIME = 'application/x-architecture-component';
export const NODE_W = 196;
export const NODE_H = 58;

/** `endpoint`: this node is one end of the selected connection. */
type ArchNodeData = { label: string; type: string; layer?: string; severity: Severity | null; issues: number; endpoint?: 'from' | 'to' };
type ArchFlowNode = Node<ArchNodeData, 'arch'>;

const ArchNode = memo(function ArchNode({ data, selected }: NodeProps<ArchFlowNode>) {
  const def = getComponent(data.type);
  if (!def) {
    // A type this version does not know (imported from a newer or older file): kept, not dropped.
    return (
      <div data-testid="canvas-node-unsupported" title={tx`Not supported by this version: ${data.type}. Its settings are kept.`}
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
          <div className="truncate font-sans tabular-nums text-[10px] text-muted">{tr('unsupported · ')}{data.type}</div>
        </div>
      </div>
    );
  }
  const sev = data.severity && data.severity !== 'passed' ? SEVERITY_STYLE[data.severity] : null;
  return (
    <div
      data-testid="canvas-node"
      className={`relative flex items-center gap-2.5 rounded-lg border bg-panel px-3 py-2 shadow-card transition-[border-color,box-shadow] duration-200 ${selected ? 'border-primary ring-2 ring-primary/25' : data.endpoint ? 'border-primary ring-2 ring-primary/15' : 'border-line hover:border-line-strong'}`}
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
        <div className="flex items-center gap-1 truncate font-sans tabular-nums text-[10px] text-muted"><span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: categoryColor(def.category) }} aria-hidden />{tr(def.category, 'category')}{data.layer && <b className="font-semibold text-fg"> · {data.layer}</b>}</div>
      </div>
      {data.endpoint && (
        // Text as well as colour: which end of the selected connection this is.
        <span data-testid="endpoint-badge" className="absolute -top-2.5 left-2 rounded bg-primary px-1 font-sans text-[9.5px] font-semibold uppercase tracking-[0.06em] text-on-primary">{data.endpoint}</span>
      )}
      {sev && <span title={tx`${data.issues} issue(s)`} className={`absolute -top-1.5 -right-1.5 h-3 w-3 rounded-full ring-2 ring-ink ${sev.dot}`} />}
    </div>
  );
});

/**
 * Dot grid every 22px. Below half zoom the dots would crowd into noise, so the grid fades out.
 * The selector returns a boolean, so zooming re-renders only when it crosses the threshold.
 */
function DotGrid() {
  const far = useViewportStore((s) => s.transform[2] < 0.5);
  // Only the dots go: the canvas colour behind them stays.
  return <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color={far ? 'transparent' : undefined} />;
}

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
  [tr('Data flow'), p.edge.data, false], [tr('Orchestration'), p.edge.control, true], [tr('Deploy / source'), p.edge.deploy, true], [tr('Security, network, governance, telemetry'), p.edge.other, true], [tr('Invalid'), p.edge.invalid, false],
];

/** Edge-colour key in the top-left corner; collapses to a small "Legend" button. */
function EdgeLegend({ palette }: { palette: Palette }) {
  const [collapsed, setCollapsed] = useSessionFlag('as.studio.legendCollapsed', false);
  if (collapsed) {
    return (
      <div className="pointer-events-auto hidden md:block">
        <button type="button" onClick={() => setCollapsed(false)} aria-expanded={false} aria-controls="edge-legend" title={tr('Show the edge legend')}
          className="animate-fade-in flex items-center gap-1 rounded-control border border-line bg-panel px-2 py-1 font-sans tabular-nums text-[10.5px] text-muted hover:border-line-strong hover:text-fg">{tr('Legend ')}<ChevronDown size={12} aria-hidden />
        </button>
      </div>
    );
  }
  return (
    <div id="edge-legend" className="animate-fade-in pointer-events-auto relative hidden rounded-control border border-line bg-panel px-2.5 py-2 pr-7 font-sans tabular-nums text-[10px] text-muted md:block" aria-label={tr('Edge legend')}>
      <button type="button" onClick={() => setCollapsed(true)} aria-expanded aria-controls="edge-legend" aria-label={tr('Hide legend')} title={tr('Hide legend')}
        className="absolute top-1.5 right-1.5 grid h-5 w-5 place-items-center rounded text-muted hover:bg-raised hover:text-fg">
        <ChevronUp size={12} aria-hidden />
      </button>
      {edgeLegend(palette).map(([label, color, dashed]) => (
        <div key={label} className="flex items-center gap-2 leading-5">
          <svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke={color} strokeWidth="2" strokeDasharray={dashed ? '4 3' : undefined} /></svg>
          {label}
        </div>
      ))}
      <div className="mt-1 text-[9.5px]">{tr('Select a node to trace its links')}</div>
    </div>
  );
}

/** React Flow's own texts, for screen readers and the zoom buttons. */
const FLOW_TEXT = {
  'node.a11yDescription.default': tr('Press enter or space to select a node. You can then use the arrow keys to move the node around. Press delete to remove it and escape to cancel.'),
  'node.a11yDescription.ariaLiveMessage': ({ direction, x, y }: { direction: string; x: number; y: number }) => tx`Moved selected node ${tr(direction)}. New position, x: ${x}, y: ${y}`, // i18n: up | down | left | right
  'edge.a11yDescription.default': tr('Press enter or space to select an edge. You can then press delete to remove it or escape to cancel.'),
  'controls.ariaLabel': tr('Control Panel'),
  'controls.zoomIn.ariaLabel': tr('Zoom In'),
  'controls.zoomOut.ariaLabel': tr('Zoom Out'),
  'controls.fitView.ariaLabel': tr('Fit View'),
};

function Canvas({ evaluation, status, lessonStrip, start, connectFrom, onNodeClick, onCancelConnect, allowedTypes }: {
  evaluation: Evaluation;
  status?: ReactNode;
  lessonStrip?: ReactNode;
  start?: ReactNode;
  connectFrom?: string | null;
  onNodeClick?: (id: string) => void;
  onCancelConnect?: () => void;
  allowedTypes?: readonly string[];
}) {
  const theme = useTheme();
  const api = useArchitectureApi();
  const palette = PALETTE[theme];
  const edgeColor = (kind: string) => ({ data: palette.edge.data, control: palette.edge.control, deploy: palette.edge.deploy, source: palette.edge.deploy })[kind] ?? palette.edge.other;
  const arch = useArch((s) => s.arch);
  const selectedNodeId = useArch((s) => s.selectedNodeId);
  const selectedEdgeId = useArch((s) => s.selectedEdgeId);
  const selectedAnnotationId = useArch((s) => s.selectedAnnotationId);
  const wrapper = useRef<HTMLDivElement>(null);
  /** Boxes and labels inside a zone at drag start, so they move with it. */
  const carried = useRef<{ zone: string; start: { x: number; y: number }; nodes: Map<string, { x: number; y: number }>; notes: Map<string, { x: number; y: number }> } | null>(null);
  const { screenToFlowPosition, fitView } = useReactFlow();
  const alignAll = useCallback(() => {
    const store = api.getState();
    const moves = alignLayout(store.arch.nodes, { width: NODE_W, height: NODE_H });
    if (!moves.length) return;
    store.moveNodes(moves, true); // one undo step
    setTimeout(() => fitView({ padding: '48px', maxZoom: 1.1, duration: reducedMotion() ? 0 : 250 }), 60);
  }, [fitView, api]);
  const nodeCount = useArch((s) => s.arch.nodes.length);
  const prevCount = useRef(nodeCount);
  // Keep newly added (or loaded) nodes in view; deletions don't move the camera.
  useEffect(() => {
    if (nodeCount > prevCount.current) setTimeout(() => fitView({ padding: '48px', maxZoom: 1.1, duration: reducedMotion() ? 0 : 250 }), 60);
    prevCount.current = nodeCount;
  }, [nodeCount, fitView]);
  const measured = useRef(new Map<string, { width: number; height: number }>());
  // "Connect to…" pressed with the keyboard: go to the components, where Enter picks the destination.
  useEffect(() => {
    if (!connectFrom || !document.activeElement?.matches(':focus-visible')) return;
    const others = wrapper.current?.querySelectorAll<HTMLElement>('.react-flow__node-arch') ?? [];
    [...others].find((n) => n.dataset.id !== connectFrom)?.focus();
  }, [connectFrom]);
  const pickWithKeyboard = (e: KeyboardEvent) => {
    if (!connectFrom || (e.key !== 'Enter' && e.key !== ' ')) return;
    const id = (e.target as HTMLElement).closest<HTMLElement>('.react-flow__node-arch')?.dataset.id;
    if (!id) return;
    e.preventDefault();
    e.stopPropagation();
    onNodeClick?.(id);
  };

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
    zIndex: a.kind === 'zone' ? -10 : 5,
    data: { annotation: a },
    ariaLabel: a.kind === 'zone' ? tx`Zone ${a.text}` : tx`Label ${a.text}`,
  }));

  const addAnnotation = useCallback((kind: 'zone' | 'text') => {
    const r = wrapper.current?.getBoundingClientRect();
    const c = screenToFlowPosition({ x: (r?.left ?? 0) + (r?.width ?? 800) / 2, y: (r?.top ?? 0) + (r?.height ?? 600) / 2 });
    const [w, h] = kind === 'zone' ? [280, 360] : [200, 40];
    api.getState().addAnnotation(kind, { x: Math.round((c.x - w / 2) / GRID) * GRID, y: Math.round((c.y - h / 2) / GRID) * GRID });
  }, [screenToFlowPosition, api]);

  const onNodeDragStart = useCallback((_: unknown, node: Node) => {
    const store = api.getState();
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
  }, [api]);

  const selectedEdge = selectedEdgeId ? arch.edges.find((e) => e.id === selectedEdgeId) : undefined;
  const nodes: FlowNode[] = [...annotationNodes, ...arch.nodes.map((n): ArchFlowNode => ({
    id: n.id,
    type: 'arch',
    position: n.position,
    selected: n.id === selectedNodeId,
    // Components sit above every edge, so an edge's wide hit area never swallows a click on a
    // component it happens to cross. Layers: zones -10, edges -3…-1 (React Flow adds the
    // selected component's z to its edges: -1 + 20 = 19), components 20.
    zIndex: 20,
    measured: measured.current.get(n.id),
    // `layer` is a story-only setting, so Free Mode nodes never carry one.
    data: { label: nodeLabel(n), type: n.type, layer: typeof n.props.layer === 'string' && n.props.layer !== 'all' ? n.props.layer : undefined, severity: severityByNode.get(n.id)?.severity ?? null, issues: severityByNode.get(n.id)?.issues ?? 0, endpoint: n.id === selectedEdge?.source ? 'from' : n.id === selectedEdge?.target ? 'to' : undefined },
    ariaLabel: tx`${nodeLabel(n)} component`,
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
      ariaLabel: tx`Connection from ${e.source.label} to ${e.target.label}`,
      selected,
      zIndex: related ? -1 : primary ? -2 : -3,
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
    const store = api.getState();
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
  }, [annotationIds, api]);

  const onEdgesChange = useCallback((changes: EdgeChangeset) => {
    const store = api.getState();
    for (const s of changes.getByType('select')) if (s.selected) store.select(null, s.id);
    const removed = changes.getByType('remove').map((r) => r.id);
    if (removed.length) store.removeEdges(removed);
  }, [api]);

  const onConnect = useCallback((c: Connection) => api.getState().connect(c.source, c.target), [api]);

  const onDrop = useCallback((e: DragEvent) => {
    const type = e.dataTransfer.getData(DRAG_MIME);
    if (!type || !getComponent(type) || (allowedTypes && !allowedTypes.includes(type))) return;
    e.preventDefault();
    const p = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    api.getState().addNode(type, { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 });
  }, [screenToFlowPosition, api, allowedTypes]);

  return (
    <div ref={wrapper} className="relative h-full w-full" onKeyDownCapture={pickWithKeyboard} onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG_MIME)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }} onDrop={onDrop}>
      <ReactFlow<FlowNode, Edge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={(_, node) => onNodeClick?.(node.id)}
        onNodeDragStart={onNodeDragStart}
        onNodeDragStop={() => { carried.current = null; }}
        elevateNodesOnSelect={false}
        snapToGrid
        snapGrid={[GRID, GRID]}
        onPaneClick={() => api.getState().select(null)}
        connectionMode={ConnectionMode.Loose}
        deleteKeyCode={['Backspace', 'Delete']}
        forceColorMode={theme}
        fitView
        fitViewOptions={{ padding: '48px', maxZoom: 1.1 }}
        minZoom={0.2}
        proOptions={{ hideAttribution: true }}
        aria-label={tr('Architecture canvas')}
        ariaLabelConfig={FLOW_TEXT}
      >
        <DotGrid />
        <Controls showInteractive={false} position="bottom-left" />
        {arch.nodes.length > 1 && (
          <Panel position="bottom-left" className="!mb-3 !ml-14">
            <NodeFinder nodes={arch.nodes.map((n) => ({ id: n.id, label: nodeLabel(n), type: n.type, x: n.position.x, y: n.position.y }))} />
          </Panel>
        )}
        {/* One top bar: the legend on the left; on the right, the design status card with the canvas tools under it.
            Both sides sit in one flex row, so they never overlap; on a narrow canvas the right side
            wraps under the left instead of covering it. */}
        <Panel position="top-left" className="!pointer-events-none !m-0 !right-0">
          <div className="flex flex-wrap items-start justify-between gap-3 p-3">
            <div className="min-w-0 space-y-2">{lessonStrip}{arch.edges.length > 0 && <EdgeLegend palette={palette} />}</div>
            <div className="ml-auto flex shrink-0 flex-col items-end gap-2">
              {status}
              <div className="pointer-events-auto flex gap-1.5" data-tour="canvas-tools">
                <button onClick={() => addAnnotation('zone')} title={tr('Add a coloured zone to group components (drag it to move everything inside)')}
                  className="flex items-center gap-1.5 rounded-control border border-line bg-panel px-2.5 py-1.5 text-[12.5px] text-soft shadow-card hover:border-line-strong hover:text-fg">
                  <SquareDashed size={14} />{tr(' Zone')}</button>
                <button onClick={() => addAnnotation('text')} title={tr('Add a text label')}
                  className="flex items-center gap-1.5 rounded-control border border-line bg-panel px-2.5 py-1.5 text-[12.5px] text-soft shadow-card hover:border-line-strong hover:text-fg">
                  <Type size={14} />{tr(' Text')}</button>
                {arch.nodes.length > 1 && (
                  <button onClick={alignAll} title={tr('Snap boxes into rows and columns and remove overlaps (undo with Ctrl+Z)')}
                    className="flex items-center gap-1.5 rounded-control border border-line bg-panel px-2.5 py-1.5 text-[12.5px] text-soft shadow-card hover:border-line-strong hover:text-fg">
                    <LayoutGrid size={14} />{tr(' Align')}</button>
                )}
              </div>
            </div>
          </div>
        </Panel>
        {(arch.nodes.length > 0 || annotations.length > 0) && <MiniMap pannable zoomable className="!hidden md:!block" nodeColor={(n) => { if (n.type === 'zone') return `${ANNOTATION_HEX[(n as ZoneFlowNode).data.annotation.color]}33`; if (n.type === 'text') return 'transparent'; const c = getComponent((n.data as ArchNodeData).type)?.category; return c ? palette.cat[CATEGORY_GROUP[c]] : palette.muted; }} />}
        {connectFrom && (
          <Panel position="bottom-center" className="!mb-3">
            <div className="pointer-events-auto flex items-center gap-2 rounded-control border border-primary bg-panel px-3 py-1.5 text-[12.5px] text-soft shadow-float" role="status" data-testid="connect-banner">
              <span>{tr('Connecting from ')}<b className="text-fg">{nodeLabel(arch.nodes.find((n) => n.id === connectFrom) ?? { id: connectFrom, type: '', props: {}, position: { x: 0, y: 0 } })}</b>{tr('. Select the destination component.')}</span>
              <button type="button" onClick={onCancelConnect} className="rounded px-1.5 py-0.5 text-[12px] text-primary hover:bg-raised">{tr('Cancel')}</button>
            </div>
          </Panel>
        )}
      </ReactFlow>
      {!arch.nodes.length && !annotations.length && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center">
          {start ?? (
            <div className="max-w-sm text-sm text-muted">
              <p className="font-semibold tracking-tight text-xl text-soft">{tr('No components yet')}</p>
              <p className="mt-2">{tr('Drag components from the library onto the canvas, or tap them on mobile. To connect two components, drag from a handle on one to the other. Data flows left to right.')}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Finds a component by name or type, selects it and centres the view on it. */
function NodeFinder({ nodes }: { nodes: { id: string; label: string; type: string; x: number; y: number }[] }) {
  const { setCenter } = useReactFlow();
  const api = useArchitectureApi();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const matches = nodes.filter((n) => !query || n.label.toLowerCase().includes(query) || n.type.toLowerCase().includes(query) || (getComponent(n.type)?.name.toLowerCase().includes(query) ?? false)).slice(0, 12);
  const go = (n: (typeof nodes)[number]) => {
    api.getState().select(n.id);
    setCenter(n.x + NODE_W / 2, n.y + NODE_H / 2, { zoom: 1.2, duration: reducedMotion() ? 0 : 300 });
    setOpen(false);
    setQ('');
  };
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-expanded={open} title={tr('Find a component on the canvas')}
        className="flex items-center gap-1.5 rounded-control border border-line bg-panel px-2.5 py-1.5 text-[12.5px] text-soft shadow-card hover:border-line-strong hover:text-fg">
        <Search size={14} />{tr(' Find')}</button>
      {open && (
        <div className="absolute bottom-full left-0 z-50 mb-1 w-64 rounded-control border border-line bg-raised p-1.5 shadow-float">
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Component name or type')} aria-label={tr('Find a component')}
            onKeyDown={(e) => { if (e.key === 'Enter' && matches[0]) go(matches[0]); if (e.key === 'Escape') setOpen(false); }}
            className="w-full rounded border border-line bg-ink px-2 py-1 text-[12.5px]" />
          <ul className="mt-1 max-h-64 overflow-y-auto" role="listbox" aria-label={tr('Matching components')}>
            {matches.map((n) => (
              <li key={n.id}>
                <button role="option" aria-selected={false} onClick={() => go(n)} className="block w-full truncate rounded px-2 py-1 text-left text-[12.5px] hover:bg-line">
                  {n.label} <span className="text-[10.5px] text-muted">{getComponent(n.type)?.shortName ?? n.type}</span>
                </button>
              </li>
            ))}
            {!matches.length && <li className="px-2 py-1 text-[12px] text-muted">{tr('No match')}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

/**
 * `status` is shown at the top right of the canvas, above the canvas tools. The canvas edits the
 * store from `ArchitectureStoreContext` (the global Free Mode store by default). `allowedTypes`,
 * when given, refuses drops of any other component type.
 */
export function ArchitectureCanvas({ evaluation, status, lessonStrip, start, connectFrom, onNodeClick, onCancelConnect, allowedTypes }: {
  evaluation: Evaluation;
  status?: ReactNode;
  lessonStrip?: ReactNode;
  start?: ReactNode;
  connectFrom?: string | null;
  onNodeClick?: (id: string) => void;
  onCancelConnect?: () => void;
  allowedTypes?: readonly string[];
}) {
  return (
    <ReactFlowProvider>
      <Canvas evaluation={evaluation} status={status} lessonStrip={lessonStrip} start={start} connectFrom={connectFrom} onNodeClick={onNodeClick} onCancelConnect={onCancelConnect} allowedTypes={allowedTypes} />
    </ReactFlowProvider>
  );
}
