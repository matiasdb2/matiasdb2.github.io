import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { Button } from '../ui';
import { tr } from '../../i18n/site';

/** One step of the tour. `target` is a CSS selector list; the first visible match is highlighted. */
export type TourStep = { target?: string; title: string; body: string };

export const TOUR_DONE_KEY = 'as.studio.tourDone';

export const STUDIO_TOUR: TourStep[] = [
  {
    title: tr('Welcome to the Studio'),
    body: tr('This tour shows the parts of the Studio and how to build a design with them. It takes about a minute. You can leave at any time and replay it from the Tour button in the toolbar.'),
  },
  {
    target: '[data-tour="scenario"]',
    title: tr('Choose a brief'),
    body: tr('Pick a guided scenario to design against its requirements and budget, or Free architecture to describe the workload yourself in the Brief tab.'),
  },
  {
    target: '[data-tour="library"], [data-tour="mobile-library"]',
    title: tr('Add components'),
    body: tr('The library lists Azure and Databricks services and source systems by category. Drag a component onto the canvas, or click + to add it. Search filters the list.'),
  },
  {
    target: '[data-tour="canvas"]',
    title: tr('Connect and configure'),
    body: tr('To connect two components, drag from the handle on the right of one to the handle on the left of the other: data flows left to right. Click a component to configure it. Drag the background to pan, scroll to zoom, and press Delete to remove the selected item.'),
  },
  {
    target: '[data-tour="status"]',
    title: tr('Follow the result'),
    body: tr('Errors, warnings, the illustrative monthly cost and the score update after every change. Click any of them to open the details.'),
  },
  {
    target: '[data-tour="canvas-tools"]',
    title: tr('Annotate and tidy'),
    body: tr('Zone draws a coloured area that groups components, and Text adds a label. Once there are two or more components, Align snaps them into rows and columns. Undo reverts any change.'),
  },
  {
    target: '[data-tour="panels"], [data-tour="mobile-panels"]',
    title: tr('Brief, Inspect, Validation, Cost and Score'),
    body: tr('The Brief lists the scenario requirements and suggests what to decide next. Inspect configures the selected component and explains it in its Learn tab. Validation explains each finding and how to fix it, Cost breaks down the estimate, and Score rates the design by dimension.'),
  },
  {
    target: '[data-tour="actions"]',
    title: tr('Save and export'),
    body: tr('Validate opens the findings. Save keeps the design in this browser, and Open loads a saved design or imports a JSON file. Export downloads the design as JSON, a PNG image, a Mermaid diagram, a Markdown summary or a bill of materials.'),
  },
];

type Rect = { top: number; left: number; width: number; height: number };
const PAD = 6;
const GAP = 12;
const CARD_W = 340;

function findTarget(selector?: string): Rect | null {
  if (!selector) return null;
  for (const el of document.querySelectorAll<HTMLElement>(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 };
  }
  return null;
}

/** Places the card beside the highlighted area: below, above, right or left, whichever fits; centred when nothing does. */
function place(rect: Rect | null, card: { width: number; height: number }) {
  const vw = window.innerWidth, vh = window.innerHeight;
  const clampX = (x: number) => Math.min(Math.max(GAP, x), vw - card.width - GAP);
  const clampY = (y: number) => Math.min(Math.max(GAP, y), vh - card.height - GAP);
  if (!rect) return { top: (vh - card.height) / 2, left: (vw - card.width) / 2 };
  const below = rect.top + rect.height + GAP;
  if (below + card.height <= vh - GAP) return { top: below, left: clampX(rect.left) };
  const above = rect.top - GAP - card.height;
  if (above >= GAP) return { top: above, left: clampX(rect.left) };
  const right = rect.left + rect.width + GAP;
  if (right + card.width <= vw - GAP) return { top: clampY(rect.top), left: right };
  const left = rect.left - GAP - card.width;
  if (left >= GAP) return { top: clampY(rect.top), left };
  // The target fills the screen (the canvas, for example): put the card inside it, bottom centre.
  return { top: clampY(rect.top + rect.height - card.height - GAP * 2), left: clampX(rect.left + (rect.width - card.width) / 2) };
}

/** A step-by-step guided tour: dims the page, highlights one area at a time and explains it. */
export function StudioTour({ steps, onClose }: { steps: TourStep[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [pos, setPos] = useState({ top: -9999, left: -9999 });
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = steps[i];
  const last = i === steps.length - 1;

  const measure = useCallback(() => setRect(findTarget(steps[i].target)), [steps, i]);
  useLayoutEffect(measure, [measure]);
  useEffect(() => {
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [measure]);
  useLayoutEffect(() => {
    if (card.current) setPos(place(rect, card.current.getBoundingClientRect()));
  }, [rect, i]);
  useEffect(() => { next.current?.focus(); }, [i]);

  const go = (d: number) => { const n = i + d; if (n < 0) return; if (n >= steps.length) return onClose(); setI(n); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Tab' && card.current) {
      // Keep focus inside the tour card while it is open.
      const f = [...card.current.querySelectorAll<HTMLElement>('button:not([disabled])')];
      const at = f.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-[60]" onKeyDown={onKey}>
      {/* Blocks the page underneath; the highlight is a hole cut by a large box-shadow. */}
      <div className={`absolute inset-0 ${rect ? '' : 'bg-black/50'}`} aria-hidden />
      {rect && (
        <div aria-hidden className="pointer-events-none absolute rounded-[10px] ring-2 ring-primary transition-all duration-200 ease-out"
          style={{ ...rect, boxShadow: '0 0 0 9999px rgba(10, 14, 12, 0.5)' }} />
      )}
      <div ref={card} role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body" data-testid="studio-tour"
        className="absolute rounded-card border border-line bg-panel p-5 shadow-float transition-[top,left] duration-200 ease-out"
        style={{ ...pos, width: `min(${CARD_W}px, calc(100vw - ${GAP * 2}px))` }}>
        <div className="flex items-start justify-between gap-3">
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-secondary tabular-nums">{tr('Step ')}{i + 1}{tr(' of ')}{steps.length}</p>
          <button onClick={onClose} aria-label={tr('Close the tour')} title={tr('Close the tour')} className="-mt-1 -mr-1 rounded p-1 text-muted hover:text-fg"><X size={16} /></button>
        </div>
        <h2 id="tour-title" className="mt-1.5 text-lg font-bold tracking-[-0.02em] text-heading">{step.title}</h2>
        <p id="tour-body" className="mt-2 text-[13.5px] leading-relaxed text-soft">{step.body}</p>
        <div className="mt-4 flex items-center gap-1" aria-hidden>
          {steps.map((_, k) => <span key={k} className={`h-1.5 rounded-full transition-all duration-200 ${k === i ? 'w-5 bg-primary' : 'w-1.5 bg-line-strong'}`} />)}
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button onClick={onClose} className="text-[13px] text-muted underline-offset-2 hover:text-fg hover:underline">{last ? tr('Close') : tr('Skip the tour')}</button>
          <div className="flex gap-1.5">
            {i > 0 && <Button onClick={() => go(-1)} aria-label={tr('Previous step')}><ArrowLeft size={14} />{tr(' Back')}</Button>}
            <Button ref={next} variant="primary" onClick={() => go(1)}>{last ? tr('Start designing') : i === 0 ? tr('Start the tour') : tr('Next')} {!last && <ArrowRight size={14} />}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
