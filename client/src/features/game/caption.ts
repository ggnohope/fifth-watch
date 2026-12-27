import { t } from '../../shared/i18n';
import type { GameJ, RoleId } from '../../shared/types';
import { ROLES } from '../../shared/types';
import { capital, cardName, listOf } from '../../shared/words';

const roleOf = (watch: number | null): RoleId => ROLES[watch ?? 0];

/** What the table waits for while nothing moves, in one line. */
export const captionOf = (game: GameJ, names: string[]) => capital(line(game, names));

function line(game: GameJ, names: string[]): string {
  const { task, you, acting, queue, watch } = game;
  const who = (seat: number) => (seat === you ? t('you') : names[seat]);
  if (game.phase === 'over') return t('cap.over', { p: listOf(game.winners.map(who)) });
  if (game.phase === 'dawn') return t('cap.dawn');
  if (task?.type === 'keep') return t(`cap.keep${task.step}`);
  if (game.phase === 'draft') return t('cap.drafting');
  if (task?.type === 'answer') return t('cap.answer', { p: names[task.by] });
  if (task?.type === 'play' && task.cards.length) return t('cap.play', { w: t(`watch.${watch}`), r: t(`role.${roleOf(watch)}`) });
  if (acting) {
    const now = acting.seat === you ? t('cap.acting.you', { c: cardName(acting.card) }) : t('cap.acting', { p: names[acting.seat], c: cardName(acting.card) });
    const next = queue[0];
    return next && next.seat !== acting.seat ? t('cap.then', { a: now, b: who(next.seat) }) : now;
  }
  if (!game.players[you].alive) return t('cap.dead');
  return t('cap.choosing', { w: t(`watch.${watch}`) });
}
