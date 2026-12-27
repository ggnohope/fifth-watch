import { Choice } from './Choice';
import { Dialog } from './Dialog';
import { setLang, t, useLang, type Lang } from './i18n';
import { setPrefs, TIERS, usePrefs, type Speed } from './prefs';
import { setSound, sfx, useSound } from './sound';

const LANGS: { value: Lang; text: string }[] = [{ value: 'vi', text: 'Tiếng Việt' }, { value: 'en', text: 'English' }];
const SPEEDS: Speed[] = ['normal', 'fast', 'off'];

function Loudness({ label, value, onChange, onDone, disabled }: { label: string; value: number; onChange: (v: number) => void; onDone?: () => void; disabled: boolean }) {
  return (
    <label className="loudness">
      <span>{label}</span>
      <input type="range" min="0" max="100" step="5" value={Math.round(value * 100)} disabled={disabled} onChange={(e) => onChange(Number(e.target.value) / 100)} onPointerUp={onDone} onKeyUp={onDone} />
    </label>
  );
}

/** What this player likes on this device; nothing here touches the game of the others. */
export function PrefsDialog({ onClose }: { onClose: () => void }) {
  const lang = useLang(), prefs = usePrefs(), sound = useSound();
  return (
    <Dialog title={t('ui.settings')} onClose={onClose} className="prefs">
      <Choice label={t('ui.language')} value={lang} options={LANGS} onChange={setLang} />
      <Choice
        label={t('ui.sound')} value={sound.on ? 'on' : 'off'} onChange={(v) => setSound({ on: v === 'on' })}
        options={[{ value: 'on', text: t('ui.on') }, { value: 'off', text: t('ui.off') }]}
      />
      <div className="loudnesses">
        <Loudness label={t('ui.sfx')} value={sound.sfx} disabled={!sound.on} onChange={(v) => setSound({ sfx: v })} onDone={() => sfx('clack')} />
        <Loudness label={t('ui.wind')} value={sound.wind} disabled={!sound.on} onChange={(v) => setSound({ wind: v })} />
      </div>
      <Choice label={t('ui.speed')} value={prefs.speed} options={SPEEDS.map((s) => ({ value: s, text: t(`ui.speed.${s}`) }))} onChange={(speed) => setPrefs({ speed })} />
      <Choice label={t('ui.graphics')} value={prefs.tier} options={TIERS.map((x) => ({ value: x, text: t(`ui.tier.${x}`) }))} onChange={(tier) => setPrefs({ tier })} />
    </Dialog>
  );
}
