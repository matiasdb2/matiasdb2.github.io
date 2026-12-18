import { useState } from 'react';
import { Search, Plus } from 'lucide-react';
import { CATEGORY_LABELS, CATEGORY_ORDER, componentsInCategory } from '../../data/components';
import { useArchitectureStore } from '../../store/architecture-store';
import { ComponentIcon } from '../ui';
import { DRAG_MIME } from '../architecture-canvas/ArchitectureCanvas';
import { COPYRIGHT } from '../navigation/SiteChrome';

export function ComponentLibrary({ highlight = [], onAdded }: { highlight?: string[]; onAdded?: () => void }) {
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  return (
    <div className="flex h-full flex-col" aria-label="Component library">
      <div className="border-b border-line p-3">
        <label className="flex items-center gap-2 rounded-control border border-line bg-ink px-2 py-1.5 focus-within:border-primary">
          <Search size={14} className="text-muted" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search components" aria-label="Search components" className="w-full bg-transparent text-sm outline-none placeholder:text-muted" />
        </label>
        <p className="mt-2 text-[11px] text-muted">Start with your sources, then drag ingestion, storage and serving onto the canvas (or click <Plus size={10} className="inline" />).</p>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {CATEGORY_ORDER.map((cat) => {
          const items = componentsInCategory(cat).filter((c) => !query || `${c.name} ${c.shortName} ${c.formerly ?? ''} ${c.tagline}`.toLowerCase().includes(query));
          if (!items.length) return null;
          return (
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
                    {c.formerly && <div className="truncate text-[10.5px] text-muted">formerly {c.formerly}</div>}
                  </div>
                  <button
                    type="button"
                    aria-label={`Add ${c.name}`}
                    onClick={() => { useArchitectureStore.getState().addNode(c.type); onAdded?.(); }}
                    className="rounded p-1 text-muted hover:bg-line hover:text-fg"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <p className="border-t border-line px-3 py-2 text-[10.5px] text-muted">{COPYRIGHT}</p>
    </div>
  );
}
