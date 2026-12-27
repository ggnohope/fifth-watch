import type { TaskJ } from '../../../shared/types';
import type { Marks } from '../marks';
import { AnswerSheet, DigSheet, KeepSheet, PlaySheet } from './cardSheets';
import { KillSheet, LookSheet, OpenSheet, TargetSheet, TradeSheet } from './playerSheets';
import type { Ctx } from './Sheet';

/** The question the game asks you right now. `ready` is asked by the result of the round instead (Dawn). */
export function ActionSheet({ task, chosen, onPick, marks, ...ctx }: Ctx & { task: TaskJ; chosen: number[]; onPick: (seat: number) => void; marks: Marks }) {
  switch (task.type) {
    case 'keep': return <KeepSheet task={task} {...ctx} />;
    case 'play': return <PlaySheet task={task} {...ctx} />;
    case 'target': return <TargetSheet task={task} chosen={chosen} onPick={onPick} marks={marks} {...ctx} />;
    case 'kill': return <KillSheet task={task} {...ctx} />;
    case 'open': return <OpenSheet task={task} {...ctx} />;
    case 'look': return <LookSheet task={task} {...ctx} />;
    case 'trade': return <TradeSheet task={task} {...ctx} />;
    case 'dig': return <DigSheet task={task} {...ctx} />;
    case 'answer': return <AnswerSheet task={task} {...ctx} />;
    case 'ready': return null;
  }
}
