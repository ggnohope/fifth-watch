import { useLayoutEffect, useRef } from 'react';
import { t } from '../../shared/i18n';
import type { GameJ } from '../../shared/types';
import { eventText } from './eventText';

/** Moments that need no line of their own: the board says it, or the next line does. */
const SKIP = new Set(['kept', 'dealt', 'passed', 'discarded', 'turn']);

/** What happened in this round and the last, as far as the table has shown it. */
export function Log({ game, names, seq }: { game: GameJ; names: string[]; seq: number }) {
  const list = useRef<HTMLOListElement>(null);
  const events = game.log.filter((e) => e.seq <= seq && !SKIP.has(e.e));
  useLayoutEffect(() => { list.current!.scrollTop = list.current!.scrollHeight; }, [events.length]);
  return (
    <section className="log" aria-label={t('p.log')}>
      <ol ref={list} tabIndex={0} aria-label={t('p.log')}>
        {!events.length && <li className="dim">{t('p.log.empty')}</li>}
        {events.map((e) => {
          const { text, secret } = eventText(e, names, game.you);
          const kind = e.e === 'round' ? 'round' : e.e === 'watch' || e.e === 'dawn' ? 'watch' : e.e === 'killed' ? 'kill' : undefined;
          return <li key={e.seq} className={kind}>{text}{secret.map((s) => <span key={s} className="log-secret">{s}</span>)}</li>;
        })}
      </ol>
    </section>
  );
}
