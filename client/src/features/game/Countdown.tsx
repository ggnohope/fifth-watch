import { useEffect, useState } from 'react';
import { t } from '../../shared/i18n';

/** When the present choice runs out, or null when there is no limit. */
export interface Deadline { ends: number; total: number }

const HURRY_S = 10;

/** Seconds left, as a ring that closes; red when it gets tight. */
export function Countdown({ deadline }: { deadline: Deadline | null }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [deadline?.ends]);
  if (!deadline) return null;
  // Waiting for the scenes is not part of the thinking time.
  const left = Math.max(0, Math.min(deadline.total, deadline.ends - now)), s = Math.ceil(left / 1000);
  return (
    <span className={`countdown${s <= HURRY_S ? ' hurry' : ''}`} role="timer" aria-label={t('p.time', { n: s })} title={t('p.time', { n: s })}>
      <svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" /><circle cx="22" cy="22" r="19" pathLength="1" strokeDasharray={`${left / deadline.total} 1`} transform="rotate(-90 22 22)" /></svg>
      <b>{s}</b>
    </span>
  );
}
