import { useEffect, useRef } from 'react';
import type { Architecture } from '../../types';
import type { ImportReport } from '../../utils/exporters';
import { CURRENT_SCHEMA_VERSION } from '../../engine/migrations';
import { Button, SectionLabel } from '../ui';
import { tr, tx } from '../../i18n/site';

export interface PendingImport {
  fileName: string;
  architecture: Architecture;
  report: ImportReport;
}

const list = (items: string[]) => <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[12.5px] text-soft marker:text-muted">{items.map((i) => <li key={i}>{i}</li>)}</ul>;

/**
 * Shows what an import will change before it replaces the canvas. Cancel leaves the
 * current design untouched.
 */
export function ImportPreview({ pending, replacing, onConfirm, onCancel }: { pending: PendingImport; replacing: boolean; onConfirm: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const { architecture: a, report: r } = pending;
  const unsupportedTotal = r.unsupported.reduce((s, u) => s + u.count, 0);
  const clean = !r.migrated.length && !r.unsupported.length && !r.unknownProps.length && !r.invalidValues.length && !r.warnings.length;
  return (
    <dialog ref={ref} aria-labelledby="import-title" onCancel={(e) => { e.preventDefault(); onCancel(); }}
      className="m-auto w-[min(560px,92vw)] rounded-card border border-line bg-panel p-0 text-fg shadow-float backdrop:bg-black/40">
      <div className="max-h-[80vh] overflow-y-auto p-5">
        <h2 id="import-title" className="text-base font-semibold text-heading">{tr('Import “')}{a.name}”</h2>
        <p className="mt-1 text-[13px] text-soft">
          {pending.fileName}{tr(' · schema ')}{r.fromVersion}{r.fromVersion !== CURRENT_SCHEMA_VERSION ? ` → ${CURRENT_SCHEMA_VERSION}` : ''} · {a.nodes.length}{tr(' components, ')}{a.edges.length}{tr(' connections, ')}{(a.annotations ?? []).length}{tr(' notes and zones')}</p>
        <p className="mt-2 text-[12.5px] text-muted">{tr('The score, cost and findings are recalculated with this version of the Studio. Values saved in the file are not reused.')}</p>

        {clean && <p className="mt-4 text-[13px] text-ok" data-testid="import-clean">{tr('Everything in the file is supported. Nothing will be changed.')}</p>}
        {r.migrated.length > 0 && <section className="mt-4"><SectionLabel>{tr('Updated to the current format')}</SectionLabel>{list(r.migrated)}</section>}
        {r.unsupported.length > 0 && (
          <section className="mt-4" data-testid="import-unsupported">
            <SectionLabel>{tr('Not supported by this version · ')}{unsupportedTotal}</SectionLabel>
            <p className="text-[12.5px] text-soft">{tr('These stay on the canvas as placeholders with their original settings, so nothing is lost. The engine cannot evaluate them.')}</p>
            {list(r.unsupported.map((u) => `${u.type}${u.count > 1 ? ` × ${u.count}` : ''}`))}
          </section>
        )}
        {r.unknownProps.length > 0 && <section className="mt-4"><SectionLabel>{tr('Settings this version does not know (dropped)')}</SectionLabel>{list(r.unknownProps)}</section>}
        {r.invalidValues.length > 0 && <section className="mt-4"><SectionLabel>{tr('Invalid values (replaced by the default)')}</SectionLabel>{list(r.invalidValues)}</section>}
        {r.warnings.length > 0 && <section className="mt-4"><SectionLabel>{tr('Other changes')}</SectionLabel>{list(r.warnings)}</section>}
        {r.defaultsApplied > 0 && <p className="mt-4 text-[12.5px] text-muted">{r.defaultsApplied === 1 ? tr('1 setting was missing from the file and uses the default value.') : tx`${r.defaultsApplied} settings were missing from the file and use the default value.`}</p>}
      </div>
      <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
        {replacing && <span className="mr-auto text-[12px] text-muted">{tr('Replaces the current canvas (undo brings it back).')}</span>}
        <Button onClick={onCancel}>{tr('Cancel')}</Button>
        <Button variant="primary" onClick={onConfirm} autoFocus>{tr('Open design')}</Button>
      </div>
    </dialog>
  );
}
