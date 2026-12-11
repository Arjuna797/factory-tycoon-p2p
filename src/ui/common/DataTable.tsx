import type { ReactNode } from 'react';

export interface Column<T> {
  key: string;
  label: string;
  tech?: string;
  num?: boolean;
  render: (row: T) => ReactNode;
}

export function DataTable<T>({ columns, rows, rowKey, onRowClick, selected, empty = 'No entries', maxHeight, foot }: { columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void; selected?: string | null; empty?: string; maxHeight?: number; foot?: ReactNode }) {
  if (!rows.length) return <div className="empty surface">{empty}</div>;
  return (
    <div className="table-wrap" style={maxHeight ? { maxHeight } : undefined}>
      <table className="dt">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.num ? 'num' : undefined} scope="col">
                {c.label}
                {c.tech && <span className="tech">{c.tech}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const k = rowKey(r);
            return (
              <tr key={k} className={`${onRowClick ? 'clickable' : ''} ${selected === k ? 'selected' : ''}`} onClick={onRowClick ? () => onRowClick(r) : undefined} tabIndex={onRowClick ? 0 : undefined} onKeyDown={onRowClick ? (e) => e.key === 'Enter' && onRowClick(r) : undefined}>
                {columns.map((c) => (
                  <td key={c.key} className={c.num ? 'num' : undefined}>
                    {c.render(r)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
        {foot && <tfoot>{foot}</tfoot>}
      </table>
    </div>
  );
}
