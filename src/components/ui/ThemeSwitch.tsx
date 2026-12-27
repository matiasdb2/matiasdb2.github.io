import { useEffect, useRef, useState } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { setThemeMode, useThemeMode, type ThemeMode } from '../../theme';
import { tr, tx } from '../../i18n/site';

const OPTIONS: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
  { mode: 'system', label: tr('System'), icon: Monitor },
  { mode: 'light', label: tr('Light'), icon: Sun },
  { mode: 'dark', label: tr('Dark'), icon: Moon },
];

/**
 * System / Light / Dark. The choice is saved and applied before the next first paint
 * (index.html); in System mode the page keeps following the system setting.
 */
export function ThemeSwitch({ className = '' }: { className?: string }) {
  const mode = useThemeMode();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const current = OPTIONS.find((o) => o.mode === mode) ?? OPTIONS[0];
  const Icon = current.icon;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div ref={box} className={`relative ${className}`}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu"
        aria-label={tx`Theme: ${current.label}. Choose System, Light or Dark`} title={tx`Theme: ${current.label}`}
        className="inline-flex h-9 items-center gap-1.5 rounded-control border border-line px-2 text-[13px] text-soft transition-colors duration-200 hover:border-line-strong hover:text-fg">
        <Icon size={15} aria-hidden />
        <span className="hidden sm:inline">{current.label}</span>
      </button>
      {open && (
        <div role="menu" aria-label={tr('Theme')} className="absolute right-0 z-50 mt-1 w-40 rounded-control border border-line bg-panel p-1 shadow-float">
          {OPTIONS.map(({ mode: m, label, icon: OptionIcon }) => (
            <button key={m} role="menuitemradio" aria-checked={mode === m} onClick={() => { setThemeMode(m); setOpen(false); }}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] text-fg hover:bg-raised">
              <OptionIcon size={14} className="text-muted" aria-hidden />
              <span className="flex-1">{label}</span>
              {mode === m && <Check size={13} className="text-primary" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
