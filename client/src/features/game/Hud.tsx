import { useEffect, useRef, useState } from 'react';
import { CardFace, HouseFace } from '../../shared/CardFace';
import { Glyph } from '../../shared/glyphs';
import { t } from '../../shared/i18n';
import { ROLES, type GameJ } from '../../shared/types';
import { momentAt, watchOf } from './beats';
import { captionOf } from './caption';
import { Countdown, type Deadline } from './Countdown';
import { eventText, watchName, type EventText } from './eventText';
import type { Playback } from './usePlayback';

/** A secret stays readable this long, however fast the table moves on. */
const SECRET_MS = 7000;

/** The five lanterns of the night: past, now, still to come. */
function Watches({ watch }: { watch: number | null }) {
  return (
    <ol className="watches" aria-label={t('watch.night')}>
      {ROLES.map((r, k) => (
        <li key={r} className={watch == null || k > watch ? undefined : k === watch ? 'now' : 'past'} aria-current={k === watch ? 'step' : undefined} title={watchName(k)}>
          <Glyph id={r} size={k === watch ? 28 : 17} label={watchName(k)} />
        </li>
      ))}
    </ol>
  );
}

/** What only you were told just now, held up long enough to read. */
function Secret({ play, game, names }: { play: Playback; game: GameJ; names: string[] }) {
  const [note, setNote] = useState<EventText | null>(null);
  const seen = useRef(play.seq);
  useEffect(() => {
    const news = game.log.filter((e) => e.seq > seen.current && e.seq <= play.seq && e.e !== 'gained').map((e) => eventText(e, names, game.you)).reverse().find((x) => x.secret.length);
    seen.current = play.seq;
    if (news) setNote(news);
  }, [play.seq]);
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), SECRET_MS);
    return () => clearTimeout(id);
  }, [note]);
  if (!note) return null;
  return (
    <button type="button" className="secret-note" onClick={() => setNote(null)} role="status">
      {note.house && <HouseFace house={note.house} quiet />}
      {note.card && <CardFace id={note.card} quiet />}
      <span>{note.secret.map((s) => <b key={s}>{s}</b>)}<small>{t('p.secret')}</small></span>
    </button>
  );
}

/** Top of the table: which watch it is and, in one line, what is going on. */
export function Hud({ play, game, names, deadline, still }: { play: Playback; game: GameJ; names: string[]; deadline: Deadline | null; still: boolean }) {
  const watch = play.busy ? momentAt(game, play.seq).watch : watchOf(game);
  const caption = play.now ? eventText(play.now, names, game.you).text : play.busy ? '' : captionOf(game, names);
  return (
    <div className="hud">
      <Watches watch={watch} />
      <div className="caption">
        <p aria-live="polite">{caption}</p>
        {!play.busy && <Countdown deadline={deadline} />}
      </div>
      {still && <Recap play={play} game={game} names={names} />}
      <Secret play={play} game={game} names={names} />
    </div>
  );
}

const PLAIN = new Set(['kept', 'dealt', 'passed', 'discarded', 'turn', 'gained', 'dawn', 'over', 'round', 'watch']);

/** Without animation the table jumps to the new state, so the last few things that happened are told in words. */
function Recap({ play, game, names }: { play: Playback; game: GameJ; names: string[] }) {
  const [lines, setLines] = useState<string[]>([]);
  const seen = useRef(play.seq);
  useEffect(() => {
    const fresh = game.log.filter((e) => e.seq > seen.current && e.seq <= play.seq && !PLAIN.has(e.e));
    seen.current = play.seq;
    if (fresh.length) setLines(fresh.slice(-4).map((e) => eventText(e, names, game.you).text));
    // The night is over, or a new round begins: what happened in it is in the log.
    else if (game.phase !== 'night') setLines([]);
  }, [play.seq]);
  return lines.length ? <ul className="recap" aria-live="polite">{lines.map((l, k) => <li key={k}>{l}</li>)}</ul> : null;
}
