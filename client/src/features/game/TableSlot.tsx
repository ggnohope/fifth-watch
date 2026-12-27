import { Component, lazy, Suspense, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { t } from '../../shared/i18n';
import { Table2D } from './Table2D';
import type { TableProps } from './table';

/** After this long without the 3D table the game goes on anyway; the table joins when it is ready. */
const PATIENCE_MS = 8000;

const Table3D = lazy<ComponentType<TableProps>>(async () => {
  const table = await import('../../table3d');
  return { default: table.support() === 'none' ? FlatTable : table.default };
});

/** The drawn table, with a word on why it is not the 3D one. */
function FlatTable(props: TableProps) {
  const { left = 0, right = 0, bottom = 0 } = props.inset ?? {};
  return <><Table2D {...props} /><p className="flat-note" style={{ left: left + 12, right: right + 12, bottom: bottom + 8 }}>{t('ui.no3d')}</p></>;
}

/** If the 3D table breaks, the game goes on at the flat one. */
class Net extends Component<{ fallback: ReactNode; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(e: unknown) { console.error('3D table failed, using the flat one', e); }
  render() { return this.state.broken ? this.props.fallback : this.props.children; }
}

/** Tells the page that somebody is there to play the news. Stands before the table, so the table has the last word. */
function Ready({ onReady }: { onReady: () => void }) {
  useEffect(onReady, []);
  return null;
}

/** Loads the 3D table, or shows the flat one where there is no WebGL2. */
export function TableSlot(props: TableProps) {
  const [ready, setReady] = useState(false);
  const { onQueue } = props;
  useEffect(() => {
    if (ready) return;
    const id = setTimeout(() => onQueue(false, null), PATIENCE_MS);
    return () => clearTimeout(id);
  }, [ready, onQueue]);
  const isReady = () => { setReady(true); onQueue(false, null); };
  return (
    <div className="table-slot">
      <Net fallback={<><Ready onReady={isReady} /><FlatTable {...props} /></>}>
        <Suspense fallback={<p className="table-loading"><i className="spinner" />{t('ui.loading3d')}</p>}>
          <Ready onReady={isReady} />
          <Table3D {...props} />
        </Suspense>
      </Net>
    </div>
  );
}
