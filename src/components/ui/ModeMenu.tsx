import { ArrowRight, Gamepad2 } from 'lucide-react';
import { STORY_LEVEL_COUNT } from '../../data/story/count';
import { useLocale } from '../../i18n';
import { Link } from '../../router';
import { SettingsButton } from './SettingsDialog';

/** The homepage choice between Free Mode (the Studio) and Story Mode, plus Settings. Follows the chosen language. */
export function ModeMenu() {
  const { locale, t } = useLocale();
  return (
    <nav lang={locale} aria-label={t('menu.label')} className="mt-9" data-testid="mode-menu">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col rounded-card border border-line bg-panel p-5 shadow-card">
          <h2 className="text-[17px] font-semibold text-heading">{t('menu.free.title')}</h2>
          <p className="mt-1.5 flex-1 text-[14px] leading-relaxed text-soft">{t('menu.free.text')}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link to="/scenarios" className="btn-pill btn-pill-primary !px-4 !py-2 !text-[14px]">{t('menu.free.scenario')} <ArrowRight size={15} aria-hidden /></Link>
            <Link to="/studio?mode=free" className="text-[14px] font-medium text-primary hover:text-primary-hover">{t('menu.free.blank')}</Link>
          </div>
        </div>
        <div className="flex flex-col rounded-card border border-accent/50 bg-panel p-5 shadow-card">
          <h2 className="font-pixel text-[13px] leading-relaxed text-accent-fg">{t('menu.story.title')}</h2>
          <p className="mt-1.5 flex-1 text-[14px] leading-relaxed text-soft">{t('menu.story.text', { count: STORY_LEVEL_COUNT })}</p>
          <div className="mt-4">
            <Link to="/story" className="inline-flex items-center gap-2 rounded-full border-2 border-accent bg-accent/10 px-4 py-2 text-[14px] font-semibold text-accent-fg hover:bg-accent/20">
              <Gamepad2 size={16} aria-hidden /> {t('menu.story.play')}
            </Link>
          </div>
        </div>
      </div>
      <SettingsButton className="mt-4 inline-flex items-center gap-2 rounded-control px-2 py-2 text-[15px] font-medium text-soft transition-colors duration-300 hover:text-primary" />
    </nav>
  );
}
