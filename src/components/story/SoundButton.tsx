import { Volume2, VolumeX } from 'lucide-react';
import { useLocale } from '../../i18n';
import { play, setSoundMode, useSoundMode } from '../../sound';

/** Turns the Story Mode sounds on or off. Settings has the same choice. */
export function SoundButton({ className = '' }: { className?: string }) {
  const { t } = useLocale();
  const on = useSoundMode() === 'on';
  const Icon = on ? Volume2 : VolumeX;
  const toggle = () => { setSoundMode(on ? 'off' : 'on'); if (!on) play('connect'); };
  return (
    <button type="button" onClick={toggle} aria-pressed={on} aria-label={t('settings.sound')} title={t(on ? 'story.soundOff' : 'story.soundOn')} className={className}>
      <Icon size={14} aria-hidden />
    </button>
  );
}
