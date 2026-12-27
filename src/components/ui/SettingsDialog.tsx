import { useEffect, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import { LOCALES, LOCALE_NAMES, setLocale, useLocale, type MessageKey } from '../../i18n';
import { setMotionMode, useMotionMode, type MotionMode } from '../../motion';
import { play, setSoundMode, useSoundMode, type SoundMode } from '../../sound';
import { setThemeMode, useThemeMode, type ThemeMode } from '../../theme';
import { Button } from '.';

/** One row of mutually exclusive choices, as a radio group of buttons. */
function Choice<T extends string>({ label, help, value, options, onChange, name }: {
  label: string;
  help?: string;
  value: T;
  options: { value: T; label: string; lang?: string }[];
  onChange: (v: T) => void;
  name: string;
}) {
  return (
    <fieldset className="mt-5 first:mt-0">
      <legend className="text-[13px] font-semibold text-heading">{label}</legend>
      <div role="radiogroup" aria-label={label} className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} lang={o.lang}
            className={`cursor-pointer rounded-control border px-3 py-1.5 text-[13px] transition-colors duration-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${value === o.value ? 'border-primary bg-primary/10 font-medium text-primary' : 'border-line text-fg hover:border-line-strong hover:bg-raised'}`}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
      {help && <p className="mt-1.5 text-[12.5px] text-muted">{help}</p>}
    </fieldset>
  );
}

/** Language, theme, sound and motion. Each choice applies at once and is saved in this browser. */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { locale, t } = useLocale();
  const theme = useThemeMode();
  const motion = useMotionMode();
  const sound = useSoundMode();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const opts = <T extends string>(values: T[], prefix: string) => values.map((v) => ({ value: v, label: t(`${prefix}.${v}` as MessageKey) }));

  return (
    <dialog ref={ref} lang={locale} aria-labelledby="settings-title" onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-auto w-[min(480px,92vw)] rounded-card border border-line bg-panel p-0 text-fg shadow-float backdrop:bg-black/40">
      <div className="p-5">
        <h2 id="settings-title" className="text-base font-semibold text-heading">{t('settings.title')}</h2>
        <p className="mt-1 text-[12.5px] text-muted">{t('settings.storage')}</p>
        <div className="mt-5">
          <Choice name="settings-language" label={t('settings.language')} help={t('settings.language.help')} value={locale} onChange={setLocale}
            options={LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l], lang: l }))} />
          <Choice<ThemeMode> name="settings-theme" label={t('settings.theme')} value={theme} onChange={setThemeMode} options={opts(['system', 'light', 'dark'], 'settings.theme')} />
          <Choice<SoundMode> name="settings-sound" label={t('settings.sound')} help={t('settings.sound.help')} value={sound}
            onChange={(v) => { setSoundMode(v); play('connect'); }} options={opts(['on', 'off'], 'settings.sound')} />
          <Choice<MotionMode> name="settings-motion" label={t('settings.motion')} help={t('settings.motion.help')} value={motion} onChange={setMotionMode}
            options={opts(['system', 'reduce'], 'settings.motion')} />
        </div>
      </div>
      <div className="flex justify-end border-t border-line px-5 py-3">
        <Button variant="primary" onClick={onClose} autoFocus>{t('settings.close')}</Button>
      </div>
    </dialog>
  );
}

/** Opens the Settings dialog. Its label follows the chosen language. */
export function SettingsButton({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const { locale, t } = useLocale();
  return (
    <>
      <button type="button" lang={locale} onClick={() => setOpen(true)} className={className} aria-haspopup="dialog">
        <Settings size={16} aria-hidden />
        {t('settings.open')}
      </button>
      {open && <SettingsDialog onClose={() => setOpen(false)} />}
    </>
  );
}
