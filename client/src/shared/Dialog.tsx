import { useEffect, useId, useRef, type ReactNode } from 'react';
import { t } from './i18n';
import { Icon } from './Icon';

interface Props { title: string; onClose: () => void; children: ReactNode; className?: string }

/** A modal on the browser's own <dialog>: it holds the focus, closes on Escape and gives the focus back. */
export function Dialog({ title, onClose, children, className = '' }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!, before = document.activeElement;
    if (!d.open) d.showModal();
    return () => {
      d.close();
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref} className={`dialog ${className}`} aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="dialog-box">
        <header className="dialog-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label={t('ui.close')}><Icon id="close" /></button>
        </header>
        <div className="dialog-body">{children}</div>
      </div>
    </dialog>
  );
}
