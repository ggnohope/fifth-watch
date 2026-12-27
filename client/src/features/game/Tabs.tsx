import type { ReactNode } from 'react';
import { Icon, type IconId } from '../../shared/Icon';

export interface Tab<T extends string> { id: T; icon: IconId; label: string; badge?: number | boolean }

/** A row of panel buttons; the pressed one is what stands above or below it. */
export function Tabs<T extends string>({ tabs, active, onPick, children }: { tabs: Tab<T>[]; active: T | null; onPick: (id: T) => void; children?: ReactNode }) {
  return (
    <nav className="tabs">
      {tabs.map((x) => (
        <button key={x.id} type="button" aria-pressed={x.id === active} onClick={() => onPick(x.id)}>
          <Icon id={x.icon} /><span>{x.label}</span>
          {x.badge ? <i className="badge">{x.badge === true ? '' : x.badge}</i> : null}
        </button>
      ))}
      {children}
    </nav>
  );
}
