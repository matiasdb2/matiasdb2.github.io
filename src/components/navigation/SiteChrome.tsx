import { useEffect, useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { Link, useLocation } from '../../router';
import { FEEDBACK_ISSUE_URL, LINKEDIN_URL } from '../../data/feedback';
import { setTheme, useTheme } from '../../theme';

const LINKS = [
  { to: '/studio', label: 'Studio' },
  { to: '/scenarios', label: 'Scenarios' },
  { to: '/about', label: 'About' },
];

function ThemeToggle() {
  const theme = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button onClick={() => setTheme(next)} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}
      className="ml-2 grid h-8 w-8 place-items-center rounded-md border border-line text-soft hover:border-soft hover:text-fg">
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}

export function SiteNav() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-page/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5">
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid h-6 w-6 place-items-center rounded bg-accent font-sans tabular-nums text-[11px] text-accent-ink">AS</span>
          Architecture Studio
        </Link>
        <nav aria-label="Main" className="ml-auto hidden items-center gap-1 sm:flex">
          {LINKS.map((l) => (
            <Link key={l.to} to={l.to} aria-current={pathname === l.to ? 'page' : undefined}
              className={`rounded-md px-3 py-1.5 text-sm ${pathname === l.to ? 'bg-raised text-fg' : 'text-soft hover:text-fg'}`}>
              {l.label}
            </Link>
          ))}
          <a href={FEEDBACK_ISSUE_URL} target="_blank" rel="noopener" className="rounded-md px-3 py-1.5 text-sm text-soft hover:text-fg">Feedback ↗</a>
          <Link to="/studio" className="ml-2 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink">Open the Studio</Link>
        </nav>
        <button className="ml-auto sm:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
        <ThemeToggle />
      </div>
      {open && (
        <nav aria-label="Mobile" className="border-t border-line px-5 py-2 sm:hidden">
          {LINKS.map((l) => <Link key={l.to} to={l.to} className="block py-2 text-soft">{l.label}</Link>)}
          <a href={FEEDBACK_ISSUE_URL} target="_blank" rel="noopener" className="block py-2 text-soft">Feedback ↗</a>
        </nav>
      )}
    </header>
  );
}

export const COPYRIGHT_YEAR = new Date().getFullYear();
export const COPYRIGHT = `© ${COPYRIGHT_YEAR} Matias Daniel Bertuzzi. All rights reserved.`;

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-5 py-8 font-sans tabular-nums text-xs text-muted">
        <span>© {COPYRIGHT_YEAR} Matias Daniel Bertuzzi. All rights reserved. · Buenos Aires · Prices shown are illustrative estimates.</span>
        <span className="flex gap-4">
          <a href={LINKEDIN_URL} target="_blank" rel="noopener" className="hover:text-fg">LinkedIn ↗</a>
          <a href="https://github.com/matiasdb2" target="_blank" rel="noopener" className="hover:text-fg">GitHub ↗</a>
          <button type="button" data-snake-open className="underline underline-offset-2 hover:text-accent">Bored? Play snake.</button>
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
    const s = Object.assign(document.createElement('script'), { src: '/snake.js', defer: true });
    s.dataset.snake = '1';
    document.body.appendChild(s);
  }, []);
  return (
    <dialog className="snake w-[min(880px,calc(100vw-24px))] rounded-xl border border-line bg-panel p-0 text-fg" id="snake-dialog" aria-labelledby="snake-title">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 id="snake-title" className="font-semibold tracking-tight text-xl">Snake.</h2>
        <form method="dialog"><button className="rounded border border-line px-2 py-1 font-sans tabular-nums text-xs" aria-label="Close game">esc ✕</button></form>
      </div>
      <div className="grid gap-5 p-4 md:grid-cols-[1fr_240px]">
        <div>
          <canvas id="snake-canvas" width={480} height={480} aria-label="Snake game board" className="block aspect-square w-full rounded border border-line" style={{ touchAction: 'none' }} />
          <div className="mt-2 flex justify-between font-sans tabular-nums text-xs text-muted">
            <span>score <b id="snake-score" className="text-fg">0</b></span>
            <span>multiplier <b id="snake-mult" className="text-fg">×1</b></span>
            <span>best <b id="snake-best" className="text-fg">0</b></span>
          </div>
          <div className="pad mt-3 grid-cols-[repeat(3,52px)] grid-rows-[repeat(2,44px)] justify-center gap-1.5" aria-label="Touch controls">
            <button className="col-start-2 row-start-1 rounded border border-line" data-dir="up" aria-label="Up">↑</button>
            <button className="col-start-1 row-start-2 rounded border border-line" data-dir="left" aria-label="Left">←</button>
            <button className="col-start-2 row-start-2 rounded border border-line" data-dir="down" aria-label="Down">↓</button>
            <button className="col-start-3 row-start-2 rounded border border-line" data-dir="right" aria-label="Right">→</button>
          </div>
        </div>
        <div className="text-sm">
          <label className="mb-1 block font-sans tabular-nums text-xs text-muted" htmlFor="snake-name">Player</label>
          <input id="snake-name" maxLength={16} autoComplete="nickname" placeholder="your name" className="w-full rounded border border-line bg-ink px-2 py-1.5" />
          <p className="mt-2 font-sans tabular-nums text-xs leading-relaxed text-muted">Arrows / WASD to move · space to pause · enter to start.</p>
          <h3 className="mt-4 mb-1 flex justify-between font-medium">
            <span>Leaderboard</span>
            <span id="snake-tabs" hidden>
              <button type="button" data-board="local" aria-pressed="true">device</button>
              <button type="button" data-board="global" aria-pressed="false">global</button>
            </span>
          </h3>
          <ol id="snake-board" className="font-sans tabular-nums text-xs" />
        </div>
      </div>
    </dialog>
  );
}
