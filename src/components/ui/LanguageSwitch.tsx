import { LOCALES, LOCALE_NAMES, setLocale, useLocale } from '../../i18n';

/** English or Spanish for the whole site. Choosing the other one reloads the page; designs and progress are saved first. */
export function LanguageSwitch() {
  const { locale, t } = useLocale();
  return (
    <div role="group" aria-label={t('settings.language')} data-testid="language-switch" className="inline-flex h-9 items-center rounded-control border border-line p-0.5">
      {LOCALES.map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={locale === l} aria-label={LOCALE_NAMES[l]} title={LOCALE_NAMES[l]} onClick={() => setLocale(l)}
          className={`h-full rounded px-2 text-[12.5px] uppercase transition-colors duration-200 ${locale === l ? 'bg-primary/10 font-semibold text-primary' : 'text-soft hover:text-fg'}`}>
          {l}
        </button>
      ))}
    </div>
  );
}
