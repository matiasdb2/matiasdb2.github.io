/**
 * Canvas annotations: rounded zones drawn behind components, and free text labels.
 * They are React Flow nodes without handles, so they cannot be connected.
 */
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NodeResizer, NodeToolbar, Position, type Node, type NodeProps } from '@xyflow/react';
import { Trash2 } from 'lucide-react';
import type { Annotation, AnnotationColor, ZoneBoundary } from '../../types';
import { ANNOTATION_COLORS, ZONE_BOUNDARIES, ZONE_BOUNDARY_LABEL } from '../../engine/architecture';
import { useArchitectureApi } from '../../store/architecture-store';
import { tr, tx } from '../../i18n/site';

/**
 * Zone colours. The stored names stay the same (saved designs keep working); the swatches are
 * muted to sit with the Arctic Blueprint / Midnight Observatory palettes and read on both themes, since zones are drawn as
 * light tints and dashed outlines rather than solid fills.
 */
export const ANNOTATION_HEX: Record<AnnotationColor, string> = {
  blue: '#547fa5',
  orange: '#b47760',
  green: '#4f8a70',
  purple: '#8271a6',
  yellow: '#c58a3a',
  pink: '#b0697e',
  slate: '#7c857d',
};

export type AnnotationNodeData = { annotation: Annotation };
export type ZoneFlowNode = Node<AnnotationNodeData, 'zone'>;
export type TextFlowNode = Node<AnnotationNodeData, 'text'>;

/** Text that turns into an input on double-click; commits on Enter or blur. */
function EditableText({ value, onCommit, className, style, multiline = false }: { value: string; onCommit: (v: string) => void; className?: string; style?: React.CSSProperties; multiline?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (editing) { ref.current?.focus(); ref.current?.select(); } }, [editing]);
  if (!editing) {
    return (
      <div className={className} style={style} onDoubleClick={(e) => { e.stopPropagation(); setDraft(value); setEditing(true); }} title={tr('Double-click to edit')}>
        {value || <span className="opacity-50">{tr('Double-click to add text')}</span>}
      </div>
    );
  }
  const commit = () => { setEditing(false); if (draft !== value) onCommit(draft); };
  return (
    <textarea
      ref={ref}
      value={draft}
      rows={multiline ? 3 : 1}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && !(multiline && e.shiftKey)) { e.preventDefault(); commit(); }
        if (e.key === 'Escape') setEditing(false);
      }}
      aria-label={tr('Annotation text')}
      className={`nodrag nowheel w-full resize-none rounded bg-panel px-1 outline-none ring-1 ring-primary ${className ?? ''}`}
      style={style}
    />
  );
}

function Toolbar({ annotation, visible }: { annotation: Annotation; visible: boolean }) {
  const store = useArchitectureApi().getState;
  return (
    <NodeToolbar isVisible={visible} position={Position.Top} align="start" offset={8}>
      <div className="flex items-center gap-1 rounded-control border border-line bg-panel px-1.5 py-1 shadow-card" role="toolbar" aria-label={annotation.kind === 'zone' ? tr('Zone options') : tr('Label options')}>
        {ANNOTATION_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={tx`Colour ${c}`}
            aria-pressed={annotation.color === c}
            onClick={() => store().updateAnnotation(annotation.id, { color: c })}
            className={`h-4 w-4 rounded-full ring-offset-1 ring-offset-panel ${annotation.color === c ? 'ring-2 ring-fg' : 'hover:ring-1 hover:ring-soft'}`}
            style={{ background: ANNOTATION_HEX[c] }}
          />
        ))}
        {annotation.kind === 'text' && (
          <div className="ml-1 flex border-l border-line pl-1">
            {(['sm', 'md', 'lg'] as const).map((s) => (
              <button key={s} type="button" onClick={() => store().updateAnnotation(annotation.id, { size: s })}
                className={`rounded px-1.5 text-[11px] ${annotation.size === s ? 'bg-raised text-fg' : 'text-muted hover:text-fg'}`}>
                {s.toUpperCase()}
              </button>
            ))}
          </div>
        )}
        {annotation.kind === 'zone' && (
          <select
            aria-label={tr('Boundary type')}
            title={tr('What this zone stands for. A zone is a drawing: it does not enforce anything by itself.')}
            value={annotation.boundary ?? ''}
            onChange={(e) => store().updateAnnotation(annotation.id, { boundary: (e.target.value || undefined) as ZoneBoundary | undefined })}
            className="ml-1 max-w-[150px] rounded border border-line bg-panel px-1 py-0.5 text-[11px] text-soft"
          >
            <option value="">{tr('No boundary')}</option>
            {ZONE_BOUNDARIES.map((b) => <option key={b} value={b}>{ZONE_BOUNDARY_LABEL[b]}</option>)}
          </select>
        )}
        <button type="button" aria-label={tr('Delete')} onClick={() => store().removeAnnotations([annotation.id])} className="ml-1 rounded p-0.5 text-muted hover:text-err">
          <Trash2 size={13} />
        </button>
      </div>
    </NodeToolbar>
  );
}

/** One undo snapshot per resize gesture, taken in the store the canvas is editing. */
function useStartResize() {
  const api = useArchitectureApi();
  return () => api.getState().apply((a) => a, true);
}

export const ZoneNode = memo(function ZoneNode({ data, selected }: NodeProps<ZoneFlowNode>) {
  const a = data.annotation;
  const hex = ANNOTATION_HEX[a.color];
  const api = useArchitectureApi();
  const startResize = useStartResize();
  return (
    <>
      <Toolbar annotation={a} visible={!!selected} />
      <NodeResizer isVisible={!!selected} minWidth={120} minHeight={80} color={hex} onResizeStart={startResize} lineClassName="!border-transparent" handleClassName="!h-2.5 !w-2.5 !rounded-full" />
      <div
        data-testid="canvas-zone"
        className="h-full w-full rounded-2xl"
        style={{
          background: `color-mix(in srgb, ${hex} 9%, transparent)`,
          border: `1.5px ${selected ? 'solid' : 'dashed'} color-mix(in srgb, ${hex} ${selected ? 80 : 45}%, transparent)`,
        }}
      >
        <EditableText
          value={a.text}
          onCommit={(text) => api.getState().updateAnnotation(a.id, { text })}
          className="px-3.5 pt-2.5 text-[12px] font-semibold uppercase tracking-wider"
          style={{ color: `color-mix(in srgb, ${hex} 75%, var(--color-fg))` }}
        />
        {a.boundary && (
          <div className="px-3.5 text-[10.5px] text-muted" data-testid="zone-boundary" title={tr('Diagram only: network, identity and data controls do the enforcing.')}>{tr('Boundary: ')}{ZONE_BOUNDARY_LABEL[a.boundary]}
          </div>
        )}
      </div>
    </>
  );
});

const TEXT_SIZE = { sm: 'text-[12px]', md: 'text-[15px] font-medium', lg: 'text-[22px] font-semibold tracking-tight' } as const;

export const TextNode = memo(function TextNode({ data, selected }: NodeProps<TextFlowNode>) {
  const a = data.annotation;
  const api = useArchitectureApi();
  const startResize = useStartResize();
  const color = a.color === 'slate' ? 'var(--color-fg)' : `color-mix(in srgb, ${ANNOTATION_HEX[a.color]} 80%, var(--color-fg))`;
  // Long notes never clip silently: the box scrolls and offers to grow to fit the text.
  const boxRef = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const check = () => setOverflowing(el.scrollHeight > el.clientHeight + 2);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [a.text, a.size, a.width, a.height]);
  return (
    <>
      <Toolbar annotation={a} visible={!!selected} />
      <NodeResizer isVisible={!!selected} minWidth={60} minHeight={24} color="var(--color-soft)" onResizeStart={startResize} lineClassName="!border-transparent" handleClassName="!h-2 !w-2 !rounded-full" />
      <div ref={boxRef} data-testid="canvas-text" className={`nowheel h-full w-full overflow-y-auto rounded-lg px-1.5 py-1 ${selected ? 'ring-1 ring-soft/60' : ''}`}>
        <EditableText
          value={a.text}
          multiline
          onCommit={(text) => api.getState().updateAnnotation(a.id, { text })}
          className={`whitespace-pre-wrap leading-snug ${TEXT_SIZE[a.size ?? 'md']}`}
          style={{ color }}
        />
      </div>
      {overflowing && (
        <button type="button" data-testid="canvas-text-more" title={tr('This note is longer than its box')}
          onClick={() => { const el = boxRef.current; if (el) api.getState().updateAnnotation(a.id, { height: Math.ceil(el.scrollHeight + 4) }); }}
          className="nodrag absolute -bottom-2.5 right-1 rounded-full border border-line bg-panel px-2 py-px text-[10.5px] text-soft shadow-card hover:text-fg">{tr('Show all ↓')}</button>
      )}
    </>
  );
});
