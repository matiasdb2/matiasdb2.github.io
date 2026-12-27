import { useEffect, useRef, useState } from 'react';
import { Info, Plus, Search, X } from 'lucide-react';
import type { ComponentDefinition } from '../../types';
import { CATEGORY_LABELS, CATEGORY_ORDER, componentsInCategory, matchesComponentQuery } from '../../data/components';
import { useArchitectureApi } from '../../store/architecture-store';
import { Button, ComponentIcon } from '../ui';
import { DRAG_MIME } from '../architecture-canvas/ArchitectureCanvas';
import { COPYRIGHT } from '../navigation/SiteChrome';
import { tr, tx } from '../../i18n/site';

/** What a service is and why it is used, without adding it to the canvas. */
function ComponentPreview({ def, onClose, onAdd }: { def: ComponentDefinition; onClose: () => void; onAdd: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="preview-title" data-testid="component-preview"
        className="w-[min(30rem,100%)] rounded-card border border-line bg-panel p-5 shadow-float outline-none">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <ComponentIcon def={def} size={18} />
            <h2 id="preview-title" className="text-[17px] font-semibold leading-tight text-heading">{def.name}</h2>
          </div>
          <button onClick={onClose} aria-label={tr('Close')} className="-mt-1 -mr-1 rounded p-1 text-muted hover:text-fg"><X size={16} /></button>
        </div>
        <p className="mt-2 text-[14px] leading-relaxed text-soft">{def.tagline}</p>
        <p className="mt-3 text-[13.5px] leading-relaxed text-soft">{def.learn.what}</p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-soft">{def.learn.why}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="font-sans text-[11px] uppercase tracking-[0.06em] text-muted">{CATEGORY_LABELS[def.category]}</span>
          <div className="flex gap-2">
            <Button onClick={onClose}>{tr('Close')}</Button>
            <Button variant="primary" onClick={onAdd}><Plus size={14} />{tr(' Add to canvas')}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** `allowedTypes`, when given, limits the list to those component types (Story Mode's unlocked palette). */
export function ComponentLibrary({ highlight = [], onAdded, allowedTypes }: { highlight?: string[]; onAdded?: () => void; allowedTypes?: readonly string[] }) {
  const api = useArchitectureApi();
  const [q, setQ] = useState('');
  const [preview, setPreview] = useState<ComponentDefinition | null>(null);
  // Said aloud and shown: adding from the library is not otherwise visible to keyboard or screen-reader users.
  const [added, setAdded] = useState<string | null>(null);
  const add = (def: ComponentDefinition) => {
    api.getState().addNode(def.type);
    setAdded(tx`Added ${def.name}. It is selected on the canvas.`);
    onAdded?.();
  };
  const query = q.trim();
  const groups = CATEGORY_ORDER.map((cat) => ({ cat, items: componentsInCategory(cat).filter((c) => (!allowedTypes || allowedTypes.includes(c.type)) && matchesComponentQuery(c, query)) })).filter((g) => g.items.length);
  return (
    <div className="flex h-full flex-col" aria-label={tr('Component library')}>
      <div className="border-b border-line p-3">
        <label className="flex items-center gap-2 rounded-control border border-line bg-ink px-2 py-1.5 focus-within:border-primary">
          <Search size={14} className="text-muted" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Search services or tasks')} aria-label={tr('Search components')} className="w-full bg-transparent text-sm outline-none placeholder:text-muted" />
          {q && <button type="button" onClick={() => setQ('')} aria-label={tr('Clear search')} className="rounded p-0.5 text-muted hover:text-fg"><X size={13} /></button>}
        </label>
        <p className={`text-[11px] leading-relaxed text-soft ${added ? 'mt-2' : ''}`} role="status" aria-live="polite" data-testid="library-status">{added}</p>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">{tr('Start with your sources, then add ingestion, storage and serving. Drag onto the canvas, or use ')}<Plus size={10} className="inline" aria-hidden />.</p>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {!groups.length && (
          <div className="px-2 py-6 text-center" data-testid="library-no-match">
            <p className="text-[13px] font-medium text-fg">{tr('No service matches “')}{query}”.</p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">{tr('Try a task such as “store files”, “streaming” or “dashboards”, or browse the categories.')}</p>
            <Button variant="subtle" className="mt-3" onClick={() => setQ('')}>{tr('Clear search')}</Button>
          </div>
        )}
        {groups.map(({ cat, items }) => (
          <div key={cat} className="mb-3">
            <div className="px-2 pb-1 font-sans tabular-nums text-[10.5px] uppercase tracking-wider text-muted">{CATEGORY_LABELS[cat]}</div>
            {items.map((c) => (
              <div
                key={`${cat}-${c.type}`}
                draggable
                onDragStart={(e) => { e.dataTransfer.setData(DRAG_MIME, c.type); e.dataTransfer.effectAllowed = 'copy'; }}
                className={`group flex cursor-grab items-center gap-2 rounded-control px-2 py-1.5 hover:bg-raised ${highlight.includes(c.type) ? 'ring-1 ring-primary/50' : ''}`}
                title={c.tagline}
              >
                <ComponentIcon def={c} size={15} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px]">{c.shortName}</div>
                  <div className="truncate text-[10.5px] text-muted">{c.formerly ? tx`formerly ${c.formerly} · ` : ''}{c.tagline}</div>
                </div>
                <button type="button" aria-label={tx`Learn more about ${c.name}`} onClick={() => setPreview(c)} className="rounded p-1 text-muted opacity-60 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-line hover:text-fg">
                  <Info size={14} />
                </button>
                <button type="button" aria-label={tx`Add ${c.name}`} onClick={() => add(c)} className="rounded p-1 text-muted hover:bg-line hover:text-fg">
                  <Plus size={14} />
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="border-t border-line px-3 py-2 text-[10.5px] text-muted">{COPYRIGHT}</p>
      {preview && <ComponentPreview def={preview} onClose={() => setPreview(null)} onAdd={() => { add(preview); setPreview(null); }} />}
    </div>
  );
}
