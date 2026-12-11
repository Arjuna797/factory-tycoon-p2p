import type { CSSProperties, ReactNode } from 'react';
import { docColors, docLabels, type DocColorKey } from '@/config/palette';
import type { TxEntry } from '@/domain/transactions/registry';

export function DocChip({ kind, children }: { kind: DocColorKey; children?: ReactNode }) {
  return (
    <span className="chip doc" style={{ '--c': docColors[kind] } as CSSProperties} title={docLabels[kind]}>
      <span aria-hidden style={{ width: 7, height: 7, borderRadius: 2, background: docColors[kind] }} />
      {children ?? docLabels[kind]}
    </span>
  );
}

export const Simplified = () => (
  <span className="simplified" title="Accounting is simplified for learning — real configurations vary by company.">
    Simplified
  </span>
);

export function StatusChip({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'neutral'; children: ReactNode }) {
  const icon = tone === 'ok' ? '✔' : tone === 'warn' ? '⚠' : tone === 'bad' ? '✖' : '•';
  return (
    <span className={`chip ${tone === 'neutral' ? '' : tone}`}>
      <span aria-hidden>{icon}</span>
      {children}
    </span>
  );
}

export function TAccountMini({ entries }: { entries: TxEntry[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {entries.map((e, i) => (
        <div className="taccount" key={i}>
          <div>
            <b>DEBIT (Dr)</b>
            {e.dr}
          </div>
          <div>
            <b>CREDIT (Cr)</b>
            {e.cr}
          </div>
        </div>
      ))}
    </div>
  );
}
