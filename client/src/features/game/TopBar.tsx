import { useState } from 'react';
import { Dialog } from '../../shared/Dialog';
import { t } from '../../shared/i18n';
import { Icon } from '../../shared/Icon';
import { leaveRoom } from '../../shared/net';
import { PrefsDialog } from '../../shared/PrefsDialog';
import { QuickRules } from '../rules/QuickRules';

type Open = 'rules' | 'prefs' | 'leave' | null;

/** Round and goal, and the way to the rules, the preferences and the door. */
export function TopBar({ round, target, players, over }: { round: number; target: number; players: number; over: boolean }) {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const button = (id: Exclude<Open, null>, icon: 'book' | 'sliders' | 'door', label: string) => <button type="button" className="btn-icon" aria-label={label} title={label} onClick={() => (id === 'leave' && over ? leaveRoom() : setOpen(id))}><Icon id={icon} /></button>;
  return (
    <header className="topbar">
      <p><b>{t('p.round', { n: round })}</b><small>{t('p.target', { n: target })}</small></p>
      {button('rules', 'book', t('rules.quick'))}{button('prefs', 'sliders', t('ui.settings'))}{button('leave', 'door', t('ui.leave'))}
      {open === 'rules' && <QuickRules target={target} players={players} onClose={close} />}
      {open === 'prefs' && <PrefsDialog onClose={close} />}
      {open === 'leave' && (
        <Dialog title={t('ui.leave')} onClose={close}>
          <p>{t('ui.leave.d')}</p>
          <div className="buttons"><button type="button" className="btn" onClick={close}>{t('ui.stay')}</button><button type="button" className="btn ghost" onClick={leaveRoom}>{t('ui.leave')}</button></div>
        </Dialog>
      )}
    </header>
  );
}
