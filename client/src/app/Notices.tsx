import { useEffect, useState } from 'react';
import { Dialog } from '../shared/Dialog';
import { errorText, t } from '../shared/i18n';
import { playHere, useStore } from '../shared/net';

const ERROR_MS = 6000;
/** A drop this short is not worth a word. */
const PATIENCE_MS = 1200;

/** The last thing that went wrong, for a few seconds. */
function ErrorNote() {
  const { error } = useStore();
  const [hidden, setHidden] = useState(0);
  useEffect(() => {
    if (!error) return;
    const id = setTimeout(() => setHidden(error.id), ERROR_MS);
    return () => clearTimeout(id);
  }, [error]);
  return <div className="notice-slot" role="alert">{error && error.id !== hidden && <p className="notice">{errorText(error.code)}</p>}</div>;
}

function Reconnecting() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLate(true), PATIENCE_MS);
    return () => clearTimeout(id);
  }, []);
  return late ? <p className="notice" role="status"><i className="spinner" />{t('ui.reconnecting')}</p> : null;
}

/** Everything the page has to say about itself: lost connection, seat opened elsewhere, refused by the server. */
export function Notices() {
  const { connected, replaced, state } = useStore();
  return (
    <>
      <div className="notices">
        {!connected && !replaced && state && <Reconnecting />}
        <ErrorNote />
      </div>
      {replaced && (
        <Dialog title={t('title')} onClose={playHere}>
          <p>{t('ui.replaced')}</p>
          <div className="buttons"><button type="button" className="btn" onClick={playHere}>{t('ui.playHere')}</button></div>
        </Dialog>
      )}
    </>
  );
}
