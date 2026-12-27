import { Choice } from '../../shared/Choice';
import { Glyph } from '../../shared/glyphs';
import { t } from '../../shared/i18n';
import { setSettings } from '../../shared/net';
import type { SettingsJ } from '../../shared/types';

const TARGETS = [6, 8, 10, 15, 20], TIMERS = [20, 30, 45, 60, 90, 0];

/** What the host decides before the first deal, and which houses this many players make. */
export function GameSettings({ settings, host, players }: { settings: SettingsJ; host: boolean; players: number }) {
  const each = Math.floor(players / 2);
  return (
    <section className="panel lobby-settings">
      <h2>{t('lobby.settings')}</h2>
      <Choice label={t('lobby.target')} value={settings.target} disabled={!host} options={TARGETS.map((n) => ({ value: n, text: n }))} onChange={(target) => setSettings({ ...settings, target })} />
      <Choice
        label={t('lobby.timer')} value={settings.timer} disabled={!host} onChange={(timer) => setSettings({ ...settings, timer })}
        options={TIMERS.map((n) => ({ value: n, text: n ? t('lobby.secShort', { n }) : t('lobby.noTimer') }))}
      />
      <Choice
        label={t('lobby.points')} value={settings.openPoints ? 'open' : 'hidden'} disabled={!host} onChange={(v) => setSettings({ ...settings, openPoints: v === 'open' })}
        options={[{ value: 'hidden', text: t('lobby.points.hidden') }, { value: 'open', text: t('lobby.points.open') }]}
      />
      {!host && <p className="dim">{t('lobby.hostOnly')}</p>}
      <div className="lobby-houses">
        <span className="moth"><Glyph id="moth" size={30} /></span><span className="viper"><Glyph id="viper" size={30} /></span>
        {players >= 4 && players % 2 === 1 && <span className="stray"><Glyph id="stray" size={30} /></span>}
        <p>{players < 4 ? t('lobby.houses.few') : [t('lobby.houses.each', { n: each }), players % 2 === 1 && t('lobby.houses.stray')].filter(Boolean).join(' ')}</p>
      </div>
    </section>
  );
}
