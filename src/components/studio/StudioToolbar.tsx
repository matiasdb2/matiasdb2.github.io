import { useRef, useState } from 'react';
import { CircleHelp, Download, FolderOpen, PanelRightClose, PanelRightOpen, Redo2, Save, ShieldCheck, Undo2, Upload, FilePlus } from 'lucide-react';
import { toPng } from 'html-to-image';
import { getViewportForBounds } from '@xyflow/react';
import { SCENARIOS, SCENARIO_DIFFICULTIES } from '../../data/scenarios';
import type { Evaluation } from '../../engine/evaluate';
import { persistence, useArchitectureStore } from '../../store/architecture-store';
import { downloadDataUrl, downloadText, parseArchitectureJSON, slug, toBillOfMaterials, toJSON, toMermaid, toSummary } from '../../utils/exporters';
import { NODE_H, NODE_W } from '../architecture-canvas/ArchitectureCanvas';
import { Button } from '../ui';
import { ThemeSwitch } from '../ui/ThemeSwitch';
import { ImportPreview, type PendingImport } from './ImportPreview';
import { PALETTE, getTheme } from '../../theme';
import { siteNumberLocale, tr, tx } from '../../i18n/site';

async function exportPng(name: string) {
  const arch = useArchitectureStore.getState().arch;
  const viewport = document.querySelector<HTMLElement>('.react-flow__viewport');
  const boxes = [
    ...arch.nodes.map((n) => ({ ...n.position, w: NODE_W, h: NODE_H })),
    ...(arch.annotations ?? []).map((a) => ({ ...a.position, w: a.width, h: a.height })),
  ];
  if (!viewport || !boxes.length) return;
  const x0 = Math.min(...boxes.map((b) => b.x));
  const y0 = Math.min(...boxes.map((b) => b.y));
  const bounds = { x: x0, y: y0, width: Math.max(...boxes.map((b) => b.x + b.w)) - x0, height: Math.max(...boxes.map((b) => b.y + b.h)) - y0 };
  const width = Math.min(3000, Math.max(1200, bounds.width + 200));
  const height = Math.min(2000, Math.max(700, bounds.height + 200));
  const vp = getViewportForBounds(bounds, width, height, 0.2, 2, 0.1);
  const url = await toPng(viewport, {
    backgroundColor: PALETTE[getTheme()].ink,
    width,
    height,
    style: { width: `${width}px`, height: tx`${height}px`, transform: tx`translate(${vp.x}px, ${vp.y}px) scale(${vp.zoom})` },
  });
  downloadDataUrl(`${name}.png`, url);
}

/** Present on desktop only, where the side panel sits to the right of the canvas. */
type SidePanelControl = { collapsed: boolean; toggle: () => void };

export function StudioToolbar({ evaluation, onValidate, onTour, flash, panel }: { evaluation: Evaluation; onValidate: () => void; onTour: () => void; flash: (msg: string) => void; panel?: SidePanelControl }) {
  const arch = useArchitectureStore((s) => s.arch);
  const canUndo = useArchitectureStore((s) => s.past.length > 0);
  const canRedo = useArchitectureStore((s) => s.future.length > 0);
  const store = useArchitectureStore.getState;
  const fileRef = useRef<HTMLInputElement>(null);
  const [savesOpen, setSavesOpen] = useState(false);
  const [pending, setPending] = useState<PendingImport | null>(null);
  // Real save state: the design changed since it was last written to this browser.
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const dirty = !savedAt || arch.updatedAt > savedAt;
  const name = slug(arch.name);

  const exports: [string, () => void | Promise<void>][] = [
    [tr('Architecture JSON'), () => downloadText(`${name}.json`, toJSON(arch, evaluation), 'application/json')],
    [tr('Diagram PNG'), () => exportPng(name).catch(() => flash(tr('PNG export failed')))],
    [tr('Mermaid diagram'), () => downloadText(`${name}.mmd`, toMermaid(arch, evaluation))],
    [tr('Architecture summary (Markdown)'), () => downloadText(`${name}-summary.md`, toSummary(arch, evaluation), 'text/markdown')],
    [tr('Bill of materials (CSV)'), () => downloadText(`${name}-bom.csv`, toBillOfMaterials(arch, evaluation), 'text/csv')],
  ];

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line bg-panel px-3 py-2">
      <input aria-label={tr('Architecture name')} value={arch.name} onChange={(e) => store().setName(e.target.value)} className="hidden min-w-0 max-w-64 flex-1 rounded sm:block border border-transparent bg-transparent px-1.5 py-1 text-sm font-medium hover:border-line focus:border-line" />
      <span className="hidden rounded border border-line px-1.5 py-0.5 font-sans text-[10.5px] uppercase tracking-[0.06em] text-muted md:inline" title={arch.scenarioId ? tr('Evaluated against a guided scenario brief') : tr('No scenario: the workload profile in the Brief tab is used')}>
        {arch.scenarioId ? tr('Guided') : tr('Free')}
      </span>
      <select aria-label={tr('Scenario')} data-tour="scenario" value={arch.scenarioId ?? ''} className="max-w-60 rounded-control border border-line bg-ink px-2 py-1.5 text-[13px]"
        onChange={(e) => {
          const id = e.target.value || null;
          if (arch.nodes.length && !confirm(tr('Switch scenario? Your current design stays on the canvas and will be evaluated against the new brief.'))) return;
          store().apply((a) => ({ ...a, scenarioId: id, mode: id ? 'guided' : 'free' }));
        }}>
        <option value="">{tr('Free architecture')}</option>
        {SCENARIO_DIFFICULTIES.map((d) => (
          <optgroup key={d} label={tr(d, 'difficulty')}>
            {SCENARIOS.filter((s) => s.difficulty === d).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </optgroup>
        ))}
      </select>
      <div className="flex items-center gap-1">
        <Button variant="subtle" aria-label={tr('Undo')} title={tr('Undo (Ctrl+Z)')} disabled={!canUndo} onClick={() => store().undo()}><Undo2 size={15} /></Button>
        <Button variant="subtle" aria-label={tr('Redo')} title={tr('Redo (Ctrl+Shift+Z)')} disabled={!canRedo} onClick={() => store().redo()}><Redo2 size={15} /></Button>
        <Button variant="subtle" onClick={onTour} title={tr('Take the Studio tour')}><CircleHelp size={15} />{tr(' Tour')}</Button>
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-1.5" data-tour="actions">
        <span data-testid="save-state" aria-live="polite" className={`hidden font-sans text-[11px] tabular-nums sm:inline ${dirty ? 'text-warn' : 'text-muted'}`}>
          {dirty ? tr('Unsaved changes') : tx`Saved ${new Date(savedAt!).toLocaleTimeString(siteNumberLocale(), { hour: '2-digit', minute: '2-digit' })}`}
        </span>
        <Button variant="primary" onClick={onValidate}><ShieldCheck size={15} />{tr(' Validate')}</Button>
        <Button onClick={() => { const ok = persistence.save(arch); if (ok) setSavedAt(new Date().toISOString()); flash(ok ? tr('Saved to this browser') : tr('Could not save (storage unavailable)')); }}><Save size={15} />{tr(' Save')}</Button>
        <div className="relative">
          <Button onClick={() => setSavesOpen(!savesOpen)} aria-expanded={savesOpen}><FolderOpen size={15} />{tr(' Open')}</Button>
          {savesOpen && (
            <div className="absolute right-0 z-50 mt-1 w-72 rounded-control border border-line bg-raised p-1 shadow-float" role="menu">
              {persistence.listSaves().length === 0 && <p className="p-2 text-[12.5px] text-muted">{tr('No saved architectures in this browser yet.')}</p>}
              {persistence.listSaves().map((s) => (
                <div key={s.id} className="flex items-center gap-1 rounded hover:bg-line">
                  <button role="menuitem" className="flex-1 px-2 py-1.5 text-left text-[13px]" onClick={() => { const a = persistence.load(s.id); if (a) { store().loadArchitecture(a); setSavedAt(new Date().toISOString()); } setSavesOpen(false); flash(tx`Loaded "${s.name}"`); }}>
                    {s.name}<span className="block font-sans tabular-nums text-[10.5px] text-muted">{new Date(s.savedAt).toLocaleString(siteNumberLocale())}</span>
                  </button>
                  <button className="px-2 text-[11px] text-muted hover:text-err" aria-label={tx`Delete ${s.name}`} onClick={() => { persistence.remove(s.id); setSavesOpen(false); }}>✕</button>
                </div>
              ))}
              <button role="menuitem" className="mt-1 flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] hover:bg-line" onClick={() => { fileRef.current?.click(); setSavesOpen(false); }}><Upload size={14} />{tr(' Import JSON file…')}</button>
              <button role="menuitem" className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] hover:bg-line" onClick={() => { if (!arch.nodes.length || confirm(tr('Start a new blank architecture? Unsaved changes stay in undo history.'))) store().newArchitecture(arch.scenarioId ? 'guided' : 'free', arch.scenarioId); setSavesOpen(false); }}><FilePlus size={14} />{tr(' New blank canvas')}</button>
            </div>
          )}
        </div>
        <details className="relative">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-control border border-line px-2.5 py-1.5 text-[13px] font-medium hover:border-line-strong"><Download size={15} />{tr(' Export')}</summary>
          <div className="absolute right-0 z-50 mt-1 w-64 rounded-control border border-line bg-raised p-1 shadow-float" role="menu">
            {exports.map(([label, fn]) => (
              <button key={label} role="menuitem" className="block w-full rounded px-2 py-1.5 text-left text-[13px] hover:bg-line"
                onClick={async (e) => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; await fn(); }}>{label}</button>
            ))}
          </div>
        </details>
        <ThemeSwitch className="ml-1" />
        {panel && (
          <Button variant="subtle" className="ml-1" onClick={panel.toggle} aria-controls="studio-side-panel" aria-expanded={!panel.collapsed}
            aria-label={panel.collapsed ? tr('Show side panel') : tr('Hide side panel')} title={panel.collapsed ? tr('Show side panel (Brief, Inspect, Validation, Cost, Score)') : tr('Hide side panel to give the canvas more room')}>
            {panel.collapsed ? <PanelRightOpen size={16} /> : <PanelRightClose size={16} />}
          </Button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label={tr('Import architecture JSON')}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const result = parseArchitectureJSON(await file.text());
          if (!result.ok) return flash(result.error);
          setPending({ fileName: file.name, architecture: result.architecture, report: result.report });
        }} />
      {pending && (
        <ImportPreview pending={pending} replacing={arch.nodes.length > 0 || (arch.annotations ?? []).length > 0}
          onCancel={() => { setPending(null); flash(tr('Import cancelled; the canvas is unchanged')); }}
          onConfirm={() => { store().loadArchitecture(pending.architecture); setSavedAt(new Date().toISOString()); setPending(null); flash(tr('Architecture imported')); }} />
      )}
    </div>
  );
}
