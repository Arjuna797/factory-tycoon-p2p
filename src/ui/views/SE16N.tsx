import { useMemo, useState } from 'react';
import { tableMeta, projectTable } from '@/domain/tables/projections';
import { Field, SelectF4, TextInput } from '../common/Form';
import { useG } from '../hooks';
import { TxFrame } from '../transactions/shared';

export function SE16NScreen({ params }: { params?: Record<string, string> }) {
  const g = useG((x) => x);
  const [table, setTable] = useState(params?.table ?? 'EKBE');
  const [filter, setFilter] = useState('');
  const data = useMemo(() => projectTable(g, table), [g, table]);
  const rows = useMemo(() => {
    const f = filter.trim().toLowerCase();
    const r = f ? data.rows.filter((row) => row.some((c) => String(c).toLowerCase().includes(f))) : data.rows;
    return r.slice(-500).reverse();
  }, [data, filter]);
  const meta = tableMeta.find((t) => t.name === table);
  return (
    <TxFrame tcode="SE16N" size="wide" title="General Table Display (Data Browser)">
      <div className="form-grid" style={{ marginBottom: 12 }}>
        <Field label="Table" tech="TABNAME" help="Simplified projections of the SAP tables, built from the documents in this save.">{(id) => <SelectF4 id={id} value={table} onChange={setTable} options={tableMeta.map((t) => ({ value: t.name, label: t.description }))} />}</Field>
        <Field label="Filter (any column contains)">{(id) => <TextInput id={id} value={filter} onChange={setFilter} placeholder="e.g. 4500000001 or RM-1001" mono />}</Field>
        <Field label="Entries">{() => <div className="input mono" style={{ display: 'flex', alignItems: 'center' }}>{rows.length} of {data.rows.length}{data.rows.length > 500 ? ' (latest 500)' : ''}</div>}</Field>
      </div>
      {meta && <p className="muted" style={{ marginTop: 0, fontSize: 12.5 }}>{meta.name} — {meta.description}. Key: <span className="mono">{meta.keys.join(', ')}</span></p>}
      {rows.length === 0 ? (
        <div className="empty surface">No rows yet — this table fills as you post documents.</div>
      ) : (
        <div className="table-wrap" style={{ maxHeight: 520 }}>
          <table className="dt">
            <thead>
              <tr>{data.columns.map((c) => <th key={c} className="mono">{c}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>{r.map((c, j) => <td key={j} className={typeof c === 'number' ? 'num' : 'mono'} style={{ fontSize: 12 }}>{typeof c === 'number' ? c.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : String(c)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </TxFrame>
  );
}
