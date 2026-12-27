import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, useLocation } from '../../router';
import { FEEDBACK_ISSUE_URL, LINKEDIN_URL } from '../../data/feedback';
import { LanguageSwitch } from '../ui/LanguageSwitch';
import { SettingsButton } from '../ui/SettingsDialog';
import { ThemeSwitch } from '../ui/ThemeSwitch';
import { tr, tx } from '../../i18n/site';

const LINKS = [
  { to: '/studio', label: tr('Studio') },
  { to: '/scenarios', label: tr('Scenarios') },
  { to: '/about', label: tr('About') },
];

export function SiteNav() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-panel">
      <div className="mx-auto flex h-[68px] max-w-6xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight text-heading">
          <span className="grid h-7 w-7 place-items-center rounded-[7px] bg-primary font-sans tabular-nums text-[11px] text-on-primary">{tr('AS')}</span>{tr('Architecture Studio')}</Link>
        <nav aria-label={tr('Main')} className="mx-auto hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <Link key={l.to} to={l.to} aria-current={pathname === l.to ? 'page' : undefined}
              className={`text-[15px] transition-colors duration-300 ${pathname === l.to ? 'font-medium text-primary' : 'text-fg hover:text-primary'}`}>
              {l.label}
            </Link>
          ))}
          <a href={FEEDBACK_ISSUE_URL} target="_blank" rel="noopener" className="text-[15px] text-fg transition-colors duration-300 hover:text-primary">{tr('Feedback ↗')}</a>
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          {/* The Studio toolbar carries its own theme control. On a phone, the theme is in Settings. */}
          {pathname !== '/studio' && <ThemeSwitch className="hidden md:block" />}
          <LanguageSwitch />
          <SettingsButton />
          <button className="md:hidden" aria-label={open ? tr('Close menu') : tr('Open menu')} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      {open && (
        <nav aria-label={tr('Mobile')} className="border-t border-line px-6 py-2 md:hidden">
          {LINKS.map((l) => <Link key={l.to} to={l.to} className="block py-2.5 text-fg">{l.label}</Link>)}
          <a href={FEEDBACK_ISSUE_URL} target="_blank" rel="noopener" className="block py-2.5 text-fg">{tr('Feedback ↗')}</a>
        </nav>
      )}
    </header>
  );
}

export const COPYRIGHT_YEAR = new Date().getFullYear();
export const COPYRIGHT = tx`© ${COPYRIGHT_YEAR} Matias Daniel Bertuzzi. All rights reserved.`;

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-panel">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-10 text-[13px] text-muted">
        <span>© {COPYRIGHT_YEAR}{tr(' Matias Daniel Bertuzzi. All rights reserved. · Buenos Aires · Prices shown are illustrative estimates.')}</span>
        <span className="flex gap-5">
          <a href={LINKEDIN_URL} target="_blank" rel="noopener" className="transition-colors duration-300 hover:text-primary">{tr('LinkedIn ↗')}</a>
          <a href="https://github.com/matiasdb2" target="_blank" rel="noopener" className="transition-colors duration-300 hover:text-primary">{tr('GitHub ↗')}</a>
          <button type="button" data-snake-open className="underline underline-offset-2 transition-colors duration-300 hover:text-primary">{tr('Bored? Play snake.')}</button>
        </span>
      </div>
    </footer>
  );
}

/** Dialog markup consumed by public/snake.js (the original site's game, preserved). */
export function SnakeDialog() {
  useEffect(() => {
    if (document.querySelector('script[data-snake]')) return;
    (window as unknown as { SNAKE_CONFIG: object }).SNAKE_CONFIG = { supabaseUrl: '', supabaseAnonKey: '' };
    Object.assign(window, { SNAKE_TEXT: {
      'No scores yet. Be first.': tr('No scores yet. Be first.'),
      'No games on this device yet.': tr('No games on this device yet.'),
      'your name (for the board)': tr('your name (for the board)'),
      'Ready.': tr('Ready.'),
      'enter / tap to start': tr('enter / tap to start'),
      'Paused.': tr('Paused.'),
      'space to resume': tr('space to resume'),
      'New best: ': tr('New best: '),
      'Game over: ': tr('Game over: '),
      'enter / tap to play again': tr('enter / tap to play again'),
    } });
    const s = Object.assign(document.createElement('script'), { src: '/snake.js', defer: true });
    s.dataset.snake = '1';
    document.body.appendChild(s);
  }, []);
  return (
    <dialog className="snake w-[min(880px,calc(100vw-24px))] rounded-xl border border-line bg-panel p-0 text-fg" id="snake-dialog" aria-labelledby="snake-title">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 id="snake-title" className="font-semibold tracking-tight text-xl">{tr('Snake.')}</h2>
        <form method="dialog"><button className="rounded border border-line px-2 py-1 font-sans tabular-nums text-xs" aria-label={tr('Close game')}>{tr('esc ✕')}</button></form>
      </div>
      <div className="grid gap-5 p-4 md:grid-cols-[1fr_240px]">
        <div>
          <canvas id="snake-canvas" width={480} height={480} aria-label={tr('Snake game board')} className="block aspect-square w-full rounded border border-line" style={{ touchAction: 'none' }} />
          <div className="mt-2 flex justify-between font-sans tabular-nums text-xs text-muted">
            <span>{tr('score ')}<b id="snake-score" className="text-fg">0</b></span>
            <span>{tr('multiplier ')}<b id="snake-mult" className="text-fg">×1</b></span>
            <span>{tr('best ')}<b id="snake-best" className="text-fg">0</b></span>
          </div>
          <div className="pad mt-3 grid-cols-[repeat(3,52px)] grid-rows-[repeat(2,44px)] justify-center gap-1.5" aria-label={tr('Touch controls')}>
            <button className="col-start-2 row-start-1 rounded border border-line" data-dir="up" aria-label={tr('Up')}>↑</button>
            <button className="col-start-1 row-start-2 rounded border border-line" data-dir="left" aria-label={tr('Left')}>←</button>
            <button className="col-start-2 row-start-2 rounded border border-line" data-dir="down" aria-label={tr('Down')}>↓</button>
            <button className="col-start-3 row-start-2 rounded border border-line" data-dir="right" aria-label={tr('Right')}>→</button>
          </div>
        </div>
        <div className="text-sm">
          <label className="mb-1 block font-sans tabular-nums text-xs text-muted" htmlFor="snake-name">{tr('Player')}</label>
          <input id="snake-name" maxLength={16} autoComplete="nickname" placeholder={tr('your name')} className="w-full rounded border border-line bg-ink px-2 py-1.5" />
          <p className="mt-2 font-sans tabular-nums text-xs leading-relaxed text-muted">{tr('Arrows / WASD to move · space to pause · enter to start.')}</p>
          <h3 className="mt-4 mb-1 flex justify-between font-medium">
            <span>{tr('Leaderboard')}</span>
            <span id="snake-tabs" hidden>
              <button type="button" data-board="local" aria-pressed="true">{tr('device')}</button>
              <button type="button" data-board="global" aria-pressed="false">{tr('global')}</button>
            </span>
          </h3>
          <ol id="snake-board" className="font-sans tabular-nums text-xs" />
        </div>
      </div>
    </dialog>
  );
}
