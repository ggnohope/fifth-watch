import { useState } from 'react';
import { Dialog } from '../../shared/Dialog';
import { t } from '../../shared/i18n';
import { Icon } from '../../shared/Icon';
import { leaveRoom } from '../../shared/net';
import { PrefsDialog } from '../../shared/PrefsDialog';
import { QuickRules } from '../rules/QuickRules';

type Open = 'menu' | 'rules' | 'prefs' | 'leave' | null;

/** Round and goal, and the way to the rules, the preferences and the door. compact: one button for the three, on phones. */
export function TopBar({ round, target, players, over, compact }: { round: number; target: number; players: number; over: boolean; compact?: boolean }) {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const ways = [['rules', 'book', t('rules.quick')], ['prefs', 'sliders', t('ui.settings')], ['leave', 'door', t('ui.leave')]] as const;
  const go = (id: Exclude<Open, null>) => (id === 'leave' && over ? leaveRoom() : setOpen(id));
  const dialogs = (
    <>
      {open === 'menu' && (
        <Dialog title={t('p.round', { n: round })} onClose={close} className="menu">
          <p>{t('p.target', { n: target })}</p>
          <ul>{ways.map(([id, icon, label]) => <li key={id}><button type="button" onClick={() => go(id)}><Icon id={icon} />{label}</button></li>)}</ul>
        </Dialog>
      )}
      {open === 'rules' && <QuickRules target={target} players={players} onClose={close} />}
      {open === 'prefs' && <PrefsDialog onClose={close} />}
      {open === 'leave' && (
        <Dialog title={t('ui.leave')} onClose={close}>
          <p>{t('ui.leave.d')}</p>
          <div className="buttons"><button type="button" className="btn" onClick={close}>{t('ui.stay')}</button><button type="button" className="btn ghost" onClick={leaveRoom}>{t('ui.leave')}</button></div>
        </Dialog>
      )}
    </>
  );
  return (
    <>
      <header className="topbar">
        <p><b>{t('p.round', { n: round })}</b><small>{t(compact ? 'p.goal' : 'p.target', { n: target })}</small></p>
        {compact
          ? <button type="button" className="btn-icon" aria-label={t('p.menu')} onClick={() => setOpen('menu')}><Icon id="more" /></button>
          : ways.map(([id, icon, label]) => <button key={id} type="button" className="btn-icon" aria-label={label} title={label} onClick={() => go(id)}><Icon id={icon} /></button>)}
        {!compact && dialogs}
      </header>
      {/* On phones the bar lets fingers through to the table, and what stands inside it would do the same. */}
      {compact && dialogs}
    </>
  );
}
