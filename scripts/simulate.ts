/**
 * npm run simulate — plays the Story headlessly (Chapters 1–10) through the pure domain engine
 * and prints the document flow and T-account balances of the import PO (Chapters 2–7).
 */
import { createNewGame } from '../src/domain/engine/newGame';
import { chapterScripts } from '../src/domain/engine/storyPlaythrough';
import { documentFlow, tAccounts, grirBalance } from '../src/domain/tables/documentFlow';
import { glAccountLabel } from '../src/domain/tables/projections';
import { formatGameDateTime } from '../src/domain/engine/simClock';

const bold = (s: string) => `\x1b[1m${s}\x1b[0m`;
const inr = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

let s = createNewGame({ seed: 20261201, mode: 'story', difficulty: 'professional' });
console.log(bold('\nFactory Tycoon: P2P Edition — headless simulation\n'));
for (let ch = 1; ch <= 10; ch++) {
  s = chapterScripts[ch](s);
  const sc = s.story.scores.find((x) => x.chapter === ch);
  console.log(`Chapter ${String(ch).padStart(2)} ✔  ${formatGameDateTime(s.now).padEnd(20)} grade ${sc?.grade ?? '—'} (${sc?.total ?? 0})   cash ${inr(s.cashInr)}`);
  if (ch === 7) {
    const po = s.story.storyPo!;
    console.log(bold(`\nDocument flow for import PO ${po}`));
    const flow = documentFlow(s, po);
    for (const n of [...flow.nodes].sort((a, b) => a.column - b.column)) console.log(`  [${n.kind.padEnd(3)}] ${n.title.padEnd(34)} ${n.number.padEnd(13)} ${n.date}  ${n.amount.padEnd(26)} ${n.status}`);
    console.log(bold(`\nT-accounts for PO ${po} (simplified)`));
    for (const t of tAccounts(s, { po })) console.log(`  ${glAccountLabel(t.account).padEnd(34)} Dr ${inr(t.debit).padStart(18)}   Cr ${inr(t.credit).padStart(18)}   bal ${inr(t.balance).padStart(16)}`);
    const bal = grirBalance(s, po);
    console.log(`\n  GR/IR balance for ${po}: ${inr(bal)} ${Math.abs(bal) < 0.01 ? '✔ cleared' : '✖ NOT ZERO'}\n`);
  }
}
console.log(bold('\nStory complete.'), `Chapter now ${s.story.chapter} (Free Play). Documents: ${s.matDocs.length} material docs, ${s.fiDocs.length} FI docs, ${s.invoices.length} invoices, ${s.payments.length} payments.`);
console.log(`Scooters built ${s.production.scootersBuilt}, line uptime ${(100 * (1 - s.production.downtimeMinutes / Math.max(1, s.production.minutesRunning))).toFixed(1)}%. Total GR/IR (all POs): ${inr(grirBalance(s))}`);
