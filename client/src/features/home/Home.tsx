import { useRef, useState, type FormEvent } from 'react';
import { t } from '../../shared/i18n';
import { Icon } from '../../shared/Icon';
import { createRoom, joinRoom, savedName, useStore } from '../../shared/net';
import { PrefsDialog } from '../../shared/PrefsDialog';
import wide from './img/leap.webp';
import tall from './img/leap-tall.webp';
import './home.css';

/** The start page: a name, then a room of your own or a friend's. */
export default function Home({ invited }: { invited: string | null }) {
  const { connected } = useStore();
  const [name, setName] = useState(savedName);
  const [code, setCode] = useState(invited ?? '');
  const [missing, setMissing] = useState<'name' | 'code' | null>(null);
  const [prefs, setPrefs] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null), codeRef = useRef<HTMLInputElement>(null);

  /** Asks for whatever is still empty before going on. */
  function ready(needCode: boolean) {
    const lacks = !name.trim() ? 'name' : needCode && !code.trim() ? 'code' : null;
    setMissing(lacks);
    if (lacks) (lacks === 'name' ? nameRef : codeRef).current?.focus();
    return !lacks;
  }
  const create = () => { if (ready(false)) createRoom(name.trim()); };
  const join = (e: FormEvent) => { e.preventDefault(); if (ready(true)) joinRoom(code, name.trim()); };

  const createButton = <button type="button" className={invited ? 'btn ghost' : 'btn'} disabled={!connected} onClick={create}>{t('home.create')}</button>;
  const joinRow = (
    <div className="home-join">
      <label className="field">
        <span>{t('home.code')}</span>
        <input ref={codeRef} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-invalid={missing === 'code'} />
      </label>
      <button type="submit" className={invited ? 'btn' : 'btn ghost'} disabled={!connected}>{t('home.join')}</button>
    </div>
  );

  return (
    <main className="home">
      <picture className="home-picture"><source media="(max-aspect-ratio: 4/5)" srcSet={tall} /><img src={wide} alt="" /></picture>
      <div className="home-card">
        <h1>{t('title')}</h1>
        <p className="home-tagline">{t('tagline')}</p>
        <form onSubmit={join} noValidate>
          {invited && <p className="home-invited">{t('home.invited', { code: invited })}</p>}
          <label className="field">
            <span>{t('home.name')}</span>
            <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="nickname" aria-invalid={missing === 'name'} />
          </label>
          {invited ? joinRow : createButton}
          <p className="home-or" role="status">{missing ? <strong>{t(missing === 'name' ? 'home.needName' : 'home.needCode')}</strong> : connected ? !invited && t('home.or') : t('home.offline')}</p>
          {invited ? createButton : joinRow}
        </form>
        <nav className="home-links">
          <a className="link" href="#rules"><Icon id="book" />{t('home.rules')}</a>
          <button type="button" className="link" onClick={() => setPrefs(true)}><Icon id="sliders" />{t('ui.settings')}</button>
        </nav>
      </div>
      {prefs && <PrefsDialog onClose={() => setPrefs(false)} />}
    </main>
  );
}
