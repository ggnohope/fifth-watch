import { PebbleFace } from '../../shared/CardFace';
import { Glyph } from '../../shared/glyphs';
import { t } from '../../shared/i18n';
import { restartGame } from '../../shared/net';
import type { GameJ, HouseId, ResultJ } from '../../shared/types';
import { listOf } from '../../shared/words';
import { Sheet, type Send } from './actions/Sheet';
import type { Deadline } from './Countdown';
import { pointsOpen } from './points';

interface Props { game: GameJ; names: string[]; deadline: Deadline | null; host: boolean; send: Send }

function whyText(r: ResultJ, who: (seat: number) => string): string {
  if (r.why === 'mastermind' && r.mastermind != null) return t('dawn.why.mastermind', { p: who(r.mastermind) });
  return t(r.why === 'rank' && r.compare.length > 1 ? 'dawn.why.rank.next' : `dawn.why.${r.why}`);
}

/** One house: its members by rank, the dead crossed out, a pebble beside everyone who gained one, and where each stands now. */
function HouseColumn({ house, result, names, game }: { house: HouseId; result: ResultJ; names: string[]; game: GameJ }) {
  const members = result.houses.filter((h) => h.house === house).sort((a, b) => a.rank - b.rank);
  if (!members.length) return null;
  const last = result.compare[result.compare.length - 1], open = pointsOpen(game.players);
  // The rank that settled it, where ranks did.
  const deciding = result.why === 'rank' && house === result.winner ? last?.[house as 'moth' | 'viper'] : null;
  return (
    <div className={`dawn-house ${house}${result.winner === house ? ' won' : ''}`}>
      <h3><Glyph id={house} size={26} />{t(`House.${house}`)}</h3>
      <ol>
        {members.map((m) => {
          const award = result.awards.find((a) => a.seat === m.seat);
          return (
            <li key={m.seat} className={`${m.alive ? 'alive' : 'dead'}${deciding === m.rank && m.alive ? ' deciding' : ''}`}>
              {house !== 'stray' && <span className="dawn-rank">{m.rank}</span>}
              <span className="dawn-name"><b>{m.seat === game.you ? t('You') : names[m.seat]}</b>{!m.alive && <small className="dawn-dead">{t('p.dead')}</small>}{award?.why === 'stray' && <small>{t('dawn.stray')}</small>}</span>
              {award && <PebbleFace value={award.value} />}
              {open && <span className="dawn-points">{t('p.points', { n: game.players[m.seat].total ?? 0 })}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The end of a round and of the game: whose house won and why, who gains Honor, and the way on. */
export function Dawn({ game, names, deadline, host, send }: Props) {
  const r = game.result!, over = game.phase === 'over';
  const who = (seat: number) => (seat === game.you ? t('You') : names[seat]);
  const mine = r.awards.find((a) => a.seat === game.you), asked = game.task?.type === 'ready';
  const roundTitle = t(`dawn.title.${r.winner ?? 'none'}`, { n: game.round });
  const title = !over ? roundTitle : game.winners.length === 1 ? (game.winners[0] === game.you ? t('over.title.you') : t('over.title', { p: names[game.winners[0]] })) : t('over.title.many', { p: listOf(game.winners.map(who)) });
  const gain = <p className="dawn-mine">{mine?.value && <PebbleFace value={mine.value} quiet />}<b>{mine?.value ? t('dawn.yours', { n: mine.value, t: game.me.total }) : t('dawn.nothing', { t: game.me.total })}</b></p>;
  return (
    <Sheet
      title={title} note={over ? `${roundTitle}. ${whyText(r, who)}` : whyText(r, who)} deadline={asked ? deadline : null} below
      buttons={<>{gain}{over
        ? host ? <button type="button" className="btn big" onClick={restartGame}>{t('over.again')}</button> : <p className="dim">{t('over.wait')}</p>
        : asked ? <button type="button" className="btn big" onClick={() => send({ type: 'ready' })}>{t('do.ready')}</button>
          : <p className="dim" role="status">{t('dawn.waiting', { list: listOf(game.waiting.map(who)) })}</p>}</>}
    >
      {over && <Totals game={game} names={names} />}
      <div className="dawn-houses">{(['moth', 'viper', 'stray'] as const).map((h) => <HouseColumn key={h} house={h} result={r} names={names} game={game} />)}</div>
      {!r.awards.length && <p>{t('dawn.noawards')}</p>}
    </Sheet>
  );
}

/** Everybody's points at last, best first. */
function Totals({ game, names }: { game: GameJ; names: string[] }) {
  const rows = [...game.players].sort((a, b) => (b.total ?? 0) - (a.total ?? 0));
  return (
    <ol className="totals" aria-label={t('over.totals')}>
      {rows.map((p) => <li key={p.seat} className={game.winners.includes(p.seat) ? 'won' : undefined}><b>{p.total ?? 0}</b><span>{p.seat === game.you ? t('You') : names[p.seat]}</span></li>)}
    </ol>
  );
}
