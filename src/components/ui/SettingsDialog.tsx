import { useEffect, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import { useLocale, type MessageKey } from '../../i18n';
import { setMotionMode, useMotionMode, type MotionMode } from '../../motion';
import { play, setSoundMode, useSoundMode, type SoundMode } from '../../sound';
import { setThemeMode, useThemeMode, type ThemeMode } from '../../theme';
import { Button } from '.';

/** One row of mutually exclusive choices, as a radio group of buttons. */
function Choice<T extends string>({ label, help, value, options, onChange, name }: {
  label: string;
  help?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  name: string;
}) {
  return (
    <fieldset className="mt-5 first:mt-0">
      <legend className="text-[13px] font-semibold text-heading">{label}</legend>
      <div role="radiogroup" aria-label={label} className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value}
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

/** Theme, sound and motion. The language has its own switch in the top bar. Each choice applies at once and is saved in this browser. */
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

/** Opens the Settings dialog, from the top bar. On a phone only the icon is shown. */
export function SettingsButton() {
  const [open, setOpen] = useState(false);
  const { t } = useLocale();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={t('settings.open')}
        className="inline-flex h-9 items-center gap-1.5 rounded-control border border-line px-2 text-[13px] text-soft transition-colors duration-200 hover:border-line-strong hover:text-fg">
        <Settings size={15} aria-hidden />
        <span className="hidden lg:inline">{t('settings.open')}</span>
      </button>
      {open && <SettingsDialog onClose={() => setOpen(false)} />}
    </>
  );
}
