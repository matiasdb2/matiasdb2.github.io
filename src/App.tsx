import { lazy, Suspense, useEffect } from 'react';
import { useLocation, Link } from './router';
import { SiteFooter, SiteNav, SnakeDialog } from './components/navigation/SiteChrome';
import LandingPage from './pages/LandingPage';
import ScenariosPage from './pages/ScenariosPage';
import AboutPage from './pages/AboutPage';
import { tr } from './i18n/site';

// The studio pulls in React Flow and Recharts; load it only when needed.
const StudioPage = lazy(() => import('./pages/StudioPage'));
// Story Mode reuses the Studio canvas, so it is split out the same way.
const StoryPage = lazy(() => import('./pages/StoryPage'));

const TITLES: Record<string, string> = {
  '/': tr('Architecture Studio — Azure & Databricks architecture simulator'),
  '/studio': tr('Studio — Architecture Studio'),
  '/story': tr('Story Mode — Architecture Studio'),
  '/scenarios': tr('Scenarios — Architecture Studio'),
  '/about': tr('Matias Bertuzzi — Data Engineer'),
};

function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-3xl px-5 py-24">
      <h1 className="font-semibold tracking-[-0.03em] text-5xl">{tr('Page not found.')}</h1>
      <p className="mt-3 text-soft">{tr('That route does not exist. ')}<Link to="/" className="text-primary">{tr('Go to the start page')}</Link>.</p>
    </main>
  );
}

export default function App() {
  const { pathname, search } = useLocation();
  useEffect(() => { document.title = TITLES[pathname] ?? tr('Architecture Studio'); }, [pathname]);
  // Full-height screens (the Studio, a Story Mode level) have no footer.
  const studio = pathname === '/studio' || (pathname === '/story' && search.has('level'));
  const page = {
    '/': <LandingPage />,
    '/scenarios': <ScenariosPage />,
    '/about': <AboutPage />,
    '/studio': <Suspense fallback={<div className="grid h-[60vh] place-items-center text-muted">{tr('Loading the studio…')}</div>}><StudioPage /></Suspense>,
    '/story': <Suspense fallback={<div className="grid h-[60vh] place-items-center text-muted">…</div>}><StoryPage /></Suspense>,
  }[pathname] ?? <NotFound />;
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-fg focus:px-3 focus:py-2 focus:text-ink">{tr('Skip to content')}</a>
      <SiteNav />
      {page}
      {!studio && <SiteFooter />}
      <SnakeDialog />
    </>
  );
}
