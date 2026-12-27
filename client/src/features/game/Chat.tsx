import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { has, t } from '../../shared/i18n';
import { Icon } from '../../shared/Icon';
import { chat as say, sayPhrase } from '../../shared/net';
import type { ChatJ } from '../../shared/types';
import { capital } from '../../shared/words';
import { LINES, LINES_ABOUT } from './phrases';

/** What somebody said, a ready-made line put into this player's language. */
function chatText(m: ChatJ, names: string[], you: number): string {
  if (!m.say) return m.text ?? '';
  const mine = m.about === you, key = `say.${m.say}`;
  return capital(t(mine && has(`${key}.me`) ? `${key}.me` : key, { p: m.about == null ? '' : mine ? t('you') : names[m.about] }));
}

function Phrases({ names, you, onDone }: { names: string[]; you: number; onDone: () => void }) {
  const [about, setAbout] = useState<number | null>(null);
  const lines = useRef<HTMLDivElement>(null);
  // On a phone the lines about somebody open below the edge.
  useEffect(() => { if (about != null) lines.current?.scrollIntoView({ block: 'nearest' }); }, [about]);
  const send = (id: string, seat?: number) => { sayPhrase(id, seat); onDone(); };
  return (
    <div className="phrases">
      <div className="phrase-list">{LINES.map((id) => <button key={id} type="button" onClick={() => send(id)}>{t(`say.${id}`)}</button>)}</div>
      <p>{t('p.chat.about')}</p>
      <div className="phrase-list">{names.map((name, seat) => seat !== you && <button key={seat} type="button" aria-pressed={about === seat} onClick={() => setAbout(about === seat ? null : seat)}>{name}</button>)}</div>
      {about != null && <div className="phrase-list" ref={lines}>{LINES_ABOUT.map((id) => <button key={id} type="button" onClick={() => send(id, about)}>{t(`say.${id}`, { p: names[about] })}</button>)}</div>}
    </div>
  );
}

/** Table talk: anything goes, lies included, and the dead may go on talking. */
export function Chat({ chat, names, you }: { chat: ChatJ[]; names: string[]; you: number }) {
  const [text, setText] = useState('');
  const [quick, setQuick] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => { list.current!.scrollTop = list.current!.scrollHeight; }, [chat.length, quick]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    say(text.trim());
    setText('');
  };
  return (
    <section className="chat" aria-label={t('p.chat')}>
      <ol ref={list} tabIndex={0} aria-live="polite" aria-label={t('p.chat')}>
        {!chat.length && <li className="dim">{t('p.chat.empty')}</li>}
        {chat.map((m) => (
          <li key={m.id} className={m.seat === you ? 'own' : undefined}>
            <b>{m.seat === you ? t('You') : names[m.seat]}{m.dead && <small> ({t('p.chat.dead')})</small>}:</b> {chatText(m, names, you)}
          </li>
        ))}
      </ol>
      {quick && <Phrases names={names} you={you} onDone={() => setQuick(false)} />}
      <form onSubmit={submit}>
        <button type="button" className="btn-icon" aria-expanded={quick} aria-label={t('p.chat.say')} title={t('p.chat.say')} onClick={() => setQuick(!quick)}><Icon id={quick ? 'close' : 'chat'} /></button>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={240} placeholder={t('p.chat.write')} aria-label={t('p.chat.write')} autoComplete="off" enterKeyHint="send" />
        <button type="submit" className="btn-icon" aria-label={t('p.chat.send')} title={t('p.chat.send')} disabled={!text.trim()}><Icon id="send" /></button>
      </form>
    </section>
  );
}

/** How many lines by others came in while the chat was out of sight. */
export function useUnread(chat: ChatJ[], you: number, visible: boolean): number {
  const last = chat[chat.length - 1]?.id ?? 0;
  const [seen, setSeen] = useState(last);
  useEffect(() => { if (visible) setSeen(last); }, [visible, last]);
  return visible ? 0 : chat.filter((m) => m.id > seen && m.seat !== you).length;
}

const PEEK_MS = 5000;

/** The latest line, for a moment, when the chat itself is out of sight. */
export function ChatPeek({ chat, names, you }: { chat: ChatJ[]; names: string[]; you: number }) {
  const last = chat[chat.length - 1];
  const [shown, setShown] = useState(last?.id ?? 0);
  useEffect(() => {
    if (!last || last.id === shown) return;
    const id = setTimeout(() => setShown(last.id), PEEK_MS);
    return () => clearTimeout(id);
  }, [last?.id, shown]);
  return last && last.id !== shown && last.seat !== you ? <p className="chat-peek" key={last.id}><b>{names[last.seat]}:</b> {chatText(last, names, you)}</p> : null;
}
